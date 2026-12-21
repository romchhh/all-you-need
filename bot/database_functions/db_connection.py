"""Unified SQLite / PostgreSQL connection for bot and parser."""

from __future__ import annotations

import os
import re
import sqlite3
import threading
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator, Optional, Sequence, Union
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

BASE_DIR = Path(__file__).resolve().parent.parent.parent
DB_PATH = BASE_DIR / "database" / "ayn_marketplace.db"

_psycopg2 = None
_psycopg2_extras = None

_DB_LOCK = threading.RLock()


def _load_psycopg2():
    global _psycopg2, _psycopg2_extras
    if _psycopg2 is None:
        import psycopg2
        import psycopg2.extras

        _psycopg2 = psycopg2
        _psycopg2_extras = psycopg2.extras
    return _psycopg2, _psycopg2_extras


def pg_dsn_for_psycopg2(url: str) -> str:
    """Strip Prisma-only URI params (schema=public) — psycopg2 does not accept them."""
    parsed = urlparse(url)
    if not parsed.query:
        return url
    skip = frozenset({"schema", "connection_limit", "pool_timeout", "connect_timeout"})
    kept = [(k, v) for k, v in parse_qsl(parsed.query, keep_blank_values=True) if k.lower() not in skip]
    return urlunparse(parsed._replace(query=urlencode(kept)))


def get_database_url() -> str:
    url = os.environ.get("DATABASE_URL", "").strip()
    if url:
        return url
    return f"file://{DB_PATH}"


def is_postgres() -> bool:
    url = get_database_url()
    return url.startswith("postgres://") or url.startswith("postgresql://")


def bool_param(value: bool | int | None) -> bool | int:
    """Значення для boolean-колонок: PostgreSQL — bool, SQLite — 0/1."""
    accepted = bool(value)
    if is_postgres():
        return accepted
    return 1 if accepted else 0


def bool_assign_placeholder() -> str:
    """Placeholder для boolean-колонки з урахуванням діалекту БД."""
    if is_postgres():
        return "?::boolean"
    return "?"


def is_sqlite_locked_error(err: BaseException) -> bool:
    if is_postgres():
        msg = str(err).lower()
        return "database is locked" in msg or "database is busy" in msg or "could not obtain lock" in msg
    cur: BaseException | None = err
    while cur is not None:
        if isinstance(cur, sqlite3.OperationalError):
            msg = str(cur).lower()
            if "locked" in msg or "busy" in msg:
                return True
        elif "database is locked" in str(cur).lower():
            return True
        cur = cur.__cause__ or cur.__context__  # type: ignore[assignment]
    return False


def _quote_pg_table(table: str) -> str:
    if table and table[0].isupper():
        return f'"{table}"'
    return table


PRISMA_PG_TABLES = (
    "BusinessSubscriptionPurchase",
    "ListingPackagePurchase",
    "SystemMonitorLog",
    "TelegramListing",
    "CityDigestQueue",
    "CitySubscription",
    "PromotionPurchase",
    "BusinessProfile",
    "BusinessFollow",
    "AnalyticsEvent",
    "SystemSettings",
    "ViewHistory",
    "UserSession",
    "Transaction",
    "Referral",
    "Favorite",
    "Category",
    "Payment",
    "Listing",
    "Review",
    "Admin",
    "User",
    "Link",
)

_IDENT_LOOKBEHIND = r'(?<![A-Za-z0-9_."])'
_IDENT_LOOKAHEAD = r'(?![A-Za-z0-9_])'


def _quote_pg_column_name(sql: str, col: str) -> str:
    """Quote a camelCase Prisma column without splitting longer names/aliases.

    sellerTelegramId must not become seller\"telegramId\".
    """
    ident = re.escape(col)
    sql = re.sub(rf"\.{ident}{_IDENT_LOOKAHEAD}", f'."{col}"', sql)
    return re.sub(rf"{_IDENT_LOOKBEHIND}{ident}{_IDENT_LOOKAHEAD}", f'"{col}"', sql)


def _quote_pg_table_name(sql: str, table: str) -> str:
    quoted = f'"{table}"'
    sql = re.sub(
        rf"\bCREATE TABLE IF NOT EXISTS {table}\b",
        f"CREATE TABLE IF NOT EXISTS {quoted}",
        sql,
        flags=re.IGNORECASE,
    )
    sql = re.sub(rf"\bFROM {table}\b", f"FROM {quoted}", sql, flags=re.IGNORECASE)
    sql = re.sub(rf"\bJOIN {table}\b", f"JOIN {quoted}", sql, flags=re.IGNORECASE)
    sql = re.sub(rf"\bUPDATE {table}\b", f"UPDATE {quoted}", sql, flags=re.IGNORECASE)
    sql = re.sub(rf"\bINTO {table}\b", f"INTO {quoted}", sql, flags=re.IGNORECASE)
    sql = re.sub(rf"\bDELETE FROM {table}\b", f'DELETE FROM {quoted}', sql, flags=re.IGNORECASE)
    sql = re.sub(rf"\bON {table}\(", f"ON {quoted}(", sql, flags=re.IGNORECASE)
    return sql


PRISMA_PG_COLUMNS = (
    "highlightCreditsRemaining",
    "topCreditsRemaining",
    "listingPackagesBalance",
    "marketplaceListingId",
    "subscriptionEndsAt",
    "referrerTelegramId",
    "referredTelegramId",
    "businessProfileId",
    "channelMessageId",
    "moderationStatus",
    "publicationTariff",
    "sellerTelegramId",
    "viewerTelegramId",
    "followerUserId",
    "linkedListingIds",
    "followersCount",
    "optimizedImages",
    "promotionType",
    "promotionEnds",
    "previousPrice",
    "priceChangedAt",
    "rejectionReason",
    "favoriteBoost",
    "hasUsedFreeAd",
    "agreementAccepted",
    "reviewsCount",
    "paymentMethod",
    "paymentStatus",
    "packageType",
    "listingsCount",
    "sellerFirstName",
    "sellerLastName",
    "sellerUsername",
    "sellerAvatar",
    "sellerPhone",
    "favoritesCount",
    "subscriptionStatus",
    "serviceRadiusKm",
    "workingHours",
    "coverImage",
    "businessName",
    "profileType",
    "serviceArea",
    "isPublished",
    "isSuperadmin",
    "priceDisplay",
    "rewardPaidAt",
    "lastActiveAt",
    "startsAt",
    "endsAt",
    "paidAt",
    "cityKey",
    "processedAt",
    "webhookData",
    "completedAt",
    "invoiceId",
    "amountEur",
    "pageUrl",
    "eventName",
    "eventGroup",
    "entityType",
    "entityId",
    "targetId",
    "sortOrder",
    "parentId",
    "linkName",
    "linkUrl",
    "linkCount",
    "userAgent",
    "ipAddress",
    "addedDate",
    "addedBy",
    "updatedBy",
    "checkedAt",
    "serviceName",
    "latencyMs",
    "listingId",
    "viewedAt",
    "expiresAt",
    "autoRenew",
    "subcategory",
    "telegramId",
    "firstName",
    "lastName",
    "createdAt",
    "updatedAt",
    "publishedAt",
    "moderatedAt",
    "moderatedBy",
    "isActive",
    "isFree",
    "userId",
    "rewardPaid",
)

BOOLEAN_PG_COLUMNS = (
    "isFree",
    "isActive",
    "isSuperadmin",
    "hasUsedFreeAd",
    "agreementAccepted",
    "autoRenew",
    "isPublished",
)

# SQLite-style 'YYYY-MM-DD HH:MM:SS' strings need an explicit cast on PG.
PG_TIMESTAMP_ASSIGN_COLUMNS = (
    "createdAt",
    "updatedAt",
    "publishedAt",
    "moderatedAt",
    "expiresAt",
    "viewedAt",
    "paidAt",
    "startsAt",
    "endsAt",
    "completedAt",
    "lastActiveAt",
    "priceChangedAt",
    "subscriptionEndsAt",
    "processedAt",
    "rewardPaidAt",
    "promotionEnds",
    "addedDate",
    "checkedAt",
    "businessFollowersNotifiedAt",
)


def quote_pg_identifiers(sql: str) -> str:
    s = sql
    for table in PRISMA_PG_TABLES:
        s = _quote_pg_table_name(s, table)
    for col in sorted(PRISMA_PG_COLUMNS, key=len, reverse=True):
        s = _quote_pg_column_name(s, col)
    for col in BOOLEAN_PG_COLUMNS:
        s = re.sub(rf'"{col}"\s*=\s*1\b', f'"{col}" = true', s, flags=re.IGNORECASE)
        s = re.sub(rf'"{col}"\s*=\s*0\b', f'"{col}" = false', s, flags=re.IGNORECASE)
        s = re.sub(rf'\."{col}"\s*=\s*1\b', f'."{col}" = true', s, flags=re.IGNORECASE)
        s = re.sub(rf'{_IDENT_LOOKBEHIND}{col}\s*=\s*1\b', f'"{col}" = true', s, flags=re.IGNORECASE)
        s = re.sub(rf'\."{col}"\s*=\s*0\b', f'."{col}" = false', s, flags=re.IGNORECASE)
        s = re.sub(rf'{_IDENT_LOOKBEHIND}{col}\s*=\s*0\b', f'"{col}" = false', s, flags=re.IGNORECASE)
        s = re.sub(
            rf'COALESCE\s*\(\s*"{col}"\s*,\s*0\s*\)',
            f'COALESCE("{col}", false)',
            s,
            flags=re.IGNORECASE,
        )
        s = re.sub(
            rf'COALESCE\s*\(\s*((?:[a-zA-Z_]\w*\.)?"{col}")\s*,\s*0\s*\)',
            r'COALESCE(\1, false)',
            s,
            flags=re.IGNORECASE,
        )
        s = re.sub(
            rf'COALESCE\s*\(\s*((?:[a-zA-Z_]\w*\.)?{col})\s*,\s*0\s*\)',
            r'COALESCE(\1, false)',
            s,
            flags=re.IGNORECASE,
        )
        s = re.sub(
            rf'COALESCE\s*\(\s*((?:[a-zA-Z_]\w*\.)?"{col}")\s*,\s*false\s*\)\s*=\s*1\b',
            r'COALESCE(\1, false) = true',
            s,
            flags=re.IGNORECASE,
        )
        s = re.sub(
            rf'COALESCE\s*\(\s*((?:[a-zA-Z_]\w*\.)?"{col}")\s*,\s*false\s*\)\s*=\s*0\b',
            r'COALESCE(\1, false) = false',
            s,
            flags=re.IGNORECASE,
        )
    # INSERT ... isActive/isSuperadmin ... VALUES (..., 1, CURRENT_TIMESTAMP|NOW())
    s = re.sub(
        r',\s*1\s*,\s*(CURRENT_TIMESTAMP|NOW\(\))',
        r', true, \1',
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(
        r'VALUES\s*\(([^)]*),\s*1\s*\)',
        r'VALUES (\1, true)',
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(r"\bAS REAL\b", "AS DOUBLE PRECISION", s, flags=re.IGNORECASE)
    return s


PG_SELECT_OUTPUT_ALIASES = (
    "listingsCount",
    "activeListingsCount",
    "totalViews",
    "totalPurchases",
    "totalRevenue",
    "totalAmount",
    "totalTopUps",
    "balanceRevenue",
    "directRevenue",
    "count",
)


def fix_pg_aggregate_aliases(sql: str) -> str:
    s = sql
    for alias in PG_SELECT_OUTPUT_ALIASES:
        s = re.sub(rf'\bas\s+"{alias}"(?=\s|,|$|\))', f"as {alias}", s, flags=re.IGNORECASE)
        s = re.sub(
            rf'\bORDER BY\s+"{alias}"\s+(ASC|DESC)\b',
            rf"ORDER BY {alias} \1",
            s,
            flags=re.IGNORECASE,
        )
        s = re.sub(rf'\bORDER BY\s+"{alias}"\b', f"ORDER BY {alias}", s, flags=re.IGNORECASE)
    s = re.sub(r'\bHAVING\s+"listingsCount"\s*>\s*0\b', "HAVING COUNT(l.id) > 0", s, flags=re.IGNORECASE)
    s = re.sub(r"\bHAVING\s+listingsCount\s*>\s*0\b", "HAVING COUNT(l.id) > 0", s, flags=re.IGNORECASE)
    return s


def adapt_sql(sql: str) -> str:
    if not is_postgres():
        return sql

    s = sql
    s = s.replace("[Transaction]", '"Transaction"')
    s = re.sub(r"datetime\('now'\)", "NOW()", s, flags=re.IGNORECASE)
    s = re.sub(
        r"datetime\('now',\s*\?\)",
        "NOW() + CAST(? AS INTERVAL)",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(
        r"datetime\('now',\s*'-(\d+)\s+hours'\)",
        r"NOW() - INTERVAL '\1 hours'",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(
        r"datetime\('now',\s*'-(\d+)\s+days'\)",
        r"NOW() - INTERVAL '\1 days'",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(
        r"datetime\('now',\s*'\+(\d+)\s+days'\)",
        r"NOW() + INTERVAL '\1 days'",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(
        r"datetime\('now',\s*'start of day',\s*'localtime'\)",
        "DATE_TRUNC('day', NOW())",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(
        r"datetime\(([^,)]+),\s*'-(\d+)\s+days'\)",
        r"\1 - INTERVAL '\2 days'",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(
        r"datetime\(([^,)]+),\s*'-(\d+)\s+hours'\)",
        r"\1 - INTERVAL '\2 hours'",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(
        r"datetime\(([^,)]+),\s*'\+(\d+)\s+days'\)",
        r"\1 + INTERVAL '\2 days'",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(
        r"datetime\(([^,)]+),\s*\?\)",
        r"\1 + CAST(? AS INTERVAL)",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(r"datetime\(\?\)", "?::timestamp", s, flags=re.IGNORECASE)
    s = re.sub(
        r"datetime\(([^,)]+)\)\s*>\s*datetime\('now'\)",
        r"\1 > NOW()",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(
        r"datetime\(([^,)]+)\)\s*>\s*NOW\(\)",
        r"\1 > NOW()",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(
        r"datetime\(([^,)]+)\)\s*>=\s*datetime\('now',\s*\?\)",
        r"\1 >= NOW() + CAST(? AS INTERVAL)",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(r"INTEGER PRIMARY KEY AUTOINCREMENT", "SERIAL PRIMARY KEY", s, flags=re.IGNORECASE)
    s = re.sub(r"INSERT OR IGNORE INTO", "INSERT INTO", s, flags=re.IGNORECASE)
    s = re.sub(r"ON CONFLICT\s*\(", "ON CONFLICT (", s, flags=re.IGNORECASE)
    s = re.sub(r"CAST\(([^)]+)\s+AS\s+INTEGER\)", r"(\1)::bigint", s, flags=re.IGNORECASE)
    s = re.sub(r"\bIFNULL\s*\(", "COALESCE(", s, flags=re.IGNORECASE)
    s = re.sub(r"\bINSTR\s*\(", "STRPOS(", s, flags=re.IGNORECASE)
    s = re.sub(
        r"\bSUBSTR\s*\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^)]+)\)",
        r"SUBSTRING(\1 FROM \2 FOR \3)",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(
        r"SELECT name FROM sqlite_master WHERE type='table' AND name='([^']+)'",
        r"SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public' AND tablename = '\1'",
        s,
        flags=re.IGNORECASE,
    )
    s = quote_pg_identifiers(s)
    s = fix_pg_aggregate_aliases(s)
    s = re.sub(r"datetime\(([^)]+)\)\s*>\s*NOW\(\)", r"\1 > NOW()", s, flags=re.IGNORECASE)
    s = re.sub(
        r"datetime\(([^)]+)\)\s*>\s*datetime\('now'\)",
        r"\1 > NOW()",
        s,
        flags=re.IGNORECASE,
    )
    s = re.sub(r"datetime\(([^)]+)\)", r"\1::timestamp", s, flags=re.IGNORECASE)
    # Залишки SQLite datetime() після quoting camelCase колонок
    s = re.sub(r'\bdatetime\s*\(\s*"([^"]+)"\s*\)', r'"\1"', s, flags=re.IGNORECASE)
    # SET "publishedAt" = ? → ?::timestamp (web Prisma path already does this)
    for col in PG_TIMESTAMP_ASSIGN_COLUMNS:
        s = re.sub(
            rf'"{col}"\s*=\s*\?(?!::)',
            f'"{col}" = ?::timestamp',
            s,
            flags=re.IGNORECASE,
        )
        s = re.sub(
            rf'{_IDENT_LOOKBEHIND}{col}\s*=\s*\?(?!::)',
            f'"{col}" = ?::timestamp',
            s,
            flags=re.IGNORECASE,
        )
    return s


def _convert_placeholders(sql: str, params: Optional[Sequence[Any]]) -> tuple[str, Optional[Sequence[Any]]]:
    adapted = adapt_sql(sql)
    if not is_postgres() or params is None:
        return adapted, params
    if "?" not in adapted:
        return adapted, params
    parts = adapted.split("?")
    new_sql = parts[0]
    for part in parts[1:]:
        new_sql += "%s" + part
    return new_sql, tuple(params)


def fetch_table_columns(cursor, table: str) -> set[str]:
    if is_postgres():
        cursor.execute(
            """
            SELECT column_name
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND (table_name = %s OR table_name = %s)
            """,
            (table, table.lower()),
        )
        rows = cursor.fetchall()
        names: set[str] = set()
        for row in rows:
            if isinstance(row, dict):
                names.add(row["column_name"])
            else:
                names.add(row[0])
        return names

    cursor.execute(f"PRAGMA table_info({table})")
    return {row[1] for row in cursor.fetchall()}


def fetch_pragma_table_info(cursor, table: str) -> list[tuple[Any, ...]]:
    """SQLite-compatible PRAGMA table_info rows: (cid, name, type, notnull, dflt, pk)."""
    if is_postgres():
        cursor.execute(
            """
            SELECT ordinal_position - 1 AS cid,
                   column_name AS name,
                   data_type AS type,
                   CASE WHEN is_nullable = 'NO' THEN 1 ELSE 0 END AS notnull,
                   column_default AS dflt_value,
                   0 AS pk
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND (table_name = %s OR table_name = %s)
            ORDER BY ordinal_position
            """,
            (table, table.lower()),
        )
        rows = cursor.fetchall()
        out: list[tuple[Any, ...]] = []
        for row in rows:
            if isinstance(row, dict):
                out.append(
                    (
                        row["cid"],
                        row["name"],
                        row["type"],
                        row["notnull"],
                        row["dflt_value"],
                        row["pk"],
                    )
                )
            else:
                out.append(tuple(row))
        return out

    cursor.execute(f"PRAGMA table_info({table})")
    return [tuple(r) for r in cursor.fetchall()]


def table_exists(cursor, table: str) -> bool:
    if is_postgres():
        cursor.execute(
            """
            SELECT 1 FROM pg_tables
            WHERE schemaname = 'public'
              AND (tablename = %s OR tablename = %s)
            LIMIT 1
            """,
            (table, table.lower()),
        )
        return cursor.fetchone() is not None

    cursor.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
        (table,),
    )
    return cursor.fetchone() is not None


class DbCursor:
    def __init__(self, cursor, conn_wrapper: "DbConnection"):
        self._cursor = cursor
        self._conn = conn_wrapper
        self._lastrowid: Optional[int] = None
        self._columns: list[str] = []

    def __getattr__(self, name: str):
        return getattr(self._cursor, name)

    def execute(self, sql: str, params: Optional[Sequence[Any]] = None):
        adapted_sql, adapted_params = _convert_placeholders(sql, params)
        if is_postgres() and adapted_sql.strip().upper().startswith("PRAGMA TABLE_INFO"):
            m = re.search(r"PRAGMA\s+table_info\(([^)]+)\)", adapted_sql, re.I)
            if m:
                table = m.group(1).strip().strip('"').strip("'")
                rows = fetch_pragma_table_info(self._cursor, table)
                self._rows = rows
                return self
        if is_postgres() and re.match(r"^\s*PRAGMA\b", adapted_sql, re.I):
            return self

        upper = adapted_sql.strip().upper()
        if is_postgres() and upper.startswith("INSERT") and "RETURNING" not in upper:
            if "INSERT OR IGNORE" in sql.upper():
                # RETURNING потрібен і при DO NOTHING — інакше lastrowid завжди None
                adapted_sql += " ON CONFLICT DO NOTHING RETURNING id"
            elif " ON CONFLICT " not in upper:
                adapted_sql += " RETURNING id"

        def _run():
            try:
                if adapted_params is None:
                    self._cursor.execute(adapted_sql)
                else:
                    self._cursor.execute(adapted_sql, adapted_params)
            except Exception as exc:
                if is_postgres():
                    try:
                        self._conn._conn.rollback()
                    except Exception:
                        pass
                    msg = str(exc).lower()
                    # Спільний module-level cursor часто «вмирає» після reconnect / idle
                    if "cursor already closed" in msg or "connection already closed" in msg:
                        raise
                raise
            if is_postgres():
                self._columns = [d[0] for d in (self._cursor.description or [])]
            if is_postgres() and upper.startswith("INSERT") and "RETURNING" in adapted_sql.upper():
                row = self._cursor.fetchone()
                if row:
                    if isinstance(row, dict):
                        self._lastrowid = row.get("id")
                    else:
                        self._lastrowid = row[0]
            return self._cursor

        if is_postgres():
            try:
                _run()
            except Exception as exc:
                msg = str(exc).lower()
                if "cursor already closed" in msg or "connection already closed" in msg:
                    fresh = ensure_db_ready()
                    self._conn = fresh
                    self._cursor = fresh._conn.cursor()
                    _run()
                else:
                    raise
        else:
            _retry_execute(_run, op="cursor.execute")
        return self

    def executemany(self, sql: str, params_seq):
        adapted_sql, _ = _convert_placeholders(sql, None)

        def _run():
            try:
                return self._cursor.executemany(adapted_sql, params_seq)
            except Exception:
                if is_postgres():
                    try:
                        self._conn._conn.rollback()
                    except Exception:
                        pass
                raise

        if is_postgres():
            return _run()
        return _retry_execute(_run, op="cursor.executemany")

    @property
    def lastrowid(self) -> Optional[int]:
        if self._lastrowid is not None:
            return self._lastrowid
        if not is_postgres():
            return self._cursor.lastrowid
        return None

    def _wrap_row(self, row):
        if row is None or not is_postgres() or not self._columns:
            return row
        return HybridRow(self._columns, tuple(row))

    def fetchall(self):
        if hasattr(self, "_rows"):
            return self._rows
        rows = self._cursor.fetchall()
        if is_postgres() and self._columns:
            return [self._wrap_row(r) for r in rows]
        return rows

    def fetchone(self):
        if hasattr(self, "_rows"):
            return self._rows[0] if self._rows else None
        return self._wrap_row(self._cursor.fetchone())


class HybridRow:
    __slots__ = ("_values", "_map")

    def __init__(self, columns: list[str], values: tuple[Any, ...]):
        self._values = values
        self._map = dict(zip(columns, values))

    def __getitem__(self, key: Union[int, str]):
        if isinstance(key, int):
            return self._values[key]
        return self._map[key]

    def get(self, key: str, default=None):
        return self._map.get(key, default)

    def keys(self):
        return self._map.keys()


def row_to_dict(row: Any) -> Optional[dict[str, Any]]:
    """Convert sqlite3.Row, HybridRow, or mapping to a plain dict."""
    if row is None:
        return None
    if isinstance(row, dict):
        return row
    if isinstance(row, HybridRow):
        return dict(row._map)
    if hasattr(row, "keys") and callable(row.keys):
        try:
            return {k: row[k] for k in row.keys()}
        except Exception:
            pass
    return None


class DbConnection:
    def __init__(self, conn, *, managed_close: bool = True, is_pg: bool = False):
        self._conn = conn
        self._managed_close = managed_close
        self._is_pg = is_pg
        if not is_pg:
            self.row_factory = sqlite3.Row

    def __getattr__(self, name: str):
        return getattr(self._conn, name)

    def cursor(self):
        raw = self._conn.cursor()
        return DbCursor(raw, self)

    def execute(self, sql: str, params: Optional[Sequence[Any]] = None):
        cur = self.cursor()
        cur.execute(sql, params)
        return cur

    def executemany(self, sql: str, params_seq):
        cur = self.cursor()
        return cur.executemany(sql, params_seq)

    def commit(self) -> None:
        if is_postgres():
            try:
                self._conn.commit()
            except Exception as exc:
                msg = str(exc).lower()
                if "connection already closed" in msg or "cursor already closed" in msg:
                    # stale module-level conn після чужого close()/reconnect
                    reset_postgres_connection()
                raise
        else:
            _retry_execute(self._conn.commit, op="commit")

    def close(self) -> None:
        # PG singleton: ігноруємо close() від callers (prisma_db/links_db/…).
        if not self._managed_close:
            return
        try:
            self._conn.close()
        finally:
            if not is_postgres():
                _DB_LOCK.release()


def _retry_execute(fn, *, op: str, retries: int = 20):
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            return fn()
        except sqlite3.OperationalError as e:
            last_err = e
            if is_sqlite_locked_error(e) and attempt < retries - 1:
                time.sleep(min(0.25 * (2**attempt), 4.0))
                continue
            raise
    if last_err:
        raise last_err
    raise sqlite3.OperationalError("database is locked")


def _connect_sqlite() -> DbConnection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(
        str(DB_PATH),
        timeout=120.0,
        check_same_thread=False,
    )
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA busy_timeout = 120000;")
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA synchronous = NORMAL;")
    return DbConnection(conn, managed_close=True, is_pg=False)


def _connect_postgres() -> DbConnection:
    psycopg2, _ = _load_psycopg2()
    conn = psycopg2.connect(pg_dsn_for_psycopg2(get_database_url()))
    conn.autocommit = False
    # managed_close=False: десятки місць роблять conn.close() після запиту —
    # для singleton це вбивало б shared connection («connection already closed»).
    return DbConnection(conn, managed_close=False, is_pg=True)


_pg_singleton: Optional[DbConnection] = None
_pg_singleton_lock = threading.RLock()


def _pg_conn_closed(conn: DbConnection) -> bool:
    try:
        raw = conn._conn
        closed = getattr(raw, "closed", 1)
        return bool(closed)
    except Exception:
        return True


def reset_postgres_connection() -> DbConnection:
    """Примусово закрити raw PG-з'єднання і відкрити нове (singleton)."""
    global _pg_singleton
    with _pg_singleton_lock:
        if _pg_singleton is not None:
            try:
                _pg_singleton._conn.close()
            except Exception:
                pass
            _pg_singleton = None
        _pg_singleton = _connect_postgres()
        return _pg_singleton


def bind_module_connection(module_globals: dict) -> "DbConnection":
    """Оновити module-level conn/cursor після ensure/reconnect."""
    conn = ensure_db_ready()
    module_globals["conn"] = conn
    module_globals["cursor"] = conn.cursor()
    return conn


def get_connection() -> DbConnection:
    if is_postgres():
        global _pg_singleton
        with _pg_singleton_lock:
            if _pg_singleton is not None and not _pg_conn_closed(_pg_singleton):
                return _pg_singleton
            _pg_singleton = _connect_postgres()
            return _pg_singleton

    acquired = _DB_LOCK.acquire(timeout=120.0)
    if not acquired:
        raise sqlite3.OperationalError("DB lock timeout")
    try:
        return _connect_sqlite()
    except Exception:
        _DB_LOCK.release()
        raise


def ensure_db_ready() -> DbConnection:
    """
    Перевіряє живе PG-з'єднання; при idle timeout / closed cursor / aborted txn — reconnect.
    Для SQLite повертає нове з'єднання (як get_connection).
    """
    if not is_postgres():
        return get_connection()

    with _pg_singleton_lock:
        conn = get_connection()
        try:
            try:
                conn.rollback()
            except Exception:
                pass
            cur = conn.cursor()
            cur.execute("SELECT 1")
            cur.fetchone()
            try:
                cur._cursor.close()
            except Exception:
                pass
            return conn
        except Exception as e:
            print(f"DB unhealthy, reconnecting: {e}")
            return reset_postgres_connection()


@contextmanager
def db_cycle() -> Iterator[None]:
    """Serialize SQLite writes; no-op for PostgreSQL."""
    if is_postgres():
        yield
        return
    acquired = _DB_LOCK.acquire(timeout=120.0)
    if not acquired:
        raise sqlite3.OperationalError("DB lock timeout")
    try:
        yield
    finally:
        _DB_LOCK.release()
