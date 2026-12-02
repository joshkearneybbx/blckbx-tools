'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Copy, PenLine } from 'lucide-react';
import { usePanel } from '@/components/usePanel';
import { formatCount, formatPercent } from '@/lib/marketing/compare';
import { Card, DataState, ErrorState, Skeleton } from '../ui';
import { withBase } from '@/lib/basePath';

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

const CATEGORY: Record<string, string> = { seo: 'Google search', cro: 'Sign-ups', content: 'Content', technical: 'Technical' };
const STATUS: Record<string, string> = {
  idea: 'Idea',
  planned: 'Planned',
  in_progress: 'In progress',
  shipped: 'Done',
  measured: 'Done and checked',
  rejected: 'Not doing',
};
const SOURCE: Record<string, string> = { rule: 'Found automatically', skill: 'From an AI helper', manual: 'Added by the team' };
const SCORES = [
  ['impact', 'How much it could help'],
  ['confidence', 'How sure we are'],
  ['ease', 'How easy it is'],
] as const;

/** Evidence field names in plain English; anything else is tidied from its own name. */
const EVIDENCE: Record<string, string> = {
  why_it_matters: 'Why it matters',
  guardrail: 'Watch out for',
  evidence_quality: 'How strong the evidence is',
  supporting_cases: 'Examples elsewhere',
  provenance: 'Where this came from',
  original_wording: 'Original wording',
  query: 'Search',
  ctr: 'Share of people who clicked',
  expectedCtr: 'Share we would expect',
  position: 'Average Google position',
  impressions: 'Times shown on Google',
  clicks: 'Visits from Google',
  prevClicks: 'Visits from Google before',
};
const label = (k: string) => EVIDENCE[k] ?? k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
function value(k: string, v: unknown): string {
  if (typeof v === 'number') return /ctr|rate/i.test(k) ? formatPercent(v) : k === 'position' ? v.toFixed(1) : formatCount(v);
  if (Array.isArray(v)) return v.join('; ');
  return String(v);
}

function briefFor(o: OpportunityRow): string {
  const evidence = Object.entries(o.evidence)
    .filter(([k]) => k !== 'rule')
    .map(([k, v]) => `- ${label(k)}: ${value(k, v)}`)
    .join('\n');
  return `## ${o.title}

Page: ${o.pagePath ?? 'whole website'}
Why: ${o.hypothesis}

Evidence:
${evidence || '- none'}

What to change: (fill in)

How we'll know: compare the four weeks before and after, and add it to the change log.
`;
}

const select = 'h-11 rounded-lg border border-sand-300 bg-white px-3 text-[14px] text-ink hover:border-sand-700';

/** Website › Changes and ideas › Ideas to try: ranked improvements, each with its evidence. */
export function IdeasListTab() {
  const q = usePanel<{ opportunities: OpportunityRow[]; dbAvailable: boolean }>('/api/opportunities?limit=200', 28, null);
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const rows = useMemo(
    () => (q.data?.opportunities ?? []).filter((o) => (!category || o.category === category) && (!status || o.status === status)),
    [q.data, category, status]
  );

  const patch = async (id: string, body: Record<string, unknown>) => {
    setSaveError(null);
    const res = await fetch(withBase(`/api/opportunities/${id}`), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    if (!res?.ok) setSaveError("That change wasn't saved. Try again shortly.");
    q.retry();
  };

  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-[15px] leading-[23px] text-grey-800">
        Ideas to improve the website, highest priority first, each with the evidence behind it. Move an idea along as it happens, from Idea to
        Done.
      </p>
      <div className="flex flex-wrap gap-2">
        <select aria-label="Show which kind" value={category} onChange={(e) => setCategory(e.target.value)} className={select}>
          <option value="">Every kind</option>
          {Object.entries(CATEGORY).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select aria-label="Show which stage" value={status} onChange={(e) => setStatus(e.target.value)} className={select}>
          <option value="">Every stage</option>
          {Object.entries(STATUS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>
      {saveError && <p role="alert" className="text-[14px] text-negative">{saveError}</p>}

      <Card title="Ideas" aside={q.data ? `(${rows.length})` : undefined}>
        {q.error ? (
          <ErrorState what="the ideas" detail={q.error} onRetry={q.retry} />
        ) : q.loading ? (
          <Skeleton className="h-[240px]" />
        ) : q.data && !q.data.dbAvailable ? (
          <DataState kind="not_connected" title="The ideas list isn't set up yet">
            Ask the tech team to connect its database.
          </DataState>
        ) : !rows.length ? (
          <p className="text-[14px] text-grey-800">No ideas here. The AI helpers on the Blog writer page can suggest some.</p>
        ) : (
          <ul className="divide-y divide-sand-200 border-y border-sand-200">
            {rows.map((o) => {
              const open = openId === o.id;
              const evidence = Object.entries(o.evidence ?? {}).filter(([k, v]) => k !== 'rule' && v !== null && v !== '');
              return (
                <li key={o.id} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[15px] font-semibold leading-[22px] text-ink">{o.title}</h3>
                      <p className="mt-1 text-[14px] leading-[21px] text-grey-800">{o.hypothesis}</p>
                      <p className="mt-1 text-[13px] text-sand-800">
                        {CATEGORY[o.category] ?? o.category} · {SOURCE[o.source] ?? o.source}
                        {o.pagePath ? ` · ${o.pagePath}` : ''} · Priority {o.score} out of 125
                      </p>
                    </div>
                    <label className="flex items-center gap-2 text-[13px] text-grey-800">
                      Stage
                      <select value={o.status} onChange={(e) => patch(o.id, { status: e.target.value })} className={select}>
                        {Object.entries(STATUS).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenId(open ? null : o.id)}
                      className="inline-flex min-h-11 items-center gap-1 text-[14px] font-medium text-ink underline underline-offset-4"
                    >
                      Evidence and scores <ChevronDown aria-hidden size={15} className={open ? 'rotate-180' : ''} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(briefFor(o));
                        setCopiedId(o.id);
                        setTimeout(() => setCopiedId(null), 1500);
                      }}
                      className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-ink underline underline-offset-4"
                    >
                      <Copy aria-hidden size={14} /> {copiedId === o.id ? 'Copied' : 'Copy as a brief'}
                    </button>
                    {(o.category === 'content' || o.category === 'seo') && (
                      <Link
                        href={`/blog?topic=${encodeURIComponent(o.title)}&angle=${encodeURIComponent(o.hypothesis.slice(0, 300))}`}
                        className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-ink underline underline-offset-4"
                      >
                        <PenLine aria-hidden size={14} /> Write a post about this
                      </Link>
                    )}
                  </div>
                  {open && (
                    <div className="mt-2 grid gap-4 text-[14px] leading-[21px] md:grid-cols-[2fr_1fr]">
                      <dl className="space-y-2">
                        {evidence.length ? (
                          evidence.map(([k, v]) => (
                            <div key={k}>
                              <dt className="font-semibold text-ink">{label(k)}</dt>
                              <dd className="text-grey-800">{value(k, v)}</dd>
                            </div>
                          ))
                        ) : (
                          <p className="text-grey-800">No evidence recorded.</p>
                        )}
                      </dl>
                      <div className="space-y-2">
                        {SCORES.map(([k, l]) => (
                          <label key={k} className="flex items-center justify-between gap-3 text-grey-800">
                            {l} (1 to 5)
                            <input
                              type="number"
                              min={1}
                              max={5}
                              value={o[k]}
                              onChange={(e) => patch(o.id, { [k]: Number(e.target.value) })}
                              className="h-11 w-16 rounded-lg border border-sand-300 bg-white px-2 text-right text-[14px] text-ink"
                            />
                          </label>
                        ))}
                        <p className="text-[13px] text-sand-800">Priority is the three multiplied together.</p>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
