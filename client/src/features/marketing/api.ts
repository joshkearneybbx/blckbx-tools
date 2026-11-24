import { useQuery } from "@tanstack/react-query";
import { pb } from "@/lib/pocketbase";

/**
 * The Marketing section reads from the marketing API (blckbx-growth-dashboard).
 * Brevo/PostHog keys live there; the browser only sends the user's sign-in token.
 */
const API_URL = (import.meta.env.VITE_MARKETING_API_URL || "").replace(/\/$/, "");

export type PeriodKey = "30d" | "this_month" | "last_month";

export const PERIOD_OPTIONS: { key: PeriodKey; label: string }[] = [
  { key: "30d", label: "Last 30 days" },
  { key: "this_month", label: "This month so far" },
  { key: "last_month", label: "Last month" },
];

export class MarketingApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function marketingFetch<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  if (!API_URL) {
    throw new MarketingApiError("The marketing data service isn't set up yet (VITE_MARKETING_API_URL).", 0);
  }
  const url = new URL(`${API_URL}/api/marketing/${path}`);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));

  let res: Response;
  try {
    res = await fetch(url, { headers: { Authorization: `Bearer ${pb.authStore.token}` } });
  } catch {
    throw new MarketingApiError("Couldn't reach the marketing data service. Check your connection and try again.", 0);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new MarketingApiError(body.error || `Something went wrong (${res.status}).`, res.status);
  return body as T;
}

// ------------------------------------------------------------------ types

export interface Compared {
  value: number | null;
  previous: number | null;
  change: number | null;
}

export interface Period {
  key: PeriodKey;
  label: string;
  compareLabel: string;
  current: { start: string; end: string };
  previous: { start: string; end: string };
}

export interface Status {
  email: boolean;
  blckbook: boolean;
  website: boolean;
  search: boolean;
  seo: boolean;
  linkedin: boolean;
}

export interface CampaignSummary {
  id: number;
  name: string;
  subject: string;
  sentAt: string | null;
}

export interface CampaignReport extends CampaignSummary {
  sent: number;
  delivered: number;
  uniqueOpens: number;
  openRate: number | null;
  uniqueClickers: number;
  totalClicks: number;
  clickRate: number | null;
  clickToOpenRate: number | null;
  unsubscribes: number;
  unsubscribeRate: number | null;
  bounces: number;
  complaints: number;
  links: { url: string; label: string; clicks: number }[];
  byList: {
    listId: number;
    listName: string;
    delivered: number;
    uniqueOpens: number;
    uniqueClickers: number;
    unsubscribes: number;
  }[];
}

export type EmailResponse =
  | { connected: false }
  | { connected: true; campaigns: CampaignSummary[]; report: CampaignReport | null };

export interface Unsubscriber {
  email: string;
  name: string | null;
  lists: string[];
}

export type BlckbookResponse =
  | { connected: false }
  | {
      connected: true;
      period: Period;
      visitors: Compared;
      signups: Compared;
      giftOpens: Compared;
      peopleWhoOpened: Compared;
      shopClicks: Compared;
      peopleWhoWentToShop: Compared;
      saves: Compared;
      shares: Compared;
      blckbxClicks: Compared;
      peopleWhoClickedToBlckbx: Compared;
      shopClickThrough: number | null;
      topGifts: {
        id: string;
        name: string | null;
        opens: number;
        openers: number;
        shopClicks: number;
        shopClickers: number;
        saves: number;
      }[];
      topShelves: { kind: string; name: string; people: number }[];
      topMembers: {
        label: string;
        identified: boolean;
        opens: number;
        saves: number;
        shopClicks: number;
        activeDays: number;
      }[];
      notes: string[];
    };

export type WebsiteResponse =
  | { connected: false; period: Period; reason: string }
  | {
      connected: true;
      period: Period;
      visitors: Compared;
      newMembers: Compared;
      enquiries: Compared;
      visitedJoinPage: Compared;
      clickedToPay: Compared;
      avgVisitSeconds: Compared;
      sources: { source: string; visitors: number; newMembers: number; enquiries: number }[];
      topBlogPosts: { path: string; title: string | null; readers: number; views: number }[];
      topFaqs: { question: string; opens: number }[];
      notes: string[];
    };

export type SignupLine =
  | {
      key: string;
      label: string;
      status: "ok";
      count: Compared;
      detail?: { label: string; count: Compared }[];
    }
  | { key: string; label: string; status: "not_connected" | "error"; message: string };

export interface SignupsResponse {
  period: Period;
  lines: SignupLine[];
}

// ------------------------------------------------------------------ hooks

const STALE = 5 * 60_000;
const retry = (count: number, err: unknown) =>
  count < 1 && !(err instanceof MarketingApiError && [400, 401, 403, 503].includes(err.status));

export function useMarketingStatus() {
  return useQuery({
    queryKey: ["marketing", "status"],
    queryFn: () => marketingFetch<Status>("status"),
    staleTime: STALE,
    retry,
  });
}

export function useEmailReport(campaign?: number, enabled = true) {
  return useQuery({
    queryKey: ["marketing", "email", campaign ?? "latest"],
    queryFn: () => marketingFetch<EmailResponse>("email", { campaign }),
    enabled,
    staleTime: STALE,
    retry,
  });
}

export function useUnsubscribers(campaign: number | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["marketing", "unsubscribers", campaign],
    queryFn: () => marketingFetch<{ people: Unsubscriber[] }>("email/unsubscribes", { campaign }),
    enabled: enabled && Boolean(campaign),
    staleTime: STALE,
    retry,
  });
}

export function useBlckbook(period: PeriodKey) {
  return useQuery({
    queryKey: ["marketing", "blckbook", period],
    queryFn: () => marketingFetch<BlckbookResponse>("blckbook", { period }),
    staleTime: STALE,
    retry,
  });
}

export function useWebsite(period: PeriodKey) {
  return useQuery({
    queryKey: ["marketing", "website", period],
    queryFn: () => marketingFetch<WebsiteResponse>("website", { period }),
    staleTime: STALE,
    retry,
  });
}

export function useSignups(period: PeriodKey) {
  return useQuery({
    queryKey: ["marketing", "signups", period],
    queryFn: () => marketingFetch<SignupsResponse>("signups", { period }),
    staleTime: STALE,
    retry,
  });
}
