"""Дедуплікація парсера проти активних оголошень маркетплейсу."""

from __future__ import annotations

import logging
import re
import unicodedata
from difflib import SequenceMatcher
from typing import Any, Optional

from database_functions.db_connection import adapt_sql
from parser.config.settings import PARSER_DEDUP_DAYS
from parser.storage.connection import get_connection
from parser.storage.listing_sql import (
    active_listings_context_sql,
    author_title_price_parsed_duplicate_sql,
    listing_same_price_title_candidates_sql,
    listing_title_price_duplicate_sql,
    location_filter_clause,
    parsed_same_price_title_candidates_sql,
    pending_or_published_dedup_sql,
    published_parsed_dedup_sql,
)
from parser.storage.parsed_items import fingerprint_title_desc

logger = logging.getLogger(__name__)

# Хвіст після спільного префікса: розмір/одиниці — не нова модель
# (не включаємо pro/max/plus — це різні товари: iPhone 13 vs 13 Pro)
_TITLE_SUFFIX_NOISE_RE = re.compile(
    r"(?i)^(?:\d+(?:[.,]\d+)?|[\"'″′]|gb|tb|mb|kg|см|cm|mm|мм|"
    r"oled|qled|led|hdr|uhd|fhd|hz|inch|zol|"
    r"eur|euro|б/?у|bu|new|neu|шт|pcs?)$"
)

_NEAR_TITLE_CANDIDATE_LIMIT = 120
_MIN_TITLE_LEN_WITH_PRICE = 12
_MIN_TITLE_LEN_NO_PRICE = 20


def _norm_token(s: str) -> str:
    s = (s or "").lower()
    s = re.sub(r"[^\w\s\u0400-\u04FF]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def normalize_listing_title(title: str) -> str:
    """
    Стабільна нормалізація заголовка для near-dup:
    тире/крапки/емодзі не ламають збіг (Samsung … — vs Samsung … - 49).
    """
    s = (title or "").lower()
    try:
        s = unicodedata.normalize("NFKD", s)
        s = "".join(c for c in s if not unicodedata.combining(c))
    except Exception:
        pass
    s = s.replace("…", " ").replace("...", " ")
    s = re.sub(r"[\U0001F300-\U0001FAFF\U00002600-\U000027BF]+", " ", s)
    s = re.sub(r"[\u2010-\u2015\u2212\-_/~\\|]+", " ", s)
    s = re.sub(r"[^\w\s\u0400-\u04FF]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def titles_are_near_duplicate(a: str, b: str) -> bool:
    """
    True якщо заголовки — той самий товар з дрібною різницею
    (обрізка UI, тире, «49» в кінці), а не різні моделі.
    """
    na = normalize_listing_title(a)
    nb = normalize_listing_title(b)
    if len(na) < _MIN_TITLE_LEN_WITH_PRICE or len(nb) < _MIN_TITLE_LEN_WITH_PRICE:
        return False
    if na == nb:
        return True

    shorter, longer = (na, nb) if len(na) <= len(nb) else (nb, na)
    if len(shorter) >= 16 and longer.startswith(shorter):
        rest = longer[len(shorter) :].strip()
        if not rest:
            return True
        rest_tokens = rest.split()
        if rest_tokens and all(_TITLE_SUFFIX_NOISE_RE.match(t) for t in rest_tokens):
            return True
        if len(shorter) / max(len(longer), 1) >= 0.88:
            return True

    ta, tb = set(na.split()), set(nb.split())
    if len(ta) >= 3 and len(tb) >= 3:
        inter = len(ta & tb)
        union = len(ta | tb)
        if union and inter / union >= 0.85 and inter >= 3:
            # «iphone 13» vs «iphone 13 pro max»: jaccard низький — ок
            return True

    if SequenceMatcher(None, na, nb).ratio() >= 0.92:
        return True
    return False


def title_price_soft_key(title: str, price: str | None, *, is_free: bool = False) -> str:
    """М'який ключ для cleanup-групування: core title + price."""
    tokens = normalize_listing_title(title).split()
    # Зрізаємо хвостові «49» / одиниці, щоб soft-key збігався з near-title
    while len(tokens) > 3 and _TITLE_SUFFIX_NOISE_RE.match(tokens[-1] or ""):
        tokens.pop()
    core = " ".join(tokens)[:48]
    if is_free:
        p = "free"
    else:
        p = re.sub(r"\s+", "", str(price or "").lower())[:40]
    if len(core) < 12:
        return ""
    return f"{core}|{p}"


def _row_dict(row: Any) -> dict[str, Any]:
    if isinstance(row, dict):
        return row
    if hasattr(row, "keys"):
        return {k: row[k] for k in row.keys()}
    return dict(row)


def _match_title(title: str) -> str:
    return re.sub(r"\s+", " ", (title or "").strip().lower())[:220]


def match_listing_price(price: str | None, is_free: bool = False) -> str:
    if is_free:
        return "free"
    return re.sub(r"\s+", "", str(price or "").lower())[:40]


def _match_price(price: str | None, is_free: bool) -> str:
    return match_listing_price(price, is_free)


def resolve_stable_dedup_key(
    item: dict | None,
    *,
    title: str = "",
    description: str = "",
    price: str | None = None,
    is_free: bool = False,
) -> str:
    """Збережений ключ з parsed_items; перерахунок лише якщо поля немає."""
    stored = ""
    if item:
        stored = str(item.get("dedup_key") or "").strip()
        if stored:
            return stored
        if price is None:
            price = None if item.get("price") is None else str(item.get("price") or "")
        if not title:
            title = str(item.get("title") or "")
        if not description:
            description = str(item.get("description") or "")
        if not is_free:
            is_free = bool(item.get("is_free"))
    return fingerprint_title_desc(
        title,
        description,
        price=None if price is None else str(price),
        is_free=bool(is_free),
    )


def _near_title_hit_among(
    title: str,
    candidates: list[dict[str, Any]],
    *,
    require_long_title: bool,
) -> bool:
    min_len = _MIN_TITLE_LEN_NO_PRICE if require_long_title else _MIN_TITLE_LEN_WITH_PRICE
    if len(normalize_listing_title(title)) < min_len:
        return False
    for row in candidates:
        other = str(row.get("title") or "")
        if titles_are_near_duplicate(title, other):
            return True
    return False


def active_listing_duplicate(
    dedup_key: Optional[str],
    title: str,
    description: str,
    *,
    price: str | None = None,
    is_free: bool = False,
    author_id: int | None = None,
    exclude_parsed_id: int = 0,
) -> bool:
    """
    Чи вже є те саме оголошення (крос-канал):
    - опублікований parsed_items.dedup_key;
    - раніше вставлений pending/approved з тим самим ключем;
    - активний Listing з тим самим title+price (exact);
    - near-title + та сама ціна (Samsung — vs - 49);
    - той самий author_id + title + price.
    """
    del description  # відбиток опису сидить у dedup_key
    window = f"-{PARSER_DEDUP_DAYS} days"
    conn = get_connection()
    cursor = conn.cursor()
    key = (dedup_key or "").strip()
    exclude_id = int(exclude_parsed_id or 0)

    if key:
        cursor.execute(published_parsed_dedup_sql(), (key, window))
        if cursor.fetchone():
            conn.close()
            logger.info("Marketplace dedup hit by parsed dedup_key")
            return True
        cursor.execute(pending_or_published_dedup_sql(), (key, exclude_id, window))
        if cursor.fetchone():
            conn.close()
            logger.info("Marketplace dedup hit by pending/earlier dedup_key")
            return True

    norm_title = _match_title(title)
    raw_title = (title or "").strip().lower()[:220]
    price_part = _match_price(price, is_free)

    try:
        author = int(author_id) if author_id is not None else 0
    except (TypeError, ValueError):
        author = 0

    if author > 0 and len(norm_title) >= 4 and price_part:
        cursor.execute(
            author_title_price_parsed_duplicate_sql(),
            (author, exclude_id, window, norm_title, raw_title, price_part, price_part),
        )
        if cursor.fetchone():
            conn.close()
            logger.info(
                "Marketplace dedup hit by author+title+price author=%s %r",
                author,
                norm_title[:50],
            )
            return True

    # Exact title+price на Listing (потрібна непорожня ціна)
    if len(norm_title) >= 4 and price_part:
        cursor.execute(
            listing_title_price_duplicate_sql(),
            (window, norm_title, raw_title, price_part, price_part),
        )
        if cursor.fetchone():
            conn.close()
            logger.info("Marketplace dedup hit by title+price %r", norm_title[:50])
            return True

    # Near-title: та сама ціна (або обидві без ціни) + схожий заголовок
    no_price = not price_part
    cursor.execute(
        listing_same_price_title_candidates_sql(),
        (window, price_part, price_part, price_part, _NEAR_TITLE_CANDIDATE_LIMIT),
    )
    listing_rows = [_row_dict(r) for r in cursor.fetchall()]
    if _near_title_hit_among(title, listing_rows, require_long_title=no_price):
        conn.close()
        logger.info(
            "Marketplace dedup hit by near-title+price %r",
            normalize_listing_title(title)[:50],
        )
        return True

    cursor.execute(
        adapt_sql(parsed_same_price_title_candidates_sql()),
        (
            exclude_id,
            window,
            price_part,
            price_part,
            price_part,
            _NEAR_TITLE_CANDIDATE_LIMIT,
        ),
    )
    parsed_rows = [_row_dict(r) for r in cursor.fetchall()]
    if _near_title_hit_among(title, parsed_rows, require_long_title=no_price):
        conn.close()
        logger.info(
            "Marketplace dedup hit by near-title pending/published %r",
            normalize_listing_title(title)[:50],
        )
        return True

    conn.close()
    return False


def recent_listings_for_ai_context(
    *,
    title: str = "",
    location: str = "",
    limit_active: int = 15,
    limit_pending: int = 12,
) -> dict:
    """Контекст для AI: активні listings + pending parsed_items."""
    conn = get_connection()
    cursor = conn.cursor()

    loc = (location or "").strip()
    loc_clause = ""
    params_active: list = [f"-{PARSER_DEDUP_DAYS} days"]
    if loc and loc.lower() not in ("germany", "deutschland"):
        loc_clause = location_filter_clause()
        params_active.append(f"%{loc}%")
    params_active.append(limit_active)

    cursor.execute(
        active_listings_context_sql(loc_clause),
        params_active,
    )
    active = [_row_dict(r) for r in cursor.fetchall()]

    title_token = _norm_token(title).split()[:3]
    like = f"%{title_token[0]}%" if title_token else "%"
    cursor.execute(
        adapt_sql(
            """
        SELECT title FROM parsed_items
        WHERE status = 'pending'
          AND datetime(created_at) >= datetime('now', '-7 days')
          AND title LIKE ?
        ORDER BY id DESC
        LIMIT ?
        """
        ),
        (like, limit_pending),
    )
    pending = [str(_row_dict(r).get("title") or "") for r in cursor.fetchall() if r]
    conn.close()

    return {"active_listings": active, "pending_titles": pending}
