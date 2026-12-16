'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Camera, User } from 'lucide-react';
import { validatePhoneInput } from '@/lib/profile-client';
import { withLang } from '@/lib/locale-path';

async function compressAvatarToJpeg(file: File, maxEdge = 800): Promise<File> {
  if (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp|gif)$/i.test(file.name)) {
    return file;
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.88),
  );
  if (!blob) return file;
  return new File([blob], 'avatar.jpg', { type: 'image/jpeg', lastModified: Date.now() });
}

export function EditProfileForm({
  lang,
  initial,
}: {
  lang: string;
  initial: {
    firstName: string;
    lastName: string;
    phone: string;
    email: string | null;
    username: string | null;
    avatarUrl: string | null;
    telegramLinked?: boolean;
  };
}) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [firstName, setFirstName] = useState(initial.firstName);
  const [lastName, setLastName] = useState(initial.lastName);
  const [phone, setPhone] = useState(initial.phone);
  const [phoneError, setPhoneError] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(initial.avatarUrl);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [telegramLinked, setTelegramLinked] = useState(!!initial.telegramLinked);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkInfo, setLinkInfo] = useState('');

  function onPhoneChange(value: string) {
    let cleaned = value.replace(/[^\d+]/g, '');
    if (cleaned.startsWith('380') && !cleaned.startsWith('+380')) cleaned = `+${cleaned}`;
    if (cleaned.startsWith('0') && cleaned.length > 1) cleaned = `+380${cleaned.slice(1)}`;
    if (/^[1-9]/.test(cleaned) && !cleaned.startsWith('+')) cleaned = `+380${cleaned}`;
    setPhone(cleaned);
    if (cleaned && !validatePhoneInput(cleaned)) {
      setPhoneError(uk ? 'Невірний формат. Приклад: +491701234567' : 'Неверный формат. Пример: +491701234567');
    } else {
      setPhoneError('');
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!firstName.trim()) {
      setError(uk ? 'Вкажіть імʼя' : 'Укажите имя');
      return;
    }
    if (phone && !validatePhoneInput(phone)) {
      setPhoneError(uk ? 'Невірний формат телефону' : 'Неверный формат телефона');
      return;
    }
    setLoading(true);
    try {
      const form = new FormData();
      form.append('firstName', firstName.trim());
      form.append('lastName', lastName.trim());
      form.append('phone', phone.trim());
      if (avatarFile) {
        const safe = await compressAvatarToJpeg(avatarFile).catch(() => avatarFile);
        form.append('avatar', safe, safe.name || 'avatar.jpg');
      }

      const res = await fetch('/api/user/profile', { method: 'PUT', body: form });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (uk ? 'Не вдалося зберегти' : 'Не удалось сохранить'));
        return;
      }
      router.push(withLang('/profile', lang));
      router.refresh();
    } catch {
      setError(uk ? 'Не вдалося зберегти' : 'Не удалось сохранить');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-xl">
      <div className="mb-7">
        <Link
          href={withLang('/profile', lang)}
          className="text-[13px] font-medium text-[var(--tg-muted)] transition-colors hover:text-[var(--tg-ink)]"
        >
          ← {uk ? 'До профілю' : 'К профилю'}
        </Link>
        <h1 className="mt-2 text-[28px] font-bold tracking-tight text-[var(--tg-ink)] text-balance sm:text-[34px]">
          {uk ? 'Редагувати профіль' : 'Редактировать профиль'}
        </h1>
        <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-[var(--tg-muted)]">
          {uk
            ? 'Імʼя, телефон і фото — як у мініапі TradeGround'
            : 'Имя, телефон и фото — как в мини-приложении TradeGround'}
        </p>
      </div>

      <div className="tg-section-card">
        <div className="flex flex-col items-center gap-3">
          <div className="relative">
            <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-[var(--tg-header)] text-3xl font-bold text-white ring-2 ring-[var(--tg-lime)]/55 shadow-[0_10px_28px_rgba(30,32,29,0.18)]">
              {avatarPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarPreview}
                  alt=""
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <User size={36} />
              )}
            </div>
            <label className="absolute bottom-0 right-0 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[var(--tg-lime)] text-[var(--tg-ink)] shadow-md ring-2 ring-white transition hover:bg-[var(--tg-lime-hover)]">
              <Camera size={16} />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setAvatarFile(file);
                  const reader = new FileReader();
                  reader.onloadend = () => setAvatarPreview(String(reader.result || ''));
                  reader.readAsDataURL(file);
                }}
              />
            </label>
          </div>
          <p className="text-[12px] text-[var(--tg-muted)]">
            {uk ? 'До 5 МБ · JPG, PNG, WEBP' : 'До 5 МБ · JPG, PNG, WEBP'}
          </p>
        </div>

        <div className="mt-7 space-y-4">
          <label className="block">
            <span className="tg-field-label">{uk ? 'Імʼя *' : 'Имя *'}</span>
            <input
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              required
              className="tg-field"
            />
          </label>
          <label className="block">
            <span className="tg-field-label">{uk ? 'Прізвище' : 'Фамилия'}</span>
            <input
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="tg-field"
            />
          </label>
          <label className="block">
            <span className="tg-field-label">{uk ? 'Телефон' : 'Телефон'}</span>
            <input
              value={phone}
              onChange={(e) => onPhoneChange(e.target.value)}
              placeholder="+49…"
              className="tg-field"
            />
            {phoneError ? <p className="tg-field-hint text-red-600">{phoneError}</p> : null}
          </label>

          {initial.email ? (
            <div>
              <span className="tg-field-label">Email</span>
              <p className="rounded-2xl bg-[var(--tg-surface)] px-4 py-3 text-[14px] text-[var(--tg-muted)]">
                {initial.email}
              </p>
            </div>
          ) : null}
          {telegramLinked || initial.username ? (
            <div>
              <span className="tg-field-label">Telegram</span>
              <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-[14px] font-medium text-emerald-800 ring-1 ring-emerald-100">
                {initial.username
                  ? `@${initial.username}`
                  : uk
                    ? 'Привʼязано'
                    : 'Привязан'}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--tg-border)] bg-[var(--tg-surface)]/40 p-4">
              <p className="text-[13px] font-semibold text-[var(--tg-ink)]">
                {uk ? 'Привʼязати Telegram' : 'Привязать Telegram'}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--tg-muted)]">
                {uk
                  ? 'Потрібно для сповіщень і єдиного гаманця з Mini App.'
                  : 'Нужно для уведомлений и единого кошелька с Mini App.'}
              </p>
              {linkInfo ? (
                <p className="mt-2 text-[12px] text-[#3F5331]">{linkInfo}</p>
              ) : null}
              <button
                type="button"
                disabled={linkBusy}
                onClick={() => {
                  void (async () => {
                    setLinkBusy(true);
                    setLinkInfo('');
                    try {
                      const res = await fetch('/api/auth/link-telegram', { method: 'POST' });
                      const data = await res.json();
                      if (!res.ok) {
                        setError(data.error || (uk ? 'Помилка' : 'Ошибка'));
                        return;
                      }
                      if (data.alreadyLinked) {
                        setTelegramLinked(true);
                        setLinkInfo(uk ? 'Вже привʼязано' : 'Уже привязано');
                        return;
                      }
                      if (data.deepLink) {
                        setLinkInfo(
                          uk
                            ? 'Відкрийте бота й натисніть Start — потім поверніться сюди.'
                            : 'Откройте бота и нажмите Start — затем вернитесь сюда.',
                        );
                        window.open(data.deepLink, '_blank', 'noopener,noreferrer');
                      }
                    } catch {
                      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
                    } finally {
                      setLinkBusy(false);
                    }
                  })();
                }}
                className="mt-3 rounded-full bg-[var(--tg-header)] px-4 py-2.5 text-[13px] font-semibold text-white disabled:opacity-60"
              >
                {linkBusy
                  ? uk
                    ? 'Готуємо…'
                    : 'Готовим…'
                  : uk
                    ? 'Відкрити бота'
                    : 'Открыть бота'}
              </button>
            </div>
          )}
        </div>

        {error ? (
          <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-[13px] text-red-600">{error}</p>
        ) : null}

        <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="submit"
            disabled={loading}
            className="tg-btn-lime h-12 flex-1 justify-center px-5 text-[14px] disabled:opacity-60"
          >
            <span className="text-[var(--tg-ink)]">
              {loading ? (uk ? 'Зберігаємо…' : 'Сохраняем…') : uk ? 'Зберегти' : 'Сохранить'}
            </span>
          </button>
          <Link
            href={withLang('/profile', lang)}
            className="inline-flex h-12 flex-1 items-center justify-center rounded-full border border-[var(--tg-border)] px-5 text-[14px] font-semibold text-[var(--tg-ink)] transition-colors hover:bg-[var(--tg-surface)]"
          >
            {uk ? 'Скасувати' : 'Отмена'}
          </Link>
        </div>
      </div>
    </form>
  );
}
