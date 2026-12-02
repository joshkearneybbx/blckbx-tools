import { and, eq } from 'drizzle-orm';
import { getEnv } from '@/lib/env';
import { getDb } from '@/lib/db/client';
import { seoChanges } from '@/lib/db/schema';
import { changeEntrySchema } from '@/lib/schemas';

export const revalidate = 0;

/**
 * Backfill route: imports repo `seo-changes.jsonl` content (one JSON entry per
 * line). Duplicate lines (same commit_sha + page_path + change_type) are skipped.
 */
export async function POST(request: Request) {
  const env = getEnv();
  const auth = request.headers.get('authorization') ?? '';
  if (!env.seoLogToken || auth !== `Bearer ${env.seoLogToken}`) {
    return Response.json({ error: 'Missing or invalid bearer token' }, { status: 401 });
  }
  const db = getDb();
  if (!db) return Response.json({ error: 'DATABASE_URL not configured' }, { status: 503 });

  const text = await request.text();
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let imported = 0;
  let skipped = 0;
  let invalid = 0;
  for (const line of lines) {
    const parsed = changeEntrySchema.safeParse(JSON.parse(line));
    if (!parsed.success) {
      invalid++;
      continue;
    }
    const e = parsed.data;
    const dup = await db
      .select({ id: seoChanges.id })
      .from(seoChanges)
      .where(
        and(
          eq(seoChanges.commitSha, e.commit_sha ?? ''),
          eq(seoChanges.pagePath, e.page_path),
          eq(seoChanges.changeType, e.change_type)
        )
      )
      .limit(1);
    if (dup.length > 0) {
      skipped++;
      continue;
    }
    await db.insert(seoChanges).values({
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
    });
    imported++;
  }
  return Response.json({ imported, skippedDuplicates: skipped, invalid }, { status: 201 });
}
