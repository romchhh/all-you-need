'use client';

import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';

type OwnerReview = {
  id: number;
  rating: number;
  comment: string | null;
  createdAt: string;
  authorName: string;
  ownerReply: string | null;
  ownerRepliedAt: string | null;
};

export function BusinessOwnerReviews({ lang }: { lang: string }) {
  const uk = lang === 'uk';
  const [filter, setFilter] = useState<'all' | 'unreplied'>('all');
  const [reviews, setReviews] = useState<OwnerReview[]>([]);
  const [total, setTotal] = useState(0);
  const [unrepliedCount, setUnrepliedCount] = useState(0);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');

  async function load(nextFilter = filter) {
    try {
      const res = await fetch(`/api/business-profile/reviews?filter=${nextFilter}`);
      const data = await res.json();
      if (!res.ok) return;
      setReviews(data.reviews || []);
      setTotal(data.total || 0);
      setUnrepliedCount(data.unrepliedCount || 0);
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  async function sendReply(reviewId: number) {
    const reply = (replyDrafts[reviewId] || '').trim();
    if (!reply) return;
    setBusyId(reviewId);
    setError('');
    try {
      const res = await fetch('/api/business-profile/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewId, reply }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || (uk ? 'Помилка' : 'Ошибка'));
        return;
      }
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                ownerReply: data.review?.ownerReply || reply,
                ownerRepliedAt: data.review?.ownerRepliedAt || new Date().toISOString(),
              }
            : r,
        ),
      );
      setReplyDrafts((d) => {
        const next = { ...d };
        delete next[reviewId];
        return next;
      });
      setUnrepliedCount((c) => Math.max(0, c - 1));
    } catch {
      setError(uk ? 'Помилка мережі' : 'Ошибка сети');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="mx-auto mt-8 max-w-2xl space-y-3 rounded-[22px] border border-[var(--tg-border)] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[18px] font-bold text-[var(--tg-ink)]">
            {uk ? 'Відгуки клієнтів' : 'Отзывы клиентов'}
          </h2>
          <p className="text-[12px] text-[var(--tg-muted)]">
            {uk
              ? `${total} всього · ${unrepliedCount} без відповіді`
              : `${total} всего · ${unrepliedCount} без ответа`}
          </p>
        </div>
        <div className="flex gap-1 rounded-full bg-[var(--tg-surface)] p-1 text-[12px]">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-full px-3 py-1.5 font-semibold ${
              filter === 'all' ? 'bg-white text-[var(--tg-ink)] shadow-sm' : 'text-[var(--tg-muted)]'
            }`}
          >
            {uk ? 'Усі' : 'Все'}
          </button>
          <button
            type="button"
            onClick={() => setFilter('unreplied')}
            className={`rounded-full px-3 py-1.5 font-semibold ${
              filter === 'unreplied'
                ? 'bg-white text-[var(--tg-ink)] shadow-sm'
                : 'text-[var(--tg-muted)]'
            }`}
          >
            {uk ? 'Без відповіді' : 'Без ответа'}
          </button>
        </div>
      </div>

      {error ? <p className="text-[13px] text-red-600">{error}</p> : null}

      {reviews.length === 0 ? (
        <p className="text-[13px] text-[var(--tg-muted)]">
          {uk ? 'Немає відгуків у цьому фільтрі' : 'Нет отзывов в этом фильтре'}
        </p>
      ) : (
        <ul className="space-y-3">
          {reviews.map((r) => (
            <li key={r.id} className="rounded-2xl border border-[var(--tg-border)] px-3 py-3">
              <div className="flex items-center gap-2 text-[13px]">
                <span className="font-semibold">{r.authorName}</span>
                <span className="inline-flex items-center gap-1 text-[var(--tg-star)]">
                  <Star size={12} className="fill-[var(--tg-star)]" />
                  {r.rating}
                </span>
              </div>
              {r.comment ? (
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--tg-ink)]">{r.comment}</p>
              ) : null}
              {r.ownerReply ? (
                <div className="mt-2 rounded-xl bg-[var(--tg-surface)] px-3 py-2 text-[12px]">
                  <span className="font-semibold text-[var(--tg-olive)]">
                    {uk ? 'Ваша відповідь: ' : 'Ваш ответ: '}
                  </span>
                  {r.ownerReply}
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  <textarea
                    value={replyDrafts[r.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((d) => ({ ...d, [r.id]: e.target.value }))
                    }
                    rows={2}
                    placeholder={uk ? 'Відповісти клієнту…' : 'Ответить клиенту…'}
                    className="w-full rounded-xl border border-[var(--tg-border)] px-3 py-2 text-[13px] outline-none focus:border-[var(--tg-lime)]"
                  />
                  <button
                    type="button"
                    disabled={busyId === r.id || !(replyDrafts[r.id] || '').trim()}
                    onClick={() => void sendReply(r.id)}
                    className="rounded-full bg-[var(--tg-header)] px-4 py-2 text-[12px] font-semibold text-white disabled:opacity-50"
                  >
                    {busyId === r.id
                      ? uk
                        ? 'Зберігаємо…'
                        : 'Сохраняем…'
                      : uk
                        ? 'Відповісти'
                        : 'Ответить'}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
