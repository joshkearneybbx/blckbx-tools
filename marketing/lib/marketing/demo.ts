import type { BlckbookReport } from '../blckbook';
import type { BrevoSignups, CampaignReport, CampaignSummary } from '../brevo';
import { compared, londonToday, trendMonths, type MarketingPeriod } from './period';
import { buildDailyPoints } from './daily';
import { buildTrendPoints, TREND_METRICS, type TrendMetric, type TrendResponse } from './trendPoints';
import type { WebsiteReport } from './website';

/**
 * EXAMPLE DATA for reviewing the design locally (MARKETING_DEMO=1).
 * Never used in production: isDemoMode() is false when NODE_ENV=production,
 * and every page shows an "Example numbers" banner while it is on.
 */
export function isDemoMode(): boolean {
  return process.env.MARKETING_DEMO === '1' && process.env.NODE_ENV !== 'production';
}

export function demoWebsite(): WebsiteReport {
  return {
    connected: true,
    visitors: compared(3420, 3048),
    newMembers: compared(18, 15),
    enquiries: compared(27, 24),
    visitedJoinPage: compared(412, 389),
    clickedToPay: compared(148, 125),
    avgVisitSeconds: compared(186, 171),
    sources: [
      { source: 'Organic search', visitors: 1460, newMembers: 7, enquiries: 11 },
      { source: 'Direct', visitors: 980, newMembers: 6, enquiries: 9 },
      { source: 'Email', visitors: 410, newMembers: 3, enquiries: 4 },
      { source: 'Social', visitors: 330, newMembers: 1, enquiries: 2 },
      { source: 'AI assistants', visitors: 140, newMembers: 1, enquiries: 1 },
      { source: 'Referral', visitors: 100, newMembers: 0, enquiries: 0 },
    ],
    topBlogPosts: [
      { path: '/blog/example-post-one/', title: 'Example blog post one', readers: 1240, views: 1610 },
      { path: '/blog/example-post-two/', title: 'Example blog post two', readers: 860, views: 1020 },
      { path: '/blog/example-post-three/', title: 'Example blog post three', readers: 512, views: 640 },
    ],
    topFaqs: [
      { question: 'Is this an AI service?', opens: 51 },
      { question: 'What are the working hours?', opens: 40 },
    ],
    daily: [],
    dataSince: '2026-07-01',
    beforeLaunch: false,
    launch: { at: '2026-06-01T09:00:00.000Z', trimmed: false },
    notes: ['Example numbers for design review.'],
  };
}

export function demoBlckbook(p: MarketingPeriod): BlckbookReport {
  const today = new Date(londonToday()).toISOString().slice(0, 10);
  // A gentle weekly rhythm so the chart has shape; clearly example data.
  const wave = (i: number, base: number) => Math.round(base * (1 + 0.35 * Math.sin(i / 1.3)) + (i % 5));
  const days = buildDailyPoints(p.current, ['visitors', 'openers', 'shoppers', 'signups'] as const, new Map(), p.current.start, today);
  const daily = days.map((d, i) => ({
    ...d,
    values: { visitors: wave(i, 64), openers: wave(i, 22), shoppers: wave(i, 12), signups: Math.max(0, wave(i, 2) - 2) },
  }));
  return {
    connected: true,
    visitors: compared(1980, 1596),
    signups: compared(63, 48),
    giftOpens: compared(4210, 3380),
    peopleWhoOpened: compared(640, 512),
    shopClicks: compared(610, 498),
    peopleWhoWentToShop: compared(372, 312),
    saves: compared(148, 112),
    shares: compared(22, 15),
    blckbxClicks: compared(41, 30),
    peopleWhoClickedToBlckbx: compared(35, 26),
    shopClickThrough: 372 / 640,
    topGifts: [1, 2, 3, 4, 5].map((i) => ({
      id: `EXAMPLE${i}`,
      name: `Example gift ${i}`,
      link: 'https://blckbook.app/collections/christmas-gift-guide-2026',
      opens: 120 - i * 14,
      openers: 90 - i * 10,
      shopClicks: 40 - i * 5,
      shopClickers: 30 - i * 4,
      saves: 25 - i * 3,
    })),
    topShelves: [
      { kind: 'Shelf', name: 'For her', people: 410 },
      { kind: 'Shelf', name: 'For him', people: 352 },
      { kind: 'Personality', name: 'Techie', people: 188 },
    ],
    browse: {
      shelves: [
        { name: 'For her', people: 410 },
        { name: 'For him', people: 352 },
        { name: 'For little ones', people: 140 },
      ],
      personalities: [
        { name: 'Techie', people: 188 },
        { name: 'Person who has everything', people: 160 },
        { name: 'Home', people: 121 },
        { name: 'Trendsetter', people: 98 },
      ],
      categories: [
        { name: 'Experiences', people: 76 },
        { name: 'Stocking fillers', people: 54 },
      ],
    },
    shopThrough: { opened: 640, shopped: 352, rate: 352 / 640, previousRate: 290 / 512 },
    daily,
    attention: [],
    topMembers: [
      { label: 'Member 9C1E', identified: false, opens: 140, saves: 22, shopClicks: 18, activeDays: 9 },
      { label: 'Member 41AF', identified: false, opens: 96, saves: 31, shopClicks: 6, activeDays: 7 },
      { label: 'Member 0B7D', identified: false, opens: 71, saves: 12, shopClicks: 9, activeDays: 5 },
    ],
    sources: [
      { channel: 'Email', people: 420, signups: 60, openers: 210, parts: [
        { detail: 'Gift guide 2026: Link not named', people: 380, signups: 52, openers: 190 },
        { detail: 'Gift guide 2026: The homebody', people: 40, signups: 8, openers: 20 },
      ] },
      { channel: 'No referrer', people: 300, signups: 40, openers: 120, parts: [{ detail: null, people: 300, signups: 40, openers: 120 }] },
      { channel: 'BlckBx website', people: 60, signups: 6, openers: 25, parts: [{ detail: 'Header', people: 60, signups: 6, openers: 25 }] },
      { channel: 'A shared gift list', people: 24, signups: 3, openers: 15, parts: [{ detail: null, people: 24, signups: 3, openers: 15 }] },
    ],
    sourcesBeforeTagging: false,
    coverage: { dataSince: '2026-07-01', current: 'full', previous: 'full' },
    notes: ['Example numbers for design review.'],
  };
}

export function demoBrevoSignups(): BrevoSignups {
  return {
    current: 52,
    previous: 44,
    byList: [
      { listId: 1, listName: 'Newsletter', current: 40, previous: 33 },
      { listId: 2, listName: 'Members', current: 12, previous: 11 },
    ],
  };
}

export const DEMO_CAMPAIGNS: CampaignSummary[] = [
  { id: 903, name: 'Example newsletter (October)', subject: 'Example: your October edit', sentAt: '2026-10-20T09:00:00Z' },
  { id: 902, name: 'Example newsletter (September)', subject: 'Example: your September edit', sentAt: '2026-09-22T09:00:00Z' },
  { id: 901, name: 'Example newsletter (August)', subject: 'Example: your August edit', sentAt: '2026-08-21T09:00:00Z' },
];

export function demoCampaignReport(id: number): CampaignReport {
  const summary = DEMO_CAMPAIGNS.find((c) => c.id === id) ?? DEMO_CAMPAIGNS[0];
  const latest = summary.id === 903;
  const delivered = latest ? 1000 : 960;
  const opens = latest ? 560 : 480;
  const clickers = latest ? 84 : 60;
  const unsubs = latest ? 4 : 3;
  return {
    ...summary,
    sent: delivered + 6,
    delivered,
    uniqueOpens: opens,
    openRate: opens / delivered,
    uniqueClickers: clickers,
    totalClicks: latest ? 131 : 92,
    clickRate: clickers / delivered,
    clickToOpenRate: clickers / opens,
    unsubscribes: unsubs,
    unsubscribeRate: unsubs / delivered,
    bounces: 6,
    complaints: 0,
    audience: ['Clients with children', 'Clients without children'],
    appleOpens: latest ? 310 : 270,
    automaticOpensCounted: false,
    links: [
      { url: 'https://blckbx.co.uk/join/', label: 'Become a member', clicks: latest ? 28 : 19 },
      { url: 'https://blckbx.co.uk/blog/example/', label: 'Read the guide', clicks: latest ? 22 : 17 },
    ],
    byList: [
      { listId: 1, listName: 'Newsletter', delivered: 760, uniqueOpens: 420, uniqueClickers: 61, unsubscribes: 3 },
      { listId: 2, listName: 'Members', delivered: 240, uniqueOpens: 140, uniqueClickers: 23, unsubscribes: 1 },
    ],
  };
}

const DEMO_TREND: Record<TrendMetric, number[]> = {
  members: [9, 11, 12, 14, 15, 18, 13],
  enquiries: [19, 21, 20, 23, 24, 27, 17],
  newsletter: [31, 35, 38, 41, 44, 52, 36],
  blckbook: [0, 0, 22, 35, 48, 63, 41],
};

export function demoTrend(metric: TrendMetric, now: number = Date.now()): TrendResponse {
  const meta = TREND_METRICS.find((m) => m.key === metric)!;
  const months = trendMonths(6, now);
  const counts = new Map(months.map((m, i) => [m.key, DEMO_TREND[metric][i]]));
  // BlckBook shows the "no data before launch" state.
  const since = metric === 'blckbook' ? months[2].start : null;
  return {
    metric,
    label: meta.label,
    unit: meta.unit,
    connected: true,
    points: buildTrendPoints(months, counts, since),
    notes: ['Example numbers for design review.'],
    demo: true,
  };
}

