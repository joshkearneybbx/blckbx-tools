'use client';

import Link from 'next/link';
import { useCallback, useState, type ReactNode } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { OLD_SITE_BASELINE } from '@/lib/marketing/baseline';
import { ArrowDown, ArrowUp, Info } from 'lucide-react';
import {
  countOf,
  describeCountChange,
  describePositionChange,
  describeRateChange,
  formatCount,
  formatPercent,
} from '@/lib/marketing/compare';
import type { MarketingPeriod } from '@/lib/marketing/period';
import type { SearchReport, SearchRow, SearchScope } from '@/lib/marketing/search';
import type { OpenSeoOverview } from '@/lib/openseo';
import { DailyChart } from '../DailyChart';
import { RankingsCard } from './RankingsCard';
import { useMarketing, usePeriod, useOldSiteComparison } from '../hooks';
import {
  AboutNumbers,
  Card,
  DataState,
  ErrorState,
  MetricSelect,
  RankedBarList,
  Skeleton,
  StatCard,
} from '../ui';

type Data = Extract<SearchReport, { connected: true }> & { period: MarketingPeriod };

const DAILY = [
  { key: 'clicks', label: 'Visits from Google', unit: 'visits' },
  { key: 'impressions', label: 'Times shown on Google', unit: 'times shown' },
  { key: 'branded', label: 'Searches for BlckBx', unit: 'times shown for our name' },
] as const;
type DailyKey = (typeof DAILY)[number]['key'];

/** \"↑ 1.2\" places, with words for screen readers. Lower position numbers are better. */
function PlacesChange({ row, compareLabel }: { row: SearchRow; compareLabel: string }) {
  if (row.previousPosition === null) return null;
  const c = describePositionChange(row.position, row.previousPosition, { compareLabel });
  if (c.movement === 'same' || c.movement === 'none') return <span className="text-[13px] text-sand-800">No change</span>;
  const Icon = c.movement === 'up' ? ArrowUp : ArrowDown;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[13px] font-semibold ${c.tone === 'good' ? 'text-positive' : 'text-negative'}`}>
      <Icon aria-hidden size={13} strokeWidth={2.25} />
      <span aria-hidden>{c.headline.replace(/^(Up|Down) /, '').replace(/ places?$/, '')}</span>
      <span className="sr-only">{c.text}</span>
    </span>
  );
}

const SCOPES: { key: SearchScope; label: string; hint: string }[] = [
  { key: 'main', label: 'Main website', hint: 'Pages on blckbx.co.uk only, the same as the launch-day baseline' },
  { key: 'all', label: 'All BlckBx sites', hint: 'Adds Activities in London and our other sites' },
];

/** Main website by default; ?scope=all for every blckbx.co.uk site. */
export function useScope(): [SearchScope, (s: SearchScope) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const scope: SearchScope = params.get('scope') === 'all' ? 'all' : 'main';
  const set = useCallback(
    (s: SearchScope) => {
      const next = new URLSearchParams(params.toString());
      if (s === 'main') next.delete('scope');
      else next.set('scope', s);
      router.replace(`${pathname}${next.size ? `?${next}` : ''}`, { scroll: false });
    },
    [params, pathname, router]
  );
  return [scope, set];
}

export function ScopeSwitch({ scope, onChange }: { scope: SearchScope; onChange: (s: SearchScope) => void }) {
  return (
    <div role="group" aria-label="Which sites to include" className="flex flex-wrap items-center gap-2">
      {SCOPES.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={scope === o.key}
          title={o.hint}
          onClick={() => onChange(o.key)}
          className={`min-h-10 rounded-full border px-4 text-[14px] font-medium ${
            scope === o.key ? 'border-ink bg-ink text-sand-50' : 'border-sand-300 bg-white text-ink hover:border-sand-700'
          }`}
        >
          {o.label}
        </button>
      ))}
      <span className="text-[13px] text-sand-800">{SCOPES.find((o) => o.key === scope)!.hint}.</span>
    </div>
  );
}

/** The old site's Google figures from launch day, to compare with about four weeks after launch. */
function BaselineCard() {
  const on = useOldSiteComparison();
  if (!on) return null;
  const g = OLD_SITE_BASELINE.google;
  return (
    <Card title="Before the new website">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
        The old site on Google, {g.period}. {OLD_SITE_BASELINE.compareAfter}
      </p>
      <dl className="figures grid grid-cols-2 gap-x-6 gap-y-3 @min-[640px]:grid-cols-4">
        {[
          ['Visits from Google', formatCount(g.clicks)],
          ['Times shown', formatCount(g.impressions)],
          ['Share that led to a visit', formatPercent(g.clickRate)],
          ['Average position', g.position.toFixed(1)],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-[13px] text-sand-800">{k}</dt>
            <dd className="font-serif text-[28px] leading-8 text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-[13px] leading-[18px] text-grey-800 marker:text-sand-600">
        {OLD_SITE_BASELINE.facts.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
    </Card>
  );
}

function Headline({ d }: { d: Data }) {
  const opts = { compareLabel: d.period.compareLabel };
  const comparable = Boolean(d.windows.previous);
  const ch = (c: { value: number | null; previous: number | null }) => (comparable ? describeCountChange(c.value, c.previous, opts) : undefined);
  return (
    <section aria-label="Google at a glance" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard lead label="Visits from Google" value={formatCount(d.clicks.value)} unit="clicks from Google results" change={ch(d.clicks)} />
      <StatCard
        lead
        label="Searches for BlckBx"
        value={formatCount(d.branded.impressions.value)}
        unit="times we were shown for our name"
        support={`${countOf(d.branded.clicks.value, 'visit', 'visits')} from these searches`}
        change={ch(d.branded.impressions)}
      />
      <StatCard
        label="Times shown on Google"
        value={formatCount(d.impressions.value)}
        unit="for any search"
        support={`${formatPercent(d.clickRate.value)} of them led to a visit`}
        change={ch(d.impressions)}
      />
      <StatCard
        label="Average position"
        value={d.position.value === null ? '–' : d.position.value.toFixed(1)}
        unit="1 is the top result"
        support="Lower is better"
        change={comparable ? describePositionChange(d.position.value, d.position.previous, opts) : undefined}
      />
    </section>
  );
}

const FILTERS = [
  { key: 'all', label: 'All searches' },
  { key: 'brand', label: 'About BlckBx' },
  { key: 'other', label: 'Other searches' },
] as const;

function QueriesCard({ d }: { d: Data }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('all');
  const [more, setMore] = useState(false);
  const rows = d.queries.filter((q) => (filter === 'all' ? true : filter === 'brand' ? q.branded : !q.branded));
  const shown = rows.slice(0, more ? 25 : 10);
  return (
    <Card title="Search phrases that bring people in">
      <div role="group" aria-label="Show searches" className="-mt-1 mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`min-h-10 rounded-full border px-3.5 text-[13px] font-medium ${
              filter === f.key ? 'border-ink bg-ink text-sand-50' : 'border-sand-300 bg-white text-ink hover:border-sand-700'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {!shown.length ? (
        <DataState kind="empty" title="No searches to show">
          No searches of this kind brought visits in this period.
        </DataState>
      ) : (
        <>
          <table className="w-full text-[14px] leading-5">
            <thead>
              <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
                <th scope="col" className="py-2 pr-3 font-semibold">
                  Search phrase
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">
                  Visits
                </th>
                <th scope="col" className="hidden py-2 pr-3 text-right font-semibold @min-[560px]:table-cell">
                  Times shown
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  Position
                </th>
              </tr>
            </thead>
            <tbody className="figures">
              {shown.map((q) => (
                <tr key={q.key} className="border-b border-sand-200 align-top">
                  <th scope="row" className="py-2.5 pr-3 text-left font-normal text-ink [overflow-wrap:anywhere]">
                    {q.label}
                    {q.branded ? (
                      <span className="ml-2 rounded bg-sand-100 px-1.5 py-0.5 text-[11px] font-semibold text-sand-800">BlckBx</span>
                    ) : (
                      <Link
                        href={`/blog?topic=${encodeURIComponent(q.label)}`}
                        className="mt-0.5 block w-fit text-[13px] text-sand-800 underline underline-offset-4 hover:text-ink"
                      >
                        Write a post about this<span className="sr-only">: {q.label}</span>
                      </Link>
                    )}
                  </th>
                  <td className="py-2.5 pr-3 text-right text-ink">{formatCount(q.clicks)}</td>
                  <td className="hidden py-2.5 pr-3 text-right text-ink @min-[560px]:table-cell">{formatCount(q.impressions)}</td>
                  <td className="py-2.5 text-right text-ink">
                    {q.position.toFixed(1)}
                    <div>
                      <PlacesChange row={q} compareLabel={d.period.compareLabel} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 10 && (
            <button
              type="button"
              onClick={() => setMore((m) => !m)}
              className="mt-2 inline-flex min-h-11 items-center text-[14px] font-medium text-ink underline decoration-sand-400 underline-offset-4"
            >
              {more ? 'Show fewer' : `Show more (${Math.min(rows.length, 25)})`}
            </button>
          )}
        </>
      )}
    </Card>
  );
}

function PagesCard({ d }: { d: Data }) {
  return (
    <Card title="Pages people reach from Google">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">The ten pages with the most visits, and their average position.</p>
      {!d.pages.length ? (
        <DataState kind="empty" title="No visits">
          No pages had visits from Google in this period.
        </DataState>
      ) : (
        <table className="w-full text-[14px] leading-5">
          <thead>
            <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
              <th scope="col" className="py-2 pr-3 font-semibold">
                Page
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">
                Visits
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                Position
              </th>
            </tr>
          </thead>
          <tbody className="figures">
            {d.pages.map((p) => (
              <tr key={p.key} className="border-b border-sand-200 align-top">
                <th scope="row" className="py-2.5 pr-3 text-left font-normal">
                  <a
                    href={p.key}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-ink underline decoration-sand-300 underline-offset-2 [overflow-wrap:anywhere] hover:decoration-ink"
                  >
                    {p.label}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </th>
                <td className="py-2.5 pr-3 text-right text-ink">{formatCount(p.clicks)}</td>
                <td className="py-2.5 text-right text-ink">
                  {p.position.toFixed(1)}
                  <div>
                    <PlacesChange row={p} compareLabel={d.period.compareLabel} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

function Loading() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading Google figures…</span>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[180px]" />
        ))}
      </div>
      <Skeleton className="h-[360px]" />
    </div>
  );
}

export function GoogleSearchPage() {
  const { ready, query } = usePeriod();
  const [scope, setScope] = useScope();
  const q = useMarketing<SearchReport & { period: MarketingPeriod }>(ready ? `search?${query}&scope=${scope}` : null);
  const [metric, setMetric] = useState<DailyKey>('clicks');
  // OpenSEO doesn't depend on the period: it shows current tracked positions and the latest audit.
  const openseo = useMarketing<OpenSeoOverview>('openseo');

  const top = <ScopeSwitch scope={scope} onChange={setScope} />;
  const wrap = (body: ReactNode) => (
    <div className="space-y-6">
      {top}
      {body}
      {scope === 'main' && <BaselineCard />}
    </div>
  );

  if (q.error && !q.data) return wrap(<ErrorState what="Google search figures" detail={q.error} onRetry={q.retry} />);
  // A different scope or period than the figures on screen: show loading, not the wrong figures.
  if (q.loading || !q.data) return wrap(<Loading />);
  if (!q.data.connected) {
    return wrap(
      <DataState kind="not_connected" title="Google Search Console isn't connected yet">
        {q.data.reason}
      </DataState>
    );
  }
  const d = q.data as Data;
  if (!d.windows.current) {
    return wrap(
      <DataState kind="no_data" title="No Google figures for these dates yet">
        {d.windows.lagNote}
      </DataState>
    );
  }
  const opt = DAILY.find((o) => o.key === metric)!;

  return (
    <div className="space-y-6">
      {top}
      {d.windows.lagNote && (
        <p className="flex gap-2 text-[14px] leading-[21px] text-grey-800">
          <Info aria-hidden size={16} className="mt-0.5 shrink-0 text-sand-800" />
          {d.windows.lagNote}
        </p>
      )}
      <Headline d={d} />

      <Card title="Day by day" action={<MetricSelect label="Measure to show" value={metric} options={[...DAILY]} onChange={setMetric} />}>
        <DailyChart points={d.daily} metric={metric} label={opt.label} unit={opt.unit} />
        {d.windows.previous && (
          <p className="mt-1 text-[13px] text-sand-800">
            {(() => {
              const c = describeRateChange(d.clickRate.value, d.clickRate.previous, { compareLabel: d.period.compareLabel });
              return `Share of times shown that led to a visit: ${formatPercent(d.clickRate.value)}. ${c.text}.`;
            })()}
          </p>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <QueriesCard d={d} />
        <PagesCard d={d} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Where searchers are">
          <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">Visits from Google by country. Google gives no city or postcode, and doesn&apos;t assign every visit a country, so these can add up to less than the total.</p>
          <RankedBarList
            rows={d.countries.filter((c) => c.clicks > 0).map((c) => ({ label: c.name, value: c.clicks, key: c.name }))}
            unit={['visit', 'visits']}
            empty="No visits from Google in this period."
          />
        </Card>
        <RankingsCard q={openseo} />
      </div>

      {scope === 'main' && <BaselineCard />}

      <AboutNumbers points={d.notes} />
    </div>
  );
}
