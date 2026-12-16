"""
Link a Telegram identity to an existing web (email/Google) User via weblink_<token>.
Token is stored in EmailVerificationToken with identifier telegram-link:<webUserId>.
"""

from __future__ import annotations

from datetime import datetime, timezone

from database_functions.client_db import ensure_db_ready, cursor, conn, _rollback_on_error


def consume_web_link_token(token: str, telegram_id: int, username: str | None = None) -> dict:
    """
    Returns {ok, message_uk, message_ru, web_user_id?}
    """
    token = (token or "").strip()
    if not token or len(token) < 16:
        return {
            "ok": False,
            "message_uk": "Невірне або прострочене посилання. Згенеруйте нове на сайті.",
            "message_ru": "Неверная или просроченная ссылка. Сгенерируйте новую на сайте.",
        }

    try:
        ensure_db_ready()
        cursor.execute(
            '''SELECT identifier, token, expires FROM "EmailVerificationToken" WHERE token = ?''',
            (token,),
        )
        row = cursor.fetchone()
        if not row:
            return {
                "ok": False,
                "message_uk": "Посилання не знайдено або вже використано.",
                "message_ru": "Ссылка не найдена или уже использована.",
            }

        identifier, _tok, expires = row[0], row[1], row[2]
        if not identifier or not str(identifier).startswith("telegram-link:"):
            return {
                "ok": False,
                "message_uk": "Невірний тип посилання.",
                "message_ru": "Неверный тип ссылки.",
            }

        try:
            web_user_id = int(str(identifier).split(":", 1)[1])
        except (ValueError, IndexError):
            return {
                "ok": False,
                "message_uk": "Невірне посилання.",
                "message_ru": "Неверная ссылка.",
            }

        exp = expires
        if isinstance(exp, str):
            try:
                exp = datetime.fromisoformat(exp.replace("Z", "+00:00"))
            except Exception:
                exp = None
        if exp is not None:
            now = datetime.now(timezone.utc)
            if getattr(exp, "tzinfo", None) is None:
                exp = exp.replace(tzinfo=timezone.utc)
            if exp < now:
                cursor.execute(
                    '''DELETE FROM "EmailVerificationToken" WHERE identifier = ?''',
                    (identifier,),
                )
                conn.commit()
                return {
                    "ok": False,
                    "message_uk": "Посилання прострочене. Згенеруйте нове на сайті.",
                    "message_ru": "Ссылка просрочена. Сгенерируйте новую на сайте.",
                }

        cursor.execute(
            'SELECT id FROM "User" WHERE "telegramId" = ?',
            (int(telegram_id),),
        )
        existing_tg = cursor.fetchone()
        if existing_tg and int(existing_tg[0]) != web_user_id:
            return {
                "ok": False,
                "message_uk": "Цей Telegram уже привʼязаний до іншого акаунту TradeGround.",
                "message_ru": "Этот Telegram уже привязан к другому аккаунту TradeGround.",
            }

        cursor.execute(
            'SELECT id, "telegramId" FROM "User" WHERE id = ?',
            (web_user_id,),
        )
        web_user = cursor.fetchone()
        if not web_user:
            return {
                "ok": False,
                "message_uk": "Акаунт сайту не знайдено.",
                "message_ru": "Аккаунт сайта не найден.",
            }

        if web_user[1] and int(web_user[1]) == int(telegram_id):
            cursor.execute(
                '''DELETE FROM "EmailVerificationToken" WHERE identifier = ?''',
                (identifier,),
            )
            conn.commit()
            return {
                "ok": True,
                "web_user_id": web_user_id,
                "message_uk": "Telegram уже привʼязаний до цього акаунту.",
                "message_ru": "Telegram уже привязан к этому аккаунту.",
            }

        if web_user[1] and int(web_user[1]) != int(telegram_id):
            return {
                "ok": False,
                "message_uk": "До цього акаунту вже привʼязано інший Telegram.",
                "message_ru": "К этому аккаунту уже привязан другой Telegram.",
            }

        if username:
            cursor.execute(
                '''UPDATE "User" SET "telegramId" = ?, username = COALESCE(username, ?), "updatedAt" = NOW() WHERE id = ?''',
                (int(telegram_id), username, web_user_id),
            )
        else:
            cursor.execute(
                '''UPDATE "User" SET "telegramId" = ?, "updatedAt" = NOW() WHERE id = ?''',
                (int(telegram_id), web_user_id),
            )

        try:
            cursor.execute(
                '''INSERT INTO "AuthIdentity" ("userId", provider, "providerUserId", "createdAt", "updatedAt")
                   VALUES (?, 'telegram', ?, NOW(), NOW())
                   ON CONFLICT ("provider", "providerUserId") DO NOTHING''',
                (web_user_id, str(telegram_id)),
            )
        except Exception as e:
            print(f"[web_account_link] AuthIdentity insert skipped: {e}")

        cursor.execute(
            '''DELETE FROM "EmailVerificationToken" WHERE identifier = ?''',
            (identifier,),
        )
        conn.commit()
        return {
            "ok": True,
            "web_user_id": web_user_id,
            "message_uk": "✅ Telegram успішно привʼязано до акаунту на сайті.",
            "message_ru": "✅ Telegram успешно привязан к аккаунту на сайте.",
        }
    except Exception as e:
        print(f"[web_account_link] failed: {e}")
        _rollback_on_error()
        return {
            "ok": False,
            "message_uk": "Помилка привʼязки. Спробуйте пізніше.",
            "message_ru": "Ошибка привязки. Попробуйте позже.",
        }
