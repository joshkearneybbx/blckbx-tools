'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, ExternalLink, FileUp, Info, XCircle } from 'lucide-react';
import type { LinkedinDailyKey, LinkedinReport } from '@/lib/linkedin/report';
import {
  countOf,
  describeCountChange,
  describeRateChange,
  formatCount,
  formatDateLong,
  formatPercent,
} from '@/lib/marketing/compare';
import { formatRange, type MarketingPeriod } from '@/lib/marketing/period';
import { DailyChart } from '../DailyChart';
import { useMarketing, usePeriod } from '../hooks';
import { AboutNumbers, Card, DataState, ErrorState, MetricSelect, RankedBarList, Skeleton, StatCard } from '../ui';
import { withBase } from '@/lib/basePath';

type Data = LinkedinReport & { period: MarketingPeriod };
type Response = Data | { connected: false; reason: string; period: MarketingPeriod };

const DAILY: { key: LinkedinDailyKey; label: string; unit: string }[] = [
  { key: 'impressions', label: 'Post impressions', unit: 'impressions' },
  { key: 'engagements', label: 'Interactions', unit: 'interactions' },
  { key: 'newFollowers', label: 'New followers', unit: 'new followers' },
  { key: 'pageViews', label: 'Page views', unit: 'page views' },
];

const KIND_LABEL: Record<string, string> = { content: 'Content', followers: 'Followers', visitors: 'Visitors' };

// ------------------------------------------------------------------ upload

interface UploadResponse {
  results?: ({ fileName: string } & ({ ok: true; result: { kind: string; start: string; end: string; days: number; replaced: number; posts: number } } | { ok: false; error: string }))[];
  totalSaved?: { day: string; total: number } | null;
  error?: string;
}

function UploadPanel({ open: startOpen, onDone }: { open: boolean; onDone: () => void }) {
  const id = useId();
  // Opened by the user (or open to start with when nothing is uploaded); not closed by a refresh.
  const [open, setOpen] = useState(startOpen);
  const files = useRef<HTMLInputElement>(null);
  const [total, setTotal] = useState('');
  const [busy, setBusy] = useState(false);
  const [response, setResponse] = useState<UploadResponse | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const chosen = Array.from(files.current?.files ?? []);
    if (!chosen.length && !total.trim()) {
      setResponse({ error: 'Choose at least one LinkedIn file, or type the total followers.' });
      return;
    }
    const form = new FormData();
    chosen.forEach((f) => form.append('files', f));
    if (total.trim()) form.append('followerTotal', total.trim());
    setBusy(true);
    setResponse(null);
    try {
      const res = await fetch(withBase('/api/marketing/linkedin/upload'), { method: 'POST', body: form });
      const body = (await res.json().catch(() => ({}))) as UploadResponse;
      setResponse(res.ok ? body : { ...body, error: body.error ?? `The upload didn't work (${res.status}).` });
      if (res.ok && (body.results?.some((r) => r.ok) || body.totalSaved)) {
        if (files.current) files.current.value = '';
        setTotal('');
        onDone();
      }
    } catch {
      setResponse({ error: "Couldn't reach the dashboard. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <details
      open={open}
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
      className="group rounded-lg border border-sand-300 bg-white"
    >
      <summary className="flex min-h-14 cursor-pointer items-center gap-3 px-5 text-[15px] font-semibold text-ink sm:px-6">
        <FileUp aria-hidden size={18} strokeWidth={1.75} />
        Add LinkedIn reports
        <span className="ml-auto text-[13px] font-normal text-sand-800">Monthly, or whenever you like</span>
      </summary>
      <div className="grid gap-8 border-t border-sand-300 px-5 pb-6 pt-5 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="text-[14px] leading-[21px] text-grey-800">
          <h3 className="text-[14px] font-semibold text-ink">How to get the files</h3>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 marker:text-sand-700">
            <li>Open the BlckBx page on LinkedIn as an admin and go to Analytics.</li>
            <li>
              In <strong>Content</strong>, <strong>Followers</strong> and <strong>Visitors</strong>, press Export, choose the dates (the last
              30 days is fine) and download.
            </li>
            <li>Upload all three here. They are .xls files; don&apos;t open and re-save them first.</li>
          </ol>
          <p className="mt-3">
            Uploading days you&apos;ve already added replaces them with the newer figures, so nothing is counted twice.
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor={`${id}-files`} className="block text-[14px] font-semibold text-ink">
              LinkedIn export files
            </label>
            <p id={`${id}-files-hint`} className="text-[13px] text-sand-800">
              Up to three .xls files.
            </p>
            <input
              ref={files}
              id={`${id}-files`}
              aria-describedby={`${id}-files-hint`}
              type="file"
              multiple
              accept=".xls,.xlsx,application/vnd.ms-excel"
              className="mt-2 block w-full rounded-lg border border-sand-300 bg-white text-[14px] text-ink file:mr-3 file:min-h-11 file:cursor-pointer file:border-0 file:border-r file:border-sand-300 file:bg-sand-100 file:px-4 file:text-[14px] file:font-medium file:text-ink"
            />
          </div>
          <div>
            <label htmlFor={`${id}-total`} className="block text-[14px] font-semibold text-ink">
              Total followers today <span className="font-normal text-sand-800">(optional)</span>
            </label>
            <p id={`${id}-total-hint`} className="text-[13px] text-sand-800">
              The number shown on the LinkedIn page. The export doesn&apos;t include it.
            </p>
            <input
              id={`${id}-total`}
              aria-describedby={`${id}-total-hint`}
              inputMode="numeric"
              autoComplete="off"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              placeholder="e.g. 3,612"
              className="mt-2 h-11 w-48 rounded-lg border border-sand-300 bg-white px-3 text-[14px] text-ink"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-5 text-[14px] font-medium text-sand-50 disabled:cursor-progress disabled:opacity-60"
          >
            <FileUp aria-hidden size={17} />
            {busy ? 'Uploading…' : 'Upload'}
          </button>

          <div aria-live="polite">
            {response?.error && (
              <p role="alert" className="text-[14px] text-negative">
                {response.error}
              </p>
            )}
            {response?.results && response.results.length > 0 && (
              <ul className="space-y-2 text-[14px] leading-5">
                {response.results.map((r) => (
                  <li key={r.fileName} className="flex gap-2">
                    {r.ok ? (
                      <CheckCircle2 aria-hidden size={17} className="mt-0.5 shrink-0 text-positive" />
                    ) : (
                      <XCircle aria-hidden size={17} className="mt-0.5 shrink-0 text-negative" />
                    )}
                    <span>
                      <span className="font-medium text-ink">{r.ok ? `${KIND_LABEL[r.result.kind]} report` : r.fileName}</span>
                      {r.ok ? (
                        <>
                          : {formatRange({ start: r.result.start, end: r.result.end })}, {countOf(r.result.days, 'day', 'days')} added
                          {r.result.posts > 0 && ` and ${countOf(r.result.posts, 'post', 'posts')}`}
                          {r.result.replaced > 0 && ` (${countOf(r.result.replaced, 'day', 'days')} replaced with newer figures)`}.
                        </>
                      ) : (
                        <>: {r.error}</>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {response?.totalSaved && (
              <p className="mt-2 flex gap-2 text-[14px]">
                <CheckCircle2 aria-hidden size={17} className="mt-0.5 shrink-0 text-positive" />
                Total followers saved: {formatCount(response.totalSaved.total)} on {formatDateLong(response.totalSaved.day)}.
              </p>
            )}
          </div>
        </form>
      </div>
    </details>
  );
}

// ------------------------------------------------------------------ sections

function Headline({ d }: { d: Data }) {
  const opts = { compareLabel: d.period.compareLabel };
  const c = d.content.metrics;
  const f = d.followers.metrics;
  const v = d.visitors.metrics;
  const countChange = (x: { value: number | null; previous: number | null } | undefined, compared: boolean) =>
    x && compared ? describeCountChange(x.value, x.previous, opts) : undefined;
  return (
    <section aria-label="LinkedIn at a glance" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard
        lead
        label="New followers"
        value={f ? formatCount(f.newFollowers.value) : '–'}
        unit={f ? 'people followed the page' : 'No followers report for these dates'}
        support={d.followers.coverageText ? `Covers ${d.followers.coverageText}` : undefined}
        change={countChange(f?.newFollowers, Boolean(d.followers.coverage.previous))}
      />
      <StatCard
        lead
        label="Engagement rate"
        value={c ? formatPercent(c.engagementRate.value) : '–'}
        unit={c ? 'of impressions led to a reaction, comment, repost or click' : 'No content report for these dates'}
        support={c ? `${countOf(c.engagements.value, 'interaction', 'interactions')} in total` : undefined}
        change={
          c && d.content.coverage.previous
            ? describeRateChange(c.engagementRate.value, c.engagementRate.previous, opts)
            : undefined
        }
      />
      <StatCard
        label="Total followers"
        value={d.followerTotal ? formatCount(d.followerTotal.value) : '–'}
        unit={d.followerTotal ? `as entered on ${formatDateLong(d.followerTotal.day)}` : 'Not added yet'}
        support={d.followerTotal ? undefined : 'Type it in when you upload, from the LinkedIn page.'}
      />
      <StatCard
        label="Post impressions"
        value={c ? formatCount(c.impressions.value) : '–'}
        unit="times posts were seen"
        support={d.content.coverageText ? `Covers ${d.content.coverageText}` : undefined}
        change={countChange(c?.impressions, Boolean(d.content.coverage.previous))}
      />
      <StatCard
        label="Page views"
        value={v ? formatCount(v.pageViews.value) : '–'}
        unit="views of the BlckBx company page"
        support={v ? `${countOf(v.uniqueVisitors.value, 'visitor', 'visitors')}, counted once a day` : 'No visitors report for these dates'}
        change={countChange(v?.pageViews, Boolean(d.visitors.coverage.previous))}
      />
      <StatCard
        label="Clicks"
        value={c ? formatCount(c.clicks.value) : '–'}
        unit="clicks on posts"
        change={countChange(c?.clicks, Boolean(d.content.coverage.previous))}
      />
    </section>
  );
}

function PostsCard({ d }: { d: Data }) {
  const [top, ...rest] = d.posts;
  return (
    <Card title="Most popular posts">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
        Posts published in this period, ranked by reactions, comments, reposts and clicks.
      </p>
      {!top ? (
        <DataState kind="empty" title="No posts in this period">
          No posts in your uploads were published in these dates.
        </DataState>
      ) : (
        <>
          <article className="rounded-lg bg-sand-100 p-5">
            <p className="text-[13px] font-semibold text-sand-800">
              Most popular · {formatDateLong(top.createdDay)}
              {top.postedBy && ` · by ${top.postedBy}`}
            </p>
            <h3 className="mt-2 font-serif text-[24px] leading-[30px] text-ink">{top.headline}</h3>
            <dl className="figures mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-[14px] @min-[520px]:grid-cols-4">
              {[
                ['Impressions', formatCount(top.impressions)],
                ['Interactions', formatCount(top.engagements)],
                ['Engagement rate', formatPercent(top.engagementRate)],
                ['Reactions', formatCount(top.likes)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[13px] text-sand-800">{k}</dt>
                  <dd className="font-serif text-[26px] leading-8 text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            <a
              href={top.link}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-ink underline decoration-sand-400 underline-offset-4"
            >
              Open on LinkedIn
              <ExternalLink aria-hidden size={14} />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </article>
          {rest.length > 0 && (
            <ol className="mt-4 divide-y divide-sand-200 border-y border-sand-200">
              {rest.map((p) => (
                <li key={p.link} className="flex flex-col gap-1 py-3 @min-[560px]:flex-row @min-[560px]:items-baseline @min-[560px]:gap-4">
                  <a
                    href={p.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 flex-1 text-[14px] text-ink underline decoration-sand-300 underline-offset-2 hover:decoration-ink"
                  >
                    {p.headline}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  <span className="figures shrink-0 text-[13px] text-sand-800">
                    {formatDateLong(p.createdDay)} · {countOf(p.impressions, 'impression', 'impressions')} ·{' '}
                    {countOf(p.engagements, 'interaction', 'interactions')}
                  </span>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-3 text-[13px] leading-[18px] text-sand-800">
            {countOf(d.postsInPeriod, 'post', 'posts')} in this period. Post figures are totals up to the date of the export they came from.
          </p>
        </>
      )}
    </Card>
  );
}

function AudienceCard({ d }: { d: Data }) {
  if (!d.audience.groups.length) return null;
  return (
    <Card title="Who follows the page">
      <p className="-mt-2 mb-5 text-[14px] leading-5 text-grey-800">
        From the latest followers report{d.audience.asOf ? ` (to ${formatDateLong(d.audience.asOf)})` : ''}. LinkedIn only includes followers
        who share each detail, so the lists don&apos;t add up to the same total.
      </p>
      <div className="grid grid-cols-1 gap-x-10 gap-y-8 @min-[700px]:grid-cols-2 @min-[1100px]:grid-cols-4">
        {d.audience.groups.map((g) => (
          <div key={g.dimension}>
            <h3 className="mb-3 text-[14px] font-semibold text-ink">{g.title}</h3>
            <RankedBarList rows={g.rows.map((r) => ({ label: r.name, value: r.people, key: r.name }))} unit={['follower', 'followers']} empty="" />
          </div>
        ))}
      </div>
    </Card>
  );
}

function UploadsCard({ d }: { d: Data }) {
  if (!d.uploads.length) return null;
  return (
    <Card title="Uploads">
      <table className="w-full text-[14px] leading-5">
        <thead>
          <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
            <th scope="col" className="py-2 pr-3 font-semibold">
              Report
            </th>
            <th scope="col" className="py-2 pr-3 font-semibold">
              Dates
            </th>
            <th scope="col" className="py-2 text-right font-semibold">
              Uploaded
            </th>
          </tr>
        </thead>
        <tbody>
          {d.uploads.map((u) => (
            <tr key={u.uploadedAt + u.kind} className="border-b border-sand-200 align-top">
              <th scope="row" className="py-2.5 pr-3 text-left font-normal text-ink">
                {KIND_LABEL[u.kind] ?? u.kind}
              </th>
              <td className="py-2.5 pr-3 text-grey-800">
                {formatRange({ start: u.start, end: u.end })}
                {u.replaced > 0 && <div className="text-[13px] text-sand-800">{countOf(u.replaced, 'day', 'days')} replaced</div>}
              </td>
              <td className="py-2.5 text-right text-grey-800">{formatDateLong(u.uploadedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

// ------------------------------------------------------------------ page

const ABOUT = [
  'LinkedIn figures come from the exports you upload, so they only cover the days uploaded. Days without an upload are left out, never counted as zero.',
  'Figures are compared only when both periods are fully covered by uploads.',
  'Engagement rate is reactions, comments, reposts and clicks divided by impressions, the same way LinkedIn works it out.',
  'Page visitors are counted once a day, so someone who visited on three days counts three times.',
  'LinkedIn data can be up to two days behind and uses UTC dates.',
  'New followers do not subtract people who unfollowed: LinkedIn’s export doesn’t include unfollows.',
];

export function LinkedinPage() {
  const { ready, query } = usePeriod();
  const q = useMarketing<Response>(ready ? `linkedin?${query}` : null);
  const [metric, setMetric] = useState<LinkedinDailyKey>('impressions');

  if (q.error && !q.data) return <ErrorState what="LinkedIn figures" detail={q.error} onRetry={q.retry} />;
  if (!q.data) {
    return (
      <div role="status" className="space-y-6">
        <span className="sr-only">Loading LinkedIn figures…</span>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[170px]" />
          ))}
        </div>
      </div>
    );
  }
  if (!q.data.connected) {
    return (
      <DataState kind="not_connected" title="LinkedIn uploads aren't available">
        {q.data.reason}
      </DataState>
    );
  }
  const d = q.data;
  const nothingInPeriod = !d.content.coverage.current && !d.followers.coverage.current && !d.visitors.coverage.current;
  const coverage = [d.content, d.followers, d.visitors].map((g) => g.coverageText).find(Boolean);
  const opt = DAILY.find((o) => o.key === metric)!;

  // The upload panel stays in one place, so its confirmation survives the refresh after an upload.
  const upload = <UploadPanel key="upload" open={!d.hasData} onDone={q.retry} />;

  if (!d.hasData) {
    return (
      <div className="space-y-6">
        <DataState kind="not_connected" title="LinkedIn results haven't been added yet">
          Upload LinkedIn&apos;s Content, Followers and Visitors exports below. The figures appear here straight away.
        </DataState>
        {upload}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <p className="flex gap-2 text-[14px] leading-[21px] text-grey-800">
        <Info aria-hidden size={16} className="mt-0.5 shrink-0 text-sand-800" />
        <span>
          {coverage ? `Your uploads cover ${coverage} of this period.` : 'Your uploads cover the whole period.'}
          {d.lastUploadAt && ` Last upload ${formatDateLong(d.lastUploadAt)}.`}
        </span>
      </p>
      {upload}

      {nothingInPeriod ? (
        <DataState kind="no_data" title="No LinkedIn figures for these dates">
          Your uploads run up to {d.dataThrough ? formatDateLong(d.dataThrough) : 'an earlier date'}. Upload a newer export, or choose earlier
          dates.
        </DataState>
      ) : (
        <>
          <Headline d={d} />
          <Card title="Day by day" action={<MetricSelect label="Measure to show" value={metric} options={DAILY} onChange={setMetric} />}>
            <DailyChart points={d.daily} metric={metric} label={opt.label} unit={opt.unit} />
          </Card>
          <PostsCard d={d} />
          <AudienceCard d={d} />
        </>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <UploadsCard d={d} />
        <div className="self-start">
          <AboutNumbers points={ABOUT} />
        </div>
      </div>
    </div>
  );
}
