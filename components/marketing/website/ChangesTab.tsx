'use client';

import { useId, useMemo, useState, type FormEvent } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { usePanel } from '@/components/usePanel';
import { formatCount, formatPercent } from '@/lib/marketing/compare';
import { CHANGE_KINDS, CHANGE_TARGETS, VERDICTS } from '@/lib/marketing/changes';
import { londonToday } from '@/lib/marketing/period';
import { Field, inputClass, PrimaryButton } from '../blog/shared';
import { Card, DataState, ErrorState, Skeleton } from '../ui';
import { withBase } from '@/lib/basePath';

interface ChangeRow {
  id: string;
  shippedAt: string;
  pagePath: string;
  changeType: string;
  summary: string;
  before: string | null;
  after: string | null;
  hypothesis: string | null;
  targetMetric: string;
  source: string;
}
interface Impact {
  verdict: string;
  changePct: number | null;
  partial: boolean;
  targetMetric: string;
  before: Record<string, number>;
  after: Record<string, number>;
  overlapping: boolean;
}
type Response = { changes: ChangeRow[]; impacts?: Record<string, Impact>; dbAvailable: boolean };

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' });
const kindOf = (k: string) => CHANGE_KINDS[k] ?? 'Something else';
const verdict = (v: string | undefined) => VERDICTS[v ?? 'Measuring'] ?? VERDICTS.Measuring;

function Badge({ v }: { v: string | undefined }) {
  const x = verdict(v);
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-medium ${x.className}`}>{x.label}</span>;
}

/** "120 → 150 (up 25%)", in the check's own measure. */
function beforeAfter(i: Impact): string {
  const pct = i.targetMetric === 'conversion_rate' || i.targetMetric === 'ctr';
  const key = i.targetMetric === 'conversion_rate' ? 'conversionRate' : i.targetMetric;
  const show = (n: number | undefined) => (n === undefined ? '–' : pct ? formatPercent(n) : formatCount(n));
  const change = i.changePct === null ? '' : ` (${i.changePct >= 0 ? 'up' : 'down'} ${formatPercent(Math.abs(i.changePct), 0)})`;
  return `${show(i.before[key])} before, ${show(i.after[key])} after${change}`;
}

function AddChange({ onAdded }: { onAdded: () => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [form, setForm] = useState({ date: '', page: '', kind: 'content', summary: '', before: '', after: '' });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const today = new Date(londonToday()).toISOString().slice(0, 10);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(withBase('/api/marketing/changes'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, date: form.date || today }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "We couldn't save that. Try again shortly.");
      setForm({ date: '', page: '', kind: 'content', summary: '', before: '', after: '' });
      setDone(true);
      setOpen(false);
      onAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't save that. Try again shortly.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setDone(false);
          }}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-5 text-[14px] font-medium text-sand-50"
        >
          <Plus aria-hidden size={16} /> Add a change
        </button>
        {done && (
          <p role="status" className="text-[14px] text-grey-800">
            Saved. Its result appears once there are a few weeks of figures after it.
          </p>
        )}
      </div>
    );
  }
  return (
    <Card title="Add a change">
      <form onSubmit={submit} className="max-w-xl space-y-5">
        <Field id={`${id}-date`} label="When did it go live?" hint="Leave blank for today.">
          <input id={`${id}-date`} type="date" max={today} value={form.date} onChange={set('date')} aria-describedby={`${id}-date-hint`} className={`${inputClass} max-w-xs`} />
        </Field>
        <Field id={`${id}-page`} label="Which page?" hint='Paste the address, for example blckbx.co.uk/services/, or type "whole website".'>
          <input id={`${id}-page`} required value={form.page} onChange={set('page')} aria-describedby={`${id}-page-hint`} maxLength={500} className={inputClass} />
        </Field>
        <Field id={`${id}-kind`} label="What kind of change?">
          <select id={`${id}-kind`} value={form.kind} onChange={set('kind')} className={inputClass}>
            {Object.entries(CHANGE_KINDS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field id={`${id}-summary`} label="What did you change?">
          <input id={`${id}-summary`} required minLength={3} maxLength={500} value={form.summary} onChange={set('summary')} placeholder="e.g. Rewrote the page title to mention London" className={inputClass} />
        </Field>
        <Field id={`${id}-before`} label="What it said before" optional>
          <textarea id={`${id}-before`} rows={2} maxLength={2000} value={form.before} onChange={set('before')} className={`${inputClass} h-auto py-2`} />
        </Field>
        <Field id={`${id}-after`} label="What it says now" optional>
          <textarea id={`${id}-after`} rows={2} maxLength={2000} value={form.after} onChange={set('after')} className={`${inputClass} h-auto py-2`} />
        </Field>
        {error && (
          <p role="alert" className="text-[14px] text-negative">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <PrimaryButton busy={busy} busyText="Saving…">
            Save the change
          </PrimaryButton>
          <button type="button" onClick={() => setOpen(false)} className="inline-flex h-11 items-center px-3 text-[14px] font-medium text-ink underline underline-offset-4">
            Cancel
          </button>
        </div>
      </form>
    </Card>
  );
}

/** Website › Changes and ideas › Change log: what we changed and whether it helped. */
export function ChangesTab() {
  const q = usePanel<Response>('/api/seo-changes?impact=1&limit=100', 28, null);
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = useMemo(() => q.data?.changes ?? [], [q.data]);
  const impacts = useMemo(() => q.data?.impacts ?? {}, [q.data]);
  const counts = useMemo(() => {
    const c = { Improved: 0, 'No clear change': 0, Worse: 0 };
    for (const r of rows) {
      const v = impacts[r.id]?.verdict;
      if (v && v in c) c[v as keyof typeof c]++;
    }
    return c;
  }, [rows, impacts]);

  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-[15px] leading-[23px] text-grey-800">
        Everything we changed on the website, and whether it helped. Each change is checked by comparing the four weeks before it with the
        four weeks after.
      </p>
      {q.data && !q.data.dbAvailable ? (
        <DataState kind="not_connected" title="The change log isn't set up yet">
          Ask the tech team to connect its database.
        </DataState>
      ) : (
        <AddChange onAdded={q.retry} />
      )}

      <section aria-label="Results so far" className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          ['Changes logged', rows.length],
          ['Improved', counts.Improved],
          ['No clear change', counts['No clear change']],
          ['Worse', counts.Worse],
        ].map(([label, n]) => (
          <div key={label} className="rounded-lg border border-sand-300 bg-white p-4">
            <p className="text-[13px] font-semibold text-grey-800">{label}</p>
            <p className="figures mt-1 font-serif text-[34px] leading-none text-ink">{q.data ? formatCount(n as number) : '–'}</p>
          </div>
        ))}
      </section>

      <Card title="Changes">
        {q.error ? (
          <ErrorState what="the change log" detail={q.error} onRetry={q.retry} />
        ) : q.loading ? (
          <Skeleton className="h-[200px]" />
        ) : !rows.length ? (
          <p className="text-[14px] text-grey-800">No changes logged yet. Use &ldquo;Add a change&rdquo; when something on the website changes.</p>
        ) : (
          <ul className="divide-y divide-sand-200 border-y border-sand-200">
            {rows.map((c) => {
              const i = impacts[c.id];
              const open = openId === c.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenId(open ? null : c.id)}
                    className="flex min-h-11 w-full flex-wrap items-start justify-between gap-x-4 gap-y-1 py-3 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-medium text-ink">{c.summary}</span>
                      <span className="block text-[13px] text-sand-800">
                        {day(c.shippedAt)} · {c.pagePath === '*' ? 'Whole website' : c.pagePath} · {kindOf(c.changeType)}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <Badge v={i?.verdict} />
                      <ChevronDown aria-hidden size={16} className={`text-sand-800 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </span>
                  </button>
                  {open && (
                    <div className="grid gap-4 pb-4 text-[14px] leading-[21px] text-grey-800 md:grid-cols-2">
                      <div className="space-y-2">
                        {c.before && (
                          <p>
                            <span className="font-semibold text-ink">Before: </span>
                            {c.before}
                          </p>
                        )}
                        {c.after && (
                          <p>
                            <span className="font-semibold text-ink">After: </span>
                            {c.after}
                          </p>
                        )}
                        {c.hypothesis && (
                          <p>
                            <span className="font-semibold text-ink">Why we did it: </span>
                            {c.hypothesis}
                          </p>
                        )}
                        <p className="text-[13px] text-sand-800">{c.source === 'manual' ? 'Added by the team' : 'Added automatically when the website was updated'}</p>
                      </div>
                      <div>
                        <p>
                          <span className="font-semibold text-ink">Measured by: </span>
                          {CHANGE_TARGETS[c.targetMetric] ?? CHANGE_TARGETS.other}
                        </p>
                        {i && i.verdict !== 'Measuring' && i.verdict !== 'Not enough data' && <p className="mt-1">{beforeAfter(i)}</p>}
                        {i?.overlapping && <p className="mt-1">Other changes went live at the same time, so we can&apos;t tell which one made the difference.</p>}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-[13px] leading-[18px] text-sand-800">
          This is a before-and-after comparison, not a controlled test. The time of year and changes at Google also move the numbers.
        </p>
      </Card>
    </div>
  );
}
