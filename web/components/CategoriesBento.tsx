import Link from 'next/link';
import type { CategoryShowcase } from '@/lib/categories';
import type { Lang } from '@/lib/i18n';
import type { WebLocale } from '@/locales/ru';

/** Irregular bento spans — cycles so the grid feels uneven, not a uniform card wall. */
const SPANS: Array<{ col: string; row: string; minH: string }> = [
  { col: 'sm:col-span-2', row: 'sm:row-span-2', minH: 'min-h-[220px] sm:min-h-[320px]' },
  { col: 'sm:col-span-1', row: 'sm:row-span-1', minH: 'min-h-[160px] sm:min-h-[150px]' },
  { col: 'sm:col-span-1', row: 'sm:row-span-2', minH: 'min-h-[200px] sm:min-h-[320px]' },
  { col: 'sm:col-span-2', row: 'sm:row-span-1', minH: 'min-h-[150px] sm:min-h-[150px]' },
  { col: 'sm:col-span-1', row: 'sm:row-span-1', minH: 'min-h-[160px] sm:min-h-[150px]' },
  { col: 'sm:col-span-1', row: 'sm:row-span-1', minH: 'min-h-[160px] sm:min-h-[150px]' },
  { col: 'sm:col-span-2', row: 'sm:row-span-2', minH: 'min-h-[220px] sm:min-h-[320px]' },
  { col: 'sm:col-span-1', row: 'sm:row-span-2', minH: 'min-h-[200px] sm:min-h-[320px]' },
  { col: 'sm:col-span-1', row: 'sm:row-span-1', minH: 'min-h-[160px] sm:min-h-[150px]' },
  { col: 'sm:col-span-2', row: 'sm:row-span-1', minH: 'min-h-[150px] sm:min-h-[150px]' },
  { col: 'sm:col-span-1', row: 'sm:row-span-1', minH: 'min-h-[160px] sm:min-h-[150px]' },
  { col: 'sm:col-span-1', row: 'sm:row-span-1', minH: 'min-h-[160px] sm:min-h-[150px]' },
  { col: 'sm:col-span-1', row: 'sm:row-span-2', minH: 'min-h-[200px] sm:min-h-[320px]' },
  { col: 'sm:col-span-2', row: 'sm:row-span-1', minH: 'min-h-[150px] sm:min-h-[150px]' },
];

const FALLBACK_TONES = [
  'from-[#3F5331] to-[#1E201D]',
  'from-[#2D3E28] to-[#131313]',
  'from-[#4a5c3a] to-[#1a1c18]',
  'from-[#313b2a] to-[#0f1408]',
];

function PhotoCollage({ images, large }: { images: string[]; large: boolean }) {
  if (images.length === 0) return null;
  if (images.length === 1 || !large) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={images[0]}
        alt=""
        className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
        loading="lazy"
      />
    );
  }
  if (images.length === 2) {
    return (
      <div className="absolute inset-0 grid grid-cols-2 gap-0.5">
        {images.slice(0, 2).map((src) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={src}
            src={src}
            alt=""
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ))}
      </div>
    );
  }
  return (
    <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 gap-0.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={images[0]}
        alt=""
        className="col-span-1 row-span-2 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        loading="lazy"
      />
      {images.slice(1, 3).map((src) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt=""
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          loading="lazy"
        />
      ))}
    </div>
  );
}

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
    <div className="mt-8 grid auto-rows-[minmax(140px,auto)] grid-cols-2 gap-2.5 sm:mt-10 sm:grid-cols-4 sm:gap-3 lg:gap-4">
      {categories.map((item, index) => {
        const span = SPANS[index % SPANS.length];
        const large = span.col.includes('col-span-2') || span.row.includes('row-span-2');
        const tone = FALLBACK_TONES[index % FALLBACK_TONES.length];
        const hasPhotos = item.images.length > 0;

        return (
          <Link
            key={item.id}
            href={`/c/${item.slug}?lang=${lang}`}
            className={`group relative col-span-1 overflow-hidden rounded-[22px] ${span.col} ${span.row} ${span.minH}`}
          >
            {hasPhotos ? (
              <PhotoCollage images={item.images} large={large} />
            ) : (
              <div className={`absolute inset-0 bg-gradient-to-br ${tone}`} />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/5" />
            <div className="absolute inset-0 ring-1 ring-inset ring-white/10 transition group-hover:ring-[var(--tg-lime)]/50" />

            <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4">
              <p
                className={`font-semibold tracking-tight text-white ${
                  large ? 'text-[18px] sm:text-[22px]' : 'text-[14px] sm:text-[16px]'
                }`}
              >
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
