/**
 * Local demo seed for TradeGround web.
 * Usage: cd web && DATABASE_URL=... npx tsx scripts/seed-demo.ts
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const SEED_PASSWORD_HASH = bcrypt.hashSync('TradeLocal123', 10);

const prisma = new PrismaClient();

const unsplash = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;

const IMAGES = [
  unsplash('photo-1586023492125-27b2c045efd7'),
  unsplash('photo-1555041469-a586c61ea9bc'),
  unsplash('photo-1523275335684-37898b6baf30'),
  unsplash('photo-1542291026-7eec264c27ff'),
  unsplash('photo-1571019614242-c5c5dee9f50b'),
  unsplash('photo-1575537302964-96cd47c06b1b'),
  unsplash('photo-1560448204-e02f11c3d0e2'),
  unsplash('photo-1502672260266-1c1ef2d93688'),
  unsplash('photo-1484154218962-a197022b5858'),
  unsplash('photo-1493663284031-b7e3aefcae8e'),
  unsplash('photo-1618220179428-22790b461013'),
  unsplash('photo-1616486338812-3dadae4b4ace'),
  unsplash('photo-1592750475338-74b7b21085ab'),
  unsplash('photo-1517336714731-489689fd1ca8'),
  unsplash('photo-1505740420928-5e560c06d30e'),
  unsplash('photo-1526170375885-4d8ecf77b99f'),
  unsplash('photo-1560448204-603b3fc33ddc'),
  unsplash('photo-1556911220-bff31c812dba'),
  unsplash('photo-1496181133206-80ce9b88a853'),
  unsplash('photo-1484704849700-f032a568e944'),
];

const CATEGORY_IMAGES: Record<string, string[]> = {
  home: [
    unsplash('photo-1586023492125-27b2c045efd7'),
    unsplash('photo-1484154218962-a197022b5858'),
    unsplash('photo-1502672260266-1c1ef2d93688'),
    unsplash('photo-1618220179428-22790b461013'),
  ],
  furniture: [
    unsplash('photo-1555041469-a586c61ea9bc'),
    unsplash('photo-1493663284031-b7e3aefcae8e'),
    unsplash('photo-1616486338812-3dadae4b4ace'),
    unsplash('photo-1560448204-603b3fc33ddc'),
  ],
  fashion: [
    unsplash('photo-1542291026-7eec264c27ff'),
    unsplash('photo-1575537302964-96cd47c06b1b'),
    unsplash('photo-1523275335684-37898b6baf30'),
    unsplash('photo-1521572163474-6864f9cf17ab'),
  ],
  electronics: [
    unsplash('photo-1592750475338-74b7b21085ab'),
    unsplash('photo-1517336714731-489689fd1ca8'),
    unsplash('photo-1505740420928-5e560c06d30e'),
    unsplash('photo-1526170375885-4d8ecf77b99f'),
    unsplash('photo-1496181133206-80ce9b88a853'),
    unsplash('photo-1484704849700-f032a568e944'),
  ],
  appliances: [
    unsplash('photo-1556911220-bff31c812dba'),
    unsplash('photo-1571175443880-49e1d25b2bc5'),
    unsplash('photo-1585659722983-3a675dabf23d'),
    unsplash('photo-1517668808822-9ebb02f2a0e6'),
  ],
  hobby_sports: [
    unsplash('photo-1571019614242-c5c5dee9f50b'),
    unsplash('photo-1485965120184-e220f721d03e'),
    unsplash('photo-1511379938547-c1f69419868d'),
    unsplash('photo-1579952363873-27f3bade9f55'),
  ],
  kids: [
    unsplash('photo-1515488042361-ee00e0ddd4e4'),
    unsplash('photo-1503454537195-1dcabb73ffb9'),
    unsplash('photo-1566576912321-d58ddd7a6088'),
    unsplash('photo-1596461404969-9ae70f2830c1'),
  ],
  auto: [
    unsplash('photo-1486262715619-67b85e0b08d3'),
    unsplash('photo-1492144534655-ae79c964c9d7'),
    unsplash('photo-1503376780353-7e6692767b70'),
    unsplash('photo-1489824904134-891ab64532f1'),
  ],
  realestate: [
    unsplash('photo-1560448204-e02f11c3d0e2'),
    unsplash('photo-1502672260266-1c1ef2d93688'),
    unsplash('photo-1560448204-603b3fc33ddc'),
    unsplash('photo-1493809842364-78817add7ffb'),
  ],
  beauty_wellness: [
    unsplash('photo-1522335789203-aabd1fc54bc9'),
    unsplash('photo-1487412947147-5cebf100ffc2'),
    unsplash('photo-1512496015851-a90fb38ba796'),
    unsplash('photo-1596462502278-27bfdc403348'),
  ],
  pets: [
    unsplash('photo-1587300003388-59208cc962cb'),
    unsplash('photo-1514888286974-6c03e2ca1dba'),
    unsplash('photo-1450778869180-41d0601e046e'),
    unsplash('photo-1548199973-03cce0bbc87b'),
  ],
  food_gastro: [
    unsplash('photo-1495474472287-4d71bcdd2085'),
    unsplash('photo-1504674900247-0877df9cc836'),
    unsplash('photo-1511920170033-f8396924c348'),
    unsplash('photo-1464965911861-746a04b4bca6'),
  ],
  services_work: [
    unsplash('photo-1581578731548-c64695cc6952'),
    unsplash('photo-1521791136064-7986c2920216'),
    unsplash('photo-1454165804606-c3d57bc86b40'),
    unsplash('photo-1522202176988-66273c2fd55f'),
  ],
};

const TITLE_IMAGES: Array<{ match: RegExp; images: [string, string] }> = [
  {
    match: /iphone|чехол/i,
    images: [unsplash('photo-1592750475338-74b7b21085ab'), unsplash('photo-1510557880182-3d4d3cba35a5')],
  },
  {
    match: /macbook|монитор|ssd|клавиатура|веб-камера|playstation|планшет/i,
    images: [unsplash('photo-1517336714731-489689fd1ca8'), unsplash('photo-1496181133206-80ce9b88a853')],
  },
  {
    match: /наушник/i,
    images: [unsplash('photo-1505740420928-5e560c06d30e'), unsplash('photo-1484704849700-f032a568e944')],
  },
  {
    match: /кроссовк|ботинк/i,
    images: [unsplash('photo-1542291026-7eec264c27ff'), unsplash('photo-1575537302964-96cd47c06b1b')],
  },
  {
    match: /диван|кресло|кровать|комод|шкаф|стеллаж|тумба|стол/i,
    images: [unsplash('photo-1555041469-a586c61ea9bc'), unsplash('photo-1493663284031-b7e3aefcae8e')],
  },
  {
    match: /квартир|студия|дом с садом|комната|пентхаус|апартамент|дача/i,
    images: [unsplash('photo-1502672260266-1c1ef2d93688'), unsplash('photo-1560448204-e02f11c3d0e2')],
  },
];

function listingImages(category: string, index: number, title = ''): [string, string] {
  const titled = TITLE_IMAGES.find((row) => row.match.test(title));
  if (titled) return titled.images;
  const pool = CATEGORY_IMAGES[category] || IMAGES;
  return [pool[index % pool.length], pool[(index + 1) % pool.length]];
}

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
    category: 'home_services',
    subcategory: JSON.stringify(['furniture_assembly']),
    cover: unsplash('photo-1555041469-a586c61ea9bc'),
    rating: 4.9,
    reviews: 128,
  },
  {
    name: 'Klar Logistik',
    description: 'Доставка по Германии',
    city: 'Hamburg',
    category: 'auto_transport',
    subcategory: JSON.stringify(['shipping']),
    cover: unsplash('photo-1601584115197-04ecc0da31d7'),
    rating: 5,
    reviews: 64,
  },
  {
    name: 'Auto Werkstatt',
    description: 'СТО и диагностика',
    city: 'München',
    category: 'auto_transport',
    subcategory: JSON.stringify(['car_service']),
    cover: unsplash('photo-1486262715619-67b85e0b08d3'),
    rating: 4.8,
    reviews: 91,
  },
  {
    name: 'Beauty Studio',
    description: 'Салон красоты',
    city: 'Köln',
    category: 'beauty_care',
    subcategory: JSON.stringify(['hairdresser', 'manicure']),
    cover: unsplash('photo-1560066984-138dadb4c035'),
    rating: 5,
    reviews: 42,
  },
  {
    name: 'Home Clean Pro',
    description: 'Уборка квартир и офисов',
    city: 'Frankfurt',
    category: 'home_services',
    subcategory: JSON.stringify(['cleaning']),
    cover: unsplash('photo-1581578731548-c64695cc6952'),
    rating: 4.7,
    reviews: 73,
  },
  {
    name: 'TechFix Digital',
    description: 'Ремонт телефонов и ноутбуков',
    city: 'Berlin',
    category: 'it_marketing',
    subcategory: JSON.stringify(['it_services']),
    cover: unsplash('photo-1517336714731-489689fd1ca8'),
    rating: 4.6,
    reviews: 55,
  },
  {
    name: 'Pet Care Plus',
    description: 'Уход за животными',
    city: 'Stuttgart',
    category: 'other',
    subcategory: JSON.stringify(['custom:Уход за животными']),
    cover: unsplash('photo-1450778869180-41d0601e046e'),
    rating: 4.9,
    reviews: 38,
  },
  {
    name: 'Immobilien Nord',
    description: 'Аренда и продажа жилья',
    city: 'Hamburg',
    category: 'real_estate',
    subcategory: JSON.stringify(['real_estate_agency']),
    cover: unsplash('photo-1560448204-e02f11c3d0e2'),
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
        passwordHash: SEED_PASSWORD_HASH,
        emailVerifiedAt: new Date(),
        name: `${s.firstName} ${s.lastName}`,
        firstName: s.firstName,
        lastName: s.lastName,
        username: s.username,
        phone: `+49170${String(1000000 + i).slice(-7)}`,
        agreementAccepted: true,
        hasUsedFreeAd: false,
        listingPackagesBalance: 50,
        telegramId: BigInt(900000000 + i),
        createdAt: new Date(Date.now() - (80 + i * 17) * 24 * 60 * 60 * 1000),
      },
    });
    sellerIds.push(user.id);
  }

  const bizOwnerIds: number[] = [];
  for (let i = 0; i < BUSINESSES.length; i++) {
    const b = BUSINESSES[i];
    const owner = await prisma.user.create({
      data: {
        email: `biz${i + 1}@seed.tradeground.local`,
        passwordHash: SEED_PASSWORD_HASH,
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
        subcategory: b.subcategory,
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
    bizOwnerIds.push(owner.id);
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
        const isBusinessListing = listingCount % 7 === 0;
        const userId = isBusinessListing
          ? bizOwnerIds[listingCount % bizOwnerIds.length]
          : sellerIds[listingCount % sellerIds.length];
        const [img, img2] = listingImages(cat.id, listingCount, title);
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
            profileType: isBusinessListing ? 'business' : 'personal',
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
        images: JSON.stringify(listingImages(e.category, i, e.title).slice(0, 1)),
        optimizedImages: JSON.stringify(listingImages(e.category, i, e.title).slice(0, 1)),
        views: 50 + i * 10,
        publishedAt: hoursAgo(i + 1),
        moderatedAt: hoursAgo(i + 1),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
    listingCount += 1;
  }

  const reviewAuthors = sellerIds.slice(0, 4);
  for (let i = 0; i < bizOwnerIds.length; i++) {
    const ratings: number[] = [];
    for (let r = 0; r < 3; r++) {
      const rating = 4 + ((i + r) % 2);
      ratings.push(rating);
      await prisma.review.create({
        data: {
          userId: reviewAuthors[r % reviewAuthors.length],
          targetId: bizOwnerIds[i],
          rating,
          comment:
            r === 0
              ? 'Всё прошло быстро и аккуратно, рекомендую.'
              : r === 1
                ? 'Хороший сервис, на связи в Telegram.'
                : 'Качество отличное, буду обращаться ещё.',
          hadTradeGroundContact: true,
        },
      });
    }
    await prisma.user.update({
      where: { id: bizOwnerIds[i] },
      data: {
        reviewsCount: ratings.length,
        rating: Number((ratings.reduce((sum, value) => sum + value, 0) / ratings.length).toFixed(1)),
      },
    });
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
