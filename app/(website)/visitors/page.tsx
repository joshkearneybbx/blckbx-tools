'use client';

import { useState } from 'react';
import { Panel } from '@/components/Panel';
import { ChannelMix } from '@/components/ChannelMix';
import { usePanel } from '@/components/usePanel';
import { Change, NotTrackedStat, PageIntro, RangePicker, Stat, useHealth, websiteTracked } from '@/components/ui';
import type { Channel } from '@/lib/types';

interface Kpis { current: { visitors: number }; previous: { visitors: number } }
type TopPages = { state: 'not_tracked' } | { state: 'ok'; rows: { path: string; visitors: number; previousVisitors: number; ctaClicks: number }[] };
type Locations = { state: 'not_tracked' } | { state: 'ok'; rows: { country: string; region: string; visitors: number; previousVisitors: number }[] };
type Postcodes =
  | { state: 'not_tracked' }
  | {
      state: 'ok';
      rows: { postcode: string; city: string; region: string; country: string; visitors: number; previousVisitors: number }[];
      areas: { area: string; visitors: number; previousVisitors: number; uk: boolean }[];
      districts: { postcode: string; city: string; country: string; visitors: number; previousVisitors: number; district: string | null; area: string | null }[];
    };
type Interactions =
  | { state: 'not_tracked' }
  | { state: 'ok'; events: { event: string; label: string; count: number; previous: number }[]; topCtas: { ctaId: string; location: string; clicks: number }[] };

export default function VisitorsPage() {
  const [range, setRange] = useState(28);
  const health = useHealth();
  const tracked = websiteTracked(health);
  // Placeholder URL keeps hook order stable; nothing from PostHog is requested until the website project is confirmed.
  const src = (path: string) => (tracked ? path : '/api/health');
  const kpis = usePanel<Kpis>(src('/api/posthog/kpis'), range, null);
  const channels = usePanel<{ rows: { channel: Channel; pageviews: number; previousPageviews: number }[] }>(src('/api/posthog/channels'), range, null);
  const pages = usePanel<TopPages>(src('/api/posthog/top-pages'), range, null);
  const interactions = usePanel<Interactions>(src('/api/posthog/interactions'), range, null);
  const locations = usePanel<Locations>(src('/api/posthog/locations'), range, null);
  const postcodes = usePanel<Postcodes>(src('/api/posthog/postcodes'), range, null);

  if (health && !tracked) {
    return (
      <div className="space-y-6">
        <PageIntro eyebrow="PostHog" title="Visitors">Who visits the website, where they come from and what they click.</PageIntro>
        <Panel title="Visitor tracking is being set up" source="PostHog">
          <p className="body-copy">This page fills in automatically once the website&apos;s own PostHog project is connected. It will show:</p>
          <ul className="diamond mt-3 space-y-2">
            <li className="compact">How many people visited, and whether that&apos;s going up or down</li>
            <li className="compact">Where they came from: Google, social media, AI assistants, other websites or direct</li>
            <li className="compact">Where they are, by postcode area, to see where to recruit partners</li>
            <li className="compact">The most-visited pages</li>
            <li className="compact">What they clicked: buttons, the booking calendar, plans, enquiry forms and FAQs</li>
          </ul>
        </Panel>
        <div className="grid gap-3 sm:grid-cols-3">
          <NotTrackedStat label="Website visitors" source="PostHog" help="Different people who viewed a page." />
          <NotTrackedStat label="Button clicks" source="PostHog" help="Clicks on Book, Join and other key buttons." />
          <NotTrackedStat label="Enquiries sent" source="PostHog" help="People who reached the enquiry thank-you page." />
        </div>
      </div>
    );
  }

  const events = interactions.data?.state === 'ok' ? interactions.data.events : [];
  const count = (e: string) => events.find((x) => x.event === e);
  const cta = count('cta_clicked');
  const enquiries = count('enquiry_submitted');

  return (
    <div className="space-y-6">
      <PageIntro eyebrow="PostHog" title="Visitors" controls={<RangePicker range={range} onRange={setRange} />}>
        Who visits the website, where they come from and what they click. Robots and monitoring tools are filtered out.
      </PageIntro>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Visitor numbers">
        {kpis.data?.current ? <Stat label="Website visitors" value={kpis.data.current.visitors} source="PostHog" help="Different people who viewed at least one page." change={<Change current={kpis.data.current.visitors} previous={kpis.data.previous.visitors} />} /> : <Panel title="Website visitors" source="PostHog" loading={kpis.loading} error={kpis.error} onRetry={kpis.retry}>{null}</Panel>}
        {cta ? <Stat label="Button clicks" value={cta.count} source="PostHog" help="Clicks on Book, Join and other key buttons." change={<Change current={cta.count} previous={cta.previous} />} /> : <NotTrackedStat label="Button clicks" source="PostHog" help="Waiting for interaction data." />}
        {enquiries ? <Stat label="Enquiries sent" value={enquiries.count} source="PostHog" help="People who reached the enquiry thank-you page." change={<Change current={enquiries.count} previous={enquiries.previous} />} /> : <NotTrackedStat label="Enquiries sent" source="PostHog" help="Waiting for interaction data." />}
      </section>

      <Panel title="Where visitors come from" source="PostHog · page views by source" loading={channels.loading} error={channels.error} onRetry={channels.retry}>
        {channels.data?.rows && <ChannelMix rows={channels.data.rows} selected={null} onSelect={() => undefined} />}
      </Panel>

      <Panel
        title="Where visitors are: postcode areas"
        source="PostHog · estimated from the visitor's network"
        note="Use this to see where demand clusters, for example when deciding which area to recruit partners in. Estimates from the network address, so VPNs, mobile networks and offices can be off; robots are excluded. A person who appears in two areas is counted in both. Precise coordinates are never read."
        loading={postcodes.loading}
        error={postcodes.error}
        onRetry={postcodes.retry}
      >
        {postcodes.data?.state === 'ok' && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-[#1d1c1a]">By area</p>
              {postcodes.data.areas.length === 0 ? <p className="body-copy mt-2">No postcode data yet.</p> : (
                <table className="mt-2 w-full text-left text-sm">
                  <thead><tr className="pre-heading-sm"><th className="pb-2">Area</th><th className="pb-2">Visitors</th><th className="pb-2">Before</th></tr></thead>
                  <tbody>{postcodes.data.areas.slice(0, 12).map((a) => (
                    <tr key={a.area} className="border-t border-[#e4e0da]">
                      <td className="py-2 pr-2 font-medium text-[#1d1c1a]">{a.area}{a.uk ? '' : <span className="ml-1 text-xs font-normal text-[#706c67]">(country)</span>}</td>
                      <td className="py-2 tabular-nums">{a.visitors.toLocaleString('en-GB')}</td>
                      <td className="py-2 tabular-nums text-[#706c67]">{a.previousVisitors.toLocaleString('en-GB')}</td>
                    </tr>
                  ))}</tbody>
                </table>
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-[#1d1c1a]">By postcode district</p>
              {postcodes.data.districts.filter((d) => d.district).length === 0 ? <p className="body-copy mt-2">No recognised UK postcodes yet.</p> : (
                <table className="mt-2 w-full text-left text-sm">
                  <thead><tr className="pre-heading-sm"><th className="pb-2">District</th><th className="pb-2">Town</th><th className="pb-2">Visitors</th></tr></thead>
                  <tbody>{postcodes.data.districts.filter((d) => d.district).slice(0, 12).map((d) => (
                    <tr key={`${d.district}-${d.city}`} className="border-t border-[#e4e0da]">
                      <td className="py-2 pr-2 font-medium text-[#1d1c1a]">{d.district}</td>
                      <td className="py-2 pr-2 text-[#404040]">{d.city || '—'}</td>
                      <td className="py-2 tabular-nums">{d.visitors.toLocaleString('en-GB')}</td>
                    </tr>
                  ))}</tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </Panel>

      <Panel title="Where visitors are: country and region" source="PostHog · country and region" note="Estimated from the visitor's network, so VPNs and mobile networks can be off." loading={locations.loading} error={locations.error} onRetry={locations.retry}>
        {locations.data?.state === 'ok' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead><tr className="pre-heading-sm">{['Country', 'Region', 'Visitors', 'Before'].map((h) => <th key={h} className="px-2 pb-2">{h}</th>)}</tr></thead>
              <tbody>{locations.data.rows.slice(0, 12).map((r) => (
                <tr key={`${r.country}-${r.region}`} className="border-t border-[#e4e0da]">
                  <td className="px-2 py-2 font-medium text-[#1d1c1a]">{r.country}</td>
                  <td className="px-2 py-2 text-[#404040]">{r.region || '—'}</td>
                  <td className="px-2 py-2 tabular-nums">{r.visitors.toLocaleString('en-GB')}</td>
                  <td className="px-2 py-2 tabular-nums text-[#706c67]">{r.previousVisitors.toLocaleString('en-GB')}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="What people clicked" source="PostHog" note="Counts start from the day each click was added to the website, so earlier periods may show fewer." loading={interactions.loading} error={interactions.error} onRetry={interactions.retry}>
        {interactions.data?.state === 'ok' && (
          <div className="grid gap-6 lg:grid-cols-2">
            <table className="w-full text-left text-sm">
              <thead><tr className="pre-heading-sm"><th className="pb-2">Action</th><th className="pb-2">Times</th><th className="pb-2">Before</th></tr></thead>
              <tbody>{interactions.data.events.map((e) => (
                <tr key={e.event} className="border-t border-[#e4e0da]"><td className="py-2 pr-2">{e.label}</td><td className="py-2 tabular-nums">{e.count.toLocaleString('en-GB')}</td><td className="py-2 tabular-nums text-[#706c67]">{e.previous.toLocaleString('en-GB')}</td></tr>
              ))}</tbody>
            </table>
            <div>
              <p className="text-sm font-medium text-[#1d1c1a]">Most-clicked buttons</p>
              {interactions.data.topCtas.length === 0 ? <p className="body-copy mt-2">No button clicks recorded yet.</p> : (
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                  {interactions.data.topCtas.map((c) => <li key={`${c.ctaId}-${c.location}`}>{c.ctaId}{c.location && <span className="text-[#706c67]"> · {c.location}</span>} — <strong>{c.clicks}</strong></li>)}
                </ol>
              )}
            </div>
          </div>
        )}
      </Panel>

      <Panel title="Most-visited pages" source="PostHog" loading={pages.loading} error={pages.error} onRetry={pages.retry}>
        {pages.data?.state === 'ok' && (
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="pre-heading-sm">{['Page', 'Visitors', 'Before', 'Button clicks'].map((h) => <th key={h} className="px-2 pb-2">{h}</th>)}</tr></thead>
            <tbody>{pages.data.rows.map((r) => (
              <tr key={r.path} className="border-t border-[#e4e0da]">
                <td className="px-2 py-2 break-all">{r.path}</td>
                <td className="px-2 py-2 tabular-nums">{r.visitors.toLocaleString('en-GB')}</td>
                <td className="px-2 py-2 tabular-nums text-[#706c67]">{r.previousVisitors.toLocaleString('en-GB')}</td>
                <td className="px-2 py-2 tabular-nums">{r.ctaClicks.toLocaleString('en-GB')}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Panel>
    </div>
  );
}
