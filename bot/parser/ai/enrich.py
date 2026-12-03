"""
AI-збагачення парсованих оголошень при підтвердженні модератором (OpenAI).

Аналізує лише текст і повертає:
  - заголовок, опис (мовою оригіналу поста)
  - категорію / підкатегорію (id маркетплейсу)
  - ціну (або «Договорная»)
  - місто
  - стан (new/used)

.env (лише секрети):
  OPENAI_API_KEY    — обовʼязково для AI
  OPENAI_MODEL      — за замовч. gpt-4o-mini

Прапорці AI — bot/parser/config/tuning.py (PARSER_AI_ENABLED, PARSER_AI_SCREEN_ENABLED).
"""

from __future__ import annotations

import json
import logging
import os
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional

from dotenv import load_dotenv

from parser.marketplace_categories import (
    clean_title,
    marketplace_taxonomy_for_ai,
    resolve_marketplace_category,
)

load_dotenv(Path(__file__).resolve().parent.parent.parent / ".env")

logger = logging.getLogger(__name__)

OPENAI_API_KEY = (os.getenv("OPENAI_API_KEY") or "").strip()
OPENAI_MODEL = (os.getenv("OPENAI_MODEL") or "gpt-4o-mini").strip()

GERMAN_CITIES = [
    "Berlin", "Hamburg", "München", "Köln", "Frankfurt", "Stuttgart",
    "Düsseldorf", "Leipzig", "Dortmund", "Essen", "Bremen", "Dresden",
    "Hannover", "Nürnberg", "Duisburg", "Bochum", "Wuppertal", "Bielefeld",
    "Bonn", "Münster", "Karlsruhe", "Mannheim", "Augsburg", "Wiesbaden",
    "Aachen", "Mönchengladbach", "Gelsenkirchen", "Braunschweig", "Kiel",
    "Freiburg im Breisgau", "Lübeck", "Erfurt", "Rostock", "Mainz", "Kassel",
    "Potsdam", "Heidelberg", "Darmstadt", "Regensburg", "Würzburg", "Ulm",
    "Dülmen", "NRW", "Germany",
]

NEGOTIABLE_PRICES = frozenset({
    "договірна", "договорная", "negotiable", "договірна ціна", "по договоренности",
})


def _prefer_full_description(
    ai_desc: str,
    parser_desc: str,
    raw_text: str,
    title: str,
) -> str:
    """
    Якщо AI сильно обрізав опис — беремо довший осмислений варіант з парсера/raw.
    Не підставляємо сирий raw поверх уже нормального AI-опису.
    """
    from parser.core.patterns import GREETING_TITLE_RE
    from parser.core.text import format_listing_description

    def _sanitize(text: str) -> str:
        t = (text or "").strip()
        t = GREETING_TITLE_RE.sub("", t, count=1).strip()
        t = re.sub(r"https?://t\.me/\S+", "", t, flags=re.I)
        t = re.sub(
            r"(?i)\b(?:підпишіть?ся|подпишитесь|subscribe)\b[^\n]*",
            "",
            t,
        )
        t = re.sub(r"\n{3,}", "\n\n", t)
        return t.strip()

    ai = _sanitize(ai_desc)
    parser = _sanitize(parser_desc)
    raw = _sanitize(raw_text)

    raw_body = raw
    t = (title or "").strip()
    if t and raw_body.lower().startswith(t.lower()[:40].lower()):
        raw_body = raw_body[len(t):].lstrip(" .,\n")

    # Нормальний AI-опис (≥80) — не замінюємо на raw зі сміттям
    if ai and len(ai) >= 80:
        return format_listing_description(ai)

    candidates = [c for c in (ai, parser, raw_body, raw) if c]
    if not candidates:
        return format_listing_description(ai or parser or raw)

    baseline = max(len(raw_body), len(parser), 1)
    if ai and len(ai) >= max(120, int(baseline * 0.45)):
        return format_listing_description(ai)

    best = max(candidates, key=len)
    if best is raw or best is raw_body:
        if len(best) > 3500:
            best = best[:3500].rsplit("\n", 1)[0].strip() or best[:3500]
    return format_listing_description(best)


@dataclass
class AiEnrichmentResult:
    title: str
    description: str
    category: str
    subcategory: Optional[str]
    price: Optional[str]
    currency: Optional[str]
    is_free: bool
    location: str
    condition: Optional[str]
    applied: bool = True
    summary: str = ""


def is_ai_enrich_enabled() -> bool:
    if not OPENAI_API_KEY:
        return False
    from parser.config.tuning import PARSER_AI_ENABLED

    return PARSER_AI_ENABLED


def _normalize_price_fields(
    price_raw: Any,
    currency_raw: Any,
    is_free_raw: Any,
    text_hint: str,
    *,
    category: str | None = None,
) -> tuple[Optional[str], Optional[str], bool]:
    """
    Free — лише при явних маркерах без ціни («віддам диван»).
    «Отдам … за 200€» → 200, не Free.
    Без числової ціни — «Договорная».
    """
    from parser.core.patterns import PRICE_RE, is_clear_free_giveaway
    from parser.core.text import detect_currency_from_text

    price_s = str(price_raw or "").strip()
    currency = (str(currency_raw or "").strip().upper() or None)
    if currency not in ("EUR", "USD", "UAH"):
        currency = None

    def _from_numeric(raw: str, cur: str | None) -> tuple[Optional[str], Optional[str], bool] | None:
        cleaned = raw.replace(" ", "").replace(",", ".")
        if cleaned.lower() in NEGOTIABLE_PRICES or cleaned.lower() in ("free", "0"):
            return None
        m = re.search(r"(\d+(?:[.,]\d+)?)", cleaned)
        if not m:
            return None
        num = m.group(1).replace(",", ".")
        try:
            if float(num) <= 0:
                return None
        except ValueError:
            return None
        # Текст з «грн» перебиває дефолт EUR від AI
        resolved = detect_currency_from_text(
            text_hint or "",
            price_hint=num,
            fallback=cur or "EUR",
        )
        return num, resolved or cur or "EUR", False

    # 1) Числова ціна від AI — ніколи не Free
    if price_s and price_s.lower() not in NEGOTIABLE_PRICES and "free" not in price_s.lower():
        got = _from_numeric(price_s, currency)
        if got:
            return got

    # 2) Ціна з тексту («за 200€» / «950 грн») — важливіше за слово «отдам»
    pm = PRICE_RE.search(text_hint or "")
    if pm:
        raw = (pm.group(1) or pm.group(2) or pm.group(3) or "").strip()
        if raw:
            got = _from_numeric(raw, currency)
            if got:
                return got

    # 3) Справжня безкоштовна віддача (без ціни)
    if is_clear_free_giveaway(text_hint or "") or (
        bool(is_free_raw) and is_clear_free_giveaway(text_hint or "")
    ):
        return "Free", None, True

    if not price_s or price_s.lower() in NEGOTIABLE_PRICES or price_s.lower() in ("free", "0"):
        return "Договорная", None, False

    return "Договорная", None, False


def _validate_location(
    location: str,
    channel_city: str,
    text: str,
    *,
    source_channel: str | None = None,
) -> str:
    from parser.core.location import resolve_parsed_location

    return resolve_parsed_location(
        channel_city=channel_city,
        source_channel=source_channel,
        suggested=location,
        text=text,
    )


def _validate_condition(condition: Any, category: str) -> Optional[str]:
    cat = (category or "").strip().lower()
    if cat == "services_work":
        return "new"
    if cat in ("realestate", "free"):
        return None
    c = str(condition or "").strip().lower()
    if c in ("new", "used"):
        return c
    return "used"


def _build_prompt(item: dict) -> str:
    from parser.core.location import is_local_source_city

    channel_city = item.get("source_city") or item.get("location") or ""
    raw_text = (item.get("raw_text") or "")[:4000]
    parser_cat = item.get("category") or ""
    parser_sub = item.get("subcategory") or ""
    local_channel = is_local_source_city(str(channel_city))

    if local_channel:
        location_rule = (
            f'7. location MUST be exactly "{channel_city}" '
            "(local flea-market channel). Do not change it based on post text."
        )
    else:
        location_rule = (
            "7. location — city of sale/service FROM THE TEXT "
            '(e.g. "в Гамбурге", Berlin, Köln) as German canonical name '
            "(Hamburg, München, Köln, …). If no city in text → \"Germany\"."
        )

    scope = "LOCAL city channel" if local_channel else "Germany-wide channel"

    return f"""Enrich a Telegram flea-market listing for Trade Ground (Germany; RU/UK/DE audience).
Use ONLY the text below — no photos.

Listing text (raw_text):
{raw_text}

Parser hints (prefer keeping a CLEAN title/description if already good):
- title: {item.get("title") or ""}
- description: {item.get("description") or ""}
- category/sub: {parser_cat}/{parser_sub}
- price: {item.get("price") or ""} {item.get("currency") or ""}
- is_free: {bool(item.get("is_free"))}
- channel city: {channel_city} ({scope})
- condition: {item.get("condition") or ""}
- channel: {item.get("source_channel") or ""}

Marketplace category ids only (category / subcategory):
{marketplace_taxonomy_for_ai()}

Canonical cities: {", ".join(GERMAN_CITIES[:40])}, …

Rules:
1. title — SAME language as raw_text (UK/RU/DE — never translate), 4–80 chars.
   Item/service essence: brand, model, service type.
   ALWAYS rebuild broken/translit stubs into a clean brand+model title.
   Rebuild stubs («авто», «товар», «машина», «Акційний товар», greetings).
   FORBIDDEN in title: price (€/EUR), city, PLZ, “продам/продаю/отдам”, emoji, hashtags.
   Examples:
   ✓ "Nissan Pulsar 1.5 Diesel", "iPhone 13 Pro 256GB", "Тату-мастер", "Прибирання квартир"
   ✗ "17про макс на 512гб как новый г" → ✓ "iPhone 17 Pro Max 512GB"
   ✗ "Половину своего гардероба за" → ✓ "Одежда из гардероба"
2. description — SAME language as raw_text (do NOT translate UK↔RU). Keep all important info
   from raw_text: specs, terms, prices, details. 2–8 sentences; 800–2000 chars ok for long posts.
   Do not start by repeating the title. No channel promo / subscribe spam. No invented facts.
3. category/subcategory — from FULL raw_text only. Use taxonomy ids only; subcategory required.
   Examples:
   - Car (Nissan/BMW/…) → auto + cars (NOT tires_wheels)
   - Tires/rims → auto + tires_wheels
   - New Balance / Nike / sneakers → fashion + men_shoes|women_shoes (NOT home)
   - iPhone / Samsung → electronics + smartphones (NOT home)
   - sofa / шкаф / комод / wardrobe furniture → furniture
   - «половину гардероба», одежда/куртки из гардероба → fashion (NOT furniture)
   - nails / tattoo / epilation SERVICE → services_work + beauty_health
   - selling cream / serum / BB cream / makeup / perfume → beauty_wellness + cosmetics
     (GOODS; NEVER services_work — brand names like «Balea Beauty» are still products)
   - NEVER invent transport/vehicles/car; NEVER vacancies/looking_for_work for goods
   Parser category hints may be wrong — do not copy them.
4. price — numeric string ("25" or "25.50"); goods with no price → null; services with no price → null.
   «Отдам … за 200€» → price="200", is_free=false (NOT free).
5. is_free — true ONLY if clearly free with NO price (бесплатно/даром/«віддам диван»).
   «отдам/віддам за N€» is a SALE → is_free=false. Services without price → is_free=false.
6. currency — UAH if text has грн/UAH next to the price; USD if $; else EUR.
   NEVER return EUR when the post says «950 грн» / «грн» for that price.
{location_rule}
8. condition — "new" or "used" for goods; for services_work ALWAYS "new".

JSON only:
{{
  "title": "string",
  "description": "string",
  "category": "string",
  "subcategory": "string or null",
  "price": "string or null",
  "currency": "EUR|USD|UAH|null",
  "is_free": false,
  "location": "string",
  "condition": "new|used|null",
  "changes_summary": "short note in Russian"
}}"""


_ENRICH_SYSTEM_PROMPT = (
    "You enrich Trade Ground marketplace listings for auto-publish quality. "
    "Title and description MUST stay in the original post language "
    "(Ukrainian→Ukrainian, Russian→Russian — never translate). "
    "Title: brand/model/service essence — never stubs («авто», «товар»), "
    "never price/city/greeting. "
    "Description: complete factual text from the post, no invention, do not only repeat title. "
    "Category: ONLY allowed marketplace ids "
    "(cars→auto/cars; phones→electronics/smartphones; "
    "tattoo/nails SERVICE→services_work/beauty_health; "
    "cream/serum/makeup sale→beauty_wellness/cosmetics). Never invent transport/vehicles. "
    "JSON only."
)


async def enrich_parsed_item_with_ai(item: dict) -> Optional[AiEnrichmentResult]:
    """
    Окремий enrich-виклик. Не використовувати на approve —
    збагачення робить лише ai_screen_parsed_listing (один AI за пост).
    Залишено для ручних/тестів.
    """
    if not is_ai_enrich_enabled():
        return None

    try:
        from openai import AsyncOpenAI
    except ImportError:
        logger.error("openai не встановлено. pip install openai")
        return None

    client = AsyncOpenAI(api_key=OPENAI_API_KEY)
    try:
        response = await client.chat.completions.create(
            model=OPENAI_MODEL,
            messages=[
                {"role": "system", "content": _ENRICH_SYSTEM_PROMPT},
                {"role": "user", "content": _build_prompt(item)},
            ],
            response_format={"type": "json_object"},
            temperature=0.15,
            max_tokens=2500,
            timeout=90,
        )
    except Exception as e:
        logger.error("OpenAI enrich failed: %s", e, exc_info=True)
        return None

    raw = (response.choices[0].message.content or "").strip()
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        logger.error("OpenAI enrich: invalid JSON: %s", raw[:500])
        return None

    raw_text = str(item.get("raw_text") or "")
    title = clean_title(str(data.get("title") or ""), raw_text)
    if not title or len(title) < 4:
        title = clean_title(str(item.get("title") or ""), raw_text)
    if not title or len(title) < 4:
        title = clean_title(raw_text.split("\n", 1)[0] if raw_text else "", raw_text)

    description = _prefer_full_description(
        str(data.get("description") or ""),
        str(item.get("description") or ""),
        raw_text,
        title,
    )
    from parser.core.text import format_listing_description

    description = format_listing_description(description)

    resolve_item = {
        **item,
        "title": title,
        "description": description,
        "raw_text": raw_text,
    }
    category, subcategory = resolve_marketplace_category(
        str(data.get("category") or ""),
        data.get("subcategory"),
        resolve_item,
    )
    logger.info(
        "AI enrich cat: ai=%s/%s → marketplace=%s/%s (parser was %s/%s)",
        data.get("category"),
        data.get("subcategory"),
        category,
        subcategory,
        item.get("category"),
        item.get("subcategory"),
    )

    channel_city = item.get("source_city") or item.get("location") or "Germany"
    location = _validate_location(
        str(data.get("location") or ""),
        channel_city,
        f"{title}\n{description}\n{raw_text}",
        source_channel=str(item.get("source_channel") or "") or None,
    )
    price, currency, is_free = _normalize_price_fields(
        data.get("price"),
        data.get("currency"),
        data.get("is_free"),
        f"{description}\n{raw_text}",
        category=category,
    )
    condition = _validate_condition(data.get("condition"), category)
    summary = str(data.get("changes_summary") or "").strip()

    return AiEnrichmentResult(
        title=title,
        description=description or str(item.get("description") or ""),
        category=category,
        subcategory=subcategory,
        price=price,
        currency=currency,
        is_free=is_free,
        location=location,
        condition=condition,
        applied=True,
        summary=summary,
    )


def merge_enrichment_into_item(item: dict, enriched: AiEnrichmentResult) -> dict:
    """Повертає копію item з полями після AI; кращий title з парсера не затираємо."""
    from parser.core.location import resolve_parsed_location
    from parser.core.patterns import PRICE_RE
    from parser.marketplace_categories import clean_title
    from parser.core.text import format_listing_description

    raw = str(item.get("raw_text") or "")

    def _title_score(title: str) -> int:
        # Той самий скорер, що й у screen — інакше AI title з брендом програє «17про макс»
        from parser.ai.screen import _title_quality_score

        return _title_quality_score(title, raw)

    out = dict(item)
    old_title = str(item.get("title") or "")
    new_title = clean_title(enriched.title or "", raw)
    old_clean = clean_title(old_title, raw)
    old_title_rawish = bool(
        re.search(r"(?i)^(продам|продаю|продаётся|продается|отдам|віддам|🚨)", old_clean)
        or PRICE_RE.search(old_clean)
        or re.search(r"(?i)\d+\s*про\b|про\s*макс", old_clean)
        or re.search(r"(?i)^половин\w*\s+(?:сво\w+\s+)?гардероб", old_clean)
    )
    if old_title_rawish and new_title and not re.search(
        r"(?i)^(продам|продаю|продаётся|продается|отдам|віддам)\b", new_title
    ):
        out["title"] = new_title
    elif _title_score(old_clean) > _title_score(new_title):
        out["title"] = old_clean
    else:
        out["title"] = new_title or old_clean

    old_desc = format_listing_description(str(item.get("description") or ""))
    new_desc = format_listing_description(enriched.description or "")
    from parser.core.quality import _description_looks_unprocessed

    desc_is_raw = _description_looks_unprocessed(old_desc, raw)
    # Не замінюємо нормальний опис на коротший/гірший — але сирий пост завжди замінюємо AI
    if desc_is_raw and new_desc:
        out["description"] = new_desc
    elif old_desc and len(old_desc) >= 40 and (
        not new_desc or len(new_desc) < 40 or len(new_desc) < len(old_desc) * 0.5
    ):
        out["description"] = old_desc
    else:
        out["description"] = new_desc or old_desc

    old_cat = str(item.get("category") or "").strip().lower()
    new_cat = str(enriched.category or "").strip().lower()
    old_sub = str(item.get("subcategory") or "").strip().lower()
    new_sub = str(enriched.subcategory or "").strip().lower()
    # Не затираємо конкретну категорію слабким home/other від AI
    weak_new = new_cat in ("", "home", "other") or new_sub in ("", "other")
    specific_old = old_cat and old_cat not in ("home", "other") and old_sub not in ("", "other")
    if specific_old and weak_new:
        out["category"] = item.get("category")
        out["subcategory"] = item.get("subcategory")
    else:
        out["category"] = enriched.category
        out["subcategory"] = enriched.subcategory

    out["price"] = enriched.price
    out["currency"] = enriched.currency
    out["is_free"] = enriched.is_free
    out["location"] = resolve_parsed_location(
        channel_city=str(item.get("source_city") or ""),
        source_channel=str(item.get("source_channel") or "") or None,
        suggested=enriched.location,
        text=f"{out['title']}\n{out['description']}\n{raw}",
    )
    # Послуги завжди new — не беремо «б/у» з AI
    if (out.get("category") or "").strip().lower() == "services_work":
        out["condition"] = "new"
    else:
        out["condition"] = enriched.condition
    return out
