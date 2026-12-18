import path from 'node:path';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

/**
 * Applies the migrations in ./drizzle (made with `pnpm db:generate` and committed),
 * so a Coolify deploy creates or updates the tables by itself. Called from
 * instrumentation.ts in production only; local development uses `pnpm db:push`.
 * A failed migration is logged and the app still starts: pages that need the
 * database say so, and everything else keeps working.
 */
export async function migrateOnStart(): Promise<void> {
  if (process.env.NODE_ENV !== 'production' || !process.env.DATABASE_URL) return;
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  try {
    await migrate(drizzle(pool), { migrationsFolder: path.join(process.cwd(), 'drizzle') });
    console.log('[db] migrations up to date');
  } catch (err) {
    // Drizzle wraps the database's own error in `cause`; log it, or the reason never reaches the Coolify log.
    const cause = err instanceof Error && err.cause instanceof Error ? ` (cause: ${err.cause.message})` : '';
    console.error('[db] migration failed:', err instanceof Error ? err.message + cause : err);
  } finally {
    await pool.end();
  }
}
