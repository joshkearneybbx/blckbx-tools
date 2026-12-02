import 'server-only';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

let db: NodePgDatabase<typeof schema> | null = null;

/** Returns null when DATABASE_URL is not configured (e.g. before the DB exists). */
export function getDb(): NodePgDatabase<typeof schema> | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!db) {
    const pool = new Pool({ connectionString: url, max: 5 });
    db = drizzle(pool, { schema });
  }
  return db;
}

export function isDbAvailable(): boolean {
  return Boolean(process.env.DATABASE_URL);
}
