import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { seoChanges } from '@/lib/db/schema';
import { changeEntrySchema } from '@/lib/schemas';
import { pagePathFrom } from '@/lib/marketing/changes';

export const dynamic = 'force-dynamic';

/** What each kind of change is expected to move, for the before-and-after check. */
const TARGET: Partial<Record<z.infer<typeof changeEntrySchema>['change_type'], 'clicks' | 'ctr' | 'conversion_rate'>> = {
  title: 'ctr',
  meta_description: 'ctr',
  cta: 'conversion_rate',
  layout: 'conversion_rate',
  form: 'conversion_rate',
};

const formSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  page: z.string().trim().min(1).max(500),
  kind: changeEntrySchema.shape.change_type,
  summary: z.string().trim().min(3).max(500),
  before: z.string().trim().max(2000).optional(),
  after: z.string().trim().max(2000).optional(),
});

/** Staff log a website change from the change log page (same-origin only). */
export async function POST(request: Request) {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return Response.json({ error: 'Not allowed.' }, { status: 403 });
  const db = getDb();
  if (!db) return Response.json({ error: "The change log isn't set up yet. Ask the tech team to connect its database." }, { status: 503 });
  const parsed = formSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Please fill in the date, the page and what changed.' }, { status: 400 });
  const f = parsed.data;
  const [row] = await db
    .insert(seoChanges)
    .values({
      shippedAt: new Date(`${f.date}T12:00:00Z`),
      pagePath: pagePathFrom(f.page),
      changeType: f.kind,
      summary: f.summary,
      before: f.before || null,
      after: f.after || null,
      targetMetric: TARGET[f.kind] ?? 'clicks',
      source: 'manual',
    })
    .returning();
  return Response.json({ id: row.id }, { status: 201 });
}
