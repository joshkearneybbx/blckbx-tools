'use client';

import { Info } from 'lucide-react';
import { countOf, formatCount } from '@/lib/marketing/compare';
import type { EmployerRow } from '@/lib/marketing/employerNames';
import type { MarketingPeriod } from '@/lib/marketing/period';
import { useMarketing, usePeriod } from '../hooks';
import { Card, DataState, ErrorState, Skeleton } from '../ui';

type Response =
  | { connected: true; period: MarketingPeriod; rows: EmployerRow[]; firmNotRecorded: number }
  | { connected: false; period: MarketingPeriod; reason: string };

/** Sign-ups through each firm's joining page on join.blckbx.co.uk. */
export function EmployersCard() {
  const { ready, query } = usePeriod();
  const q = useMarketing<Response>(ready ? `website/employers?${query}` : null);
  const d = q.data;
  return (
    <Card title="Sign-ups by employer">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
        Staff at firms that offer BlckBx as a benefit join through their firm&apos;s own page on join.blckbx.co.uk, usually from a link
        on the firm&apos;s intranet. That site is separate from the new website, so this covers {d ? d.period.rangeText : 'the chosen dates'}{' '}
        in full.
      </p>
      {q.error && !d ? (
        <ErrorState what="the employer joining pages" detail={q.error} onRetry={q.retry} />
      ) : !d ? (
        <Skeleton className="h-[220px]" />
      ) : !d.connected ? (
        <DataState kind="not_connected" title="Not available">
          {d.reason}
        </DataState>
      ) : !d.rows.length ? (
        <DataState kind="empty" title="No visits">
          No one opened an employer joining page in these dates.
        </DataState>
      ) : (
        <>
          <table className="w-full text-[14px] leading-5">
            <thead>
              <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
                <th scope="col" className="py-2 pr-3 font-semibold">Firm</th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">Opened the page</th>
                <th scope="col" className="py-2 text-right font-semibold">New members</th>
              </tr>
            </thead>
            <tbody className="figures">
              {d.rows.map((r) => (
                <tr key={r.key} className="border-b border-sand-200">
                  <th scope="row" className={`py-2.5 pr-3 text-left font-normal ${r.key === 'other' ? 'text-sand-800' : 'text-ink'}`}>
                    {r.name}
                  </th>
                  <td className="py-2.5 pr-3 text-right text-ink">{formatCount(r.visited)}</td>
                  <td className={`py-2.5 text-right ${r.members ? 'font-semibold text-ink' : 'text-ink'}`}>{formatCount(r.members)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 flex gap-2 text-[13px] leading-[18px] text-sand-800">
            <Info aria-hidden size={15} className="mt-px shrink-0" />
            <span>
              Counts different people. A new member is someone who opened their firm&apos;s page and then paid.
              {d.firmNotRecorded > 0 &&
                ` Also ${countOf(d.firmNotRecorded, 'new member', 'new members')} paid on the joining site without opening a firm's page, so their firm isn't known.`}
            </span>
          </p>
        </>
      )}
    </Card>
  );
}
