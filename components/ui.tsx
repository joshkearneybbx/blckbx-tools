'use client';

import type { ReactNode } from 'react';
import { PageTitle, useInSection } from '@/components/marketing/SectionTabs';
import { usePanel } from '@/components/usePanel';

export interface HealthInfo {
  mockPosthog: boolean;
  mockGsc: boolean;
  posthogAvailable: boolean;
  gscAvailable: boolean;
  dbAvailable: boolean;
  marketingSitePosthogConfirmed: boolean;
  conversionTrackingConfirmed: boolean;
  openseoConfigured: boolean;
  falConfigured: boolean;
  brandTerms: string[];
}

export function useHealth() {
  return usePanel<HealthInfo>('/api/health', 0, null).data;
}

/** True only when PostHog is confirmed as the website's own project. */
export function websiteTracked(h: HealthInfo | undefined): boolean {
  return Boolean(h?.marketingSitePosthogConfirmed && !h.mockPosthog);
}

export function PageIntro({ eyebrow, title, children, controls }: { eyebrow: string; title: string; children?: ReactNode; controls?: ReactNode }) {
  const inSection = useInSection();
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {!inSection && <p className="pre-heading">{eyebrow}</p>}
        <PageTitle>{title}</PageTitle>
        {children && <p className="body-copy mt-2 max-w-2xl">{children}</p>}
      </div>
      {controls}
    </header>
  );
}

export function RangePicker({ range, onRange }: { range: number; onRange: (r: number) => void }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Time period">
      {[7, 28, 90].map((r) => (
        <button key={r} type="button" onClick={() => onRange(r)} aria-pressed={range === r} className={range === r ? 'chip chip-active' : 'chip'}>
          Last {r} days
        </button>
      ))}
    </div>
  );
}

/** Up/down line in plain English. `lowerIsBetter` flips the colour (e.g. Google position). */
export function Change({ current, previous, lowerIsBetter = false }: { current: number; previous: number; lowerIsBetter?: boolean }) {
  if (previous === 0) return <span className="text-[#706c67]">{current === 0 ? 'No change' : 'New this period'}</span>;
  const pct = ((current - previous) / previous) * 100;
  if (Math.abs(pct) < 1) return <span className="text-[#706c67]">About the same as before</span>;
  const better = lowerIsBetter ? pct < 0 : pct > 0;
  return (
    <span className={better ? 'text-[#27815c]' : 'text-[#b73e38]'}>
      {pct > 0 ? '▲' : '▼'} {Math.abs(pct).toFixed(0)}% {pct > 0 ? 'up' : 'down'} on the period before
    </span>
  );
}

export function Stat({
  label,
  value,
  help,
  change,
  source,
}: {
  label: string;
  value: string | number;
  help: string;
  change?: ReactNode;
  source: string;
}) {
  return (
    <div className="surface flex min-h-[132px] flex-col rounded-[var(--growth-radius)] p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-[#1d1c1a]">{label}</p>
        <span className="pre-heading-sm">{source}</span>
      </div>
      <p className="mt-1 text-[30px] font-semibold tabular-nums text-[#1d1c1a]">{typeof value === 'number' ? value.toLocaleString('en-GB') : value}</p>
      {change && <p className="text-xs">{change}</p>}
      <p className="mt-auto pt-1 text-xs leading-5 text-[#706c67]">{help}</p>
    </div>
  );
}

export function NotTrackedStat({ label, help, source }: { label: string; help: string; source: string }) {
  return (
    <div className="surface flex min-h-[132px] flex-col rounded-[var(--growth-radius)] p-4" aria-label={`${label}: not tracked yet`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-[#1d1c1a]">{label}</p>
        <span className="pre-heading-sm">{source}</span>
      </div>
      <p className="mt-1 text-[22px] font-medium text-[#706c67]">Not tracked yet</p>
      <p className="mt-auto pt-1 text-xs leading-5 text-[#706c67]">{help}</p>
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="wash border-l-2 border-[#bc5a3d] px-4 py-3 text-sm leading-6 text-[#404040]" role="status">
      {children}
    </p>
  );
}

/** Which data sources are live, in words a non-technical teammate understands. */
export function SourceStatus({ health }: { health: HealthInfo | undefined }) {
  if (!health) return null;
  const items: { name: string; ok: boolean; text: string }[] = [
    { name: 'Google Search Console', ok: health.gscAvailable && !health.mockGsc, text: health.mockGsc ? 'Demo data' : health.gscAvailable ? 'Connected' : 'Not connected' },
    { name: 'PostHog (website visitors)', ok: websiteTracked(health), text: websiteTracked(health) ? 'Connected' : 'Being set up' },
    { name: 'OpenSEO (SEO checks)', ok: health.openseoConfigured, text: health.openseoConfigured ? 'Connected' : 'Not connected yet' },
    { name: 'fal.ai (blog images)', ok: health.falConfigured, text: health.falConfigured ? 'Ready' : 'Not set up yet' },
  ];
  return (
    <ul className="flex flex-wrap gap-2 text-xs" aria-label="Data sources">
      {items.map((i) => (
        <li key={i.name} className="flex items-center gap-1.5 rounded-full border border-[#e4e0da] bg-white px-3 py-1">
          <span aria-hidden className={`h-2 w-2 rounded-full ${i.ok ? 'bg-[#27815c]' : 'bg-[#c9c3ba]'}`} />
          <span className="text-[#1d1c1a]">{i.name}:</span>
          <span className="text-[#706c67]">{i.text}</span>
        </li>
      ))}
    </ul>
  );
}

export const RATING_STYLE = {
  working: { label: 'Working', className: 'bg-[#e6f2ec] text-[#1f6b4b]' },
  watch: { label: 'Keep an eye on', className: 'bg-[#f6efe2] text-[#7a5a1e]' },
  attention: { label: 'Needs attention', className: 'bg-[#f8e7e5] text-[#9a302b]' },
} as const;

export function RatingBadge({ rating }: { rating: keyof typeof RATING_STYLE }) {
  const s = RATING_STYLE[rating];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${s.className}`}>{s.label}</span>;
}
