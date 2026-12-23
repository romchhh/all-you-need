import asyncio
import json
import os
from datetime import datetime, timedelta
from typing import Dict, List, Optional

from aiogram import Bot
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup

from config import token
from database_functions.telegram_listing_db import get_connection, get_telegram_listing_by_id
from utils.moderation_manager import ModerationManager
from utils.translations import t


def _auto_renew_on(value) -> bool:
    if value is True or value == 1:
        return True
    if isinstance(value, str) and value.strip().lower() in {"1", "t", "true", "yes"}:
        return True
    return False


async def _notify_listing_auto_renewed(bot: Bot, telegram_id, title: str, listing_id: int, until: datetime):
    msg = t(
        int(telegram_id),
        "my_listings.listing_auto_renewed_marketplace",
        title=title or "—",
        until=until.strftime("%d.%m.%Y"),
    )
    tid = int(telegram_id)
    open_label = t(tid, "my_listings.open_listing_button")
    promo_label = t(tid, "my_listings.buy_promo_button")
    reply_markup = None
    try:
        from parser.moderation.formatting import listing_miniapp_url

        open_url = listing_miniapp_url(listing_id)
    except Exception:
        open_url = ""
    bot_username = (os.getenv("BOT_USERNAME") or "").lstrip("@")
    # Promo opens Mini App home (profile/ads live there); not startapp=create.
    promo_url = f"https://t.me/{bot_username}/app" if bot_username else ""
    rows = []
    if open_url:
        # url= t.me/.../app?startapp= — cold-open; web_app HTTPS часто не відкриває картку.
        rows.append([InlineKeyboardButton(text=open_label, url=open_url)])
    if promo_url:
        rows.append([InlineKeyboardButton(text=promo_label, url=promo_url)])
    if rows:
        reply_markup = InlineKeyboardMarkup(inline_keyboard=rows)
    await bot.send_message(telegram_id, msg, parse_mode="HTML", reply_markup=reply_markup)


async def deactivate_old_listings(bot: Optional[Bot] = None):
    """
    active старше 30 днів:
    - платформенні (parser bot / parsed_items) → sold
    - користувацькі → expired (+ notify)
    """
    conn = get_connection()
    cursor = conn.cursor()

    try:
        now = datetime.now()
        now_str = now.strftime('%Y-%m-%d %H:%M:%S')
        thirty_days_ago = now - timedelta(days=30)
        thirty_days_ago_str = thirty_days_ago.strftime('%Y-%m-%d %H:%M:%S')
        renewed_until = now + timedelta(days=30)
        renewed_until_str = renewed_until.strftime('%Y-%m-%d %H:%M:%S')

        parser_bot_ids = []
        try:
            from parser.storage.parser_accounts_db import list_accounts

            for row in list_accounts(enabled_only=True):
                tid = int(row.get("telegram_id") or 0)
                if tid > 0:
                    parser_bot_ids.append(tid)
        except Exception:
            pass
        for env_key in (
            "PARSER_ACCOUNT_1_TELEGRAM_ID",
            "PARSER_BOT_TELEGRAM_ID",
        ):
            raw = (os.getenv(env_key) or "").strip()
            if raw.isdigit() and int(raw) > 0:
                parser_bot_ids.append(int(raw))
        if 8590825131 not in parser_bot_ids:
            parser_bot_ids.append(8590825131)

        cursor.execute('''
            SELECT l.id, l.userId, l.title, l.createdAt, l.publishedAt, l.expiresAt, l.autoRenew,
                   u.telegramId, u.username,
                   COALESCE(l.profileType, 'personal') as profileType,
                   bp.businessName as businessName
            FROM Listing l
            JOIN User u ON l.userId = u.id
            LEFT JOIN BusinessProfile bp ON bp.userId = l.userId
            WHERE l.status = 'active'
            AND (
                (l.expiresAt IS NOT NULL AND datetime(l.expiresAt) <= datetime(?))
                OR (
                    l.expiresAt IS NULL AND (
                        (l.publishedAt IS NOT NULL AND datetime(l.publishedAt) < datetime(?))
                        OR (l.publishedAt IS NULL AND datetime(l.createdAt) < datetime(?))
                    )
                )
            )
        ''', (now_str, thirty_days_ago_str, thirty_days_ago_str))

        old_listings = cursor.fetchall()

        if not old_listings:
            conn.close()
            return

        sold_ids: List[int] = []
        expired_rows: List = []
        renew_rows: List = []

        for row in old_listings:
            listing_id = row[0]
            telegram_id = row[7]
            username = row[8]
            is_parser = False
            try:
                tid = int(telegram_id) if telegram_id is not None else 0
            except (TypeError, ValueError):
                tid = 0
            if tid in parser_bot_ids or (username or "").lower() in (
                "parser_bot",
                "tradeground_seller",
                "tradeground_seller2",
            ):
                is_parser = True
            else:
                try:
                    cursor.execute(
                        "SELECT 1 FROM parsed_items WHERE marketplace_listing_id = ? LIMIT 1",
                        (listing_id,),
                    )
                    if cursor.fetchone():
                        is_parser = True
                except Exception:
                    pass

            if is_parser:
                sold_ids.append(listing_id)
            elif _auto_renew_on(row[6]):
                renew_rows.append(row)
            else:
                expired_rows.append(row)

        if renew_rows:
            renew_ids = [r[0] for r in renew_rows]
            placeholders = ','.join(['?'] * len(renew_ids))
            cursor.execute(f'''
                UPDATE Listing
                SET expiresAt = ?, updatedAt = ?
                WHERE id IN ({placeholders})
            ''', [renewed_until_str, now_str] + renew_ids)
            print(f"[deactivate_old_listings] user → auto-renewed +30d: {len(renew_ids)}")

        if sold_ids:
            placeholders = ','.join(['?'] * len(sold_ids))
            cursor.execute(f'''
                UPDATE Listing
                SET status = 'sold', updatedAt = ?
                WHERE id IN ({placeholders})
            ''', [now_str] + sold_ids)
            print(f"[deactivate_old_listings] platform → sold: {len(sold_ids)}")

        if expired_rows:
            expired_ids = [r[0] for r in expired_rows]
            placeholders = ','.join(['?'] * len(expired_ids))
            cursor.execute(f'''
                UPDATE Listing
                SET status = 'expired', updatedAt = ?
                WHERE id IN ({placeholders})
            ''', [now_str] + expired_ids)
            print(f"[deactivate_old_listings] user → expired: {len(expired_ids)}")

        conn.commit()
        conn.close()

        if bot and renew_rows:
            for row in renew_rows:
                listing_id = row[0]
                title = row[2]
                telegram_id = row[7]
                if not telegram_id:
                    continue
                try:
                    await _notify_listing_auto_renewed(bot, telegram_id, title, listing_id, renewed_until)
                except Exception as e:
                    print(f"Не вдалося надіслати повідомлення про автопродовження користувачу {telegram_id}: {e}")

        if bot and expired_rows:
            for row in expired_rows:
                listing_id = row[0]
                title = row[2]
                telegram_id = row[7]
                username = row[8]
                if not telegram_id:
                    continue
                try:
                    profile_type = str(row[9] or 'personal').strip().lower() if len(row) > 9 else 'personal'
                    business_name = (str(row[10]).strip() if len(row) > 10 and row[10] else '') or 'Business'
                    if profile_type == 'business':
                        msg = t(
                            telegram_id,
                            'my_listings.listing_expired_marketplace_business',
                            title=title or '—',
                            business=business_name,
                        )
                    else:
                        msg = t(telegram_id, 'my_listings.listing_expired_marketplace', title=title or '—')
                    tid = int(telegram_id)
                    open_label = t(tid, 'my_listings.go_to_listing_button')
                    reply_markup = None
                    try:
                        from parser.moderation.formatting import listing_miniapp_url

                        open_url = listing_miniapp_url(listing_id)
                    except Exception:
                        open_url = ""
                    if not open_url:
                        bot_username = (os.getenv('BOT_USERNAME') or '').lstrip('@')
                        open_url = f"https://t.me/{bot_username}/app" if bot_username else ""
                    if open_url:
                        reply_markup = InlineKeyboardMarkup(
                            inline_keyboard=[[
                                InlineKeyboardButton(
                                    text=open_label,
                                    url=open_url,
                                )
                            ]]
                        )
                    await bot.send_message(
                        telegram_id,
                        msg,
                        parse_mode='HTML',
                        reply_markup=reply_markup,
                    )
                except Exception as e:
                    print(f"Не вдалося надіслати повідомлення про деактивацію маркетплейсу користувачу {telegram_id}: {e}")

    except Exception as e:
        conn.rollback()
        print(f"Помилка деактивації старих Listing: {e}")
    finally:
        try:
            conn.close()
        except Exception:
            pass


async def deactivate_old_telegram_listings(bot: Optional[Bot] = None):
    if not bot:
        bot = Bot(token=token)
    
    try:
        conn = get_connection()
        cursor = conn.cursor()
        
        thirty_days_ago = datetime.now() - timedelta(days=30)
        thirty_days_ago_str = thirty_days_ago.strftime('%Y-%m-%d %H:%M:%S')
        
        cursor.execute("""
            SELECT id, publishedAt, status, moderationStatus
            FROM TelegramListing
            WHERE publishedAt IS NOT NULL
            AND publishedAt < ?
            AND status IN ('approved', 'published')
            AND (moderationStatus = 'approved' OR moderationStatus IS NULL)
        """, (thirty_days_ago_str,))
        
        old_listings = cursor.fetchall()
        
        if not old_listings:
            conn.close()
            return
        
        moderation_manager = ModerationManager(bot)
        deactivated_count = 0
        
        for listing_row in old_listings:
            listing_id = listing_row[0]
            listing_info = get_telegram_listing_by_id(listing_id)
            seller_telegram_id = (listing_info.get('sellerTelegramId') or listing_info.get('seller_telegram_id')) if listing_info else None
            title = (listing_info.get('title') or '—') if listing_info else '—'

            try:
                deleted = await moderation_manager.delete_from_channel(listing_id)

                cursor.execute("PRAGMA table_info(TelegramListing)")
                columns = [row[1] for row in cursor.fetchall()]
                has_payment_status = 'paymentStatus' in columns

                update_query = """
                    UPDATE TelegramListing
                    SET status = 'expired',
                        moderationStatus = 'expired',
                        updatedAt = ?
                """
                params = [datetime.now()]

                if has_payment_status:
                    update_query += ", paymentStatus = 'pending'"

                update_query += " WHERE id = ?"
                params.append(listing_id)

                cursor.execute(update_query, params)
                deactivated_count += 1

                if seller_telegram_id:
                    try:
                        msg = t(seller_telegram_id, 'my_listings.listing_expired_telegram', title=title)
                        await bot.send_message(seller_telegram_id, msg, parse_mode='HTML')
                    except Exception as send_err:
                        print(f"Не вдалося надіслати повідомлення про деактивацію користувачу {seller_telegram_id}: {send_err}")

                print(f"Оголошення {listing_id} деактивовано через 30 днів")

            except Exception as e:
                print(f"Помилка деактивації оголошення {listing_id}: {e}")
                continue
        
        conn.commit()
        conn.close()
        
        print(f"Деактивовано {deactivated_count} оголошень через 30 днів")
        
    except Exception as e:
        print(f"Помилка деактивації старих TelegramListing: {e}")
        import traceback
        traceback.print_exc()
    finally:
        if bot:
            await bot.session.close()


async def unpin_expired_pinned_telegram_listings(bot: Optional[Bot] = None):
    """
    Знімає закріплення з оголошень у каналі після завершення терміну дії тарифів pinned_12h / pinned_24h.
    Повідомлення в каналі не видаляються, лише відкріплюються.
    """
    if not bot:
        bot = Bot(token=token)

    try:
        # Отримуємо всі TelegramListing з тарифами, де потенційно є закріплення
        conn = get_connection()
        cursor = conn.cursor()

        cursor.execute("PRAGMA table_info(TelegramListing)")
        columns = [row[1] for row in cursor.fetchall()]
        has_publication_tariff = 'publicationTariff' in columns
        has_payment_status = 'paymentStatus' in columns
        has_channel_message_id = 'channelMessageId' in columns

        if not has_publication_tariff or not has_channel_message_id:
            conn.close()
            return

        base_query = """
            SELECT id, publishedAt, publicationTariff, channelMessageId
            FROM TelegramListing
            WHERE publishedAt IS NOT NULL
              AND publicationTariff IS NOT NULL
        """
        if has_payment_status:
            base_query = """
                SELECT id, publishedAt, publicationTariff, channelMessageId, paymentStatus
                FROM TelegramListing
                WHERE publishedAt IS NOT NULL
                  AND publicationTariff IS NOT NULL
                  AND paymentStatus = 'paid'
            """

        cursor.execute(base_query)
        rows = cursor.fetchall()
        conn.close()

        if not rows:
            return

        channel_id_env = os.getenv('TRADE_CHANNEL_ID')
        if not channel_id_env:
            print("TRADE_CHANNEL_ID not set, skipping unpinning pinned listings")
            return

        try:
            channel_id = int(channel_id_env)
        except ValueError:
            print(f"Invalid TRADE_CHANNEL_ID value: {channel_id_env}")
            return

        now = datetime.now()
        unpinned_count = 0

        # Обробляємо всі оголошення та визначаємо, чи закінчився час закріплення
        for row in rows:
            if has_payment_status:
                listing_id, published_at_raw, publication_tariff_raw, channel_message_id, _payment_status = row
            else:
                listing_id, published_at_raw, publication_tariff_raw, channel_message_id = row

            if not publication_tariff_raw:
                continue

            tariffs = []
            try:
                publication_tariff_str = str(publication_tariff_raw)
                if publication_tariff_str.startswith('['):
                    tariffs = json.loads(publication_tariff_str)
                else:
                    tariffs = [publication_tariff_str]
            except Exception:
                tariffs = [str(publication_tariff_raw)]

            # Нас цікавлять лише тарифи з pinned_*
            if not any(t.startswith('pinned') for t in tariffs):
                continue

            # Визначаємо тривалість закріплення
            duration_hours = 0
            if 'pinned_12h' in tariffs:
                duration_hours = max(duration_hours, 12)
            if 'pinned_24h' in tariffs:
                duration_hours = max(duration_hours, 24)

            if duration_hours <= 0:
                continue

            # Парсимо дату публікації
            if not published_at_raw:
                continue

            try:
                published_at = datetime.fromisoformat(str(published_at_raw))
            except Exception:
                try:
                    published_at = datetime.strptime(str(published_at_raw), "%Y-%m-%d %H:%M:%S")
                except Exception:
                    # Не вдалося розпарсити дату - пропускаємо
                    continue

            expires_at = published_at + timedelta(hours=duration_hours)
            if now < expires_at:
                # Ще не закінчився термін закріплення
                continue

            # Готуємо message_id для відкріплення
            if not channel_message_id or str(channel_message_id).strip() in ("", "None"):
                continue

            message_ids: List[int] = []
            try:
                if isinstance(channel_message_id, str) and (channel_message_id.startswith('[') or channel_message_id.startswith('"')):
                    parsed = json.loads(channel_message_id)
                    if isinstance(parsed, list):
                        message_ids = parsed
                    else:
                        message_ids = [int(parsed)]
                else:
                    message_ids = [int(channel_message_id)]
            except Exception:
                try:
                    message_ids = [int(channel_message_id)]
                except Exception:
                    print(f"Не вдалося розпарсити channelMessageId для оголошення {listing_id}: {channel_message_id}")
                    continue

            if not message_ids:
                continue

            first_message_id = message_ids[0]

            try:
                await bot.unpin_chat_message(chat_id=channel_id, message_id=first_message_id)
                unpinned_count += 1
                print(
                    f"Оголошення {listing_id}: повідомлення {first_message_id} "
                    f"відкріплено (тарифи {tariffs}, опубліковано {published_at}, "
                    f"тривалість {duration_hours} годин)"
                )
            except Exception as e:
                # Наприклад, якщо повідомлення вже не закріплене або не існує
                print(f"Помилка відкріплення повідомлення {first_message_id} для оголошення {listing_id}: {e}")
                continue

        if unpinned_count:
            print(f"Відкріплено {unpinned_count} оголошень із закінченим терміном pinned-тарифу")

    except Exception as e:
        print(f"Помилка відкріплення закінчених pinned-оголошень: {e}")
        import traceback
        traceback.print_exc()


async def _post_next_cron(path: str) -> None:
    """Тригерить Next.js cron (та сама БД + сповіщення в бот)."""
    base = (os.getenv("WEBAPP_URL") or os.getenv("NEXT_PUBLIC_BASE_URL") or "").strip().rstrip("/")
    secret = (
        os.getenv("CRON_SECRET")
        or os.getenv("BOT_API_KEY")
        or os.getenv("INTERNAL_API_SECRET")
        or ""
    ).strip()
    if not base or not secret:
        print(f"[cron] skip {path}: WEBAPP_URL or CRON_SECRET missing")
        return
    url = f"{base}{path}"
    try:
        import aiohttp

        timeout = aiohttp.ClientTimeout(total=90)
        async with aiohttp.ClientSession(timeout=timeout) as session:
            async with session.post(url, headers={"Authorization": f"Bearer {secret}"}) as resp:
                body = await resp.text()
                print(f"[cron] POST {path} -> {resp.status} {body[:240]}")
    except Exception as e:
        print(f"[cron] POST {path} failed: {e}")


async def run_scheduled_tasks():
    bot = Bot(token=token)
    
    try:
        # Next.js: прострочені Listing + кінець Business PRO, зі сповіщенням у бот
        await _post_next_cron("/api/cron/expire-listings")
        await _post_next_cron("/api/cron/expire-business-subscriptions")
        await deactivate_old_listings(bot)
        await deactivate_old_telegram_listings(bot)
        await unpin_expired_pinned_telegram_listings(bot)

        try:
            from parser.storage.photos_cleanup import run_auto_parsed_photos_cleanup

            cleanup_stats = run_auto_parsed_photos_cleanup()
            if not cleanup_stats.get("skipped"):
                print(
                    "[parsed_photos_cleanup] deleted="
                    f"{cleanup_stats.get('files_deleted', 0)} "
                    f"freed={cleanup_stats.get('bytes_freed', 0)} bytes"
                )
        except Exception as cleanup_err:
            print(f"[parsed_photos_cleanup] error: {cleanup_err}")
        
    finally:
        await bot.session.close()

