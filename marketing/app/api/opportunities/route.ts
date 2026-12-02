import { desc } from 'drizzle-orm';
import { getDb, isDbAvailable } from '@/lib/db/client';
import { opportunities, type NewOpportunity } from '@/lib/db/schema';
import { opportunityInputSchema } from '@/lib/schemas';
import { iceScore } from '@/lib/opportunity.config';

export const revalidate = 0;

export async function GET(request: Request) {
  const db = getDb();
  const url = new URL(request.url);
  const limit = Math.min(Number(url.searchParams.get('limit') ?? 100), 500);
  const statusFilter = url.searchParams.get('status');
  const category = url.searchParams.get('category');
  const source = url.searchParams.get('source');

  if (!db) return Response.json({ opportunities: [], dbAvailable: isDbAvailable() });

  const rows = await db.select().from(opportunities).orderBy(desc(opportunities.score), desc(opportunities.createdAt)).limit(limit);

  const filtered = rows.filter((o) => {
    if (statusFilter === 'open' && !['idea', 'planned', 'in_progress'].includes(o.status)) return false;
    if (statusFilter && statusFilter !== 'open' && o.status !== statusFilter) return false;
    if (category && o.category !== category) return false;
    if (source && o.source !== source) return false;
    return true;
  });
  return Response.json({ opportunities: filtered, dbAvailable: true });
}

/** Manual or skill-created items (the only write path for skills). */
export async function POST(request: Request) {
  const db = getDb();
  if (!db) return Response.json({ error: 'DATABASE_URL not configured' }, { status: 503 });

  const body = await request.json().catch(() => null);
  const parsed = opportunityInputSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: 'Invalid opportunity', issues: parsed.error.issues }, { status: 400 });
  }
  const e = parsed.data;
  const row: NewOpportunity = {
    pagePath: e.page_path ?? null,
    category: e.category,
    title: e.title,
    hypothesis: e.hypothesis,
    evidence: e.evidence,
    source: e.source,
    impact: e.impact,
    confidence: e.confidence,
    ease: e.ease,
    score: iceScore(e.impact, e.confidence, e.ease),
    status: e.status,
  };
  const [inserted] = await db.insert(opportunities).values(row).returning();
  return Response.json({ opportunity: inserted }, { status: 201 });
}
