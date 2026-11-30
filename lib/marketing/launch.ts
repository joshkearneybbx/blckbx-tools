import type { Period } from '../types';

/** Pure helpers about the new website's launch moment, usable on the server and in the browser. */

const DEFAULT_WEBSITE_LAUNCH_AT = '2026-11-27T16:00:00Z';
const rawLaunch = process.env.NEXT_PUBLIC_WEBSITE_LAUNCH_AT ?? '';

/** When the new website went live (UTC). Built into the pages, so rebuild after changing it. */
export const WEBSITE_LAUNCH_AT = new Date(
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/.test(rawLaunch) && !Number.isNaN(Date.parse(rawLaunch)) ? rawLaunch : DEFAULT_WEBSITE_LAUNCH_AT
).toISOString();

/**
 * The old website is only shown next to the new one once the new site has four full weeks of
 * figures; before that the comparison is too early to mean anything. The launch-day baseline stays
 * recorded in baseline.ts either way.
 */
export const OLD_SITE_COMPARISON_FROM = new Date(Date.parse(WEBSITE_LAUNCH_AT) + 28 * 86_400_000).toISOString();

export function oldSiteComparisonOn(now: number = Date.now()): boolean {
  return now >= Date.parse(OLD_SITE_COMPARISON_FROM);
}

/** 2026-11-27T16:00:00.000Z becomes 2026-11-27 16:00:00 for HogQL toDateTime (the project is in UTC). */
export function hogTime(iso: string): string {
  return iso.slice(0, 19).replace('T', ' ');
}

export type LaunchWindow =
  | { state: 'before' }
  | { state: 'trimmed' | 'after'; start: string; compare: boolean };

/**
 * Which part of a period belongs to the new website. Periods that end before
 * launch are the old site's; periods that start before it are cut to start at
 * launch; and an earlier period is only compared when it is all new site too.
 */
export function launchWindow(current: Period, previous: Period, launchAt: string): LaunchWindow {
  const launch = hogTime(launchAt);
  const curStart = `${current.start} 00:00:00`;
  const curEnd = `${current.end} 23:59:59`;
  if (curEnd < launch) return { state: 'before' };
  const trimmed = curStart < launch;
  return { state: trimmed ? 'trimmed' : 'after', start: trimmed ? launch : curStart, compare: `${previous.start} 00:00:00` >= launch };
}

/** For example 4pm on 27 November 2026 (UK time). */
export function launchText(iso: string): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Europe/London' }).replace(':00', '').replace(' ', '');
  return `${time} on ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' })}`;
}
