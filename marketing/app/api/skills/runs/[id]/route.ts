import { loadRun } from '@/lib/skillRunner';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const run = await loadRun(id);
  if (!run) return Response.json({ error: 'Run not found' }, { status: 404 });
  return Response.json(run);
}
