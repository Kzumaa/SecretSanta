import path from 'node:path';
import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { BOOTSTRAP_STATEMENTS } from './bootstrap';
import * as schema from './schema';

export type AppDb = NodePgDatabase<typeof schema>;

type DbState = {
  db: AppDb;
  close?: () => Promise<void>;
};

const globalForDb = globalThis as unknown as {
  __secretSantaDbPromise?: Promise<DbState>;
};

async function initDb(): Promise<DbState> {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    const needsSsl =
      process.env.DATABASE_SSL === 'true' ||
      /[?&]sslmode=(require|no-verify)\b/i.test(databaseUrl);

    const pool = new Pool({
      connectionString: databaseUrl,
      max: 10,
      ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });

    const client = await pool.connect();
    try {
      for (const stmt of BOOTSTRAP_STATEMENTS) {
        await client.query(stmt);
      }
    } finally {
      client.release();
    }

    return {
      db: drizzlePg(pool, { schema }),
      close: async () => {
        await pool.end();
      },
    };
  }

  const [{ PGlite }, { drizzle: drizzlePglite }] = await Promise.all([
    import('@electric-sql/pglite'),
    import('drizzle-orm/pglite'),
  ]);

  const useMemory =
    Boolean(process.env.VITEST) || process.env.PGLITE_MEMORY === '1';

  const pglite = useMemory
    ? new PGlite()
    : new PGlite(path.join(process.cwd(), '.local-pgdata'));

  for (const stmt of BOOTSTRAP_STATEMENTS) {
    await pglite.exec(stmt);
  }

  return {
    db: drizzlePglite(pglite, { schema }) as unknown as AppDb,
    close: async () => {
      await pglite.close();
    },
  };
}

export async function getDb(): Promise<AppDb> {
  if (!globalForDb.__secretSantaDbPromise) {
    globalForDb.__secretSantaDbPromise = initDb().catch((err) => {
      globalForDb.__secretSantaDbPromise = undefined;
      throw err;
    });
  }
  const state = await globalForDb.__secretSantaDbPromise;
  return state.db;
}

export async function resetDbForTests(): Promise<void> {
  if (globalForDb.__secretSantaDbPromise) {
    const existing = await globalForDb.__secretSantaDbPromise;
    if (existing.close) {
      await existing.close();
    }
    globalForDb.__secretSantaDbPromise = undefined;
  }
}
