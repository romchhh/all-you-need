'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Upload, X } from 'lucide-react';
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
  const initials =
    `${firstName || ''} ${lastName || ''}`.trim()
      ? `${firstName.charAt(0)}${lastName?.charAt(0) || ''}`.toUpperCase()
      : 'U';

  function onPhoneChange(value: string) {
    const cleaned = value.replace(/[^\d+]/g, '');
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
    <form
      onSubmit={onSubmit}
      className="mx-auto flex w-full max-w-lg flex-col overflow-hidden rounded-3xl border-2 border-[var(--tg-border)] bg-white shadow-xl lg:max-w-3xl"
    >
      <div className="flex items-center justify-between border-b border-[var(--tg-border)] px-6 py-4">
        <h1 className="text-xl font-bold text-[var(--tg-ink)]">
          {uk ? 'Редагувати профіль' : 'Редактировать профиль'}
        </h1>
        <Link
          href={withLang('/profile', lang)}
          aria-label={uk ? 'Закрити' : 'Закрыть'}
          className="text-[var(--tg-muted)] hover:text-[var(--tg-ink)]"
        >
          <X size={24} />
        </Link>
      </div>

      <div className="px-6 py-4 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-8">
        <div className="mb-6 flex flex-col items-center lg:mb-0 lg:rounded-2xl lg:bg-[var(--tg-surface)] lg:px-4 lg:py-6">
          <label className="mb-2 block text-sm font-medium text-[var(--tg-ink)]">
            {uk ? 'Фото' : 'Фото'}
          </label>
          <div className="relative mb-4 h-24 w-24 overflow-hidden rounded-full border-2 border-[var(--tg-border)] bg-[var(--tg-surface)]">
            {avatarPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarPreview} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[var(--tg-header)] text-3xl font-bold text-white">
                {initials}
              </div>
            )}
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border-2 border-[var(--tg-border)] px-4 py-2 text-sm font-medium text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]">
            <Upload size={18} />
            <span>{uk ? 'Змінити фото' : 'Изменить фото'}</span>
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

        <div>
        <div className="mb-4">
          <label className="mb-2 block text-sm font-medium text-[var(--tg-ink)]">
            {uk ? 'Імʼя' : 'Имя'}
          </label>
          <input
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            required
            className="w-full rounded-xl border border-[var(--tg-border)] bg-white px-4 py-3 text-[var(--tg-ink)] outline-none focus:border-[var(--tg-olive)] focus:ring-2 focus:ring-[var(--tg-olive)]/20"
          />
        </div>

        <div className="mb-4">
          <label className="mb-2 block text-sm font-medium text-[var(--tg-ink)]">
            {uk ? 'Прізвище' : 'Фамилия'}
          </label>
          <input
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className="w-full rounded-xl border border-[var(--tg-border)] bg-white px-4 py-3 text-[var(--tg-ink)] outline-none focus:border-[var(--tg-olive)] focus:ring-2 focus:ring-[var(--tg-olive)]/20"
          />
        </div>

        <div className="mb-4">
          <label className="mb-2 block text-sm font-medium text-[var(--tg-ink)]">
            {uk ? 'Телефон' : 'Телефон'}
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => onPhoneChange(e.target.value)}
            placeholder="+49…"
            className={`w-full rounded-xl border px-4 py-3 text-[var(--tg-ink)] outline-none focus:ring-2 ${
              phoneError
                ? 'border-red-500 focus:ring-red-500/40'
                : 'border-[var(--tg-border)] focus:border-[var(--tg-olive)] focus:ring-[var(--tg-olive)]/20'
            }`}
          />
          {phoneError ? <p className="mt-1 text-sm text-red-500">{phoneError}</p> : null}
          <p className="mt-1 text-xs text-[var(--tg-muted)]">
            {uk ? 'Необовʼязково' : 'Необязательно'}
          </p>
        </div>

        {initial.email ? (
          <div className="mb-4">
            <label className="mb-2 block text-sm font-medium text-[var(--tg-ink)]">Email</label>
            <p className="rounded-xl bg-[var(--tg-surface)] px-4 py-3 text-sm text-[var(--tg-muted)]">
              {initial.email}
            </p>
          </div>
        ) : null}

        {telegramLinked || initial.username ? (
          <div className="mb-4">
            <label className="mb-2 block text-sm font-medium text-[var(--tg-ink)]">Telegram</label>
            <p className="rounded-xl bg-[var(--tg-lime-soft)] px-4 py-3 text-sm font-medium text-[var(--tg-olive)]">
              {initial.username ? `@${initial.username}` : uk ? 'Привʼязано' : 'Привязан'}
            </p>
          </div>
        ) : (
          <div className="mb-4 rounded-2xl border border-dashed border-[var(--tg-border)] p-4">
            <p className="text-sm font-semibold text-[var(--tg-ink)]">
              {uk ? 'Привʼязати Telegram' : 'Привязать Telegram'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--tg-muted)]">
              {uk
                ? 'Потрібно для сповіщень і єдиного гаманця з Mini App.'
                : 'Нужно для уведомлений и единого кошелька с Mini App.'}
            </p>
            {linkInfo ? <p className="mt-2 text-xs text-[var(--tg-olive)]">{linkInfo}</p> : null}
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
              className="mt-3 rounded-xl bg-[var(--tg-header)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {linkBusy ? (uk ? 'Готуємо…' : 'Готовим…') : uk ? 'Відкрити бота' : 'Открыть бота'}
            </button>
          </div>
        )}

        {error ? <p className="mb-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p> : null}
        </div>
      </div>

      <div className="flex gap-3 border-t border-[var(--tg-border)] px-6 py-4">
        <Link
          href={withLang('/profile', lang)}
          className="flex flex-1 items-center justify-center rounded-xl border border-[var(--tg-border)] px-4 py-3 text-sm font-medium text-[var(--tg-ink)] hover:bg-[var(--tg-surface)]"
        >
          {uk ? 'Скасувати' : 'Отмена'}
        </Link>
        <button
          type="submit"
          disabled={loading || !firstName.trim()}
          className="flex-1 rounded-xl bg-[var(--tg-lime)] px-4 py-3 text-sm font-medium text-[var(--tg-ink)] disabled:opacity-50"
        >
          {loading ? (uk ? 'Збереження...' : 'Сохранение...') : uk ? 'Зберегти' : 'Сохранить'}
        </button>
      </div>
    </form>
  );
}
