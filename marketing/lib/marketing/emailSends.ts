import type { CampaignSummary } from '../brevo';

/** Emails delivered to fewer people than this are treated as tests. */
export const MIN_REAL_SEND = 20;

export interface EmailSendDay {
  /** UK date, YYYY-MM-DD */
  date: string;
  subjects: string[];
}

/** UK calendar date of an ISO time. */
export function londonDay(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
}

/** Real sends grouped by UK day, newest first. Several versions of one email on a day show once. */
export function emailSendsByDay(campaigns: CampaignSummary[]): EmailSendDay[] {
  const days = new Map<string, Set<string>>();
  for (const c of campaigns) {
    if (!c.sentAt || (c.stats && c.stats.delivered < MIN_REAL_SEND)) continue;
    const day = londonDay(c.sentAt);
    const set = days.get(day) ?? new Set<string>();
    set.add((c.subject || c.name).trim());
    days.set(day, set);
  }
  return [...days.entries()].map(([date, s]) => ({ date, subjects: [...s] })).sort((a, b) => b.date.localeCompare(a.date));
}
