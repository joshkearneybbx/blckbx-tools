import { z } from 'zod';
import { desc } from 'drizzle-orm';
import { getEnv } from '@/lib/env';
import { getDb, isDbAvailable } from '@/lib/db/client';
import { seoChanges, type SeoChange } from '@/lib/db/schema';
import { changeEntrySchema } from '@/lib/schemas';
import { markOpportunityShipped } from '@/lib/opportunities';
import { measureChange, type ImpactResult } from '@/lib/seoImpact';

export const revalidate = 0;

function unauthorized(): Response {
  return Response.json({ error: 'Missing or invalid bearer token' }, { status: 401 });
}

export async function POST(request: Request) {
  const env = getEnv();
  const auth = request.headers.get('authorization') ?? '';
  if (!env.seoLogToken || auth !== `Bearer ${env.seoLogToken}`) return unauthorized();

  const db = getDb();
  if (!db) return Response.json({ error: 'DATABASE_URL not configured' }, { status: 503 });

  const body = await request.json().catch(() => null);
  const parsed = z
    .union([changeEntrySchema, z.array(changeEntrySchema)])
    .safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: 'Invalid entry', issues: parsed.error.issues }, { status: 400 });
  }
  const entries = Array.isArray(parsed.data) ? parsed.data : [parsed.data];

  const inserted: SeoChange[] = [];
  for (const e of entries) {
    const [row] = await db
      .insert(seoChanges)
      .values({
        shippedAt: new Date(e.shipped_at),
        pagePath: e.page_path,
        changeType: e.change_type,
        summary: e.summary,
        before: e.before ?? null,
        after: e.after ?? null,
        hypothesis: e.hypothesis ?? null,
        targetMetric: e.target_metric,
        commitSha: e.commit_sha ?? null,
        prUrl: e.pr_url ?? null,
        source: e.source,
        opportunityId: e.opportunity_id ?? null,
      })
      .returning();
    inserted.push(row);
    if (e.opportunity_id) await markOpportunityShipped(e.opportunity_id, row.id);
  }
  return Response.json({ inserted: inserted.length, ids: inserted.map((r) => r.id) }, { status: 201 });
}

/** List for the dashboard UI, with impact results when requested. */
export async function GET(request: Request) {
  const db = getDb();
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get('limit') ?? 100);
  const withImpact = url.searchParams.get('impact') === '1';
  if (!db) return Response.json({ changes: [], dbAvailable: isDbAvailable() });

  const rows = await db
    .select()
    .from(seoChanges)
    .orderBy(desc(seoChanges.shippedAt))
    .limit(Number.isFinite(limit) ? Math.min(limit, 500) : 100);

  if (!withImpact) return Response.json({ changes: rows, dbAvailable: true });

  const impacts: Record<string, ImpactResult> = {};
  for (const row of rows) {
    impacts[row.id] = await measureChange(
      row,
      rows.map((r) => ({ pagePath: r.pagePath, shippedAt: r.shippedAt }))
    );
  }
  return Response.json({ changes: rows, impacts, dbAvailable: true });
}
