import os
import json
from aiogram import Router, types, F
from aiogram.exceptions import TelegramBadRequest
from aiogram.filters import CommandStart
from dotenv import load_dotenv

from main import bot
from config import bot_username
from database_functions.client_db import check_user, add_user, is_user_active, get_user_agreement_status, set_user_agreement_status, get_user_phone, set_user_phone, get_user_avatar, update_user_activity, get_username_by_user_id, update_user_username, ensure_bot_user_record
from database_functions.create_dbs import create_dbs
from database_functions.links_db import increment_link_count, record_link_visit
from database_functions.prisma_db import PrismaDB
from database_functions.referral_db import add_referral, create_referral_table
from utils.download_avatar import download_user_avatar
from utils.translations import t, set_language as set_user_language, get_user_lang, get_welcome_message
from utils.pending_start_link import remember_pending_start_param, take_pending_start_param
from keyboards.client_keyboards import get_agreement_keyboard, get_phone_share_keyboard, get_catalog_webapp_keyboard, get_main_menu_keyboard, get_language_selection_keyboard, get_username_prompt_keyboard
from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton, WebAppInfo, FSInputFile, LinkPreviewOptions, InputMediaPhoto, InputMediaVideo
import aiohttp


load_dotenv()

router = Router()

_BOT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))


def _resolve_content_dir() -> str:
    """Content/ або content/ — на Linux регістр важливий."""
    for name in ("Content", "content"):
        path = os.path.join(_BOT_ROOT, name)
        if os.path.isdir(path):
            return path
    return os.path.join(_BOT_ROOT, "Content")


BASE_CONTENT_PATH = _resolve_content_dir()

# Шлях до фото привітання
HELLO_PHOTO_PATH = os.path.join(BASE_CONTENT_PATH, 'hello.jpg')

# Шляхи до відео-інструкцій після підтвердження оферти
OFFER_INSTRUCTION_VIDEO_1_PATH = os.path.join(BASE_CONTENT_PATH, 'IMG_2974.mp4')
OFFER_INSTRUCTION_VIDEO_2_PATH = os.path.join(BASE_CONTENT_PATH, 'IMG_2975.mp4')


def _resolve_shared_listing_image(raw_image: str, webapp_url: str) -> str:
    """
    Перетворює зображення оголошення в URL/ідентифікатор, який приймає Telegram:
    - absolute http(s) -> як є
    - parsed_photos/* -> /api/parsed-images/*
    - listings/* та інші відносні шляхи -> /api/images/*
    - file_id -> як є
    """
    value = (raw_image or "").strip()
    if not value:
        return ""

    if value.startswith("http://") or value.startswith("https://"):
        return value

    clean = value.split("?", 1)[0].lstrip("/")
    if not clean:
        return ""

    # file_id у Telegram зазвичай не містить "/"
    if "/" not in clean:
        return clean

    if "parsed_photos/" in clean:
        suffix = clean.split("parsed_photos/", 1)[1]
        return f"{webapp_url.rstrip('/')}/api/parsed-images/{suffix}"

    return f"{webapp_url.rstrip('/')}/api/images/{clean}"


async def send_shared_start_link_content(chat_id: int, user_id: int, param: str) -> bool:
    """
    Показує картку поділеного listing / user за payload з /start (listing_ / user_).
    Повертає True, якщо param розпізнано і відправлено (або відправлено текстом без фото).
    """
    p = (param or "").strip()
    if not (p.startswith("listing_") or p.startswith("user_")):
        return False

    db = PrismaDB()
    shared_item = None
    shared_data = None

    if p.startswith("listing_"):
        try:
            listing_id = int(p.split("_")[1])
            listing_data = db.get_listing_by_id(listing_id)
            if listing_data:
                shared_item = {"type": "listing", "id": listing_id}
                shared_data = listing_data
            else:
                await bot.send_message(
                    chat_id,
                    t(user_id, "shared.listing.not_found"),
                    parse_mode="HTML",
                )
                return True
        except (ValueError, IndexError):
            return False
    elif p.startswith("user_"):
        try:
            user_telegram_id = int(p.split("_")[1])
            user_data = db.get_user_by_telegram_id_with_profile(user_telegram_id)
            if user_data:
                shared_item = {"type": "user", "id": str(user_telegram_id)}
                shared_data = user_data
        except (ValueError, IndexError):
            return False

    if not (shared_item and shared_data):
        return False

    webapp_url = (
        os.getenv("WEBAPP_URL")
        or os.getenv("NEXT_PUBLIC_BASE_URL")
        or "https://tradegrnd.com"
    )

    if shared_item["type"] == "listing":
        listing = shared_data
        user_lang = get_user_lang(user_id)

        is_free_val = listing.get("isFree")
        is_free = (
            is_free_val is True
            or is_free_val == 1
            or (isinstance(is_free_val, str) and is_free_val.strip() in ("1", "true", "True"))
        )
        price_value = listing.get("price", "N/A")
        negotiable_text = t(user_id, "moderation.negotiable")

        is_negotiable = (
            price_value == negotiable_text
            or price_value == "Договірна"
            or price_value == "Договорная"
        )

        if is_free:
            price_text = t(user_id, "common.free")
        elif is_negotiable:
            price_text = price_value
        else:
            currency = listing.get("currency", "EUR")
            currency_symbol = "€" if currency == "EUR" else ("₴" if currency == "UAH" else "$")
            price_text = f"{price_value} {currency_symbol}"

        seller_name = (
            f"{listing.get('firstName', '')} {listing.get('lastName', '')}".strip()
            or listing.get("username", t(user_id, "common.user"))
        )

        welcome_text = (
            f"{t(user_id, 'shared.listing.title', title=listing.get('title', 'Оголошення'))}\n\n"
            f"{t(user_id, 'shared.listing.price', price=price_text)}\n"
            f"{t(user_id, 'shared.listing.location', location=listing.get('location', 'N/A'))}\n"
            f"{t(user_id, 'shared.listing.seller', seller=seller_name)}\n\n"
            f"{t(user_id, 'shared.listing.instruction')}"
        )

        webapp_url_with_params = (
            f"{webapp_url}/{user_lang}/bazaar?listing={shared_item['id']}&telegramId={user_id}"
        )
        button_text = t(user_id, "shared.listing.button")
        listing_keyboard = InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(
                        text=button_text,
                        web_app=WebAppInfo(url=webapp_url_with_params),
                    )
                ]
            ]
        )

        try:
            from utils.listing_images import parse_listing_images

            images = parse_listing_images(listing.get("images"))
            if images:
                if isinstance(images, list) and len(images) > 0:
                    first_image_item = images[0]
                    if isinstance(first_image_item, dict):
                        first_image_item = (
                            first_image_item.get("file_id")
                            or first_image_item.get("url")
                            or ""
                        )
                    if first_image_item:
                        resolved_image = _resolve_shared_listing_image(
                            str(first_image_item),
                            webapp_url,
                        )
                        if resolved_image:
                            try:
                                await bot.send_photo(
                                    chat_id,
                                    resolved_image,
                                    caption=welcome_text,
                                    reply_markup=listing_keyboard,
                                    parse_mode="HTML",
                                )
                                return True
                            except Exception:
                                pass
        except Exception as e:
            print(f"Error sending listing image: {e}")

        await bot.send_message(
            chat_id,
            welcome_text,
            reply_markup=listing_keyboard,
            parse_mode="HTML",
        )
        return True

    if shared_item["type"] == "user":
        u = shared_data
        user_lang = get_user_lang(user_id)

        user_name = (
            f"{u.get('firstName', '')} {u.get('lastName', '')}".strip()
            or u.get("username", t(user_id, "common.user"))
        )
        username_text = f"@{u.get('username')}" if u.get("username") else ""
        total_listings = u.get("totalListings", 0) or 0
        active_listings = u.get("activeListings", 0) or 0

        welcome_text = (
            f"{t(user_id, 'shared.user.title', name=user_name, username=username_text)}\n\n"
            f"{t(user_id, 'shared.user.listings', total=total_listings)}\n"
            f"{t(user_id, 'shared.user.active', active=active_listings)}\n\n"
            f"{t(user_id, 'shared.user.instruction')}"
        )

        webapp_url_with_params = (
            f"{webapp_url}/{user_lang}/bazaar?user={shared_item['id']}&telegramId={user_id}"
        )
        button_text = t(user_id, "shared.user.button")
        user_keyboard = InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(
                        text=button_text,
                        web_app=WebAppInfo(url=webapp_url_with_params),
                    )
                ]
            ]
        )
        await bot.send_message(
            chat_id,
            welcome_text,
            reply_markup=user_keyboard,
            parse_mode="HTML",
        )
        await bot.send_message(
            chat_id,
            f"<b>{t(user_id, 'menu.main_menu')}</b>",
            reply_markup=get_main_menu_keyboard(user_id),
            parse_mode="HTML",
        )
        return True

    return False


async def flush_pending_shared_link(chat_id: int, user_id: int) -> None:
    param = take_pending_start_param(user_id)
    if not param:
        return
    try:
        await send_shared_start_link_content(chat_id, user_id, param)
    except Exception as e:
        print(f"flush_pending_shared_link error: {e}")


async def _send_offer_instruction_videos(chat_id: int, user_id: int):
    """Надсилає відео-інструкції з додавання оголошень після підтвердження оферти (з урахуванням мови)."""
    user_lang = get_user_lang(user_id) or 'uk'


    try:
        photo = FSInputFile(HELLO_PHOTO_PATH)
        video_1 = FSInputFile(OFFER_INSTRUCTION_VIDEO_1_PATH)
        video_2 = FSInputFile(OFFER_INSTRUCTION_VIDEO_2_PATH)

        # Текст, який раніше відправлявся разом із фото hello.jpg
        welcome_text = t(user_id, 'welcome.registration_success')

        media = [
            InputMediaPhoto(media=photo, caption=welcome_text, parse_mode="HTML"),
            InputMediaVideo(media=video_2),
            InputMediaVideo(media=video_1),
        ]

        await bot.send_media_group(chat_id=chat_id, media=media)

    except Exception as e:
        print(f"Error sending media group with offer instruction videos: {e}")


@router.message(CommandStart(ignore_case=True))
async def start_command(message: types.Message):
    user = message.from_user
    user_id = user.id
    from database_functions.client_db import ensure_db_ready

    try:
        ensure_db_ready()
        await _handle_start_command(message, user, user_id)
        return
    except Exception as e:
        import logging
        logging.exception("start_command failed for user %s: %s", user_id, e)

    # Одне повторне з'єднання з БД — типові PG idle / aborted transaction
    try:
        ensure_db_ready()
        await _handle_start_command(message, user, user_id)
        return
    except Exception as e:
        import logging
        logging.exception("start_command retry failed for user %s: %s", user_id, e)
        try:
            await message.answer(
                "⚠️ Тимчасова помилка. Спробуйте /start ще раз через кілька секунд.",
                parse_mode="HTML",
            )
        except Exception:
            pass


async def _handle_start_command(message: types.Message, user: types.User, user_id: int):
    username = user.username
    args = message.text.split()

    ref_link = None
    referral_id = None
    weblink_token = None
    if len(args) > 1:
        if args[1].startswith('linktowatch_'):
            try:
                ref_link = int(args[1].split('_')[1])
            except (ValueError, IndexError) as e:
                pass
        elif args[1].startswith('ref_'):
            try:
                referral_id = int(args[1].split('_')[1])
            except (ValueError, IndexError) as e:
                pass
        elif args[1].startswith('weblink_'):
            weblink_token = args[1][len('weblink_'):].strip()

    # Web account ↔ Telegram link (from site profile)
    if weblink_token:
        try:
            from utils.web_account_link import consume_web_link_token
            result = consume_web_link_token(weblink_token, int(user_id), username)
            lang_code = (user.language_code or 'uk').lower()
            msg = result.get('message_uk') if lang_code.startswith('uk') else result.get('message_ru')
            await message.answer(msg or ('✅ OK' if result.get('ok') else '❌ Error'), parse_mode="HTML")
            if result.get('ok'):
                return
        except Exception as e:
            print(f"[weblink] error: {e}")
            await message.answer("⚠️ Не вдалося привʼязати акаунт. Спробуйте ще раз з сайту.")
            return

    user_exists = check_user(user_id)

    # Фіксуємо трафік одразу — кожен /start з linktowatch_ або ref_ рахується
    if ref_link:
        increment_link_count(ref_link)
        record_link_visit('link', ref_link, user_id)
    if referral_id:
        record_link_visit('ref', referral_id, user_id)

    # Заблоковані користувачі не мають доступу до бота
    if user_exists and not is_user_active(user_id):
        await message.answer(
            t(user_id, 'common.blocked') or "Ви заблоковані. Зв'яжіться з підтримкою.",
            parse_mode="HTML"
        )
        return

    # Не створюємо рядок User до згоди з офертою (або до кроку з телефоном у боті) —
    # інакше міні-ап бачить профіль і не показує «завершіть реєстрацію».
    if not user_exists and referral_id:
        create_referral_table()
        if add_referral(referral_id, user_id):
            print(f"Referral link saved: {referral_id} -> {user_id}")
            try:
                referrer_lang = get_user_lang(referral_id)
                new_user_name = user.first_name or user.username or "користувач"
                notification_text = (
                    f"🎉 {t(referral_id, 'referral.new_user_registered', name=new_user_name)}\n\n"
                    f"💰 {t(referral_id, 'referral.reward_info')}"
                )
                await bot.send_message(referral_id, notification_text, parse_mode="HTML")
            except Exception as e:
                print(f"Error sending referral notification: {e}")
    
    update_user_activity(str(user_id))
    
    # Синхронізація username: якщо користувач змінив нікнейм в Telegram — оновлюємо в БД
    if user_exists:
        db_username = get_username_by_user_id(user_id)
        current_username = username if username else None
        if (db_username or None) != (current_username or None):
            update_user_username(user_id, username)
    
    # Перевіряємо чи користувач вже погодився з офертою
    has_agreed = get_user_agreement_status(user_id)
    
    # Крок 1: Привітання з коротким описом апки (тільки для нових користувачів)
    # Визначаємо мову з інтерфейсу Telegram (за замовчуванням українська)
    telegram_lang = user.language_code or 'uk'
    
    # Крок 2: Вибір мови (якщо оферта не погоджена - значить користувач новий)
    if not has_agreed:
        if len(args) > 1:
            p = args[1].strip()
            if p.startswith("listing_") or p.startswith("user_"):
                remember_pending_start_param(user_id, p)
        # Для нових користувачів показуємо привітання з HTML форматуванням та фото
        welcome_text = get_welcome_message(telegram_lang)
        try:
            photo_file = FSInputFile(HELLO_PHOTO_PATH)
            await message.answer_photo(photo_file, caption=welcome_text, parse_mode="HTML")
        except Exception as e:
            print(f"Error sending hello photo: {e}")
            await message.answer(welcome_text, parse_mode="HTML")
        
        # Показуємо вибір мови
        await message.answer(
            "🌐 <b>Оберіть мову інтерфейсу / Выберите язык интерфейса:</b>",
            reply_markup=get_language_selection_keyboard(),
            parse_mode="HTML"
        )
        return
    
    # Якщо оферта вже погоджена, використовуємо мову користувача
    user_lang = get_user_lang(user_id)
    
    # Крок 3: Оферта (якщо не погоджено)

    if not has_agreed:
        offer_text = (
            f"{t(user_id, 'agreement.title')}\n\n"
            f"{t(user_id, 'agreement.welcome')}\n\n"
            f"{t(user_id, 'agreement.description')}\n\n"
            f"{t(user_id, 'agreement.instructions')}"
        )
        
        await message.answer(
            offer_text,
            reply_markup=get_agreement_keyboard(user_id),
            parse_mode="HTML"
        )
        return

    # Перевіряємо наявність номера телефону
    user_phone = get_user_phone(user_id)
    current_username = username if username else None
    
    # Просимо номер тільки якщо немає юзернейму
    if not user_phone and not current_username:
        await message.answer(
            t(user_id, 'phone.request_no_username'),
            reply_markup=get_phone_share_keyboard(user_id),
            parse_mode="HTML"
        )
        return

    existing_avatar = get_user_avatar(user_id)
    avatar_path = None
    if not existing_avatar:
        try:
            avatar_path = await download_user_avatar(user_id, username)
            if avatar_path:
                print(f"Avatar downloaded for user {user_id}: {avatar_path}")
        except Exception as e:
            print(f"Error downloading avatar for user {user_id}: {e}")
    
    add_user(user_id, username, user.first_name, user.last_name, user.language_code, ref_link, avatar_path)
    
    update_user_activity(str(user_id))
    
    # Якщо у користувача немає username — нагадуємо налаштувати для прийому повідомлень від покупців
    if not username or (isinstance(username, str) and not username.strip()):
        await message.answer(t(user_id, 'phone.no_username_hint'), parse_mode="HTML")

    if len(args) > 1:
        p = args[1].strip()
        if p.startswith("listing_") or p.startswith("user_"):
            if await send_shared_start_link_content(message.chat.id, user_id, p):
                return

    # Для існуючих користувачів — звичайне привітання, якщо не було deep link
    welcome_text = t(user_id, 'welcome.greeting')
    try:
        photo_file = FSInputFile(HELLO_PHOTO_PATH)
        await message.answer_photo(photo_file, caption=welcome_text, reply_markup=get_main_menu_keyboard(user_id), parse_mode="HTML", link_preview_options=LinkPreviewOptions(is_disabled=True))
    except Exception as e:
        print(f"Error sending hello photo: {e}")
        await message.answer(welcome_text, reply_markup=get_main_menu_keyboard(user_id), parse_mode="HTML", link_preview_options=LinkPreviewOptions(is_disabled=True))


@router.callback_query(F.data.startswith("agree_"))
async def agree_agreement(callback: types.CallbackQuery):
    try:
        user_id = int(callback.data.split("_")[1])
        
        if callback.from_user.id != user_id:
            await callback.answer(t(user_id, 'agreement.error'), show_alert=True)
            return

        user = callback.from_user
        if not ensure_bot_user_record(user_id, user.username, user.first_name, user.last_name):
            await callback.answer(t(user_id, 'agreement.error'), show_alert=True)
            return

        user_exists = check_user(user_id)
        if not user_exists:
            avatar_path = None
            try:
                avatar_path = await download_user_avatar(user_id, user.username)
            except Exception as e:
                print(f"Error downloading avatar: {e}")
            
            try:
                add_user(user_id, user.username, user.first_name, user.last_name, user.language_code, None, avatar_path)
            except Exception as e:
                print(f"add_user failed in agree_agreement for {user_id}: {e}")
        
        if not set_user_agreement_status(user_id, True):
            await callback.answer(t(user_id, 'agreement.error'), show_alert=True)
            return

        if not get_user_agreement_status(user_id):
            print(f"Agreement verify failed for user {user_id} after update")
            await callback.answer(t(user_id, 'agreement.error'), show_alert=True)
            return
        
        try:
            await callback.message.delete()
        except TelegramBadRequest as e:
            print(f"Could not delete agreement message for user {user_id}: {e}")
        
        chat_id = callback.message.chat.id
        
        # Перевіряємо наявність username
        current_username = (callback.from_user.username or "").strip()
        
        # Якщо немає юзернейму — просимо номер (якщо ще не поділилися), інакше головне меню
        if not current_username:
            if not get_user_phone(user_id):
                await bot.send_message(
                    chat_id,
                    f"{t(user_id, 'agreement.agreed')}\n\n{t(user_id, 'phone.request_no_username')}",
                    reply_markup=get_phone_share_keyboard(user_id),
                    parse_mode="HTML"
                )
            else:
                await bot.send_message(chat_id, t(user_id, 'agreement.agreed'), parse_mode="HTML")
                await _send_offer_instruction_videos(chat_id, user_id)
                await bot.send_message(
                    chat_id,
                    f"<b>{t(user_id, 'menu.main_menu')}</b>",
                    reply_markup=get_main_menu_keyboard(user_id),
                    parse_mode="HTML"
                )
                await flush_pending_shared_link(chat_id, user_id)
        else:
            await bot.send_message(
                chat_id,
                t(user_id, 'agreement.agreed'),
                parse_mode="HTML"
            )
            await _send_offer_instruction_videos(chat_id, user_id)
            await bot.send_message(
                chat_id,
                f"<b>{t(user_id, 'menu.main_menu')}</b>",
                reply_markup=get_main_menu_keyboard(user_id),
                parse_mode="HTML"
            )
            await flush_pending_shared_link(chat_id, user_id)
        
        await callback.answer()
    except Exception as e:
        print(f"Error in agree_agreement: {e}")
        import traceback
        traceback.print_exc()
        try:
            await callback.answer(t(callback.from_user.id, 'agreement.error'), show_alert=True)
        except Exception:
            await callback.answer("Помилка", show_alert=True)


@router.callback_query(F.data == "decline_agreement")
async def decline_agreement(callback: types.CallbackQuery):
    user_id = callback.from_user.id
    await callback.message.edit_text(
        t(user_id, 'agreement.declined'),
        parse_mode="HTML"
    )
    await callback.answer()


async def _send_agreement_message(chat_id: int, user_id: int):
    """Надсилає повідомлення з офертою (для використання з callback)."""
    offer_text = (
        f"{t(user_id, 'agreement.title')}\n\n"
        f"{t(user_id, 'agreement.welcome')}\n\n"
        f"{t(user_id, 'agreement.description')}\n\n"
        f"{t(user_id, 'agreement.instructions')}"
    )
    await bot.send_message(
        chat_id,
        offer_text,
        reply_markup=get_agreement_keyboard(user_id),
        parse_mode="HTML"
    )


@router.callback_query(F.data.startswith("username_use_phone_"))
async def username_use_phone(callback: types.CallbackQuery):
    """Користувач обрав «Використовувати номер замість юзернейму» — просимо поділитися номером."""
    try:
        user_id = int(callback.data.split("_")[-1])
        if callback.from_user.id != user_id:
            await callback.answer(t(user_id, 'agreement.error'), show_alert=True)
            return
        try:
            await callback.message.edit_reply_markup(reply_markup=None)
        except Exception:
            pass
        
        # Просимо поділитися номером телефону ПЕРЕД офертою
        await callback.message.answer(
            t(user_id, 'phone.request_before_agreement'),
            reply_markup=get_phone_share_keyboard(user_id),
            parse_mode="HTML"
        )
        await callback.answer()
    except (ValueError, IndexError) as e:
        print(f"username_use_phone error: {e}")
        await callback.answer("Помилка", show_alert=True)


@router.callback_query(F.data.startswith("username_check_"))
async def username_check(callback: types.CallbackQuery):
    """Перевірка: чи користувач додав юзернейм (данні приходять актуальні з Telegram)."""
    try:
        user_id = int(callback.data.split("_")[-1])
        if callback.from_user.id != user_id:
            await callback.answer(t(user_id, 'agreement.error'), show_alert=True)
            return
        current_username = (callback.from_user.username or "").strip()
        # Тестовий нік telebotsnowayrm не вважаємо «доданим»
        if current_username:
            update_user_username(user_id, current_username)
            try:
                await callback.message.edit_text(
                    t(user_id, 'registration.username_verified'),
                    parse_mode="HTML"
                )
                await callback.message.edit_reply_markup(reply_markup=None)
            except TelegramBadRequest:
                pass
            await _send_agreement_message(callback.message.chat.id, user_id)
            await callback.answer()
        else:
            await callback.answer(
                t(user_id, 'registration.username_still_missing'),
                show_alert=True
            )
    except (ValueError, IndexError) as e:
        print(f"username_check error: {e}")
        await callback.answer("Помилка", show_alert=True)


@router.callback_query(F.data.startswith("set_lang_"))
async def handle_language_selection(callback: types.CallbackQuery):
    user_id = callback.from_user.id
    lang = callback.data.split("_")[-1]
    
    if lang in ['uk', 'ru']:
        user = callback.from_user
        ensure_bot_user_record(user.id, user.username, user.first_name, user.last_name)
        set_user_language(user_id, lang)
        
        try:
            webapp_url = os.getenv('WEBAPP_URL', 'https://your-domain.com')
            api_url = f"{webapp_url}/api/user/language"
            async with aiohttp.ClientSession() as session:
                async with session.post(api_url, json={'telegramId': str(user_id), 'language': lang}) as response:
                    if response.status == 200:
                        print(f"Language synchronized with web app for user {user_id}")
        except Exception as e:
            print(f"Error synchronizing language with web app: {e}")
        
        await callback.answer(t(user_id, 'language.changed'), show_alert=False)
        
        await callback.message.edit_text(
            f"🌐 {t(user_id, 'language.changed')}",
            parse_mode="HTML"
        )
        
        has_agreed = get_user_agreement_status(user_id)
        if not has_agreed:
            # Якщо немає юзернейму — показуємо попередження з вибором
            current_username = (callback.from_user.username or "").strip()
            if not current_username:
                await callback.message.answer(
                    t(user_id, 'registration.username_no_nickname'),
                    reply_markup=get_username_prompt_keyboard(user_id),
                    parse_mode="HTML"
                )
                return
            # Є юзернейм — одразу оферта
            offer_text = (
                f"{t(user_id, 'agreement.title')}\n\n"
                f"{t(user_id, 'agreement.welcome')}\n\n"
                f"{t(user_id, 'agreement.description')}\n\n"
                f"{t(user_id, 'agreement.instructions')}"
            )
            await callback.message.answer(
                offer_text,
                reply_markup=get_agreement_keyboard(user_id),
                parse_mode="HTML"
            )
        else:
            # Якщо оферта вже погоджена, показуємо головне меню
            welcome_text = t(user_id, 'welcome.registration_success')
            try:
                photo_file = FSInputFile(HELLO_PHOTO_PATH)
                await callback.message.answer_photo(photo_file, caption=welcome_text, reply_markup=get_main_menu_keyboard(user_id), parse_mode="HTML", link_preview_options=LinkPreviewOptions(is_disabled=True))
            except Exception as e:
                print(f"Error sending hello photo: {e}")
                await callback.message.answer(welcome_text, reply_markup=get_main_menu_keyboard(user_id), parse_mode="HTML", link_preview_options=LinkPreviewOptions(is_disabled=True))
            await flush_pending_shared_link(callback.message.chat.id, user_id)
    else:
        await callback.answer(t(user_id, 'agreement.error'), show_alert=True)


@router.message(F.contact)
async def handle_contact(message: types.Message):
    if message.contact and message.contact.user_id == message.from_user.id:
        phone = message.contact.phone_number
        user_id = message.from_user.id
        
        user_exists = check_user(user_id)
        if not user_exists:
            user = message.from_user
            avatar_path = None
            try:
                avatar_path = await download_user_avatar(user_id, user.username)
            except Exception as e:
                print(f"Error downloading avatar: {e}")
            
            add_user(user_id, user.username, user.first_name, user.last_name, user.language_code, None, avatar_path)
            print(f"User {user_id} created when sharing phone")
        
        set_user_phone(user_id, phone)
        print(f"Phone {phone} saved for user {user_id}")

        has_agreed = get_user_agreement_status(user_id)
        if not has_agreed:
            await message.answer(t(user_id, 'phone.saved'), parse_mode="HTML")
            offer_text = (
                f"{t(user_id, 'agreement.title')}\n\n"
                f"{t(user_id, 'agreement.welcome')}\n\n"
                f"{t(user_id, 'agreement.description')}\n\n"
                f"{t(user_id, 'agreement.instructions')}"
            )
            await message.answer(
                offer_text,
                reply_markup=get_agreement_keyboard(user_id),
                parse_mode="HTML"
            )
        else:
            welcome_text = t(user_id, 'welcome.registration_success')
            try:
                photo_file = FSInputFile(HELLO_PHOTO_PATH)
                await message.answer_photo(photo_file, caption=welcome_text, reply_markup=get_main_menu_keyboard(user_id), parse_mode="HTML", link_preview_options=LinkPreviewOptions(is_disabled=True))
            except Exception as e:
                print(f"Error sending hello photo: {e}")
                await message.answer(welcome_text, reply_markup=get_main_menu_keyboard(user_id), parse_mode="HTML", link_preview_options=LinkPreviewOptions(is_disabled=True))
            await flush_pending_shared_link(message.chat.id, user_id)
    else:
        user_id = message.from_user.id
        await message.answer(t(user_id, 'phone.invalid'), parse_mode="HTML")




# on_startup та on_shutdown тепер в client_handlers.py

