/**
 * Runs once when the server starts. In production it applies any database
 * migrations in ./drizzle (made with `pnpm db:generate` and committed), so a
 * Coolify deploy creates or updates the tables by itself.
 *
 * Local development keeps using `pnpm db:push`, so this is production only.
 * A failed migration is logged and the app still starts: pages that need the
 * database say so, and everything else keeps working.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.NODE_ENV !== 'production' || !process.env.DATABASE_URL) return;

  const path = await import('node:path');
  const { Pool } = await import('pg');
  const { drizzle } = await import('drizzle-orm/node-postgres');
  const { migrate } = await import('drizzle-orm/node-postgres/migrator');

  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  try {
    await migrate(drizzle(pool), { migrationsFolder: path.join(process.cwd(), 'drizzle') });
    console.log('[db] migrations up to date');
  } catch (err) {
    console.error('[db] migration failed:', err instanceof Error ? err.message : err);
  } finally {
    await pool.end();
  }
}
