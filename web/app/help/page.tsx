import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, type Lang } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { supportEmail, telegramUrl } from '@/lib/site';
import { getRequestLang } from '@/lib/request-lang';
import { withLang } from '@/lib/locale-path';

type PageProps = {
  searchParams?: Promise<{ lang?: string }> | { lang?: string };
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  return pageMetadata({
    title: t.footerNav.help,
    description: `${t.footerNav.help} TradeGround`,
    path: '/help',
    lang,
  });
}

export default async function HelpPage({ searchParams }: PageProps) {
  const sp = searchParams instanceof Promise ? await searchParams : searchParams;
  const lang: Lang = await getRequestLang(sp?.lang);
  const t = getLocale(lang);
  const uk = lang === 'uk';

  const faqs = uk
    ? [
        {
          q: 'Як розмістити оголошення?',
          a: 'Увійдіть через Google або email, натисніть «Розмістити» і заповніть форму. Після публікації оголошення проходить модерацію.',
        },
        {
          q: 'Чому потрібне підтвердження email?',
          a: 'Так ми захищаємо акаунти від спаму та шахрайства. Код діє кілька хвилин — його можна надіслати повторно.',
        },
        {
          q: 'Як створити бізнес-профіль?',
          a: 'Перейдіть у розділ бізнесу після входу та створіть профіль компанії з описом, містом і контактами.',
        },
        {
          q: 'Чим відрізняється особисте і бізнес-оголошення?',
          a: 'Особисте публікується від вашого імені. Бізнес — від вітрини компанії, коли профіль опублікований. У кабінеті оголошення можна перенести між профілями.',
        },
        {
          q: 'Де доступна підтримка?',
          a: `Напишіть на ${supportEmail()} або в Telegram бот.`,
        },
        {
          q: 'Як обрати місто?',
          a: 'Натисніть місто в шапці або в меню і знайдіть потрібне місто в пошуку. Можна дивитися всю Німеччину.',
        },
        {
          q: 'Як зберегти оголошення?',
          a: 'Натисніть сердечко на картці. Без входу обране зберігається на цьому пристрої, після входу — в акаунті.',
        },
        {
          q: 'Як стежити за пошуком або бізнесом?',
          a: 'У результатах пошуку натисніть «Стежити за пошуком». На сторінці бізнесу — «Підписатися». Сповіщення приходять у Telegram, якщо акаунт підключено. Список зібрано в розділі Підписки.',
        },
        {
          q: 'Як безпечно купувати?',
          a: 'Спілкуйтеся в Telegram або за телефоном, перевіряйте товар особисто і не надсилайте передоплату незнайомцям. Підозріле оголошення можна надіслати в підтримку.',
        },
        {
          q: 'Як працюють платні послуги?',
          a: 'Після безкоштовного оголошення можна купити пакет публікацій, підняти оголошення в TOP/VIP або оформити Business / Business Pro. Оплата йде з балансу або напряму.',
        },
        {
          q: 'Як поскаржитися на оголошення?',
          a: `Напишіть на ${supportEmail()} або в Telegram-бот і додайте посилання на оголошення. Ми перевіримо його модерацією.`,
        },
      ]
    : [
        {
          q: 'Как разместить объявление?',
          a: 'Войдите через Google или email, нажмите «Разместить» и заполните форму. После публикации объявление проходит модерацию.',
        },
        {
          q: 'Зачем подтверждение email?',
          a: 'Так мы защищаем аккаунты от спама и мошенничества. Код действует несколько минут — его можно отправить повторно.',
        },
        {
          q: 'Как создать бизнес-профиль?',
          a: 'Перейдите в раздел бизнеса после входа и создайте профиль компании с описанием, городом и контактами.',
        },
        {
          q: 'Чем отличается личное и бизнес-объявление?',
          a: 'Личное публикуется от вашего имени. Бизнес — от витрины компании, когда профиль опубликован. В кабинете объявление можно перенести между профилями.',
        },
        {
          q: 'Где доступна поддержка?',
          a: `Напишите на ${supportEmail()} или в Telegram-бот.`,
        },
        {
          q: 'Как выбрать город?',
          a: 'Нажмите город в шапке или в меню и найдите нужный город в поиске. Можно смотреть всю Германию.',
        },
        {
          q: 'Как сохранить объявление?',
          a: 'Нажмите сердечко на карточке. Без входа избранное хранится на этом устройстве, после входа — в аккаунте.',
        },
        {
          q: 'Как следить за поиском или бизнесом?',
          a: 'В результатах поиска нажмите «Следить за поиском». На странице бизнеса — «Подписаться». Уведомления приходят в Telegram, если аккаунт подключён. Список собран в разделе Подписки.',
        },
        {
          q: 'Как безопасно покупать?',
          a: 'Общайтесь в Telegram или по телефону, проверяйте товар лично и не отправляйте предоплату незнакомцам. Подозрительное объявление можно отправить в поддержку.',
        },
        {
          q: 'Как работают платные услуги?',
          a: 'После бесплатного объявления можно купить пакет публикаций, поднять объявление в TOP/VIP или оформить Business / Business Pro. Оплата идёт с баланса или напрямую.',
        },
        {
          q: 'Как пожаловаться на объявление?',
          a: `Напишите на ${supportEmail()} или в Telegram-бот и приложите ссылку на объявление. Мы проверим его модерацией.`,
        },
      ];

  return (
    <article className="tg-container py-8 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <h1 className="tg-page-title">
          {t.footerNav.help}
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-[var(--tg-muted)]">
          {uk
            ? 'Короткі відповіді на часті запитання. Не знайшли потрібне — напишіть нам.'
            : 'Короткие ответы на частые вопросы. Не нашли нужное — напишите нам.'}
        </p>

        <div className="mt-8 space-y-4">
          {faqs.map((item) => (
            <section
              key={item.q}
              className="rounded-[20px] border border-[var(--tg-border)] bg-white px-5 py-4"
            >
              <h2 className="text-[16px] font-semibold text-[var(--tg-ink)]">{item.q}</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-[#4b5563]">{item.a}</p>
            </section>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-3 text-[13px]">
          <Link href={withLang('/contacts', lang)} className="font-medium text-[var(--tg-ink)] underline">
            {t.footerNav.contacts}
          </Link>
          <a href={telegramUrl()} target="_blank" rel="noreferrer" className="font-medium text-[var(--tg-ink)] underline">
            Telegram
          </a>
          <Link href={withLang('/rules', lang)} className="font-medium text-[var(--tg-ink)] underline">
            {t.footerLegal.rules}
          </Link>
        </div>
      </div>
    </article>
  );
}
