"""Форматування: URL, опис, хештеги, оновлення повідомлень модерації."""

from __future__ import annotations

import html
import logging
import re
from typing import Optional

from aiogram import Bot
from aiogram.exceptions import TelegramBadRequest
from aiogram.types import Message

from parser.category_keywords import get_category_label, get_subcategory_label
from parser.config.settings import BOT_USERNAME, WEBAPP_URL, WEB_SITE_URL
from parser.core.telegram_meta import (
    extract_username_from_text,
    message_link,
    normalize_channel_key,
    parsed_item_message_link,
)
from parser.core.text import detect_lang
from parser.moderation.aggregator_sellers import clear_aggregator_username, is_aggregator_username

logger = logging.getLogger(__name__)

_AUTHOR_LINE_RE = re.compile(
    r"(?m)^\s*👤\s*(?:Автор|Author):\s*@([a-zA-Z][a-zA-Z0-9_]{3,31})\s*$",
    re.IGNORECASE,
)


def _source_channel_url(item: dict) -> str:
    """Посилання на канал/групу-джерело (без message_id), якщо можливо."""
    source = (item.get("source_channel") or "").strip()
    if not source:
        return ""
    clean = normalize_channel_key(source)
    lower = clean.lower()
    if lower.startswith("t.me/+") or lower.startswith("t.me/joinchat/"):
        return f"https://{clean}"
    if lower.startswith("t.me/"):
        return f"https://{clean.split('/', 1)[0]}/{clean.split('/', 1)[1].split('/')[0]}"
    name = clean.lstrip("@").split("/")[0]
    if not name or name.isdigit() or name.startswith("-"):
        return ""
    return f"https://t.me/{name}"


# ── URLs ──────────────────────────────────────

def listing_url(listing_id: int, lang: str = "uk") -> str:
    """Публічна веб-сторінка оголошення (web.tradegrnd.com), не Mini App."""
    _ = lang  # SEO path is language-agnostic on the public site
    base = (WEB_SITE_URL or WEBAPP_URL).rstrip("/")
    return f"{base}/listing/{int(listing_id)}"


def listing_miniapp_url(listing_id: int) -> str:
    """Deep-link у Mini App: t.me/Bot/app?startapp=listing_X (cold-open)."""
    if BOT_USERNAME:
        bot = BOT_USERNAME.lstrip("@")
        # /app?startapp=… — коректний cold-open; ?startapp= без /app часто не відкриває WebApp.
        return f"https://t.me/{bot}/app?startapp=listing_{listing_id}"
    return listing_url(listing_id)


def miniapp_home_url() -> str:
    """Cold-open Mini App: t.me/Bot/app."""
    if BOT_USERNAME:
        return f"https://t.me/{BOT_USERNAME.lstrip('@')}/app"
    return ""


def business_cabinet_miniapp_url() -> str:
    """Deep-link у власний кабінет: t.me/Bot/app?startapp=business."""
    if BOT_USERNAME:
        return f"https://t.me/{BOT_USERNAME.lstrip('@')}/app?startapp=business"
    return miniapp_home_url()


def listing_bot_url(listing_id: int) -> str:
    """Deep-link у чат бота (/start listing_X) — картка оголошення в боті."""
    if not BOT_USERNAME:
        return ""
    return f"https://t.me/{BOT_USERNAME.lstrip('@')}?start=listing_{listing_id}"


def author_notify_outbound_url(
    listing_id: int,
    link_type: str,
    *,
    lang: str = "ru",
    channel_url: str | None = None,
) -> str:
    """Посилання через веб-редирект з фіксацією кліку (DM авторам)."""
    base = WEBAPP_URL.rstrip("/")
    q = f"listingId={int(listing_id)}&linkType={link_type}&lang={lang}"
    if link_type == "channel" and channel_url:
        from urllib.parse import quote

        q += f"&channelUrl={quote(channel_url.strip(), safe='')}"
    return f"{base}/api/analytics/outbound?{q}"


def author_notify_listing_preview_url(listing_id: int, *, lang: str = "ru") -> str:
    """
    Веб-сторінка оголошення для картки-превʼю в Telegram (OG-теги).
    Окремо від кнопок t.me — інакше превʼю буде бот, а не оголошення.
    """
    return f"{listing_url(listing_id, lang=lang)}?ref=author_dm_preview"


def format_author_notify_open_links_html(
    listing_id: int,
    *,
    lang: str = "ru",
    channel_url: str | None = None,
    include_channel: bool = False,
) -> str:
    """
    Клікабельні посилання для DM авторам.
    Порядок: Marketplace → бот → канал (для послуг).
    Підписи через i18n (lang), без змішування мов.
    """
    try:
        from utils.translations import t_lang
    except Exception:
        t_lang = None  # type: ignore

    def _label(key: str, fallback: str) -> str:
        if t_lang is None:
            return fallback
        value = t_lang(lang, key)
        return fallback if value == key else value

    lines: list[str] = []
    # Сайт, не t.me?startapp: інакше Telegram малює картку «Веб-приложение» замість TradeGround.
    site = html.escape(author_notify_listing_preview_url(listing_id, lang=lang), quote=True)
    lines.append(
        f'<a href="{site}">{html.escape(_label("open_links.marketplace", "📱 Открыть в Marketplace"))}</a>'
    )

    bot = listing_bot_url(listing_id)
    if bot:
        bot_esc = html.escape(bot, quote=True)
        lines.append(
            f'<a href="{bot_esc}">{html.escape(_label("open_links.bot", "🤖 Открыть через бота"))}</a>'
        )

    if include_channel and channel_url:
        ch_target = channel_url.strip()
        if ch_target.startswith("http"):
            ch = html.escape(ch_target, quote=True)
            lines.append(
                f'<a href="{ch}">{html.escape(_label("open_links.channel", "📢 Открыть в канале"))}</a>'
            )
    return "\n".join(lines)


def business_profile_signup_url(*, listing_id: int, lang: str = "ru") -> str:
    """Deep-link у Mini App (Business onboarding). listing_id лишається для outbound-аналітики за потреби."""
    if BOT_USERNAME:
        bot = BOT_USERNAME.lstrip("@")
        return f"https://t.me/{bot}/app?startapp=business"
    return author_notify_outbound_url(listing_id, "business_profile", lang=lang)


def create_listing_signup_url(*, listing_id: int = 0, lang: str = "ru") -> str:
    """Deep-link у Mini App: створення оголошення (fallback — веб-сайт)."""
    if BOT_USERNAME:
        bot = BOT_USERNAME.lstrip("@")
        return f"https://t.me/{bot}/app?startapp=create"
    if listing_id:
        return author_notify_outbound_url(listing_id, "create_listing", lang=lang)
    base = (WEB_SITE_URL or WEBAPP_URL).rstrip("/")
    return f"{base}/sell"


def format_listing_open_links_html(listing_id: int, *, lang: str = "uk") -> str:
    """
    HTML-рядки з посиланнями на оголошення після публікації:
    сайт + міні-додаток + бот.
    """
    is_uk = (lang or "uk").lower().startswith("uk")
    mini_label = "міні-додаток" if is_uk else "мини-приложение"
    bot_label = "відкрити в боті" if is_uk else "открыть в боте"
    web_label = "на сайті" if is_uk else "на сайте"

    lines: list[str] = []
    web = html.escape(listing_url(listing_id, lang=lang), quote=True)
    lines.append(f'🌐 <a href="{web}">{web_label}</a>')
    if BOT_USERNAME:
        mini = html.escape(listing_miniapp_url(listing_id), quote=True)
        lines.append(f'📱 <a href="{mini}">{mini_label}</a>')
        bot = listing_bot_url(listing_id)
        if bot:
            bot_esc = html.escape(bot, quote=True)
            lines.append(f'🤖 <a href="{bot_esc}">{bot_label}</a>')
    return "\n".join(lines)


# ── Group message edit ────────────────────────

def _message_has_caption(message: Message | None) -> bool:
    if message is None:
        return False
    return bool(message.photo or message.video or message.document or message.animation)


async def edit_group_message(
    bot: Bot,
    group_id: int,
    message_id: int,
    status_text: str,
    parse_mode: Optional[str] = None,
    *,
    message: Message | None = None,
    reply_markup=None,
    clear_markup: bool = True,
):
    """Редагує повідомлення модерації (текст або caption). За замовчуванням прибирає кнопки."""
    markup = None if clear_markup else reply_markup
    base_kwargs = {
        "chat_id": group_id,
        "message_id": message_id,
        "reply_markup": markup,
    }

    if clear_markup or reply_markup is not None:
        try:
            await bot.edit_message_reply_markup(**base_kwargs)
        except TelegramBadRequest:
            pass
        except Exception as e:
            logger.debug("edit_message_reply_markup: %s", e)

    use_caption = _message_has_caption(message)
    content = status_text[:1024] if use_caption else status_text[:4096]

    edit_kwargs = dict(base_kwargs)
    if parse_mode:
        edit_kwargs["parse_mode"] = parse_mode

    async def _edit_as_caption() -> None:
        await bot.edit_message_caption(caption=content, **edit_kwargs)

    async def _edit_as_text() -> None:
        await bot.edit_message_text(text=content, **edit_kwargs)

    try:
        if use_caption:
            await _edit_as_caption()
        else:
            await _edit_as_text()
    except TelegramBadRequest as e:
        err = str(e).lower()
        if "message is not modified" in err:
            return
        try:
            if use_caption:
                await _edit_as_text()
            else:
                await _edit_as_caption()
        except TelegramBadRequest as e2:
            if "message is not modified" not in str(e2).lower():
                logger.warning("Не вдалося оновити повідомлення групи: %s", e2)
        except Exception as e2:
            logger.warning("Не вдалося оновити повідомлення групи: %s", e2)
    except Exception as e:
        logger.warning("Не вдалося оновити повідомлення групи: %s", e)


# ── Description ───────────────────────────────

_ORIGINAL_POST_LABEL_RE = re.compile(
    r"(?:Оригінальне оголошення|Оригинальное объявление|Original(?:\s+(?:post|listing|ad))?)",
    re.IGNORECASE,
)

_ORIGINAL_POST_BLOCK_RE = re.compile(
    r"(?:^|\n)\s*(?:[•\*\-\u2022]|🔗)?\s*"
    r"(?:Оригінальне оголошення|Оригинальное объявление|Original(?:\s+(?:post|listing|ad))?)"
    r"\s*:?\s*"
    r"(?:\n\s*)?"
    r"(?:https?://(?:t\.me|telegram\.me)/[^\s\n]+(?:\s*\n\s*\d+)?|"
    r"https?://(?:t\.me|telegram\.me)/\S+)",
    re.IGNORECASE,
)

_SPLIT_TME_LINK_RE = re.compile(
    r"(?:^|\n)\s*https?://(?:t\.me|telegram\.me)/[^\s/\n]+/\s*\n\s*\d+\s*",
    re.IGNORECASE,
)


def strip_original_post_link_block(text: str) -> str:
    """Прибирає «Оригинальное объявление» + голий t.me URL з тексту."""
    if not text:
        return ""
    cleaned = _ORIGINAL_POST_BLOCK_RE.sub("", text)
    cleaned = _SPLIT_TME_LINK_RE.sub("\n", cleaned)
    cleaned = re.sub(
        r"(?:^|\n)\s*[•\*\-\u2022]?\s*"
        + _ORIGINAL_POST_LABEL_RE.pattern
        + r"\s*:?\s*$",
        "",
        cleaned,
        flags=re.IGNORECASE | re.MULTILINE,
    )
    return re.sub(r"\n{3,}", "\n\n", cleaned).strip()


def _source_channel_slug(item: dict) -> str:
    source = (item.get("source_channel") or "").strip()
    if not source:
        return ""
    clean = normalize_channel_key(source)
    if clean.lower().startswith("t.me/"):
        return clean.rsplit("/", 1)[-1].lower()
    return clean.lstrip("@").split("/")[0].lower()


def _author_from_description_text(text: str) -> str:
    if not text:
        return ""
    match = _AUTHOR_LINE_RE.search(text)
    if not match:
        return ""
    return clear_aggregator_username(match.group(1))


def resolved_author_username(item: dict) -> str:
    """@username автора з item або з тексту поста (не @ каналу-джерела / агрегатора)."""
    channel_slug = _source_channel_slug(item)
    blob = "\n".join(
        str(item.get(key) or "")
        for key in ("raw_text", "description", "marketplace_description")
    )

    author_username = clear_aggregator_username(item.get("author_username"))
    if author_username and channel_slug and author_username.lower() == channel_slug:
        author_username = ""

    if not author_username:
        author_username = _author_from_description_text(blob)

    if not author_username:
        author_username = clear_aggregator_username(
            extract_username_from_text(
                blob,
                str(item.get("source_channel") or ""),
            )
        )
    if author_username and channel_slug and author_username.lower() == channel_slug:
        return ""
    if author_username and is_aggregator_username(author_username):
        return ""
    return author_username


def resolve_marketplace_post_link(item: dict) -> str:
    """URL оригінального поста або канал-джерело."""
    link = (item.get("msg_link") or "").strip()
    if link:
        return link
    link = parsed_item_message_link(item) or ""
    if link:
        return link
    mid = item.get("message_id")
    source = (item.get("source_channel") or "").strip()
    if source and mid is not None:
        try:
            return message_link(source, int(mid))
        except (TypeError, ValueError):
            pass
    return _source_channel_url(item)


def marketplace_author_source_footer(item: dict) -> str:
    """Рядок @автора або 🔗 посилання для кінця опису Listing."""
    lang = detect_lang(
        f"{item.get('title') or ''}\n{item.get('description') or ''}"
    )
    author_username = resolved_author_username(item)
    if author_username:
        return f"👤 Автор: @{author_username}"
    msg_link = resolve_marketplace_post_link(item)
    if not msg_link:
        return ""
    label = (
        "Оригінальне оголошення"
        if lang == "uk"
        else "Оригинальное объявление"
    )
    return f"🔗 {label}: {msg_link}"


def marketplace_description_body_without_footer(text: str) -> str:
    """Текст опису без службових рядків парсера (автор / оригінал)."""
    t = (text or "").strip()
    if not t:
        return ""
    t = re.sub(
        r"(?m)^\s*👤\s*(?:Автор|Author):\s*@[\w\d_]+\s*$",
        "",
        t,
        flags=re.IGNORECASE,
    )
    t = re.sub(
        r"(?m)^\s*🔗\s*(?:Оригінальне оголошення|Оригинальное объявление|Original(?:\s+(?:post|listing|ad))?)\s*:?\s*https?://\S+\s*$",
        "",
        t,
        flags=re.IGNORECASE,
    )
    return re.sub(r"\n{3,}", "\n\n", t).strip()


def is_effectively_empty_marketplace_description(
    description: str | None,
    title: str | None = None,
    *,
    min_body_len: int = 12,
) -> bool:
    body = marketplace_description_body_without_footer(description or "")
    if not body:
        return True
    t = (title or "").strip()
    if t and body.lower() == t.lower():
        return True
    return len(body) < min_body_len


def build_final_marketplace_description(item: dict) -> str:
    """
    Опис для Listing — ніколи не порожній: текст поста, заголовок, посилання/автор.
    """
    ctx = dict(item)
    desc = ensure_marketplace_description_has_source(
        build_marketplace_description(ctx),
        ctx,
    ).strip()
    if not is_effectively_empty_marketplace_description(desc, ctx.get("title")):
        return desc

    from parser.core.text import format_listing_description, strip_listing_body_metadata

    raw = (ctx.get("raw_text") or "").strip()
    title = (ctx.get("title") or "").strip()
    chunks: list[str] = []
    if raw:
        snippet = format_listing_description(strip_listing_body_metadata(raw))
        if snippet and (not title or snippet.lower() != title.lower()):
            chunks.append(snippet)
        elif snippet:
            chunks.append(snippet)
    if title and not chunks:
        chunks.append(title)
    if not chunks:
        chunks.append("Подробности — в оригинальном объявлении в Telegram.")

    merged = "\n\n".join(chunks)
    final = ensure_marketplace_description_has_source(merged, ctx).strip()
    if is_effectively_empty_marketplace_description(final, title):
        footer = marketplace_author_source_footer(ctx)
        final = footer or merged or title or chunks[0]
    return final.strip()


def ensure_marketplace_description_has_source(description: str, item: dict) -> str:
    """Гарантує @автора або 🔗 посилання в описі (на approve), без дубля в тілі."""
    from parser.core.text import strip_listing_body_metadata

    footer = marketplace_author_source_footer(item)
    if not footer:
        return strip_listing_body_metadata((description or "").strip())
    body = strip_listing_body_metadata((description or "").strip())
    body = strip_original_post_link_block(body)
    if not body:
        return footer
    return f"{body}\n\n{footer}"


def build_marketplace_description(item: dict) -> str:
    """
    Опис для Listing на маркетплейсі (без дубля title — title окреме поле).
    - @username автора, якщо відомий
    - інакше посилання на оригінальний post / канал-джерело
    """
    from parser.core.text import format_listing_description, polish_listing_description, strip_listing_body_metadata

    title = str(item.get("title") or "").strip()
    raw_text = str(item.get("raw_text") or "")
    price = str(item.get("price") or "") if item.get("price") else None

    base = polish_listing_description(
        str(item.get("description") or ""),
        raw_text=raw_text,
        title=title,
        price=price,
    )
    if not base:
        base = polish_listing_description(
            raw_text,
            raw_text=raw_text,
            title=title,
            price=price,
        )
    base = strip_original_post_link_block(base)
    if title and base.lower().startswith(title.lower()):
        remainder = base[len(title) :].lstrip(" .,\n:—-")
        if remainder:
            base = remainder
    if not base.strip():
        snippet = strip_listing_body_metadata(raw_text)
        if snippet:
            base = format_listing_description(snippet)
    if not base.strip() and title:
        base = title
    footer = marketplace_author_source_footer(item)
    parts = [base, footer]
    return "\n\n".join(p for p in parts if p)


def parsed_item_for_outreach(source: dict, listing_item: dict | None = None) -> dict:
    """Контекст для DM / outreach: enriched title + source identity."""
    out = dict(source)
    if listing_item:
        for key in ("title", "category", "subcategory"):
            val = listing_item.get(key)
            if val:
                out[key] = val
    return out


def preserve_parsed_source_fields(enriched: dict, source: dict) -> dict:
    """Після AI enrich не губимо source_channel / message_id / автора."""
    out = dict(enriched)
    for key in (
        "id",
        "source_channel",
        "source_city",
        "message_id",
        "media_group_id",
        "author_username",
        "author_id",
        "raw_text",
        "msg_link",
        "parser_type",
        "images_json",
        "content_hash",
        "dedup_key",
    ):
        if key in source and source.get(key) is not None:
            out[key] = source[key]
    return out


def format_original_post_link_html(item: dict, lang: str | None = None) -> str:
    """Посилання на оригінал — лише якщо немає @username автора."""
    if resolved_author_username(item):
        return ""
    msg_link = parsed_item_message_link(item)
    if not msg_link:
        return ""
    if not lang:
        lang = detect_lang(
            f"{item.get('title') or ''}\n{item.get('description') or ''}"
        )
    label = "Оригінальне \u043eголошення" if lang == "uk" else "Оригинальное объявление"
    safe_url = html.escape(msg_link, quote=True)
    safe_label = html.escape(label)
    return f'🔗 <a href="{safe_url}">{safe_label}</a>'


# ── Hashtags ─────────────────────────────────

_HASHTAG_SEP_RE = re.compile(r"[\s›/\\\-]+")
_NON_HASHTAG_RE = re.compile(r"[^\w]", flags=re.UNICODE)


def _sanitize_hashtag_token(text: str) -> str:
    """Telegram hashtag: літери, цифри, підкреслення."""
    text = (text or "").strip()
    if not text:
        return ""
    text = (
        text.replace("ü", "u")
        .replace("ö", "o")
        .replace("ä", "a")
        .replace("ß", "ss")
        .replace("'", "")
        .replace("'", "")
        .replace("'", "")
    )
    text = _HASHTAG_SEP_RE.sub("_", text)
    text = _NON_HASHTAG_RE.sub("", text)
    text = re.sub(r"_+", "_", text).strip("_")
    return text


def _location_hashtag_token(location: str) -> str:
    loc = (location or "").strip()
    if not loc:
        return ""
    from parser.moderation.services_publish import is_germany_wide_location

    if is_germany_wide_location(loc):
        return "Germany"
    return _sanitize_hashtag_token(loc)


def build_channel_hashtags(
    category: str,
    subcategory: str | None,
    location: str,
) -> str:
    """
    #Послуги #Краса #Germany — без › та сирих id підкатегорій.
    """
    tokens: list[str] = []

    cat_label = get_category_label(category, None)
    cat_token = _sanitize_hashtag_token(cat_label)
    if cat_token:
        tokens.append(cat_token)

    if subcategory:
        sub_label = get_subcategory_label(category, subcategory)
        sub_raw = sub_label.split()[0] if " " in sub_label else sub_label
        sub_token = _sanitize_hashtag_token(sub_raw)
        if sub_token and sub_token.lower() != (cat_token or "").lower():
            tokens.append(sub_token)

    loc_token = _location_hashtag_token(location)
    if loc_token and loc_token.lower() not in {t.lower() for t in tokens}:
        tokens.append(loc_token)

    seen: set[str] = set()
    out: list[str] = []
    for token in tokens:
        key = token.lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(f"#{token}")
    return " ".join(out)


# ── Telegram HTML caption ─────────────────────

_TELEGRAM_HTML_TAG_RE = re.compile(
    r"<(/?)(b|strong|i|em|u|ins|s|strike|del|code|pre|a|blockquote|span|tg-spoiler)"
    r"(\s[^>]*)?>",
    re.IGNORECASE,
)


def _telegram_html_open_tags(text: str) -> list[str]:
    stack: list[str] = []
    for m in _TELEGRAM_HTML_TAG_RE.finditer(text):
        closing, tag = m.group(1), m.group(2).lower()
        if closing:
            if stack and stack[-1] == tag:
                stack.pop()
        else:
            stack.append(tag)
    return stack


def truncate_plain_text(text: str, max_len: int) -> str:
    if max_len <= 0:
        return ""
    if len(text) <= max_len:
        return text
    if max_len == 1:
        return "…"
    return text[: max_len - 1] + "…"


def truncate_telegram_html(text: str, max_len: int = 1024) -> str:
    """Обрізає HTML-підпис Telegram без «Unclosed start tag»."""
    text = text or ""
    if len(text) <= max_len:
        return text

    ellipsis = "…"
    limit = max_len - len(ellipsis)
    if limit <= 0:
        return ellipsis[:max_len]

    cut = text[:limit]
    cut = re.sub(r"<[^>\n]*$", "", cut)

    if "a" in _telegram_html_open_tags(cut):
        for marker in ("<a ", "<a>"):
            pos = cut.rfind(marker)
            if pos != -1:
                cut = cut[:pos].rstrip()
                break

    for tag in reversed(_telegram_html_open_tags(cut)):
        closing = f"</{tag}>"
        if len(cut) + len(closing) + len(ellipsis) <= max_len:
            cut += closing
        else:
            break

    return cut + ellipsis


def assemble_telegram_caption(
    *,
    title_html: str,
    description_html: str,
    footer_html: str,
    max_len: int = 1024,
) -> str:
    """
    Збирає caption: спочатку фіксований footer, опис обрізається під ліміт.
    description_html — уже безпечний HTML (escape + <a>).
    """
    title_html = title_html or ""
    footer_html = footer_html or ""
    sep = "\n\n"

    if description_html:
        fixed = f"{title_html}{sep}{sep}{footer_html}"
        budget = max_len - len(fixed)
        if budget <= 0:
            description_html = ""
        elif len(description_html) > budget:
            if "<a " in description_html or "<a>" in description_html:
                plain, _, link_part = description_html.partition("\n\n")
                link_reserve = len(sep) + len(link_part) if link_part else 0
                plain_budget = max(0, budget - link_reserve)
                plain = truncate_plain_text(plain, plain_budget)
                if plain and link_part and len(plain) + link_reserve <= budget:
                    description_html = f"{plain}{sep}{link_part}"
                elif plain:
                    description_html = plain
                elif link_part and len(link_part) <= budget:
                    description_html = link_part
                else:
                    description_html = truncate_telegram_html(description_html, budget)
            else:
                description_html = truncate_plain_text(description_html, budget)

    if description_html:
        body = f"{title_html}{sep}{description_html}{sep}{footer_html}"
    else:
        body = f"{title_html}{sep}{footer_html}"

    return truncate_telegram_html(body, max_len)
