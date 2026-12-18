import { findDoc } from '@/lib/writingRules/docs';
import { signedInEmail, savedBy } from '@/lib/writingRules/editor';
import { getDoc, saveDoc } from '@/lib/writingRules/store';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

/** One document: the text runs use now, and its saved versions. */
export async function GET(request: Request, context: Context) {
  const doc = findDoc((await context.params).id);
  if (!doc) return Response.json({ error: 'Not found' }, { status: 404 });
  try {
    return Response.json({ ...(await getDoc(doc)), you: await signedInEmail(request) });
  } catch (err) {
    console.error('[writing-rules] load failed', err);
    return Response.json({ error: "This couldn't be loaded just now. Try again in a moment." }, { status: 500 });
  }
}

/** Save a new version. The next run of the AI writer uses it. */
export async function PUT(request: Request, context: Context) {
  const doc = findDoc((await context.params).id);
  if (!doc) return Response.json({ error: 'Not found' }, { status: 404 });
  const input = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!input || typeof input.body !== 'string' || typeof input.baseVersionId !== 'string') {
    return Response.json({ problems: ['Something went wrong sending your changes. Reload the page and try again.'] }, { status: 400 });
  }
  try {
    const result = await saveDoc(doc, {
      body: input.body,
      note: typeof input.note === 'string' ? input.note : '',
      savedBy: await savedBy(request, input.name),
      baseVersionId: input.baseVersionId,
    });
    if (!result.ok) return Response.json({ problems: result.problems }, { status: result.status });
    return Response.json({ version: result.version }, { status: 201 });
  } catch (err) {
    console.error('[writing-rules] save failed', err);
    return Response.json({ problems: ["Your changes couldn't be saved just now. Try again in a moment."] }, { status: 500 });
  }
}
