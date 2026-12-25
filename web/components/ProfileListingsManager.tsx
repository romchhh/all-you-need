'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, Megaphone, Share2 } from 'lucide-react';
import { ListingAutoCover } from '@/components/ListingAutoCover';
import { ListingPromoButtons } from '@/components/ListingPromoButtons';
import type { WebListingCard } from '@/lib/home';
import { withLang } from '@/lib/locale-path';
import { formatListingStatus, formatPromotionLabel } from '@/lib/listing-status';
import { PACKAGE_PRICES, type PackageType } from '@/lib/payments/paymentConstants';

function formatDate(iso: string | null | undefined, uk: boolean) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(uk ? 'uk-UA' : 'ru-RU');
}

function daysLeft(iso: string | null | undefined) {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms)) return null;
  return Math.ceil(ms / 86400000);
}

export function ProfileListingsManager({
  listings,
  lang,
  editLabel,
  highlightPromoId,
}: {
  listings: WebListingCard[];
  lang: string;
  editLabel: string;
  highlightPromoId?: number;
}) {
  const router = useRouter();
  const uk = lang === 'uk';
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [promoOpenId, setPromoOpenId] = useState<number | null>(highlightPromoId ?? null);
  const [packageForId, setPackageForId] = useState<number | null>(null);
  const [buyingPackage, setBuyingPackage] = useState(false);

  async function setStatus(id: number, status: string) {
    if (status === 'sold') {
      const ok = window.confirm(
        uk
          ? 'Позначити оголошення як продане? Його знімуть з каталогу.'
          : 'Отметить объявление как проданное? Его снимут с каталога.',
      );
      if (!ok) return;
    }
    if (status === 'deactivated') {
      const ok = window.confirm(
        uk ? 'Зняти оголошення з публікації?' : 'Снять объявление с публикации?',
      );
      if (!ok) return;
    }
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/listings/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || (uk ? 'Помилка оновлення' : 'Ошибка обновления'));
        return;
      }
      router.refresh();
    } catch {
      setError(uk ? 'Помилка оновлення' : 'Ошибка обновления');
    } finally {
      setBusyId(null);
    }
  }

  async function toggleAutoRenew(id: number, autoRenew: boolean) {
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/listings/${id}/auto-renew`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoRenew }),
      });
      if (!res.ok) {
        setError(uk ? 'Не вдалося змінити автопродовження' : 'Не удалось изменить автопродление');
        return;
      }
      router.refresh();
    } catch {
      setError(uk ? 'Не вдалося змінити автопродовження' : 'Не удалось изменить автопродление');
    } finally {
      setBusyId(null);
    }
  }

  async function reactivate(id: number) {
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/listings/${id}/reactivate`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.needsPackage) {
          setPackageForId(id);
          setError(
            uk
              ? 'Немає пакетів оголошень. Оберіть пакет нижче.'
              : 'Нет пакетов объявлений. Выберите пакет ниже.',
          );
          return;
        }
        setError(
          data.needsContact
            ? data.error ||
                (uk
                  ? 'Додайте телефон або Telegram у профілі'
                  : 'Добавьте телефон или Telegram в профиле')
            : data.error || (uk ? 'Не вдалося відновити' : 'Не удалось возобновить'),
        );
        return;
      }
      router.refresh();
    } catch {
      setError(uk ? 'Не вдалося відновити' : 'Не удалось возобновить');
    } finally {
      setBusyId(null);
    }
  }

  async function buyPackage(packageType: PackageType, paymentMethod: 'balance' | 'direct') {
    setBuyingPackage(true);
    setError('');
    try {
      const res = await fetch('/api/listings/packages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageType, paymentMethod, lang: uk ? 'uk' : 'ru' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.error === 'Insufficient balance'
            ? uk
              ? 'Недостатньо коштів на балансі'
              : 'Недостаточно средств на балансе'
            : data.error || (uk ? 'Не вдалося купити пакет' : 'Не удалось купить пакет'),
        );
        return;
      }
      if (data.pageUrl) {
        window.location.href = data.pageUrl;
        return;
      }
      const listingId = packageForId;
      setPackageForId(null);
      if (listingId) await reactivate(listingId);
    } catch {
      setError(uk ? 'Не вдалося купити пакет' : 'Не удалось купить пакет');
    } finally {
      setBuyingPackage(false);
    }
  }

  async function removeListing(id: number) {
    const ok = window.confirm(
      uk ? 'Видалити оголошення назавжди?' : 'Удалить объявление навсегда?',
    );
    if (!ok) return;
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/listings/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || (uk ? 'Не вдалося видалити' : 'Не удалось удалить'));
        return;
      }
      router.refresh();
    } catch {
      setError(uk ? 'Не вдалося видалити' : 'Не удалось удалить');
    } finally {
      setBusyId(null);
    }
  }

  if (listings.length === 0) return null;

  return (
    <div>
      {error ? (
        <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-[13px] text-red-600">{error}</p>
      ) : null}
      {packageForId ? (
        <div className="mb-4 rounded-[22px] bg-[var(--tg-lime-soft)] px-4 py-4">
          <p className="text-[14px] font-semibold text-[var(--tg-ink)]">
            {uk ? 'Пакет оголошень' : 'Пакет объявлений'}
          </p>
          <div className="mt-3 grid gap-2">
            {(Object.keys(PACKAGE_PRICES) as PackageType[]).map((key) => {
              const pkg = PACKAGE_PRICES[key];
              return (
                <div key={key} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[var(--tg-ink)]">
                    {pkg.count} · €{pkg.price}
                  </span>
                  <span className="flex gap-2">
                    <button
                      type="button"
                      disabled={buyingPackage}
                      onClick={() => void buyPackage(key, 'balance')}
                      className="tg-btn-lime h-8 px-3 text-[12px]"
                    >
                      {uk ? 'З балансу' : 'С баланса'}
                    </button>
                    <button
                      type="button"
                      disabled={buyingPackage}
                      onClick={() => void buyPackage(key, 'direct')}
                      className="inline-flex h-8 items-center rounded-full border border-[var(--tg-border)] px-3 text-[12px] font-semibold"
                    >
                      {uk ? 'Карткою' : 'Картой'}
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
      <div className="divide-y divide-[var(--tg-border)] border-y border-[var(--tg-border)]">
        {listings.map((card) => {
          const busy = busyId === card.id;
          const isActive = card.status === 'active' || card.status === 'approved';
          const isPending = card.status === 'pending_moderation';
          const isSold = card.status === 'sold';
          const needsReactivate =
            card.status === 'deactivated' ||
            card.status === 'hidden' ||
            card.status === 'expired' ||
            card.status === 'sold' ||
            card.status === 'rejected';
          const promo = formatPromotionLabel(card.promotionType, lang === 'uk' ? 'uk' : 'ru', card.promotionEnds);
          const promoDays = daysLeft(card.promotionEnds);
          const expireDays = isActive ? daysLeft(card.expiresAt) : null;
          const href = withLang(card.href, lang);

          return (
            <article key={card.id} className="py-4">
              <div className="flex items-start gap-3">
                <Link
                  href={href}
                  className="relative h-[88px] w-[88px] shrink-0 overflow-hidden rounded-2xl bg-[#eceee8]"
                >
                  {card.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={card.imageUrl}
                      alt=""
                      className={`h-full w-full object-cover ${isActive ? '' : 'opacity-60'}`}
                    />
                  ) : (
                    <ListingAutoCover
                      listingId={card.id}
                      title={card.title}
                      description={card.description}
                      category={card.category}
                      subcategory={card.subcategory}
                      size="sm"
                      showTitle={false}
                      layout="fill"
                    />
                  )}
                </Link>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="tg-chip h-6 px-2 text-[11px]">
                      {formatListingStatus(card.status, lang === 'uk' ? 'uk' : 'ru')}
                    </span>
                    {promo ? (
                      <span className="tg-chip tg-chip-on h-6 px-2 text-[11px]">
                        {promo}
                        {promoDays != null && promoDays > 0 ? ` · ${promoDays}д` : ''}
                      </span>
                    ) : null}
                  </div>
                  <Link
                    href={href}
                    className="mt-1.5 line-clamp-2 text-[15px] font-semibold leading-snug text-[var(--tg-ink)]"
                  >
                    {card.title}
                  </Link>
                  <p className="mt-1 text-[16px] font-bold tracking-tight text-[var(--tg-ink)]">
                    {card.priceLabel}
                  </p>
                  <p className="mt-1 text-[12px] text-[var(--tg-muted)]">
                    {card.city}
                    {card.timeAgo ? ` · ${card.timeAgo}` : ''}
                    {card.views != null ? (
                      <>
                        {' · '}
                        <Eye size={12} className="mb-0.5 inline" /> {card.views}
                      </>
                    ) : null}
                  </p>
                  {card.expiresAt && isActive ? (
                    <p className="mt-0.5 text-[12px] text-[var(--tg-muted)]">
                      {expireDays != null && expireDays <= 3
                        ? uk
                          ? `Закінчується через ${Math.max(expireDays, 0)} дн.`
                          : `Заканчивается через ${Math.max(expireDays, 0)} дн.`
                        : `${uk ? 'Діє до ' : 'Действует до '}${formatDate(card.expiresAt, uk)}`}
                    </p>
                  ) : null}
                  {card.status === 'rejected' && card.rejectionReason ? (
                    <p className="mt-1 text-[12px] leading-snug text-red-700">
                      {uk ? 'Причина: ' : 'Причина: '}
                      {card.rejectionReason}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {!isSold && !isPending ? (
                  <Link
                    href={withLang(`/sell/${card.id}`, lang)}
                    className="inline-flex h-9 items-center rounded-full border border-[var(--tg-border)] px-3.5 text-[13px] font-semibold text-[var(--tg-ink)]"
                  >
                    {editLabel}
                  </Link>
                ) : isPending ? (
                  <span className="inline-flex h-9 items-center rounded-full bg-[var(--tg-surface)] px-3.5 text-[13px] font-medium text-[var(--tg-muted)]">
                    {uk ? 'Редагування після модерації' : 'Редактирование после модерации'}
                  </span>
                ) : null}
                {isActive ? (
                  <button
                    type="button"
                    onClick={() => setPromoOpenId((id) => (id === card.id ? null : card.id))}
                    className="tg-btn-lime h-9 px-3.5 text-[13px]"
                  >
                    <Megaphone size={14} />
                    {uk ? 'Рекламувати' : 'Рекламировать'}
                  </button>
                ) : null}
                {isActive ? (
                  <Link
                    href={`${href}?share=1`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--tg-border)] px-3.5 text-[13px] font-semibold text-[var(--tg-ink)]"
                  >
                    <Share2 size={14} />
                    {uk ? 'Розповсюдити' : 'Распространить'}
                  </Link>
                ) : null}
                {needsReactivate ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void reactivate(card.id)}
                    className="tg-btn-lime h-9 px-3.5 text-[13px] disabled:opacity-50"
                  >
                    {uk ? 'Відновити' : 'Возобновить'}
                  </button>
                ) : null}
                {isActive ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void setStatus(card.id, 'sold')}
                    className="text-[13px] font-medium text-[var(--tg-olive)] disabled:opacity-50"
                  >
                    {uk ? 'Продано' : 'Продано'}
                  </button>
                ) : null}
                {isActive ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void setStatus(card.id, 'deactivated')}
                    className="text-[13px] font-medium text-[var(--tg-muted)] disabled:opacity-50"
                  >
                    {uk ? 'Зняти' : 'Снять'}
                  </button>
                ) : null}
                {isActive ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void toggleAutoRenew(card.id, !card.autoRenew)}
                    className="text-[13px] font-medium text-[var(--tg-muted)] disabled:opacity-50"
                  >
                    {card.autoRenew
                      ? uk
                        ? 'Автопродовження увімк.'
                        : 'Автопродление вкл.'
                      : uk
                        ? 'Автопродовження вимк.'
                        : 'Автопродление выкл.'}
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void removeListing(card.id)}
                  className="ml-auto text-[13px] font-medium text-red-600 disabled:opacity-50"
                >
                  {uk ? 'Видалити' : 'Удалить'}
                </button>
              </div>
              {promoOpenId === card.id && isActive ? (
                <div className="mt-3">
                  <ListingPromoButtons listingId={card.id} lang={lang} />
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
