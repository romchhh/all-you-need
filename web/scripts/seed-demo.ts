/**
 * Local demo seed for TradeGround web.
 * Usage: cd web && DATABASE_URL=... npx tsx scripts/seed-demo.ts
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const IMAGES = [
  'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1517649763962-0c623066027b?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1575537302964-96cd47c06b1b?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1618220179428-22790b461013?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1560448204-603b3fc33ddc?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1484704849700-f032a568e944?auto=format&fit=crop&w=900&q=80',
];

const CITIES = [
  'Berlin',
  'Hamburg',
  'München',
  'Köln',
  'Frankfurt',
  'Stuttgart',
  'Düsseldorf',
  'Leipzig',
  'Dresden',
  'Hannover',
  'Essen',
  'Nürnberg',
  'Bremen',
  'Bonn',
  'Dortmund',
];

const CATEGORIES: Array<{ id: string; titles: string[]; prices: string[] }> = [
  {
    id: 'home',
    titles: [
      'Ёлочка 230 см',
      'Лампа настольная',
      'Набор посуды IKEA',
      'Ковёр 200×300',
      'Зеркало настенное',
      'Шторы блэкаут',
      'Ваза керамическая',
      'Картина в раме',
    ],
    prices: ['50', '25', '40', '80', '35', '45', '20', '60'],
  },
  {
    id: 'furniture',
    titles: [
      'Диван угловой серый',
      'Кресло офисное',
      'Стол письменный',
      'Шкаф-купе',
      'Тумба под ТВ',
      'Кровать 160×200',
      'Комод белый',
      'Стеллаж дуб',
    ],
    prices: ['320', '90', '110', '250', '70', '180', '95', '120'],
  },
  {
    id: 'fashion',
    titles: [
      'Кроссовки Nike',
      'Сумка кожаная',
      'Куртка зимняя',
      'Очки солнцезащитные',
      'Пальто шерстяное',
      'Джинсы Levis',
      'Платье вечернее',
      'Ботинки Timberland',
    ],
    prices: ['80', '60', '90', '35', '140', '45', '70', '110'],
  },
  {
    id: 'electronics',
    titles: [
      'MacBook Air M1',
      'iPhone 13 128GB',
      'Наушники Sony',
      'Монитор 27"',
      'Планшет Samsung',
      'Клавиатура механическая',
      'Веб-камера Logitech',
      'SSD 1TB',
    ],
    prices: ['650', '420', '95', '180', '220', '75', '40', '85'],
  },
  {
    id: 'appliances',
    titles: [
      'Встраиваемый холодильник',
      'Стиральная машина Bosch',
      'Пылесос Dyson',
      'Микроволновка',
      'Кофемашина DeLonghi',
      'Фен Dyson',
      'Утюг Philips',
      'Тостер Smeg',
    ],
    prices: ['280', '250', '190', '55', '320', '210', '35', '90'],
  },
  {
    id: 'hobby_sports',
    titles: [
      'Очки для сноуборда',
      'Велосипед городской',
      'Гитара акустическая',
      'Набор гантелей',
      'Самокат электрический',
      'Ракетка теннисная',
      'Палатка 3-местная',
      'Ролики 42 размер',
    ],
    prices: ['10', '180', '120', '45', '350', '60', '95', '40'],
  },
  {
    id: 'kids',
    titles: [
      'Детская коляска',
      'Автокресло 9–36 кг',
      'Кроватка детская',
      'Игрушки LEGO набор',
      'Самокат детский',
      'Стульчик для кормления',
      'Велосипед детский',
      'Конструктор большой',
    ],
    prices: ['120', '85', '150', '40', '35', '55', '70', '30'],
  },
  {
    id: 'auto',
    titles: [
      'Шины 205/55 R16',
      'Детское автокресло',
      'Набор инструментов',
      'Велокрепление на авто',
      'Видеорегистратор',
      'Коврики салона',
      'Зарядка для авто',
      'Багажник на крышу',
    ],
    prices: ['160', '90', '75', '50', '65', '40', '25', '110'],
  },
  {
    id: 'realestate',
    titles: [
      '2-комн. квартира',
      'Студия в центре',
      'Дом с садом',
      'Комната в WG',
      '1-комн. у метро',
      'Пентхаус с видом',
      'Апартаменты меблированные',
      'Дача на выходные',
    ],
    prices: ['0', '890', '1450', '450', '720', '2100', '980', '0'],
  },
  {
    id: 'beauty_wellness',
    titles: [
      'Набор косметики',
      'Фен профессиональный',
      'Массажёр',
      'Кресло для салона',
      'Лампа для маникюра',
      'Парфюм оригинал',
      'Уход за лицом набор',
      'Щипцы выпрямитель',
    ],
    prices: ['55', '70', '40', '200', '45', '95', '60', '35'],
  },
  {
    id: 'pets',
    titles: [
      'Клетка для птиц',
      'Лежанка для собаки',
      'Переноска для кота',
      'Корм премиум 10кг',
      'Игрушки для собак',
      'Аквариум 60л',
      'Ошейник GPS',
      'Домик для кошки',
    ],
    prices: ['40', '35', '50', '45', '15', '120', '80', '55'],
  },
  {
    id: 'food_gastro',
    titles: [
      'Набор специй',
      'Кофе зерновой 1кг',
      'Чай коллекция',
      'Форма для выпечки',
      'Винный набор',
      'Шоколад бельгийский',
      'Оливковое масло 5л',
      'Мед цветочный',
    ],
    prices: ['20', '28', '18', '22', '45', '15', '35', '12'],
  },
  {
    id: 'services_work',
    titles: [
      'Сборка мебели',
      'Уборка квартиры',
      'Ремонт техники',
      'Репетитор немецкого',
      'Массаж на дому',
      'Фотосъёмка',
      'Переезд помощь',
      'Стрижка на дому',
    ],
    prices: ['40', '25', '50', '30', '55', '80', '60', '35'],
  },
];

const BUSINESSES = [
  {
    name: 'Möbel Montage Berlin',
    description: 'Сборка и ремонт мебели',
    city: 'Berlin',
    category: 'services_work',
    cover: IMAGES[0],
    rating: 4.9,
    reviews: 128,
  },
  {
    name: 'Klar Logistik',
    description: 'Доставка по Германии',
    city: 'Hamburg',
    category: 'services_work',
    cover: IMAGES[1],
    rating: 5,
    reviews: 64,
  },
  {
    name: 'Auto Werkstatt',
    description: 'СТО и диагностика',
    city: 'München',
    category: 'auto',
    cover: IMAGES[2],
    rating: 4.8,
    reviews: 91,
  },
  {
    name: 'Beauty Studio',
    description: 'Салон красоты',
    city: 'Köln',
    category: 'beauty_wellness',
    cover: IMAGES[3],
    rating: 5,
    reviews: 42,
  },
  {
    name: 'Home Clean Pro',
    description: 'Уборка квартир и офисов',
    city: 'Frankfurt',
    category: 'services_work',
    cover: IMAGES[4],
    rating: 4.7,
    reviews: 73,
  },
  {
    name: 'TechFix Digital',
    description: 'Ремонт телефонов и ноутбуков',
    city: 'Berlin',
    category: 'electronics',
    cover: IMAGES[13],
    rating: 4.6,
    reviews: 55,
  },
  {
    name: 'Pet Care Plus',
    description: 'Уход за животными',
    city: 'Stuttgart',
    category: 'pets',
    cover: IMAGES[5],
    rating: 4.9,
    reviews: 38,
  },
  {
    name: 'Immobilien Nord',
    description: 'Аренда и продажа жилья',
    city: 'Hamburg',
    category: 'realestate',
    cover: IMAGES[6],
    rating: 4.5,
    reviews: 112,
  },
];

const SELLERS = [
  { firstName: 'Anna', lastName: 'Schmidt', username: 'anna_s', city: 'Berlin' },
  { firstName: 'Max', lastName: 'Weber', username: 'maxw', city: 'Hamburg' },
  { firstName: 'Olga', lastName: 'Koval', username: 'olga_k', city: 'München' },
  { firstName: 'Ivan', lastName: 'Petrov', username: 'ivan_p', city: 'Köln' },
  { firstName: 'Lena', lastName: 'Müller', username: 'lena_m', city: 'Frankfurt' },
  { firstName: 'Dmitry', lastName: 'Bondar', username: 'dmitry_b', city: 'Stuttgart' },
  { firstName: 'Sofia', lastName: 'Hoffmann', username: 'sofia_h', city: 'Düsseldorf' },
  { firstName: 'Alex', lastName: 'Neumann', username: 'alex_n', city: 'Leipzig' },
  { firstName: 'Maria', lastName: 'Braun', username: 'maria_b', city: 'Dresden' },
  { firstName: 'Nikita', lastName: 'Fischer', username: 'nikita_f', city: 'Hannover' },
];

function hoursAgo(h: number) {
  return new Date(Date.now() - h * 60 * 60 * 1000);
}

async function main() {
  console.log('Seeding ayn_marketplace…');

  // Re-run safe: remove previous seed users (cascades listings + businesses)
  await prisma.user.deleteMany({
    where: { email: { endsWith: '@seed.tradeground.local' } },
  });

  const sellerIds: number[] = [];
  for (let i = 0; i < SELLERS.length; i++) {
    const s = SELLERS[i];
    const user = await prisma.user.create({
      data: {
        email: `seller${i + 1}@seed.tradeground.local`,
        emailVerifiedAt: new Date(),
        name: `${s.firstName} ${s.lastName}`,
        firstName: s.firstName,
        lastName: s.lastName,
        username: s.username,
        phone: `+49170${String(1000000 + i).slice(-7)}`,
        agreementAccepted: true,
        hasUsedFreeAd: true,
        listingPackagesBalance: 50,
        telegramId: BigInt(900000000 + i),
      },
    });
    sellerIds.push(user.id);
  }

  for (let i = 0; i < BUSINESSES.length; i++) {
    const b = BUSINESSES[i];
    const owner = await prisma.user.create({
      data: {
        email: `biz${i + 1}@seed.tradeground.local`,
        emailVerifiedAt: new Date(),
        name: b.name,
        firstName: b.name.split(' ')[0],
        lastName: 'Business',
        username: `biz_${i + 1}`,
        phone: `+49171${String(1000000 + i).slice(-7)}`,
        agreementAccepted: true,
        rating: b.rating,
        reviewsCount: b.reviews,
        telegramId: BigInt(910000000 + i),
      },
    });
    await prisma.businessProfile.create({
      data: {
        userId: owner.id,
        businessName: b.name,
        description: b.description,
        category: b.category,
        city: b.city,
        coverImage: b.cover,
        logo: b.cover,
        plan: 'business',
        subscriptionStatus: 'active',
        isPublished: true,
        subscriptionEndsAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        phone: `+49171${String(1000000 + i).slice(-7)}`,
        telegram: `biz_${i + 1}`,
        website: 'https://seed.tradeground.local',
      },
    });
  }

  let listingCount = 0;
  const freeTitles = new Set(['Отдам вещи', 'Бесплатно: книги для немецкого']);

  for (const cat of CATEGORIES) {
    for (let n = 0; n < cat.titles.length; n++) {
      for (let copy = 0; copy < 2; copy++) {
        const title =
          copy === 0 ? cat.titles[n] : `${cat.titles[n]} (${CITIES[(n + copy) % CITIES.length]})`;
        const priceRaw = cat.prices[n % cat.prices.length];
        const isFree = priceRaw === '0' || freeTitles.has(title) || title.startsWith('Отдам');
        const city = CITIES[(listingCount + n) % CITIES.length];
        const userId = sellerIds[listingCount % sellerIds.length];
        const img = IMAGES[listingCount % IMAGES.length];
        const img2 = IMAGES[(listingCount + 3) % IMAGES.length];
        const published = hoursAgo(listingCount % 72);

        await prisma.listing.create({
          data: {
            userId,
            title,
            description: `${title}. Состояние хорошее, самовывоз из ${city}. Пишите в Telegram.`,
            tags: JSON.stringify(['seed']),
            price: isFree ? '0' : priceRaw,
            currency: 'EUR',
            isFree,
            category: cat.id,
            location: city,
            condition: ['new', 'like_new', 'good', 'fair'][listingCount % 4],
            status: 'active',
            moderationStatus: 'approved',
            images: JSON.stringify([img, img2]),
            optimizedImages: JSON.stringify([img, img2]),
            views: 20 + ((listingCount * 17) % 400),
            publishedAt: published,
            moderatedAt: published,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            profileType: listingCount % 7 === 0 ? 'business' : 'personal',
          },
        });
        listingCount += 1;
      }
    }
  }

  // Extra free / searchable items
  const extras = [
    { title: 'Отдам вещи', price: '0', free: true, category: 'home' },
    { title: 'Бесплатно: книги для немецкого', price: '0', free: true, category: 'home' },
    { title: 'iPhone 12 чехол', price: '15', free: false, category: 'electronics' },
    { title: 'PlayStation 5', price: '420', free: false, category: 'electronics' },
    { title: 'Квартира Berlin Mitte', price: '1200', free: false, category: 'realestate' },
  ];
  for (let i = 0; i < extras.length; i++) {
    const e = extras[i];
    await prisma.listing.create({
      data: {
        userId: sellerIds[i % sellerIds.length],
        title: e.title,
        description: `${e.title}. Подробности по запросу.`,
        price: e.price,
        currency: 'EUR',
        isFree: e.free,
        category: e.category,
        location: CITIES[i % CITIES.length],
        condition: 'good',
        status: 'active',
        moderationStatus: 'approved',
        tags: JSON.stringify(['seed']),
        images: JSON.stringify([IMAGES[i % IMAGES.length]]),
        optimizedImages: JSON.stringify([IMAGES[i % IMAGES.length]]),
        views: 50 + i * 10,
        publishedAt: hoursAgo(i + 1),
        moderatedAt: hoursAgo(i + 1),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
    listingCount += 1;
  }

  const counts = await Promise.all([
    prisma.user.count(),
    prisma.listing.count({ where: { status: 'active' } }),
    prisma.businessProfile.count({ where: { isPublished: true } }),
  ]);

  console.log(`Done. users=${counts[0]} activeListings=${counts[1]} businesses=${counts[2]} (created listings≈${listingCount})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
