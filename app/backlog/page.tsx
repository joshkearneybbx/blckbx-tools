'use client';

import { useMemo, useState } from 'react';
import { usePanel } from '@/components/usePanel';
import { Panel } from '@/components/Panel';

interface OpportunityRow {
  id: string;
  pagePath: string | null;
  category: string;
  title: string;
  hypothesis: string;
  evidence: Record<string, unknown>;
  source: string;
  impact: number;
  confidence: number;
  ease: number;
  score: number;
  status: string;
  statusReason: string | null;
}

const STATUS_FLOW = ['idea', 'planned', 'in_progress', 'shipped', 'measured', 'rejected'] as const;

function briefFor(o: OpportunityRow): string {
  const evidence = Object.entries(o.evidence)
    .filter(([k]) => k !== 'rule')
    .map(([k, v]) => `- ${k}: ${v}`)
    .join('\n');
  return `## ${o.title}

**Page:** ${o.pagePath ?? 'site-wide'}
**Hypothesis:** ${o.hypothesis}

**Evidence:**
${evidence || '- (none)'}

**What to change:** (fill in before sending to Pi)

**How it will be measured:** 28 days before vs 28 days after, target metric from the change log entry.
`;
}

export default function BacklogPage() {
  const { data, error, loading, retry } = usePanel<{ opportunities: OpportunityRow[]; dbAvailable: boolean }>(
    '/api/opportunities?limit=200',
    28,
    null
  );
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [, forceRender] = useState(0);

  const rows = useMemo(() => {
    let out = data?.opportunities ?? [];
    if (category) out = out.filter((o) => o.category === category);
    if (status) out = out.filter((o) => o.status === status);
    if (source) out = out.filter((o) => o.source === source);
    return out;
  }, [data, category, status, source]);

  const patch = async (id: string, body: Record<string, unknown>) => {
    await fetch(`/api/opportunities/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    forceRender((n) => n + 1);
    retry();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Opportunities backlog</h1>
        <p className="text-sm text-zinc-500">
          Ranked ideas tied to evidence. Move each through idea → planned → in progress → shipped → measured
          (or rejected).
        </p>
      </div>

      <Panel title="Backlog" source="Dashboard" loading={loading} error={error} onRetry={retry}>
        {data && !data.dbAvailable && (
          <p className="mb-2 rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            No database configured (<code>DATABASE_URL</code>), so the backlog is empty.
          </p>
        )}
        <div className="mb-3 flex flex-wrap gap-2 text-xs">
          {[
            { label: 'Category', value: category, set: setCategory, options: ['seo', 'cro', 'content', 'technical'] },
            { label: 'Status', value: status, set: setStatus, options: [...STATUS_FLOW] },
            { label: 'Source', value: source, set: setSource, options: ['rule', 'skill', 'manual'] },
          ].map((f) => (
            <select
              key={f.label}
              aria-label={f.label}
              value={f.value}
              onChange={(e) => f.set(e.target.value)}
              className="rounded-md border border-zinc-200 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900"
            >
              <option value="">{f.label}: all</option>
              {f.options.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          ))}
        </div>

        {rows.length === 0 && !loading ? (
          <p className="text-sm text-zinc-500">
            Nothing here yet. Run{' '}
            <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">
              curl -X POST -H &quot;Authorization: Bearer $CRON_SECRET&quot; /api/cron/opportunities
            </code>{' '}
            to generate rule-based items, or add one manually below.
          </p>
        ) : (
          <ul className="space-y-3">
            {rows.map((o) => (
              <li key={o.id} className="rounded-lg border border-zinc-100 p-3 dark:border-zinc-800">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{o.title}</h2>
                  <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    score {o.score}
                  </span>
                </div>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">{o.hypothesis}</p>
                <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
                  {Object.entries(o.evidence)
                    .filter(([k]) => k !== 'rule')
                    .map(([k, v]) => (
                      <div key={k} className="flex gap-1">
                        <dt className="capitalize">{k.replace(/([A-Z])/g, ' $1').toLowerCase()}:</dt>
                        <dd className="tabular-nums text-zinc-700 dark:text-zinc-300">
                          {typeof v === 'number' ? v.toLocaleString('en-GB') : String(v)}
                        </dd>
                      </div>
                    ))}
                  {o.pagePath && (
                    <div className="flex gap-1">
                      <dt>page:</dt>
                      <dd className="text-zinc-700 dark:text-zinc-300">{o.pagePath}</dd>
                    </div>
                  )}
                  <div className="flex gap-1">
                    <dt>source:</dt>
                    <dd>{o.source}</dd>
                  </div>
                </dl>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <label className="flex items-center gap-1">
                    Status
                    <select
                      value={o.status}
                      onChange={(e) => patch(o.id, { status: e.target.value })}
                      className="rounded border border-zinc-200 bg-white px-1 py-0.5 dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      {STATUS_FLOW.map((s) => (
                        <option key={s} value={s}>
                          {s.replace('_', ' ')}
                        </option>
                      ))}
                    </select>
                  </label>
                  {(['impact', 'confidence', 'ease'] as const).map((k) => (
                    <label key={k} className="flex items-center gap-1 capitalize">
                      {k}
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={o[k]}
                        onChange={(e) => patch(o.id, { [k]: Number(e.target.value) })}
                        className="w-12 rounded border border-zinc-200 bg-white px-1 py-0.5 tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(briefFor(o));
                      setCopiedId(o.id);
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="rounded-md border border-zinc-200 px-2 py-0.5 font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    {copiedId === o.id ? 'Copied ✓' : 'Copy brief'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
