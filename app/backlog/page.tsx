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
    <div className="space-y-6">
      <div>
        <p className="pre-heading">What to try next</p>
        <h1 className="heading-1 mt-1">Opportunities backlog</h1>
        <p className="body-copy mt-2 max-w-2xl">
          Ranked ideas tied to evidence. Move each through idea → planned → in progress → shipped →
          measured (or rejected).
        </p>
      </div>

      <Panel title="Backlog" source="Dashboard" loading={loading} error={error} onRetry={retry}>
        {data && !data.dbAvailable && (
          <p className="wash mb-3 px-3 py-2 text-sm text-[#404040]">
            No database configured (<code className="border border-[#e7e5e4] bg-white px-1">DATABASE_URL</code>), so the
            backlog is empty.
          </p>
        )}
        <div className="mb-4 flex flex-wrap gap-2">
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
              className="field"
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
          <p className="body-copy">
            Nothing here yet. Run{' '}
            <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1">
              curl -X POST -H &quot;Authorization: Bearer $CRON_SECRET&quot; /api/cron/opportunities
            </code>{' '}
            to generate rule-based items, or add one manually below.
          </p>
        ) : (
          <ul className="space-y-3">
            {rows.map((o) => (
              <li key={o.id} className="surface p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="heading-3">{o.title}</h2>
                  <span className="pre-heading-sm border border-[#e7e5e4] px-2 py-1">score {o.score}</span>
                </div>
                <p className="mt-1.5 text-sm text-[#404040]">{o.hypothesis}</p>
                <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#696969]">
                  {Object.entries(o.evidence)
                    .filter(([k]) => k !== 'rule')
                    .map(([k, v]) => (
                      <div key={k} className="flex gap-1">
                        <dt className="pre-heading-sm">{k.replace(/([A-Z])/g, ' $1').toLowerCase()}:</dt>
                        <dd className="text-[#404040]">
                          {typeof v === 'number' ? v.toLocaleString('en-GB') : String(v)}
                        </dd>
                      </div>
                    ))}
                  {o.pagePath && (
                    <div className="flex gap-1">
                      <dt className="pre-heading-sm">page:</dt>
                      <dd className="text-[#404040]">{o.pagePath}</dd>
                    </div>
                  )}
                  <div className="flex gap-1">
                    <dt className="pre-heading-sm">source:</dt>
                    <dd>{o.source}</dd>
                  </div>
                </dl>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                  <label className="flex items-center gap-2">
                    <span className="pre-heading-sm">Status</span>
                    <select
                      value={o.status}
                      onChange={(e) => patch(o.id, { status: e.target.value })}
                      className="field"
                    >
                      {STATUS_FLOW.map((s) => (
                        <option key={s} value={s}>
                          {s.replace('_', ' ')}
                        </option>
                      ))}
                    </select>
                  </label>
                  {(['impact', 'confidence', 'ease'] as const).map((k) => (
                    <label key={k} className="flex items-center gap-2">
                      <span className="pre-heading-sm">{k}</span>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={o[k]}
                        onChange={(e) => patch(o.id, { [k]: Number(e.target.value) })}
                        className="field w-14 text-right tabular-nums"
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
                    className="btn-compact"
                  >
                    {copiedId === o.id ? 'Copied ✓' : 'Copy brief'} <span aria-hidden>→</span>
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
