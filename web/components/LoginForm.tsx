'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { Eye, EyeOff } from 'lucide-react';
import { GoogleMark } from '@/components/GoogleMark';
import { SegmentedControl } from '@/components/SegmentedControl';
import {
  getPasswordChecks,
  isPasswordAcceptable,
  passwordStrengthLevel,
} from '@/lib/password-strength';
import type { WebLocale } from '@/locales/ru';
import { withLang } from '@/lib/locale-path';

type Mode = 'login' | 'register' | 'verify';
type AuthTab = 'login' | 'register';

export function LoginForm({
  t,
  callbackUrl,
  lang,
}: {
  t: WebLocale;
  callbackUrl: string;
  lang: string;
}) {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const checks = useMemo(() => getPasswordChecks(password), [password]);
  const level = useMemo(() => passwordStrengthLevel(password), [password]);

  const strengthLabel =
    level === 'weak'
      ? t.authPasswordWeak
      : level === 'fair'
        ? t.authPasswordFair
        : level === 'good'
          ? t.authPasswordGood
          : level === 'strong'
            ? t.authPasswordStrong
            : '';

  const strengthBarClass =
    level === 'weak'
      ? 'bg-red-500 w-1/4'
      : level === 'fair'
        ? 'bg-amber-400 w-2/4'
        : level === 'good'
          ? 'bg-lime-500 w-3/4'
          : level === 'strong'
            ? 'bg-emerald-500 w-full'
            : 'bg-transparent w-0';

  async function onGoogle() {
    setLoading(true);
    await signIn('google', { callbackUrl });
  }

  async function onRegister(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!isPasswordAcceptable(password)) {
      setError(
        lang === 'uk'
          ? 'Пароль має містити мінімум 8 символів, велику й малу літеру та цифру.'
          : 'Пароль должен содержать минимум 8 символов, заглавную и строчную букву и цифру.',
      );
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t.authError);
        return;
      }
      setMode('verify');
      setInfo(
        data.devCode
          ? `${t.authCodeSent} (dev: ${data.devCode})`
          : t.authCodeSent,
      );
    } catch {
      setError(t.authError);
    } finally {
      setLoading(false);
    }
  }

  async function onVerify(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t.authError);
        return;
      }
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });
      if (result?.error) {
        setError(t.authError);
        setMode('login');
        return;
      }
      window.location.href = callbackUrl;
    } catch {
      setError(t.authError);
    } finally {
      setLoading(false);
    }
  }

  async function onLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });
      if (result?.error) {
        if (
          String(result.error).includes('EMAIL_NOT_VERIFIED') ||
          result.error === 'EMAIL_NOT_VERIFIED'
        ) {
          setMode('verify');
          setInfo(t.authNeedVerify);
          return;
        }
        setError(t.authInvalid);
        return;
      }
      window.location.href = callbackUrl;
    } catch {
      setError(t.authError);
    } finally {
      setLoading(false);
    }
  }

  async function onResend() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/resend-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t.authError);
        return;
      }
      setInfo(data.devCode ? `${t.authCodeSent} (dev: ${data.devCode})` : t.authCodeSent);
    } catch {
      setError(t.authError);
    } finally {
      setLoading(false);
    }
  }

  const hintItems = [
    { ok: checks.length, label: t.authPasswordLen },
    { ok: checks.upper, label: t.authPasswordUpper },
    { ok: checks.lower, label: t.authPasswordLower },
    { ok: checks.digit, label: t.authPasswordDigit },
    { ok: checks.special, label: t.authPasswordSpecial },
  ];

  return (
    <div className="w-full">
      <SegmentedControl
        className="mb-6"
        fullWidth
        value={mode === 'verify' ? 'register' : (mode as AuthTab)}
        onChange={(next) => {
          setMode(next);
          setError('');
        }}
        options={[
          { value: 'login', label: t.loginTitle },
          { value: 'register', label: t.authRegister },
        ]}
      />

      {error ? (
        <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-600">{error}</p>
      ) : null}
      {info ? (
        <p className="mb-4 rounded-xl bg-[var(--tg-lime-soft)]/60 px-3 py-2 text-[13px] text-[#3F5331]">
          {info}
        </p>
      ) : null}

      {mode === 'verify' ? (
        <form onSubmit={onVerify} className="space-y-3">
          <p className="text-[13px] text-[var(--tg-muted)]">
            {t.authVerifyHint} <strong>{email}</strong>
          </p>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            placeholder="000000"
            className="w-full rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-center text-[20px] tracking-[0.35em] outline-none focus:border-[var(--tg-lime)]"
            required
          />
          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="flex w-full items-center justify-center rounded-full bg-[var(--tg-lime)] px-5 py-3.5 text-[14px] font-semibold text-[var(--tg-ink)] disabled:opacity-60"
          >
            {t.authVerify}
          </button>
          <button
            type="button"
            onClick={onResend}
            disabled={loading}
            className="w-full text-center text-[13px] text-[var(--tg-muted)] hover:text-[var(--tg-ink)]"
          >
            {t.authResend}
          </button>
        </form>
      ) : (
        <form onSubmit={mode === 'login' ? onLogin : onRegister} className="space-y-3">
          {mode === 'register' ? (
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.authName}
              className="w-full rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px] outline-none focus:border-[var(--tg-lime)]"
            />
          ) : null}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            autoComplete="email"
            required
            className="w-full rounded-2xl border border-[var(--tg-border)] px-4 py-3 text-[14px] outline-none focus:border-[var(--tg-lime)]"
          />

          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.authPassword}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={mode === 'register' ? 8 : 6}
              className="w-full rounded-2xl border border-[var(--tg-border)] px-4 py-3 pr-12 text-[14px] outline-none focus:border-[var(--tg-lime)]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[var(--tg-muted)] hover:bg-[#f3f4f2] hover:text-[var(--tg-ink)]"
              aria-label={showPassword ? t.authHidePassword : t.authShowPassword}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {mode === 'login' ? (
            <p className="text-right text-[12px]">
              <Link
                href={withLang('/forgot-password', lang)}
                className="text-[var(--tg-muted)] underline hover:text-[var(--tg-ink)]"
              >
                {lang === 'uk' ? 'Забули пароль?' : 'Забыли пароль?'}
              </Link>
            </p>
          ) : null}

          {mode === 'register' && password.length > 0 ? (
            <div className="rounded-2xl border border-[var(--tg-border)] bg-[#fafbf8] px-3.5 py-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-[var(--tg-ink)]">
                  {t.authPasswordHintTitle}
                </p>
                {strengthLabel ? (
                  <span className="text-[11px] font-medium text-[var(--tg-muted)]">
                    {strengthLabel}
                  </span>
                ) : null}
              </div>
              <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-[#e8e8e8]">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${strengthBarClass}`}
                />
              </div>
              <ul className="space-y-1.5">
                {hintItems.map((item) => (
                  <li
                    key={item.label}
                    className={`flex items-center gap-2 text-[12px] ${
                      item.ok ? 'text-emerald-700' : 'text-[var(--tg-muted)]'
                    }`}
                  >
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                        item.ok
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-[#ececec] text-[#9ca3af]'
                      }`}
                    >
                      {item.ok ? '✓' : '·'}
                    </span>
                    {item.label}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading || (mode === 'register' && !isPasswordAcceptable(password))}
            className="flex w-full items-center justify-center rounded-full bg-[var(--tg-header)] px-5 py-3.5 text-[14px] font-semibold text-white disabled:opacity-60"
          >
            {mode === 'login' ? t.loginTitle : t.authRegister}
          </button>
        </form>
      )}

      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center" aria-hidden>
          <div className="w-full border-t border-[var(--tg-border)]" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-white px-3 text-[11px] font-medium uppercase tracking-wider text-[#9ca3af]">
            {t.authOr}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onGoogle}
        disabled={loading}
        className="flex w-full items-center justify-center gap-3 rounded-full bg-[var(--tg-lime)] px-5 py-3.5 text-[14px] font-semibold text-[var(--tg-ink)] transition hover:bg-[var(--tg-lime-hover)] disabled:opacity-60"
      >
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white">
          <GoogleMark className="h-4 w-4" />
        </span>
        {t.loginContinue}
      </button>

      <p className="mt-5 text-center text-[12px] leading-relaxed text-[#9ca3af]">
        {t.loginLegal}{' '}
        <Link href={withLang('/terms', lang)} className="underline hover:text-[var(--tg-ink)]">
          {t.footerLegal.terms}
        </Link>
        {' · '}
        <Link href={withLang('/privacy', lang)} className="underline hover:text-[var(--tg-ink)]">
          {t.footerLegal.privacy}
        </Link>
      </p>
      <p className="mt-2 text-center text-[11px] text-[#c4c4c4]">{lang.toUpperCase()}</p>
    </div>
  );
}
