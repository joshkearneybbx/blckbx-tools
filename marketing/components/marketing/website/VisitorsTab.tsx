'use client';

import { StackedTable } from '../StackedTable';
import type { ReactNode } from 'react';
import { Info } from 'lucide-react';
import { formatCount } from '@/lib/marketing/compare';
import type { MarketingPeriod } from '@/lib/marketing/period';
import type { VisitorsReport } from '@/lib/marketing/visitors';
import { useMarketing, usePeriod } from '../hooks';
import { Card, DataState, ErrorState, RankedBarList, Skeleton } from '../ui';

type Response =
  | { connected: false; reason: string; period: MarketingPeriod }
  | { connected: true; beforeLaunch: true; period: MarketingPeriod }
  | ({ connected: true; beforeLaunch: false; period: MarketingPeriod } & VisitorsReport);

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 flex gap-2 text-[13px] leading-[18px] text-sand-800">
      <Info aria-hidden size={15} className="mt-px shrink-0" />
      <span>{children}</span>
    </p>
  );
}

const th = 'py-2 pr-3 font-semibold';
const td = 'py-2.5 pr-3 text-right text-ink';

/** Website › Visitors: which pages people read, what they pressed, and roughly where they are. */
export function VisitorsTab() {
  const { ready, query, setPeriod } = usePeriod();
  const q = useMarketing<Response>(ready ? `website/visitors?${query}` : null);

  if (q.error && !q.data) return <ErrorState what="the visitor details" detail={q.error} onRetry={q.retry} />;
  if (!q.data) {
    return (
      <div role="status" className="space-y-6">
        <span className="sr-only">Loading visitor details…</span>
        <Skeleton className="h-[320px]" />
        <Skeleton className="h-[260px]" />
      </div>
    );
  }
  const d = q.data;
  if (!d.connected) {
    return (
      <DataState kind="not_connected" title="The website isn't connected yet">
        {d.reason}
      </DataState>
    );
  }
  if (d.beforeLaunch) {
    return (
      <DataState kind="no_data" title="These dates are the old website">
        <p>This tab covers the new website only, from when it went live.</p>
        <button
          type="button"
          onClick={() => setPeriod('since_launch')}
          className="mt-2 inline-flex min-h-11 items-center rounded-lg bg-ink px-4 text-[14px] font-medium text-sand-50"
        >
          Show the new website
        </button>
      </DataState>
    );
  }
  const before = d.compare ? <th scope="col" className={`${th} text-right`}>Before</th> : null;

  return (
    <div className="space-y-6">
      <Card title="Most-visited pages">
        <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
          By the number of different people who opened each page.
          {d.compare && ` "Before" is ${d.period.compareRangeText}.`}
        </p>
        {!d.pages.length ? (
          <p className="text-[14px] text-sand-800">No one visited in these dates.</p>
        ) : (
          <StackedTable>
            <table className="w-full text-[14px] leading-5">
              <thead>
                <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
                  <th scope="col" className={th}>Page</th>
                  <th scope="col" className={`${th} text-right`}>Visitors</th>
                  {before}
                </tr>
              </thead>
              <tbody className="figures">
                {d.pages.map((p) => (
                  <tr key={p.key} className="border-b border-sand-200 align-top">
                    <th scope="row" className="py-2.5 pr-3 text-left font-normal text-ink">
                      {p.title}
                      <span className="block break-all text-[13px] text-sand-800">{p.path}</span>
                    </th>
                    <td className={td}>{formatCount(p.visitors)}</td>
                    {d.compare && <td className={td}>{formatCount(p.before)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </StackedTable>
        )}
      </Card>

      <Card title="What people clicked">
        <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">Links and buttons people pressed, by the words on them.</p>
        {!d.clicks.length ? (
          <p className="text-[14px] text-sand-800">No clicks recorded in these dates.</p>
        ) : (
          <table className="w-full text-[14px] leading-5">
            <thead>
              <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
                <th scope="col" className={th}>Link or button</th>
                <th scope="col" className={`${th} text-right`}>People</th>
                <th scope="col" className="py-2 text-right font-semibold">Times pressed</th>
              </tr>
            </thead>
            <tbody className="figures">
              {d.clicks.map((c) => (
                <tr key={c.text} className="border-b border-sand-200">
                  <th scope="row" className="py-2.5 pr-3 text-left font-normal text-ink">{c.text}</th>
                  <td className={td}>{formatCount(c.people)}</td>
                  <td className="py-2.5 text-right text-ink">{formatCount(c.clicks)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Note>Menu links count too. Opened FAQ questions are on the Summary tab.</Note>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Countries">
          <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">Different people from each country.</p>
          <RankedBarList
            rows={d.countries.map((c) => ({ label: c.country, value: c.visitors, key: c.country }))}
            unit={['person', 'people']}
            empty="No visitors in these dates."
          />
        </Card>
        <Card title="Where in the UK">
          <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
            By postcode area, to see where interest clusters, for example when choosing where to find partners.
          </p>
          <RankedBarList
            rows={d.areas.map((a) => ({ label: a.area, value: a.visitors, key: a.area }))}
            unit={['person', 'people']}
            empty="No UK locations in these dates."
          />
          {d.districts.length > 0 && (
            <p className="mt-4 text-[13px] leading-[18px] text-grey-800">
              <span className="font-semibold text-ink">Busiest districts: </span>
              {d.districts
                .slice(0, 6)
                .map((x) => `${x.district}${x.town ? ` (${x.town})` : ''} ${formatCount(x.visitors)}`)
                .join(', ')}
            </p>
          )}
          <Note>
            Places are estimated from each visitor&apos;s internet connection, not from anything they typed. Phone networks, offices and
            VPNs can place people in the wrong town.
          </Note>
        </Card>
      </div>
    </div>
  );
}
