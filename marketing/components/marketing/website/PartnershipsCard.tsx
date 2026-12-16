'use client';

import { Info } from 'lucide-react';
import { formatCount } from '@/lib/marketing/compare';
import { PARTNER_LOOKBACK_DAYS, PARTNERS, type PartnerRow } from '@/lib/marketing/partnerLinks';
import type { MarketingPeriod } from '@/lib/marketing/period';
import { useMarketing, usePeriod } from '../hooks';
import { Card, DataState, ErrorState, Skeleton } from '../ui';

type Response =
  | { connected: true; period: MarketingPeriod; rows: PartnerRow[] }
  | { connected: false; period: MarketingPeriod; reason: string };

/** Sign-ups from the tracking link each partner company shares. */
export function PartnershipsCard() {
  const { ready, query } = usePeriod();
  const q = useMarketing<Response>(ready ? `website/partnerships?${query}` : null);
  const d = q.data;
  return (
    <Card title="Sign-ups from partner links">
      <p className="-mt-2 mb-4 text-[14px] leading-5 text-grey-800">
        Each of our {PARTNERS.length} partner companies has its own tracking link. This shows who arrived through one and went on to pay
        or get in touch in {d ? d.period.rangeText : 'the chosen dates'}. Only companies with activity are listed.
      </p>
      {q.error && !d ? (
        <ErrorState what="the partner links" detail={q.error} onRetry={q.retry} />
      ) : !d ? (
        <Skeleton className="h-[180px]" />
      ) : !d.connected ? (
        <DataState kind="not_connected" title="Not available">
          {d.reason}
        </DataState>
      ) : !d.rows.length ? (
        <DataState kind="empty" title="No visits">
          No one arrived through a partner link in these dates.
        </DataState>
      ) : (
        <table className="w-full text-[14px] leading-5">
          <thead>
            <tr className="border-b border-sand-300 text-left text-[12px] text-sand-800">
              <th scope="col" className="py-2 pr-3 font-semibold">Partner</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Visitors</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">New members</th>
              <th scope="col" className="py-2 text-right font-semibold">Enquiries</th>
            </tr>
          </thead>
          <tbody className="figures">
            {d.rows.map((r) => (
              <tr key={r.key} className="border-b border-sand-200">
                <th scope="row" className={`py-2.5 pr-3 text-left font-normal ${r.key.startsWith('unknown:') ? 'text-sand-800' : 'text-ink'}`}>
                  {r.name}
                </th>
                <td className="py-2.5 pr-3 text-right text-ink">{formatCount(r.visited)}</td>
                <td className={`py-2.5 pr-3 text-right ${r.members ? 'font-semibold text-ink' : 'text-ink'}`}>{formatCount(r.members)}</td>
                <td className="py-2.5 text-right text-ink">{formatCount(r.enquiries)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-3 flex gap-2 text-[13px] leading-[18px] text-sand-800">
        <Info aria-hidden size={15} className="mt-px shrink-0" />
        <span>
          Counts different people. A new member or enquiry counts for a partner if the person first arrived through that partner&apos;s
          link, up to {PARTNER_LOOKBACK_DAYS} days before these dates. Someone who clicks on one device and pays on another, or who blocks
          cookies, can&apos;t be linked.
        </span>
      </p>
    </Card>
  );
}
