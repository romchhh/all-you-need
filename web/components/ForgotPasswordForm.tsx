'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import {
  getPasswordChecks,
  isPasswordAcceptable,
  passwordStrengthLevel,
} from '@/lib/password-strength';
import type { WebLocale } from '@/locales/ru';
import { withLang } from '@/lib/locale-path';

type Step = 'email' | 'reset';

export function ForgotPasswordForm({ t, lang }: { t: WebLocale; lang: string }) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const checks = useMemo(() => getPasswordChecks(password), [password]);
  const level = useMemo(() => passwordStrengthLevel(password), [password]);

  async function onSendCode(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t.authError);
        return;
      }
      setInfo(
        uk
          ? 'Якщо акаунт існує, ми надіслали код на email.'
          : 'Если аккаунт существует, мы отправили код на email.',
      );
      setStep('reset');
    } catch {
      setError(t.authError);
    } finally {
      setLoading(false);
    }
  }

  async function onReset(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!isPasswordAcceptable(password)) {
      setError(
        uk
          ? 'Пароль має містити мінімум 8 символів, велику й малу літеру та цифру.'
          : 'Пароль должен содержать минимум 8 символов, заглавную и строчную букву и цифру.',
      );
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t.authError);
        return;
      }
      router.push(withLang('/login', lang));
    } catch {
      setError(t.authError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-center text-[26px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[28px]">
        {uk ? 'Скидання пароля' : 'Сброс пароля'}
      </h1>
      <p className="mt-2 text-center text-[14px] text-[var(--tg-muted)]">
        {step === 'email'
          ? uk
            ? 'Вкажіть email акаунту — надішлемо код підтвердження.'
            : 'Укажите email аккаунта — отправим код подтверждения.'
          : uk
            ? 'Введіть код з листа та новий пароль.'
            : 'Введите код из письма и новый пароль.'}
      </p>

      {error ? (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-600">{error}</p>
      ) : null}
      {info ? (
        <p className="mt-4 rounded-xl bg-[#f3f8eb] px-3 py-2 text-[13px] text-[#3F5331]">{info}</p>
      ) : null}

      {step === 'email' ? (
        <form onSubmit={onSendCode} className="mt-6 space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            required
            className="w-full rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px] outline-none focus:border-[var(--tg-lime)]"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[var(--tg-header)] px-5 py-3.5 text-[14px] font-semibold text-white disabled:opacity-60"
          >
            {loading ? (uk ? 'Надсилаємо…' : 'Отправляем…') : uk ? 'Надіслати код' : 'Отправить код'}
          </button>
        </form>
      ) : (
        <form onSubmit={onReset} className="mt-6 space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            required
            className="w-full rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px] outline-none focus:border-[var(--tg-lime)]"
          />
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            placeholder="000000"
            required
            className="w-full rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-center text-[20px] tracking-[0.35em] outline-none focus:border-[var(--tg-lime)]"
          />
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.authPassword}
              required
              minLength={8}
              className="w-full rounded-2xl border border-[var(--tg-border)] px-4 py-3 pr-12 text-[14px] outline-none focus:border-[var(--tg-lime)]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[var(--tg-muted)]"
              aria-label={showPassword ? t.authHidePassword : t.authShowPassword}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {password.length > 0 ? (
            <ul className="space-y-1 text-[12px] text-[var(--tg-muted)]">
              <li className={checks.length ? 'text-emerald-700' : ''}>{t.authPasswordLen}</li>
              <li className={checks.upper ? 'text-emerald-700' : ''}>{t.authPasswordUpper}</li>
              <li className={checks.lower ? 'text-emerald-700' : ''}>{t.authPasswordLower}</li>
              <li className={checks.digit ? 'text-emerald-700' : ''}>{t.authPasswordDigit}</li>
              <li className="text-[11px] opacity-70">
                {level === 'strong'
                  ? t.authPasswordStrong
                  : level === 'good'
                    ? t.authPasswordGood
                    : level === 'fair'
                      ? t.authPasswordFair
                      : t.authPasswordWeak}
              </li>
            </ul>
          ) : null}
          <button
            type="submit"
            disabled={loading || code.length !== 6 || !isPasswordAcceptable(password)}
            className="w-full rounded-full bg-[var(--tg-lime)] px-5 py-3.5 text-[14px] font-semibold text-[var(--tg-ink)] disabled:opacity-60"
          >
            {loading
              ? uk
                ? 'Зберігаємо…'
                : 'Сохраняем…'
              : uk
                ? 'Встановити пароль'
                : 'Установить пароль'}
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-[13px] text-[var(--tg-muted)]">
        <Link href={withLang('/login', lang)} className="underline hover:text-[var(--tg-ink)]">
          {t.login}
        </Link>
      </p>
    </div>
  );
}
