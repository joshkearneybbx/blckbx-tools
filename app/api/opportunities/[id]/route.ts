import { eq } from 'drizzle-orm';
import { getDb } from '@/lib/db/client';
import { opportunities } from '@/lib/db/schema';
import { opportunityPatchSchema } from '@/lib/schemas';
import { iceScore } from '@/lib/opportunity.config';

export const revalidate = 0;

/** Status flow + ICE score editing. */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  if (!db) return Response.json({ error: 'DATABASE_URL not configured' }, { status: 503 });

  const body = await request.json().catch(() => null);
  const parsed = opportunityPatchSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: 'Invalid update', issues: parsed.error.issues }, { status: 400 });
  }

  const [existing] = await db.select().from(opportunities).where(eq(opportunities.id, id)).limit(1);
  if (!existing) return Response.json({ error: 'Not found' }, { status: 404 });

  const e = parsed.data;
  const impact = e.impact ?? existing.impact;
  const confidence = e.confidence ?? existing.confidence;
  const ease = e.ease ?? existing.ease;
  const [updated] = await db
    .update(opportunities)
    .set({
      ...(e.status ? { status: e.status } : {}),
      ...(e.status_reason !== undefined ? { statusReason: e.status_reason } : {}),
      impact,
      confidence,
      ease,
      score: iceScore(impact, confidence, ease),
    })
    .where(eq(opportunities.id, id))
    .returning();
  return Response.json({ opportunity: updated });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  if (!db) return Response.json({ error: 'DATABASE_URL not configured' }, { status: 503 });
  const [row] = await db.select().from(opportunities).where(eq(opportunities.id, id)).limit(1);
  if (!row) return Response.json({ error: 'Not found' }, { status: 404 });
  return Response.json({ opportunity: row });
}
