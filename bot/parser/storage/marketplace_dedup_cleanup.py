"""Приховує дублікати активних оголошень на маркетплейсі (лишає найновіше)."""

from __future__ import annotations

import logging
from collections import defaultdict
from typing import Any

from parser.storage.connection import get_connection
from parser.storage.listing_dedup import (
    match_listing_price,
    title_price_soft_key,
    titles_are_near_duplicate,
)
from parser.storage.listing_sql import mp_dedup_cleanup_select_sql, mp_dedup_hide_sql
from parser.storage.parsed_items import fingerprint_title_desc

logger = logging.getLogger(__name__)


def _row_dict(row: Any) -> dict[str, Any]:
    if isinstance(row, dict):
        return row
    if hasattr(row, "keys"):
        return {k: row[k] for k in row.keys()}
    return dict(row)


def _row_price_part(row: dict) -> str:
    return match_listing_price(
        str(row.get("price") or ""),
        row.get("isFree") in (1, True, "1"),
    )


def _cluster_near_title_groups(rows: list[dict]) -> list[list[dict]]:
    """Жадібні кластери near-title в межах однієї ціни."""
    by_price: dict[str, list[dict]] = defaultdict(list)
    for row in rows:
        by_price[_row_price_part(row)].append(row)

    clusters: list[list[dict]] = []
    for price_rows in by_price.values():
        used: set[int] = set()
        for i, row in enumerate(price_rows):
            rid = int(row.get("id") or 0)
            if rid in used:
                continue
            group = [row]
            used.add(rid)
            title_i = str(row.get("title") or "")
            for other in price_rows[i + 1 :]:
                oid = int(other.get("id") or 0)
                if oid in used:
                    continue
                if titles_are_near_duplicate(title_i, str(other.get("title") or "")):
                    group.append(other)
                    used.add(oid)
            if len(group) > 1:
                clusters.append(group)
    return clusters


def run_marketplace_duplicate_cleanup(
    *,
    lookback_days: int = 30,
    dry_run: bool = False,
) -> dict[str, Any]:
    """
    Групує активні Listing:
    1) exact fingerprint(title+desc+price);
    2) soft title_core+price;
    3) near-title при тій самій ціні.
    У кожній групі залишає max(id), старіші ховає (status=hidden).
    """
    days = max(7, int(lookback_days))
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        mp_dedup_cleanup_select_sql(),
        (f"-{days} days",),
    )
    rows = [_row_dict(r) for r in cursor.fetchall()]

    groups: dict[str, list[dict]] = defaultdict(list)
    soft_groups: dict[str, list[dict]] = defaultdict(list)
    no_fp = 0
    for row in rows:
        title = str(row.get("title") or "")
        desc = str(row.get("description") or "")
        price = str(row.get("price") or "")
        is_free = row.get("isFree") in (1, True, "1")
        fp = fingerprint_title_desc(title, desc, price=price, is_free=is_free)
        if fp:
            groups[fp].append(row)
        else:
            no_fp += 1
        soft = title_price_soft_key(title, price, is_free=is_free)
        if soft:
            soft_groups[soft].append(row)

    hide_ids: set[int] = set()
    duplicate_groups = 0

    def _mark_group(items: list[dict]) -> None:
        nonlocal duplicate_groups
        if len(items) < 2:
            return
        duplicate_groups += 1
        items_sorted = sorted(items, key=lambda r: int(r.get("id") or 0))
        keep_id = int(items_sorted[-1]["id"])
        for item in items_sorted[:-1]:
            lid = int(item.get("id") or 0)
            if lid and lid != keep_id:
                hide_ids.add(lid)

    for items in groups.values():
        _mark_group(items)
    for items in soft_groups.values():
        _mark_group(items)
    for cluster in _cluster_near_title_groups(rows):
        _mark_group(cluster)

    hidden = 0
    if hide_ids and not dry_run:
        hide_sql = mp_dedup_hide_sql()
        for lid in sorted(hide_ids):
            cursor.execute(hide_sql, (lid,))
            if cursor.rowcount:
                hidden += 1
        conn.commit()

    conn.close()
    stats = {
        "scanned": len(rows),
        "duplicate_groups": duplicate_groups,
        "to_hide": len(hide_ids),
        "hidden": hidden,
        "no_fingerprint": no_fp,
        "dry_run": dry_run,
        "lookback_days": days,
    }
    if hidden or (dry_run and hide_ids):
        logger.info(
            "🧹 MP dedup cleanup: scanned=%s groups=%s hide=%s (dry_run=%s)",
            stats["scanned"],
            duplicate_groups,
            len(hide_ids),
            dry_run,
        )
    return stats


def register_marketplace_dedup_cleanup_job(scheduler) -> None:
    from parser.config.settings import (
        PARSER_MP_DEDUP_CLEANUP_ENABLED,
        PARSER_MP_DEDUP_CLEANUP_INTERVAL_MIN,
        PARSER_MP_DEDUP_CLEANUP_LOOKBACK_DAYS,
    )

    if not PARSER_MP_DEDUP_CLEANUP_ENABLED:
        logger.info("MP dedup cleanup вимкнено (tuning.py)")
        return

    async def _job():
        try:
            from parser.storage.connection import parser_db_cycle

            with parser_db_cycle():
                stats = run_marketplace_duplicate_cleanup(
                    lookback_days=PARSER_MP_DEDUP_CLEANUP_LOOKBACK_DAYS,
                )
            if stats.get("hidden"):
                logger.info(
                    "🧹 MP dedup: приховано %s дублікатів (груп %s)",
                    stats["hidden"],
                    stats.get("duplicate_groups"),
                )
        except Exception:
            logger.exception("MP dedup cleanup job failed")

    scheduler.add_job(
        _job,
        trigger="interval",
        minutes=PARSER_MP_DEDUP_CLEANUP_INTERVAL_MIN,
        id="marketplace_dedup_cleanup",
        replace_existing=True,
        misfire_grace_time=max(300, int(PARSER_MP_DEDUP_CLEANUP_INTERVAL_MIN * 60)),
        max_instances=1,
    )
    logger.info(
        "✅ MP dedup cleanup зареєстровано (кожні %s хв, lookback %s дн.)",
        PARSER_MP_DEDUP_CLEANUP_INTERVAL_MIN,
        PARSER_MP_DEDUP_CLEANUP_LOOKBACK_DAYS,
    )
