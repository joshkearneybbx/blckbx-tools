import { listDocs } from '@/lib/writingRules/store';

export const dynamic = 'force-dynamic';

/** The AI writer's documents, with who last changed each one. */
export async function GET() {
  try {
    return Response.json(await listDocs());
  } catch (err) {
    console.error('[writing-rules] list failed', err);
    return Response.json({ error: "The writing rules couldn't be loaded just now. Try again in a moment." }, { status: 500 });
  }
}
