import { PrismaClient } from '@prisma/client';
import { getDatabaseConfigError, isPostgres, normalizeTelegramIdForDb, sqlUserTelegramIdWhere, tableExistsQuery, tableInfoQuery, toPgParams } from './dbSql';
import { withPrismaPool } from './prisma-url';

// Глобальна змінна для відстеження чи таблиця Favorite вже перевірена
let favoriteTableInitialized = false;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  currencyColumnChecked: boolean | undefined;
  currencyColumnExists: boolean | undefined;
  dbOptimized: boolean | undefined;
};

const datasourceUrl = withPrismaPool(process.env.DATABASE_URL, { connectionLimit: 5 });

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    // Вимкнути логування помилок Prisma - ми обробляємо їх вручну
    // Це приховує помилки "Execute returned results" для SQLite DDL команд
    log: [],
    ...(datasourceUrl ? { datasources: { db: { url: datasourceUrl } } } : {}),
  });

/** Автоматично адаптує raw SQL (? → $n, datetime('now') → NOW()) для PostgreSQL. */
function patchRawSql(client: PrismaClient) {
  const origQuery = client.$queryRawUnsafe.bind(client);
  const origExecute = client.$executeRawUnsafe.bind(client);

  function templateToParams(strings: TemplateStringsArray, values: unknown[]) {
    let sql = strings[0];
    for (let i = 0; i < values.length; i++) {
      sql += '?' + strings[i + 1];
    }
    return toPgParams(sql, values);
  }

  (client as any).$queryRawUnsafe = (sql: string, ...params: unknown[]) => {
    const { sql: q, params: p } = toPgParams(sql, params);
    return origQuery(q, ...p);
  };
  (client as any).$executeRawUnsafe = (sql: string, ...params: unknown[]) => {
    const { sql: q, params: p } = toPgParams(sql, params);
    return origExecute(q, ...p);
  };
  (client as any).$queryRaw = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const { sql: q, params: p } = templateToParams(strings, values);
    return origQuery(q, ...p);
  };
  (client as any).$executeRaw = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const { sql: q, params: p } = templateToParams(strings, values);
    return origExecute(q, ...p);
  };
}

patchRawSql(prisma);

// Always reuse one client per process (app + web share one Postgres — avoid leaks).
globalForPrisma.prisma = prisma;

// Оптимізуємо SQLite для кращої продуктивності та уникнення блокувань
let dbOptimized = globalForPrisma.dbOptimized ?? false;

// Створює додаткові індекси для оптимізації запитів
async function createAdditionalIndexes(): Promise<void> {
  // Створюємо індекси з обробкою помилок для кожного окремо
  // Деякі команди CREATE INDEX можуть повертати результати в SQLite, що викликає помилку
  const createIndexSafely = async (indexName: string, sql: string) => {
    try {
      await executeWithRetry(() => prisma.$executeRawUnsafe(sql));
    } catch (error: any) {
      // Ігноруємо помилки "Execute returned results" - це нормально для SQLite
      // Індекси все одно створюються або вже існують
      // Не логуємо цю помилку взагалі
      if (!error.message?.includes('Execute returned results') && 
          !error.message?.includes('already exists')) {
        if (process.env.NODE_ENV === 'development') {
          console.log(`Note: Could not create ${indexName}:`, error.message);
        }
      }
    }
  };

  // Listing індекси
  await createIndexSafely('idx_listing_publishedAt', `CREATE INDEX IF NOT EXISTS idx_listing_publishedAt ON Listing(publishedAt)`);
  await createIndexSafely('idx_listing_currency', `CREATE INDEX IF NOT EXISTS idx_listing_currency ON Listing(currency)`);
  await createIndexSafely('idx_listing_views', `CREATE INDEX IF NOT EXISTS idx_listing_views ON Listing(views)`);
  await createIndexSafely('idx_listing_condition', `CREATE INDEX IF NOT EXISTS idx_listing_condition ON Listing(condition)`);
  
  // Composite індекси для Listing
  await createIndexSafely('idx_listing_status_createdAt', `CREATE INDEX IF NOT EXISTS idx_listing_status_createdAt ON Listing(status, createdAt)`);
  await createIndexSafely('idx_listing_status_createdAt_desc', `CREATE INDEX IF NOT EXISTS idx_listing_status_createdAt_desc ON Listing(status, createdAt DESC)`);
  await createIndexSafely('idx_listing_category_status', `CREATE INDEX IF NOT EXISTS idx_listing_category_status ON Listing(category, status)`);
  await createIndexSafely('idx_listing_status_category', `CREATE INDEX IF NOT EXISTS idx_listing_status_category ON Listing(status, category)`);
  await createIndexSafely('idx_listing_status_condition', `CREATE INDEX IF NOT EXISTS idx_listing_status_condition ON Listing(status, condition)`);
  await createIndexSafely('idx_listing_status_currency', `CREATE INDEX IF NOT EXISTS idx_listing_status_currency ON Listing(status, currency)`);
  await createIndexSafely('idx_listing_status_views', `CREATE INDEX IF NOT EXISTS idx_listing_status_views ON Listing(status, views)`);
  await createIndexSafely('idx_listing_userId_status', `CREATE INDEX IF NOT EXISTS idx_listing_userId_status ON Listing(userId, status)`);
  await createIndexSafely('idx_listing_userId_category', `CREATE INDEX IF NOT EXISTS idx_listing_userId_category ON Listing(userId, category)`);
  await createIndexSafely('idx_listing_status_isFree_createdAt', `CREATE INDEX IF NOT EXISTS idx_listing_status_isFree_createdAt ON Listing(status, isFree, createdAt)`);

  // Favorite
  await createIndexSafely('idx_favorite_listingId', `CREATE INDEX IF NOT EXISTS idx_favorite_listingId ON Favorite(listingId)`);
  await createIndexSafely('idx_favorite_listingId_userId', `CREATE INDEX IF NOT EXISTS idx_favorite_listingId_userId ON Favorite(listingId, userId)`);
  
  // ViewHistory індекси
  await createIndexSafely('idx_viewhistory_viewerTelegramId', `CREATE INDEX IF NOT EXISTS idx_viewhistory_viewerTelegramId ON ViewHistory(viewerTelegramId)`);
  await createIndexSafely('idx_viewhistory_listing_viewer', `CREATE UNIQUE INDEX IF NOT EXISTS idx_viewhistory_listing_viewer ON ViewHistory(listingId, viewerTelegramId)`);
  
  // Transaction індекси
  await createIndexSafely('idx_transaction_status', `CREATE INDEX IF NOT EXISTS idx_transaction_status ON ${isPostgres() ? '"Transaction"' : '[Transaction]'}(status)`);
  await createIndexSafely('idx_transaction_createdAt', `CREATE INDEX IF NOT EXISTS idx_transaction_createdAt ON ${isPostgres() ? '"Transaction"' : '[Transaction]'}(createdAt)`);
  await createIndexSafely('idx_transaction_type_status', `CREATE INDEX IF NOT EXISTS idx_transaction_type_status ON ${isPostgres() ? '"Transaction"' : '[Transaction]'}(type, status)`);
  
  // Review індекси
  await createIndexSafely('idx_review_targetId', `CREATE INDEX IF NOT EXISTS idx_review_targetId ON Review(targetId)`);
  await createIndexSafely('idx_review_listingId', `CREATE INDEX IF NOT EXISTS idx_review_listingId ON Review(listingId)`);
  await createIndexSafely('idx_review_createdAt', `CREATE INDEX IF NOT EXISTS idx_review_createdAt ON Review(createdAt)`);
  
  // Link індекси
  await createIndexSafely('idx_link_linkName', `CREATE INDEX IF NOT EXISTS idx_link_linkName ON Link(linkName)`);
}

// Helper функція для безпечного виконання DDL команд в SQLite
async function executeDDLSafely(sql: string): Promise<void> {
  try {
    await prisma.$executeRawUnsafe(sql);
  } catch (error: any) {
    // Ігноруємо помилки "Execute returned results" - це нормальна поведінка SQLite для DDL команд
    // Команди все одно виконуються успішно
    if (!error.message?.includes('Execute returned results') && 
        !error.message?.includes('already exists')) {
      // Логуємо тільки реальні помилки
      if (process.env.NODE_ENV === 'development') {
        console.log('DDL command warning:', error.message);
      }
    }
  }
}

async function optimizeDatabase(): Promise<void> {
  if (dbOptimized) {
    return;
  }

  dbOptimized = true;
  globalForPrisma.dbOptimized = true;

  const configError = getDatabaseConfigError();
  if (configError) {
    if (process.env.NODE_ENV === 'development') {
      console.error('[db]', configError);
    }
    return;
  }

  if (isPostgres()) {
    // Індекси та схема — через prisma migrate deploy (Docker / entrypoint).
    return;
  }
}

// Викликаємо оптимізацію при ініціалізації (асинхронно, не блокуємо)
if (!dbOptimized) {
  // Запускаємо оптимізацію в фоні, не блокуємо ініціалізацію
  setImmediate(async () => {
    try {
      await optimizeDatabase();
      // Створюємо індекси для оптимізації SQL запитів
      const { createDatabaseIndexes } = await import('./db-indexes');
      await createDatabaseIndexes();
    } catch (err) {
      if (process.env.NODE_ENV === 'development') {
        console.log('Error optimizing database:', err);
      }
    }
  });
}

// Helper функція для виконання запитів з retry logic
export async function executeWithRetry<T>(
  queryFn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 100
): Promise<T> {
  let lastError: any;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await queryFn();
    } catch (error: any) {
      lastError = error;
      
      // Якщо помилка "database is locked", повторюємо з затримкою
      if (error.message?.includes('database is locked') || 
          error.message?.includes('SQLITE_BUSY') ||
          error.code === 'P2034') {
        
        if (attempt < maxRetries - 1) {
          // Експоненційна затримка: 100ms, 200ms, 400ms
          const delay = baseDelay * Math.pow(2, attempt);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
      }
      
      // Для інших помилок - не повторюємо
      throw error;
    }
  }
  
  throw lastError;
}

// Кешуємо результат перевірки колонки currency
let currencyColumnChecked = globalForPrisma.currencyColumnChecked ?? false;
let currencyColumnExists = globalForPrisma.currencyColumnExists ?? false;
let optimizedImagesColumnChecked = false;
let optimizedImagesColumnExists = false;
let viewHistoryTableChecked = false;

export async function queryRawUnsafe<T>(sql: string, ...params: unknown[]): Promise<T> {
  return executeWithRetry(() => prisma.$queryRawUnsafe(sql, ...params) as Promise<T>);
}

export async function executeRawUnsafe(sql: string, ...params: unknown[]): Promise<number> {
  return executeWithRetry(() => prisma.$executeRawUnsafe(sql, ...params));
}

export async function ensureCurrencyColumn(): Promise<boolean> {
  // Якщо вже перевіряли - повертаємо кешований результат
  if (currencyColumnChecked) {
    return currencyColumnExists;
  }

  try {
    // Перевіряємо, чи існує колонка currency
    const tableInfo = await queryRawUnsafe<Array<{ name: string; type: string }>>(tableInfoQuery('Listing'));
    
    currencyColumnExists = tableInfo.some(col => col.name === 'currency');
    currencyColumnChecked = true;
    
    // Зберігаємо в глобальну змінну для кешування
    globalForPrisma.currencyColumnChecked = true;
    globalForPrisma.currencyColumnExists = currencyColumnExists;

    // Якщо колонки немає, намагаємося її додати (тільки один раз)
    if (!currencyColumnExists) {
      try {
        await prisma.$executeRawUnsafe(`
          ALTER TABLE Listing ADD COLUMN currency TEXT
        `);
        currencyColumnExists = true;
        globalForPrisma.currencyColumnExists = true;
        console.log('Currency column added successfully');
      } catch (error: any) {
        // Якщо колонка вже існує або база заблокована - це нормально
        if (error.message?.includes('duplicate column name') || 
            error.message?.includes('duplicate column') ||
            error.message?.includes('already exists')) {
          currencyColumnExists = true;
          globalForPrisma.currencyColumnExists = true;
        } else if (error.message?.includes('database is locked')) {
          // Якщо база заблокована - просто логуємо, не блокуємо запит
          console.log('Note: Database is locked, currency column will be added later');
        } else {
          console.log('Note: Could not add currency column:', error.message);
        }
      }
    }

    return currencyColumnExists;
  } catch (error: any) {
    console.log('Note: Could not check currency column:', error.message);
    // Якщо не вдалося перевірити - припускаємо, що колонки немає
    currencyColumnChecked = true;
    globalForPrisma.currencyColumnChecked = true;
    return false;
  }
}

// Кешуємо результат перевірки колонки optimizedImages
export async function ensureOptimizedImagesColumn(): Promise<boolean> {
  // Якщо вже перевіряли - повертаємо кешований результат
  if (optimizedImagesColumnChecked) {
    return optimizedImagesColumnExists;
  }

  try {
    // Перевіряємо, чи існує колонка optimizedImages
    const tableInfo = await queryRawUnsafe<Array<{ name: string; type: string }>>(tableInfoQuery('Listing'));
    
    optimizedImagesColumnExists = tableInfo.some(col => col.name === 'optimizedImages');
    optimizedImagesColumnChecked = true;

    // Якщо колонки немає, намагаємося її додати (тільки один раз)
    if (!optimizedImagesColumnExists) {
      try {
        await prisma.$executeRawUnsafe(`
          ALTER TABLE Listing ADD COLUMN optimizedImages TEXT
        `);
        optimizedImagesColumnExists = true;
        console.log('OptimizedImages column added successfully');
      } catch (error: any) {
        // Якщо колонка вже існує або база заблокована - це нормально
        if (error.message?.includes('duplicate column name') || 
            error.message?.includes('duplicate column') ||
            error.message?.includes('already exists')) {
          optimizedImagesColumnExists = true;
        } else if (error.message?.includes('database is locked')) {
          // Якщо база заблокована - просто логуємо, не блокуємо запит
          console.log('Note: Database is locked, optimizedImages column will be added later');
        } else {
          console.log('Note: Could not add optimizedImages column:', error.message);
        }
      }
    }

    return optimizedImagesColumnExists;
  } catch (error: any) {
    console.log('Note: Could not check optimizedImages column:', error.message);
    // Якщо не вдалося перевірити - припускаємо, що колонки немає
    optimizedImagesColumnChecked = true;
    return false;
  }
}

let listingApiRawColumnsReady = false;

/**
 * Колонки для raw SQL у /api/listings (старі SQLite без міграцій Prisma).
 */
export async function ensureListingApiRawColumns(): Promise<void> {
  if (listingApiRawColumnsReady) return;
  try {
    const tableInfo = (await queryRawUnsafe<Array<{ name: string }>>(
      tableInfoQuery('Listing')
    )) as Array<{ name: string }>;
    const names = new Set(tableInfo.map((c) => c.name));

    const pg = isPostgres();

    const addColumn = async (col: string, ddl: string) => {
      if (names.has(col)) return;
      try {
        await prisma.$executeRawUnsafe(ddl);
        names.add(col);
      } catch (error: any) {
        const msg = String(error?.message || error || '');
        if (
          msg.includes('duplicate column name') ||
          msg.includes('duplicate column') ||
          msg.includes('already exists')
        ) {
          names.add(col);
        } else {
          // Always log — silent PG DATETIME failures previously hid missing notify columns.
          console.warn(`[ensureListingApiRawColumns] Could not add Listing.${col}:`, msg);
        }
      }
    };

    // PG rejects DATETIME; use TIMESTAMP + IF NOT EXISTS. SQLite keeps DATETIME.
    if (pg) {
      await addColumn('expiresAt', `ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP`);
      await addColumn(
        'moderationStatus',
        `ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "moderationStatus" TEXT DEFAULT 'approved'`
      );
      await addColumn(
        'rejectionReason',
        `ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT`
      );
      await addColumn(
        'optimizedImages',
        `ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "optimizedImages" TEXT`
      );
      await addColumn(
        'favoriteBoost',
        `ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "favoriteBoost" INTEGER NOT NULL DEFAULT 0`
      );
      await addColumn(
        'autoRenew',
        `ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "autoRenew" INTEGER NOT NULL DEFAULT 0`
      );
      await addColumn(
        'previousPrice',
        `ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "previousPrice" TEXT`
      );
      await addColumn(
        'priceChangedAt',
        `ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "priceChangedAt" TIMESTAMP`
      );
      await addColumn(
        'profileType',
        `ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "profileType" TEXT NOT NULL DEFAULT 'personal'`
      );
      await addColumn(
        'createdVia',
        `ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "createdVia" TEXT NOT NULL DEFAULT 'mini_app'`
      );
      await addColumn(
        'businessFollowersNotifiedAt',
        `ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "businessFollowersNotifiedAt" TIMESTAMP`
      );
      await addColumn(
        'movedFromPersonal',
        `ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "movedFromPersonal" BOOLEAN NOT NULL DEFAULT false`
      );
    } else {
      await addColumn('expiresAt', 'ALTER TABLE Listing ADD COLUMN expiresAt DATETIME');
      await addColumn(
        'moderationStatus',
        `ALTER TABLE Listing ADD COLUMN moderationStatus TEXT DEFAULT 'approved'`
      );
      await addColumn('rejectionReason', 'ALTER TABLE Listing ADD COLUMN rejectionReason TEXT');
      await addColumn('optimizedImages', 'ALTER TABLE Listing ADD COLUMN optimizedImages TEXT');
      await addColumn(
        'favoriteBoost',
        'ALTER TABLE Listing ADD COLUMN favoriteBoost INTEGER NOT NULL DEFAULT 0'
      );
      await addColumn(
        'autoRenew',
        'ALTER TABLE Listing ADD COLUMN autoRenew INTEGER NOT NULL DEFAULT 0'
      );
      await addColumn('previousPrice', 'ALTER TABLE Listing ADD COLUMN previousPrice TEXT');
      await addColumn('priceChangedAt', 'ALTER TABLE Listing ADD COLUMN priceChangedAt DATETIME');
      await addColumn(
        'profileType',
        `ALTER TABLE Listing ADD COLUMN profileType TEXT NOT NULL DEFAULT 'personal'`
      );
      await addColumn(
        'createdVia',
        `ALTER TABLE Listing ADD COLUMN createdVia TEXT NOT NULL DEFAULT 'mini_app'`
      );
      await addColumn(
        'businessFollowersNotifiedAt',
        'ALTER TABLE Listing ADD COLUMN businessFollowersNotifiedAt DATETIME'
      );
      await addColumn(
        'movedFromPersonal',
        'ALTER TABLE Listing ADD COLUMN movedFromPersonal INTEGER NOT NULL DEFAULT 0'
      );
    }

    if (names.has('optimizedImages')) {
      optimizedImagesColumnExists = true;
      optimizedImagesColumnChecked = true;
    }

    listingApiRawColumnsReady = true;
  } catch (error: any) {
    listingApiRawColumnsReady = true;
    if (process.env.NODE_ENV === 'development') {
      console.log('ensureListingApiRawColumns:', error.message);
    }
  }
}

let userApiRawColumnsReady = false;

/**
 * Колонки User для raw SQL (старі SQLite без повної міграції Prisma).
 */
export async function ensureUserApiRawColumns(): Promise<void> {
  if (userApiRawColumnsReady) return;
  try {
    const tableInfo = (await queryRawUnsafe<Array<{ name: string }>>(
      tableInfoQuery('User')
    )) as Array<{ name: string }>;
    const names = new Set(tableInfo.map((c) => c.name));

    const addColumn = async (col: string, ddl: string) => {
      if (names.has(col)) return;
      try {
        await prisma.$executeRawUnsafe(ddl);
        names.add(col);
      } catch (error: any) {
        if (
          error.message?.includes('duplicate column name') ||
          error.message?.includes('duplicate column') ||
          error.message?.includes('already exists')
        ) {
          names.add(col);
        } else if (process.env.NODE_ENV === 'development') {
          console.log(`Note: Could not add User.${col}:`, error.message);
        }
      }
    };

    await addColumn(
      'listingPackagesBalance',
      'ALTER TABLE User ADD COLUMN listingPackagesBalance INTEGER DEFAULT 1'
    );
    await addColumn(
      'hasUsedFreeAd',
      'ALTER TABLE User ADD COLUMN hasUsedFreeAd INTEGER DEFAULT 0'
    );
    await addColumn(
      'agreementAccepted',
      'ALTER TABLE User ADD COLUMN agreementAccepted INTEGER DEFAULT 0'
    );

    if (
      names.has('listingPackagesBalance') &&
      names.has('hasUsedFreeAd') &&
      names.has('agreementAccepted')
    ) {
      userApiRawColumnsReady = true;
    }
  } catch (error: any) {
    if (process.env.NODE_ENV === 'development') {
      console.log('ensureUserApiRawColumns:', error.message);
    }
  }
}

// Кешуємо створення таблиці ViewHistory
export async function ensureViewHistoryTable(): Promise<void> {
  if (viewHistoryTableChecked) {
    return;
  }

  try {
    // Перевіряємо, чи таблиця існує (з retry)
    const tableInfo = await executeWithRetry(() =>
      queryRawUnsafe<Array<{ name: string }>>(tableExistsQuery('ViewHistory'))
    );
    
    if (tableInfo.length === 0) {
      // Створюємо таблицю тільки якщо її немає (з безпечною обробкою)
      try {
        await executeWithRetry(() =>
          prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS ViewHistory (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              listingId INTEGER NOT NULL,
              viewerTelegramId INTEGER,
              viewedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              userAgent TEXT,
              ipAddress TEXT,
              FOREIGN KEY (listingId) REFERENCES Listing(id) ON DELETE CASCADE
            )
          `)
        );
      } catch (error: any) {
        // Ігноруємо помилки "Execute returned results" - це нормально для SQLite
        // Не логуємо цю помилку взагалі
        if (!error.message?.includes('Execute returned results') && 
            !error.message?.includes('already exists')) {
          if (process.env.NODE_ENV === 'development') {
            console.log('Note: Could not create ViewHistory table:', error.message);
          }
        }
      }
    } else {
      // Перевіряємо, чи є колонка viewerTelegramId
      try {
        const columns = await queryRawUnsafe<Array<{ name: string; type: string }>>(
          tableInfoQuery('ViewHistory')
        );
        
        const hasViewerTelegramId = columns.some(col => col.name === 'viewerTelegramId');
        if (!hasViewerTelegramId) {
          try {
            await executeWithRetry(() =>
              prisma.$executeRawUnsafe(`
                ALTER TABLE ViewHistory ADD COLUMN viewerTelegramId INTEGER
              `)
            );
          } catch (error: any) {
            // Ігноруємо помилки "Execute returned results" та "duplicate column"
            if (!error.message?.includes('Execute returned results') && 
                !error.message?.includes('duplicate column') && 
                !error.message?.includes('already exists')) {
              console.log('Note: Could not add viewerTelegramId column:', error.message);
            }
          }
        }
      } catch (error: any) {
        // Якщо не вдалося додати колонку - це нормально (може вже існувати)
        if (!error.message?.includes('duplicate column') && !error.message?.includes('already exists')) {
          console.log('Note: Could not add viewerTelegramId column:', error.message);
        }
      }
    }
    
    // Створюємо індекси (з безпечною обробкою помилок)
    const createIndexSafely = async (indexName: string, sql: string) => {
      try {
        await executeWithRetry(() => prisma.$executeRawUnsafe(sql));
      } catch (error: any) {
        // Ігноруємо помилки "Execute returned results" - це нормально для SQLite
        if (!error.message?.includes('Execute returned results')) {
          console.log(`Note: Could not create ${indexName}:`, error.message);
        }
      }
    };
    
    await createIndexSafely('idx_viewhistory_listingId', `
      CREATE INDEX IF NOT EXISTS idx_viewhistory_listingId ON ViewHistory(listingId)
    `);
    await createIndexSafely('idx_viewhistory_viewerTelegramId', `
      CREATE INDEX IF NOT EXISTS idx_viewhistory_viewerTelegramId ON ViewHistory(viewerTelegramId)
    `);
    await createIndexSafely('idx_viewhistory_viewedAt', `
      CREATE INDEX IF NOT EXISTS idx_viewhistory_viewedAt ON ViewHistory(viewedAt)
    `);
    await createIndexSafely('idx_viewhistory_listing_viewer', `
      CREATE UNIQUE INDEX IF NOT EXISTS idx_viewhistory_listing_viewer ON ViewHistory(listingId, viewerTelegramId)
    `);
    
    viewHistoryTableChecked = true;
  } catch (error: any) {
    // Якщо помилка - просто логуємо, не блокуємо запит
    console.log('Note: Could not ensure ViewHistory table:', error.message);
    viewHistoryTableChecked = true; // Відмічаємо як перевірене, щоб не повторювати
  }
}

// Кешуємо створення таблиці Favorite
let favoriteTableChecked = false;

export async function ensureFavoriteTable(): Promise<void> {
  // Якщо таблиця вже ініціалізована глобально, не перевіряємо знову
  if (favoriteTableInitialized || favoriteTableChecked) {
    return;
  }

  try {
    // Перевіряємо, чи таблиця існує (з retry)
    const tableInfo = await executeWithRetry(() =>
      queryRawUnsafe<Array<{ name: string }>>(tableExistsQuery('Favorite'))
    );
    
    if (tableInfo.length === 0) {
      // Створюємо таблицю тільки якщо її немає (з безпечною обробкою)
      try {
        await executeWithRetry(() =>
          prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS Favorite (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              userId INTEGER NOT NULL,
              listingId INTEGER NOT NULL,
              createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (userId) REFERENCES User(id) ON DELETE CASCADE,
              FOREIGN KEY (listingId) REFERENCES Listing(id) ON DELETE CASCADE,
              UNIQUE(userId, listingId)
            )
          `)
        );
        // Таблиця створена успішно
      } catch (error: any) {
        // Ігноруємо помилки "Execute returned results" - це нормально для SQLite
        // CREATE TABLE IF NOT EXISTS може повертати результати, але таблиця все одно створюється
        // Не логуємо цю помилку взагалі
        if (!error.message?.includes('Execute returned results') && 
            !error.message?.includes('already exists')) {
          // Логуємо тільки реальні помилки
          if (process.env.NODE_ENV === 'development') {
            console.log('Note: Could not create Favorite table:', error.message);
          }
        }
      }
    }
    
    // Створюємо індекси (з безпечною обробкою помилок)
    const createIndexSafely = async (indexName: string, sql: string) => {
      try {
        await executeWithRetry(() => prisma.$executeRawUnsafe(sql));
      } catch (error: any) {
        // Ігноруємо помилки "Execute returned results" - це нормально для SQLite
        if (!error.message?.includes('Execute returned results')) {
          console.log(`Note: Could not create ${indexName}:`, error.message);
        }
      }
    };
    
    await createIndexSafely('idx_favorite_userId', `
      CREATE INDEX IF NOT EXISTS idx_favorite_userId ON Favorite(userId)
    `);
    await createIndexSafely('idx_favorite_listingId', `
      CREATE INDEX IF NOT EXISTS idx_favorite_listingId ON Favorite(listingId)
    `);
    
    favoriteTableChecked = true;
    favoriteTableInitialized = true; // Відмічаємо глобально
  } catch (error: any) {
    // Якщо помилка - просто логуємо, не блокуємо запит
    if (process.env.NODE_ENV === 'development') {
      console.log('Note: Could not ensure Favorite table:', error.message);
    }
    favoriteTableChecked = true; // Відмічаємо як перевірене, щоб не повторювати
    favoriteTableInitialized = true; // Відмічаємо глобально навіть при помилці
  }
}

let citySubscriptionTableChecked = false;

export async function ensureCitySubscriptionTable(): Promise<void> {
  if (citySubscriptionTableChecked) {
    return;
  }

  try {
    const tableInfo = await executeWithRetry(() =>
      queryRawUnsafe<Array<{ name: string }>>(tableExistsQuery('CitySubscription'))
    );

    if (tableInfo.length === 0) {
      try {
        await executeWithRetry(() =>
          prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS CitySubscription (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              userId INTEGER NOT NULL,
              cityKey TEXT NOT NULL,
              createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (userId) REFERENCES User(id) ON DELETE CASCADE,
              UNIQUE(userId, cityKey)
            )
          `)
        );
      } catch (error: any) {
        if (!error.message?.includes('Execute returned results') &&
            !error.message?.includes('already exists')) {
          if (process.env.NODE_ENV === 'development') {
            console.log('Note: Could not create CitySubscription table:', error.message);
          }
        }
      }
    }

    const createIndexSafely = async (indexName: string, sql: string) => {
      try {
        await executeWithRetry(() => prisma.$executeRawUnsafe(sql));
      } catch (error: any) {
        if (!error.message?.includes('Execute returned results')) {
          if (process.env.NODE_ENV === 'development') {
            console.log(`Note: Could not create ${indexName}:`, error.message);
          }
        }
      }
    };

    await createIndexSafely('idx_citysubscription_userId', `
      CREATE INDEX IF NOT EXISTS idx_citysubscription_userId ON CitySubscription(userId)
    `);
    await createIndexSafely('idx_citysubscription_cityKey', `
      CREATE INDEX IF NOT EXISTS idx_citysubscription_cityKey ON CitySubscription(cityKey)
    `);

    // PG: ON CONFLICT потребує UNIQUE; таблиця могла з’явитись без нього
    try {
      await executeWithRetry(() =>
        prisma.$executeRawUnsafe(
          `CREATE UNIQUE INDEX IF NOT EXISTS CitySubscription_userId_cityKey_key
           ON CitySubscription(userId, cityKey)`
        )
      );
    } catch (error: any) {
      if (process.env.NODE_ENV === 'development') {
        console.log('Note: Could not ensure CitySubscription unique index:', error?.message);
      }
    }

    citySubscriptionTableChecked = true;
  } catch (error: any) {
    if (process.env.NODE_ENV === 'development') {
      console.log('Note: Could not ensure CitySubscription table:', error.message);
    }
    citySubscriptionTableChecked = true;
  }
}

let searchSubscriptionTableChecked = false;

async function searchSubscriptionHasEntityMode(): Promise<boolean> {
  if (isPostgres()) {
    const cols = await queryRawUnsafe<Array<{ column_name: string }>>(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public'
         AND lower(table_name) = lower(?)
         AND lower(column_name) = lower(?)`,
      'SearchSubscription',
      'entityMode'
    );
    return cols.length > 0;
  }
  const cols = await queryRawUnsafe<Array<{ name: string }>>(tableInfoQuery('SearchSubscription'));
  return cols.some((col) => String(col.name).toLowerCase() === 'entitymode');
}

function isBenignSearchSubscriptionAlterError(message: string): boolean {
  const msg = message.toLowerCase();
  return (
    msg.includes('already exists') ||
    msg.includes('duplicate column') ||
    msg.includes('execute returned results')
  );
}

/** Підписки на пошукові запити (ensure для PG/SQLite без окремої migrate на старих інстансах). */
export async function ensureSearchSubscriptionTable(): Promise<void> {
  if (searchSubscriptionTableChecked) {
    return;
  }

  try {
    const tableInfo = await executeWithRetry(() =>
      queryRawUnsafe<Array<{ name: string }>>(tableExistsQuery('SearchSubscription'))
    );

    if (tableInfo.length === 0) {
      try {
        await executeWithRetry(() =>
          prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS SearchSubscription (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              userId INTEGER NOT NULL,
              queryKey TEXT NOT NULL,
              queryText TEXT NOT NULL,
              entityMode TEXT NOT NULL DEFAULT 'listings',
              createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (userId) REFERENCES User(id) ON DELETE CASCADE,
              UNIQUE(userId, queryKey, entityMode)
            )
          `)
        );
      } catch (error: any) {
        if (
          !error.message?.includes('Execute returned results') &&
          !error.message?.includes('already exists')
        ) {
          if (process.env.NODE_ENV === 'development') {
            console.log('Note: Could not create SearchSubscription table:', error.message);
          }
        }
      }
    }

    let entityModeReady = false;
    try {
      await executeWithRetry(() =>
        prisma.$executeRawUnsafe(
          `ALTER TABLE SearchSubscription ADD COLUMN entityMode TEXT NOT NULL DEFAULT 'listings'`
        )
      );
      entityModeReady = true;
    } catch (error: any) {
      if (isBenignSearchSubscriptionAlterError(String(error?.message || ''))) {
        entityModeReady = true;
      } else {
        try {
          entityModeReady = await searchSubscriptionHasEntityMode();
        } catch {
          entityModeReady = false;
        }
      }
    }

    if (!entityModeReady) {
      console.error('[SearchSubscription] entityMode column is missing; subscribe insert skipped until repair');
      return;
    }

    const createIndexSafely = async (indexName: string, sql: string) => {
      try {
        await executeWithRetry(() => prisma.$executeRawUnsafe(sql));
      } catch (error: any) {
        if (!error.message?.includes('Execute returned results')) {
          if (process.env.NODE_ENV === 'development') {
            console.log(`Note: Could not create ${indexName}:`, error.message);
          }
        }
      }
    };

    await createIndexSafely(
      'idx_searchsubscription_userId',
      `CREATE INDEX IF NOT EXISTS idx_searchsubscription_userId ON SearchSubscription(userId)`
    );
    await createIndexSafely(
      'idx_searchsubscription_queryKey',
      `CREATE INDEX IF NOT EXISTS idx_searchsubscription_queryKey ON SearchSubscription(queryKey)`
    );

    // PG: ON CONFLICT потребує UNIQUE; таблиця могла з’явитись без нього
    try {
      await executeWithRetry(() =>
        prisma.$executeRawUnsafe(
          `CREATE UNIQUE INDEX IF NOT EXISTS SearchSubscription_userId_queryKey_entityMode_key
           ON SearchSubscription(userId, queryKey, entityMode)`
        )
      );
    } catch (error: any) {
      if (process.env.NODE_ENV === 'development') {
        console.log('Note: Could not ensure SearchSubscription unique index:', error?.message);
      }
    }

    searchSubscriptionTableChecked = true;
  } catch (error: any) {
    console.error('[SearchSubscription] ensure failed:', error?.message || error);
  }
}

let promotionPurchaseTableChecked = false;

/** Таблиця реклами (старі SQLite без prisma migrate). */
export async function ensurePromotionPurchaseTable(): Promise<void> {
  if (promotionPurchaseTableChecked) {
    return;
  }

  try {
    const tableInfo = await executeWithRetry(() =>
      queryRawUnsafe<Array<{ name: string }>>(tableExistsQuery('PromotionPurchase'))
    );

    if (tableInfo.length === 0) {
      try {
        await executeWithRetry(() =>
          prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS PromotionPurchase (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              userId INTEGER NOT NULL,
              listingId INTEGER,
              promotionType TEXT NOT NULL,
              price REAL NOT NULL,
              duration INTEGER NOT NULL DEFAULT 7,
              paymentMethod TEXT NOT NULL,
              status TEXT NOT NULL DEFAULT 'pending',
              invoiceId TEXT,
              startsAt DATETIME,
              endsAt DATETIME,
              createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (userId) REFERENCES User(id) ON DELETE CASCADE
            )
          `)
        );
      } catch (error: any) {
        if (!error.message?.includes('Execute returned results') &&
            !error.message?.includes('already exists')) {
          if (process.env.NODE_ENV === 'development') {
            console.log('Note: Could not create PromotionPurchase table:', error.message);
          }
        }
      }
    }

    const createIndexSafely = async (indexName: string, sql: string) => {
      try {
        await executeWithRetry(() => prisma.$executeRawUnsafe(sql));
      } catch (error: any) {
        if (!error.message?.includes('Execute returned results')) {
          if (process.env.NODE_ENV === 'development') {
            console.log(`Note: Could not create ${indexName}:`, error.message);
          }
        }
      }
    };

    await createIndexSafely('idx_promotion_userId', `
      CREATE INDEX IF NOT EXISTS idx_promotion_userId ON PromotionPurchase(userId)
    `);
    await createIndexSafely('idx_promotion_listingId', `
      CREATE INDEX IF NOT EXISTS idx_promotion_listingId ON PromotionPurchase(listingId)
    `);
    await createIndexSafely('idx_promotion_status', `
      CREATE INDEX IF NOT EXISTS idx_promotion_status ON PromotionPurchase(status)
    `);
    await createIndexSafely('idx_promotion_promotionType', `
      CREATE INDEX IF NOT EXISTS idx_promotion_promotionType ON PromotionPurchase(promotionType)
    `);
    await createIndexSafely('idx_promotion_createdAt', `
      CREATE INDEX IF NOT EXISTS idx_promotion_createdAt ON PromotionPurchase(createdAt)
    `);
    await createIndexSafely('idx_promotion_invoiceId', `
      CREATE INDEX IF NOT EXISTS idx_promotion_invoiceId ON PromotionPurchase(invoiceId)
    `);

    try {
      await executeWithRetry(() =>
        prisma.$executeRawUnsafe(
          `ALTER TABLE PromotionPurchase ADD COLUMN pricingSource TEXT NOT NULL DEFAULT 'catalog'`
        )
      );
    } catch (error: any) {
      const msg = String(error?.message || '');
      if (
        !msg.includes('duplicate column') &&
        !msg.includes('already exists') &&
        !msg.includes('Execute returned results')
      ) {
        if (process.env.NODE_ENV === 'development') {
          console.log('Note: Could not add PromotionPurchase.pricingSource:', msg);
        }
      }
    }

    await createIndexSafely('idx_promotion_pricingSource', `
      CREATE INDEX IF NOT EXISTS idx_promotion_pricingSource ON PromotionPurchase(pricingSource)
    `);

    promotionPurchaseTableChecked = true;
  } catch (error: any) {
    if (process.env.NODE_ENV === 'development') {
      console.log('Note: Could not ensure PromotionPurchase table:', error.message);
    }
    promotionPurchaseTableChecked = true;
  }
}

// Кешуємо створення таблиці UserSession
let userSessionTableChecked = false;

export async function ensureUserSessionTable(): Promise<void> {
  if (userSessionTableChecked) {
    return;
  }

  try {
    // Перевіряємо, чи таблиця існує
    const tableInfo = await executeWithRetry(() =>
      queryRawUnsafe<Array<{ name: string }>>(tableExistsQuery('UserSession'))
    );
    
    if (tableInfo.length === 0) {
      // Створюємо таблицю тільки якщо її немає
      try {
        await executeWithRetry(() =>
          prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS UserSession (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              userId INTEGER NOT NULL,
              telegramId BIGINT NOT NULL,
              lastActiveAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (userId) REFERENCES User(id) ON DELETE CASCADE,
              UNIQUE(userId, telegramId)
            )
          `)
        );
        
        // Створюємо індекси
        await executeWithRetry(() =>
          prisma.$executeRawUnsafe(`
            CREATE INDEX IF NOT EXISTS idx_usersession_userId ON UserSession(userId)
          `)
        ).catch(() => {});
        
        await executeWithRetry(() =>
          prisma.$executeRawUnsafe(`
            CREATE INDEX IF NOT EXISTS idx_usersession_telegramId ON UserSession(telegramId)
          `)
        ).catch(() => {});
        
        await executeWithRetry(() =>
          prisma.$executeRawUnsafe(`
            CREATE INDEX IF NOT EXISTS idx_usersession_lastActiveAt ON UserSession(lastActiveAt)
          `)
        ).catch(() => {});
      } catch (error: any) {
        if (!error.message?.includes('Execute returned results') && 
            !error.message?.includes('already exists')) {
          console.error('[UserSession] create table failed:', error.message);
        }
      }
    } else if (isPostgres()) {
      // Старі інстанси могли створити telegramId як INTEGER — Telegram id не вміщаються.
      try {
        await executeWithRetry(() =>
          prisma.$executeRawUnsafe(`
            ALTER TABLE "UserSession"
            ALTER COLUMN "telegramId" TYPE BIGINT
            USING "telegramId"::bigint
          `)
        );
      } catch {
        // already BIGINT or locked — ignore
      }
    }
    
    userSessionTableChecked = true;
  } catch (error: any) {
    console.error('[UserSession] ensure table failed:', error.message);
    userSessionTableChecked = true;
  }
}

// Функція для оновлення активності користувача
export async function updateUserActivity(telegramId: string | number | bigint): Promise<void> {
  try {
    await ensureUserSessionTable();

    const telegramIdKey = normalizeTelegramIdForDb(telegramId);
    if (!telegramIdKey) return;

    const users = await executeWithRetry(
      () =>
        prisma.$queryRawUnsafe(
          `SELECT id FROM User WHERE ${sqlUserTelegramIdWhere('?')}`,
          telegramIdKey
        ) as Promise<Array<{ id: number }>>
    );

    if (!users[0]) {
      return;
    }

    const now = new Date();
    // telegramId у UserSession — BIGINT; рядок без ::bigint на PG тихо ламає INSERT.
    const telegramIdParam = (() => {
      try {
        return BigInt(telegramIdKey);
      } catch {
        return telegramIdKey;
      }
    })();

    await executeWithRetry(() =>
      prisma.$executeRawUnsafe(
        `INSERT INTO UserSession (userId, telegramId, lastActiveAt, createdAt)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(userId, telegramId) DO UPDATE SET lastActiveAt = excluded.lastActiveAt`,
        users[0].id,
        telegramIdParam,
        now,
        now
      )
    );
  } catch (error: any) {
    console.error('[UserSession] updateUserActivity failed:', error?.message || error);
  }
}
