'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { Download, Loader2, X } from 'lucide-react';
import { TREND_METRICS, type TrendMetric } from '@/lib/marketing/trendPoints';
import { useMarketing, usePeriod } from './hooks';
import { defaultTrendMetric } from './overview/TrendCard';
import { withBase } from '@/lib/basePath';

/** Kept in step with REPORT_SECTIONS in lib/report/data.ts (server-only). */
const SECTIONS = [
  { key: 'website', label: 'Website', status: 'website' },
  { key: 'email', label: 'Email (latest Brevo email)', status: 'email' },
  { key: 'blckbook', label: 'BlckBook', status: 'blckbook' },
  { key: 'search', label: 'Google search', status: 'search' },
  { key: 'linkedin', label: 'LinkedIn', status: null },
] as const;

type Status = { website: boolean; email: boolean; blckbook: boolean; search: boolean };

function fileNameFrom(header: string | null, fallback: string): string {
  const m = /filename="([^"]+)"/.exec(header ?? '');
  return m ? m[1] : fallback;
}

/** Download report: choose what goes in, then download an A4 PDF for the selected period. */
export function DownloadReportButton() {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const { period, choice } = usePeriod();
  const status = useMarketing<Status>('status');
  const [include, setInclude] = useState<string[]>(SECTIONS.map((x) => x.key));
  const [metric, setMetric] = useState<TrendMetric | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const chosenMetric = metric ?? (status.data ? defaultTrendMetric(status.data) : 'members');
  const close = () => dialog.current?.close();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!include.length) {
      setError('Choose at least one section to include.');
      return;
    }
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const res = await fetch(withBase('/api/marketing/report'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ period: choice.key, from: choice.range?.from, to: choice.range?.to, include, trendMetric: chosenMetric, notes }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "The report couldn't be made just now. Try again in a moment.");
        return;
      }
      const name = fileNameFrom(res.headers.get('content-disposition'), 'blckbx-marketing-report.pdf');
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setDone(`Downloaded ${name}.`);
    } catch {
      setError("Couldn't reach the dashboard. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const notConnected = (key: string | null) => (key && status.data ? !status.data[key as keyof Status] : false);

  return (
    <>
      <button
        ref={opener}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setError(null);
          setDone(null);
          dialog.current?.showModal();
        }}
        className="inline-flex h-11 items-center gap-2.5 rounded-lg bg-ink px-4 text-[14px] font-medium text-sand-50"
      >
        <Download aria-hidden size={18} strokeWidth={1.75} />
        Download report
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={`${id}-title`}
        onClose={() => opener.current?.focus()}
        onClick={(e) => {
          if (e.target === dialog.current && !busy) close();
        }}
        className="mk-drawer m-auto max-h-[92vh] w-[min(560px,calc(100vw-32px))] overflow-y-auto rounded-lg bg-white p-0 text-grey-800 shadow-xl"
      >
        <form onSubmit={submit} className="p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id={`${id}-title`} className="font-serif text-[28px] leading-[34px] text-ink">
                Download report
              </h2>
              <p className="mt-1 text-[14px] leading-[21px]">
                An A4 PDF for <strong className="text-ink">{period.label}</strong>: {period.rangeText}
                {period.partial ? ' (so far)' : ''}.{' '}
                {period.comparable ? `Compared with ${period.compareRangeText}.` : 'Running totals, so no comparison.'} To change the dates, use the
                period picker on the page.
              </p>
            </div>
            <button
              type="button"
              onClick={close}
              disabled={busy}
              className="-mr-2 -mt-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-sand-800 hover:bg-sand-100"
            >
              <X aria-hidden size={20} />
              <span className="sr-only">Close</span>
            </button>
          </div>

          <fieldset className="mt-5">
            <legend className="text-[14px] font-semibold text-ink">Include</legend>
            <p className="text-[13px] text-sand-800">The summary, sign-ups and monthly chart are always on page 1.</p>
            <div className="mt-2 space-y-1">
              {SECTIONS.map((sct) => (
                <label key={sct.key} className="flex min-h-10 cursor-pointer items-center gap-3 text-[14px] text-ink">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-ink"
                    checked={include.includes(sct.key)}
                    onChange={(e) => setInclude((cur) => (e.target.checked ? [...cur, sct.key] : cur.filter((k) => k !== sct.key)))}
                  />
                  {sct.label}
                  {notConnected(sct.status) && <span className="text-[13px] text-sand-800">(not connected yet; the report will say so)</span>}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-4">
            <label htmlFor={`${id}-metric`} className="block text-[14px] font-semibold text-ink">
              Monthly chart shows
            </label>
            <select
              id={`${id}-metric`}
              value={chosenMetric}
              onChange={(e) => setMetric(e.target.value as TrendMetric)}
              className="mt-2 h-11 w-full cursor-pointer rounded-lg border border-sand-300 bg-white px-3 text-[14px] text-ink"
            >
              {TREND_METRICS.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4">
            <label htmlFor={`${id}-notes`} className="block text-[14px] font-semibold text-ink">
              Notes from the team <span className="font-normal text-sand-800">(optional)</span>
            </label>
            <p id={`${id}-notes-hint`} className="text-[13px] text-sand-800">
              Added at the end, e.g. what happened this month or what you&apos;re trying next.
            </p>
            <textarea
              id={`${id}-notes`}
              aria-describedby={`${id}-notes-hint ${id}-count`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={2000}
              rows={4}
              className="mt-2 w-full rounded-lg border border-sand-300 bg-white px-3 py-2 text-[14px] text-ink"
            />
            <p id={`${id}-count`} className="text-right text-[12px] text-sand-800">
              {notes.length} / 2,000
            </p>
          </div>

          <p className="mt-3 text-[13px] text-sand-800">Names, email addresses and member codes are never included in reports.</p>

          <div aria-live="polite">
            {error && (
              <p role="alert" className="mt-3 text-[14px] text-negative">
                {error}
              </p>
            )}
            {done && <p className="mt-3 text-[14px] text-positive">{done}</p>}
          </div>

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={close}
              disabled={busy}
              className="inline-flex h-11 items-center rounded-lg border border-sand-300 bg-white px-4 text-[14px] font-medium text-ink hover:border-sand-700"
            >
              {done ? 'Close' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-5 text-[14px] font-medium text-sand-50 disabled:cursor-progress disabled:opacity-70"
            >
              {busy ? <Loader2 aria-hidden size={16} className="animate-spin" /> : <Download aria-hidden size={16} />}
              {busy ? 'Making the report…' : 'Download PDF'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
