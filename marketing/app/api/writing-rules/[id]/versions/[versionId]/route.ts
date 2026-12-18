import { findDoc } from '@/lib/writingRules/docs';
import { getVersionBody } from '@/lib/writingRules/store';

export const dynamic = 'force-dynamic';

/** The text of one saved version, or of the original ("original"), to load back into the editor. */
export async function GET(_request: Request, context: { params: Promise<{ id: string; versionId: string }> }) {
  const { id, versionId } = await context.params;
  const doc = findDoc(id);
  if (!doc) return Response.json({ error: 'Not found' }, { status: 404 });
  const body = await getVersionBody(doc, versionId).catch(() => null);
  if (body === null) return Response.json({ error: 'That version no longer exists.' }, { status: 404 });
  return Response.json({ body });
}
