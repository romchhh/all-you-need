'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Star } from 'lucide-react';
import { withLang } from '@/lib/locale-path';

export type ReviewItem = {
  id: number;
  rating: number;
  comment: string | null;
  createdAt: string;
  authorName: string;
  ownerReply: string | null;
  ownerRepliedAt: string | null;
  hadTradeGroundContact?: boolean;
};

function StarsInput({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          className="rounded-md p-0.5 transition hover:scale-110"
          aria-label={`${n}`}
        >
          <Star
            size={28}
            className={
              n <= value
                ? 'fill-[var(--tg-star)] text-[var(--tg-star)]'
                : 'text-[#d4d4d4]'
            }
          />
        </button>
      ))}
    </div>
  );
}

export function BusinessReviewsSection({
  lang,
  targetUserId,
  initialReviews,
  viewerHasReviewed,
  isLoggedIn,
  isOwnProfile,
  businessName,
  replyLabel,
}: {
  lang: string;
  targetUserId: number;
  initialReviews: ReviewItem[];
  viewerHasReviewed: boolean;
  isLoggedIn: boolean;
  isOwnProfile: boolean;
  businessName: string;
  replyLabel?: string;
}) {
  const uk = lang === 'uk';
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const callbackUrl = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
  const [reviews, setReviews] = useState(initialReviews);
  const [hasReviewed, setHasReviewed] = useState(viewerHasReviewed);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const avg = useMemo(() => {
    if (reviews.length === 0) return 0;
    const sum = reviews.reduce((a, r) => a + r.rating, 0);
    return Math.round((sum / reviews.length) * 10) / 10;
  }, [reviews]);

  async function submit() {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUserId, rating, comment }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setError(uk ? 'Увійдіть, щоб залишити відгук' : 'Войдите, чтобы оставить отзыв');
        return;
      }
      if (res.status === 409) {
        setHasReviewed(true);
        setInfo(uk ? 'Ви вже залишили відгук' : 'Вы уже оставили отзыв');
        return;
      }
      if (!res.ok) {
        setError(data.error || (uk ? 'Помилка' : 'Ошибка'));
        return;
      }
      if (data.review) {
        setReviews((prev) => [data.review as ReviewItem, ...prev]);
      }
      setHasReviewed(true);
      setComment('');
      setInfo(uk ? 'Дякуємо за відгук!' : 'Спасибо за отзыв!');
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 sm:mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-bold tracking-tight text-[var(--tg-ink)] sm:text-[26px]">
            {uk ? 'Відгуки' : 'Отзывы'}
            {reviews.length > 0 ? (
              <span className="ml-2 text-[16px] font-medium text-[var(--tg-muted)]">
                {reviews.length}
              </span>
            ) : null}
          </h2>
          {reviews.length > 0 ? (
            <p className="mt-1 inline-flex items-center gap-1.5 text-[14px] text-[var(--tg-ink)]">
              <Star size={15} className="fill-[var(--tg-star)] text-[var(--tg-star)]" />
              <span className="font-semibold">{avg.toFixed(1)}</span>
              <span className="text-[var(--tg-muted)]">
                · {businessName}
              </span>
            </p>
          ) : null}
        </div>
      </div>

      {!isOwnProfile ? (
        <div className="mt-4 rounded-[22px] border border-[var(--tg-border)] bg-white p-4 sm:p-5">
          {hasReviewed ? (
            <p className="text-[14px] text-[var(--tg-muted)]">
              {info || (uk ? 'Ви вже залишили відгук' : 'Вы уже оставили отзыв')}
            </p>
          ) : !isLoggedIn ? (
            <p className="text-[14px] text-[var(--tg-muted)]">
              <Link
                href={`${withLang('/login', lang)}?callbackUrl=${encodeURIComponent(callbackUrl)}`}
                className="font-semibold text-[var(--tg-olive)] underline"
              >
                {uk ? 'Увійдіть' : 'Войдите'}
              </Link>{' '}
              {uk ? 'щоб залишити відгук' : 'чтобы оставить отзыв'}
            </p>
          ) : (
            <div className="space-y-3">
              <p className="text-[13px] font-semibold text-[var(--tg-ink)]">
                {uk ? 'Ваша оцінка' : 'Ваша оценка'}
              </p>
              <StarsInput value={rating} onChange={setRating} />
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                maxLength={2000}
                placeholder={uk ? 'Коментар (необовʼязково)' : 'Комментарий (необязательно)'}
                className="tg-field"
              />
              {error ? <p className="text-[13px] text-red-600">{error}</p> : null}
              {info ? <p className="text-[13px] text-[#3F5331]">{info}</p> : null}
              <button
                type="button"
                disabled={busy}
                onClick={() => void submit()}
                className="rounded-full bg-[var(--tg-lime)] px-5 py-3 text-[13px] font-semibold text-[var(--tg-ink)] disabled:opacity-60"
              >
                {busy
                  ? uk
                    ? 'Надсилаємо…'
                    : 'Отправляем…'
                  : uk
                    ? 'Залишити відгук'
                    : 'Оставить отзыв'}
              </button>
            </div>
          )}
        </div>
      ) : null}

      {reviews.length === 0 ? (
        <p className="mt-4 text-[15px] text-[var(--tg-muted)]">
          {uk ? 'Поки немає відгуків' : 'Пока нет отзывов'}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {reviews.map((r) => (
            <li
              key={r.id}
              className="rounded-[18px] border border-[var(--tg-border)] bg-white px-4 py-3"
            >
              <div className="flex items-center gap-2 text-[13px]">
                <span className="font-semibold text-[var(--tg-ink)]">{r.authorName}</span>
                <span className="inline-flex items-center gap-1 text-[var(--tg-star)]">
                  <Star size={13} className="fill-[var(--tg-star)]" aria-hidden />
                  {r.rating}
                </span>
                {r.hadTradeGroundContact ? (
                  <span className="rounded-full bg-[var(--tg-lime-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--tg-olive)]">
                    TradeGround
                  </span>
                ) : null}
              </div>
              {r.comment ? (
                <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--tg-ink)]">
                  {r.comment}
                </p>
              ) : null}
              {r.ownerReply ? (
                <div className="mt-3 rounded-2xl bg-[var(--tg-surface)] px-3 py-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--tg-olive)]">
                    {replyLabel || (uk ? 'Відповідь' : 'Ответ')}
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-[var(--tg-ink)]">
                    {r.ownerReply}
                  </p>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
