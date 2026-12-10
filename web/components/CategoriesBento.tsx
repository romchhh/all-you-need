import Link from 'next/link';
import type { CategoryShowcase } from '@/lib/categories';
import type { Lang } from '@/lib/i18n';
import type { WebLocale } from '@/locales/ru';
import { withLang } from '@/lib/locale-path';

const FALLBACK_TONES = [
  'from-[#3F5331] to-[#1E201D]',
  'from-[#2D3E28] to-[#131313]',
  'from-[#4a5c3a] to-[#1a1c18]',
  'from-[#313b2a] to-[#0f1408]',
];

export function CategoriesBento({
  categories,
  lang,
  t,
}: {
  categories: CategoryShowcase[];
  lang: Lang;
  t: WebLocale;
}) {
  return (
    <div className="mt-8 grid grid-cols-2 gap-2.5 sm:mt-10 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:gap-4">
      {categories.map((item, index) => {
        const tone = FALLBACK_TONES[index % FALLBACK_TONES.length];
        const cover = item.images[0] || null;

        return (
          <Link
            key={item.id}
            href={withLang(`/c/${item.slug}`, lang)}
            className="group relative aspect-[4/5] overflow-hidden rounded-[20px] sm:rounded-[22px]"
          >
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={cover}
                alt=""
                className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                loading="lazy"
              />
            ) : (
              <div className={`absolute inset-0 bg-gradient-to-br ${tone}`} />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/5" />
            <div className="absolute inset-0 ring-1 ring-inset ring-white/10 transition group-hover:ring-[var(--tg-lime)]/50" />

            <div className="absolute inset-x-0 bottom-0 p-3 sm:p-3.5">
              <p className="text-[14px] font-semibold tracking-tight text-white sm:text-[16px]">
                {t.categories[item.localeKey]}
              </p>
              <p className="mt-1 text-[11px] text-white/80 sm:text-[12px]">
                {item.count.toLocaleString(lang === 'uk' ? 'uk-UA' : 'ru-RU')}{' '}
                {lang === 'uk' ? 'оголошень' : 'объявлений'}
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
