import 'server-only';
import { getEnv } from './env';
import { getRanges, startOf } from './dateRange';
import { normalizePath, isBlogPath, titleFromSlug } from './paths';
import { channelMultiIfHogQL } from './classify';
import type { BlogAnalyticsResult, BlogRow, Channel, RangeInput } from './types';
import { getGscKpis, getGscPages } from './gsc';
import { getPosthogKpis, runHogQL } from './posthog';
import {
  mockBlogPosthogRows,
  mockPublishDate,
  type MockBlogPosthogRow,
} from './mock/posthogMock';
import { mockGscQuery } from './mock/gscMock';
import { seededUnit } from './mock/rng';

export interface BlogPost {
  path: string;
  title: string;
  publishedAt: string | null;
}

export interface BlogJoinInputs {
  posts: BlogPost[];
  gsc: Map<string, { clicks: number; impressions: number; ctr: number; position: number }>;
  posthog: Map<string, MockBlogPosthogRow>;
  totalOrganicClicks: number;
  totalSignups: number | null;
  posthogAvailable: boolean;
  postsPublishedInPeriod: number;
}

/**
 * Join the three sources on normalised path (spec 5.7). Any path that appears
 * in one source but not the others is logged server-side and returned so the
 * team can see gaps.
 */
export function joinBlogData(inputs: BlogJoinInputs): BlogAnalyticsResult {
  const unmatched: BlogAnalyticsResult['unmatched'] = [];
  const seen = new Set<string>();
  const rows: BlogRow[] = [];

  for (const post of inputs.posts) {
    const key = normalizePath(post.path);
    seen.add(key);
    const g = inputs.gsc.get(key);
    const p = inputs.posthog.get(key);
    const sources: string[] = ['sitemap'];
    if (g) sources.push('gsc');
    if (p) sources.push('posthog');
    if (!g || !p) unmatched.push({ path: key, sources });

    const signups = p?.signupsFromReaders ?? 0;
    const readers = p?.readers ?? 0;
    rows.push({
      title: post.title,
      path: key,
      publishedAt: post.publishedAt,
      organicClicks: g?.clicks ?? null,
      impressions: g?.impressions ?? null,
      ctr: g?.ctr ?? null,
      position: g?.position ?? null,
      pageviews: p?.pageviews ?? null,
      readers: readers || null,
      avgTimeOnPageSeconds: p?.avgTimeOnPageSeconds ?? null,
      signupsFromReaders: p ? signups : null,
      readerToSignupRate: p && readers > 0 ? signups / readers : null,
    });
  }

  for (const [key, g] of inputs.gsc) {
    if (seen.has(key)) continue;
    seen.add(key);
    unmatched.push({ path: key, sources: ['gsc'] });
    const p = inputs.posthog.get(key);
    rows.push({
      title: titleFromSlug(key),
      path: key,
      publishedAt: null,
      organicClicks: g.clicks,
      impressions: g.impressions,
      ctr: g.ctr,
      position: g.position,
      pageviews: p?.pageviews ?? null,
      readers: p?.readers ?? null,
      avgTimeOnPageSeconds: p?.avgTimeOnPageSeconds ?? null,
      signupsFromReaders: p?.signupsFromReaders ?? null,
      readerToSignupRate: p && p.readers > 0 ? p.signupsFromReaders / p.readers : null,
    });
  }

  for (const [key, p] of inputs.posthog) {
    if (seen.has(key)) continue;
    unmatched.push({ path: key, sources: ['posthog'] });
    rows.push({
      title: titleFromSlug(key),
      path: key,
      publishedAt: null,
      organicClicks: null,
      impressions: null,
      ctr: null,
      position: null,
      pageviews: p.pageviews,
      readers: p.readers,
      avgTimeOnPageSeconds: p.avgTimeOnPageSeconds,
      signupsFromReaders: p.signupsFromReaders,
      readerToSignupRate: p.readers > 0 ? p.signupsFromReaders / p.readers : null,
    });
  }

  if (unmatched.length > 0) {
    console.warn(
      `[blog-join] ${unmatched.length} paths missing from at least one source:`,
      unmatched.slice(0, 20)
    );
  }

  const blogClicks = rows.reduce((s, r) => s + (r.organicClicks ?? 0), 0);
  const signupsFromReaders = inputs.posthogAvailable
    ? rows.reduce((s, r) => s + (r.signupsFromReaders ?? 0), 0)
    : null;

  return {
    rows: rows.sort((a, b) => (b.organicClicks ?? -1) - (a.organicClicks ?? -1)),
    summary: {
      blogShareOfOrganicClicks:
        inputs.totalOrganicClicks > 0 ? blogClicks / inputs.totalOrganicClicks : null,
      postsPublishedInPeriod: inputs.postsPublishedInPeriod,
      signupsFromBlogReaders: signupsFromReaders,
      blogShareOfSignups:
        signupsFromReaders != null && inputs.totalSignups != null && inputs.totalSignups > 0
          ? signupsFromReaders / inputs.totalSignups
          : null,
    },
    unmatched,
  };
}

/** Fetch the post list from the configured sitemaps. */
export async function getBlogPosts(): Promise<BlogPost[]> {
  const env = getEnv();
  const urls = (process.env.SITEMAP_URLS ?? 'https://blckbx.co.uk/sitemap.xml')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const host of env.blogHosts) urls.push(`https://${host}/sitemap.xml`);

  const posts: (BlogPost & { url?: string })[] = [];
  for (const url of urls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) {
        console.warn(`[blog] sitemap ${url} returned ${res.status}`);
        continue;
      }
      const xml = await res.text();
      for (const block of xml.split('<url>').slice(1)) {
        const loc = (block.match(/<loc>([^<]+)<\/loc>/) ?? [])[1];
        if (!loc || !isBlogPath(loc, env.blogPathPrefix, env.blogHosts)) continue;
        // The sitemap's lastmod is when a page last changed (launch day for every post), not when it
        // was published, so the publish date is read from the post itself below.
        posts.push({ path: normalizePath(loc), title: titleFromSlug(loc), publishedAt: null, url: loc.trim() });
      }
    } catch (err) {
      console.warn(`[blog] sitemap fetch failed for ${url}:`, err);
    }
  }
  const seen = new Set<string>();
  const unique = posts.filter((p) => !seen.has(p.path) && seen.add(p.path) && p.path !== normalizePath(env.blogPathPrefix));
  return withPostDetails(unique);
}

/** Publish date and real title per post URL, read from each page; kept for 6 hours. */
const detailsCache = new Map<string, { at: number; value: { publishedAt: string | null; title: string | null } }>();
const DETAILS_TTL = 6 * 3_600_000;

/** Reads `article:published_time` and the page title from a post's HTML. Pure, for tests. */
export function postDetailsFromHtml(html: string): { publishedAt: string | null; title: string | null } {
  const meta = (prop: string) =>
    (html.match(new RegExp(`<meta[^>]+property=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i')) ??
      html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${prop}["']`, 'i')) ??
      [])[1] ?? null;
  const date = meta('article:published_time') ?? (html.match(/"datePublished"\s*:\s*"([^"]+)"/) ?? [])[1] ?? null;
  const decode = (t: string) =>
    t.replace(/&amp;/g, '&').replace(/&#x27;|&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').trim();
  const rawTitle = meta('og:title') ?? (html.match(/<title>([^<]+)<\/title>/i) ?? [])[1] ?? null;
  const title = rawTitle ? decode(rawTitle).replace(/\s*[|–—-]\s*BlckBx( blog)?\s*$/i, '') : null;
  return { publishedAt: date && /^\d{4}-\d{2}-\d{2}/.test(date) ? date.slice(0, 10) : null, title: title || null };
}

async function withPostDetails(posts: (BlogPost & { url?: string })[]): Promise<BlogPost[]> {
  const out: BlogPost[] = [];
  const queue = [...posts];
  const worker = async () => {
    for (let p = queue.shift(); p; p = queue.shift()) {
      const { url, ...post } = p;
      let details = url ? detailsCache.get(url) : undefined;
      if (url && (!details || Date.now() - details.at > DETAILS_TTL)) {
        try {
          const res = await fetch(url, { signal: AbortSignal.timeout(8_000) });
          if (res.ok) {
            details = { at: Date.now(), value: postDetailsFromHtml(await res.text()) };
            detailsCache.set(url, details);
          }
        } catch {
          /* keep the post without a date; shown as "Not known" */
        }
      }
      out.push({ ...post, publishedAt: details?.value.publishedAt ?? null, title: details?.value.title ?? post.title });
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return out;
}

function blogPathCondition(env: ReturnType<typeof getEnv>): string {
  const prefixLike = `${env.blogPathPrefix.replace(/'/g, "''")}%`;
  const hostCond = env.blogHosts
    .map((h) => `position(properties.$current_url, '${h.replace(/'/g, "''")}') > 0`)
    .join(' OR ');
  return `(${hostCond ? `(${hostCond}) OR ` : ''}properties.$pathname LIKE '${prefixLike}')`;
}

type GscSide = {
  posts: BlogPost[];
  gsc: Map<string, { clicks: number; impressions: number; ctr: number; position: number }>;
};

/** Post list + per-page GSC metrics: GSC export fixture or live API. */
async function getGscSide(range: RangeInput, window: { start: string; end: string }): Promise<GscSide> {
  const env = getEnv();
  const gsc = new Map<string, { clicks: number; impressions: number; ctr: number; position: number }>();

  if (env.mockGsc) {
    const gscRows = mockGscQuery({
      dimensions: ['page'],
      start: window.start,
      end: window.end,
      rowLimit: 500,
    }).filter((r) => isBlogPath(r.keys[0], env.blogPathPrefix, env.blogHosts));

    // Keep a few posts recent so "published in period" is not always empty.
    const posts = gscRows.map((r, i) => {
      const path = normalizePath(r.keys[0]);
      return {
        path,
        title: titleFromSlug(path),
        publishedAt:
          i < 5
            ? new Date(Date.now() - (5 + i * 9) * 86_400_000).toISOString().slice(0, 10)
            : seededUnit(`pub|${path}`) > 0.1
              ? mockPublishDate(path)
              : null,
      };
    });
    for (const r of gscRows) {
      gsc.set(normalizePath(r.keys[0]), {
        clicks: r.clicks,
        impressions: r.impressions,
        ctr: r.ctr,
        position: r.position,
      });
    }
    return { posts, gsc };
  }

  const [posts, gscPages] = await Promise.all([getBlogPosts(), getGscPages(range)]);
  for (const r of gscPages.rows.filter((r) => isBlogPath(r.page, env.blogPathPrefix, env.blogHosts))) {
    gsc.set(normalizePath(r.page), {
      clicks: r.clicks,
      impressions: r.impressions,
      ctr: r.ctr,
      position: r.position,
    });
  }
  return { posts, gsc };
}

/** Per-path PostHog metrics: mock fixture or live HogQL. */
async function getPosthogSide(
  paths: string[],
  window: { start: string; end: string },
  totalSignups: number,
  channel?: Channel | null
): Promise<Map<string, MockBlogPosthogRow>> {
  const env = getEnv();
  const map = new Map<string, MockBlogPosthogRow>();

  if (env.mockPosthog) {
    // A few paths deliberately lack PostHog data so the unmatched log is real.
    const rows = mockBlogPosthogRows(paths, window, channel).filter(
      (r) => seededUnit(`drop|${r.path}`) > 0.12
    );
    // Keep blog signups a plausible share of total signups.
    const signupSum = rows.reduce((s, r) => s + r.signupsFromReaders, 0);
    const maxShare = totalSignups * 0.45;
    if (signupSum > maxShare && signupSum > 0) {
      const scale = maxShare / signupSum;
      for (const r of rows) r.signupsFromReaders = Math.round(r.signupsFromReaders * scale);
    }
    for (const r of rows) map.set(normalizePath(r.path), r);
    return map;
  }

  const multiIf = channelMultiIfHogQL({
    aiReferrerDomains: env.aiReferrerDomains,
    searchEngineDomains: env.searchEngineDomains,
    socialDomains: env.socialDomains,
  });
  const channelClause = channel ? `channel = '${channel.replace(/'/g, "''")}' AND ` : '';
  const pathCondition = blogPathCondition(env);
  const time = { start: startOf(window), end: `${window.end} 23:59:59` };

  const { results: phRows } = await runHogQL(
    `SELECT path, count() AS pageviews, uniq(person_id) AS readers FROM (
       SELECT person_id, properties.$pathname AS path FROM (
         SELECT person_id, properties, ${multiIf} AS channel
         FROM events
         WHERE event = '$pageview'
           AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})
       )
       WHERE ${channelClause}${pathCondition}
     ) GROUP BY path ORDER BY pageviews DESC LIMIT 500`,
    time
  );

  // Time on page isn't measured (PostHog rejected the old query on every load) and isn't shown.
  const timeByPath = new Map<string, number | null>();

  const { results: signupRows } = await runHogQL(
    `WITH blog_readers AS (
       SELECT person_id, min(timestamp) AS first_read, properties.$pathname AS path
       FROM events
       WHERE event = '$pageview' AND ${pathCondition}
         AND timestamp >= toDateTime({start}) AND timestamp <= toDateTime({end})
       GROUP BY person_id, path
     )
     SELECT r.path, uniq(e.person_id) AS signups
     FROM blog_readers r
     JOIN events e
       ON e.person_id = r.person_id
      AND e.event = {conv}
      AND e.timestamp BETWEEN r.first_read AND r.first_read + INTERVAL 7 DAY
     GROUP BY r.path`,
    { ...time, conv: env.conversionEvent }
  );
  const signupsByPath = new Map(signupRows.map((r) => [String(r[0]), Number(r[1])]));

  for (const r of phRows) {
    const path = normalizePath(String(r[0]));
    map.set(path, {
      path,
      pageviews: Number(r[1]),
      readers: Number(r[2]),
      avgTimeOnPageSeconds: timeByPath.get(path) ?? null,
      signupsFromReaders: signupsByPath.get(path) ?? 0,
    });
  }
  return map;
}

export async function getBlogAnalytics(
  range: RangeInput,
  channel?: Channel | null
): Promise<BlogAnalyticsResult> {
  const windows = getRanges(range).posthog;
  const gscWindows = getRanges(range).gsc;

  const [gscKpis, side] = await Promise.all([
    getGscKpis(range),
    getGscSide(range, gscWindows.current),
  ]);

  let totalSignups: number | null = null;
  let posthog = new Map<string, MockBlogPosthogRow>();
  let posthogAvailable = false;
  try {
    const kpis = await getPosthogKpis(range, channel);
    posthog = await getPosthogSide(side.posts.map((p) => p.path), windows.current, kpis.current.signups, channel);
    totalSignups = kpis.current.signups;
    posthogAvailable = true;
  } catch (err) {
    console.warn('[blog] PostHog unavailable; returning GSC and sitemap metrics without engagement values:', err);
  }

  const joined = joinBlogData({
    posts: side.posts,
    gsc: side.gsc,
    posthog,
    totalOrganicClicks: gscKpis.current.clicks,
    totalSignups,
    posthogAvailable,
    postsPublishedInPeriod: side.posts.filter(
      (p) =>
        p.publishedAt &&
        p.publishedAt >= gscWindows.current.start &&
        p.publishedAt <= gscWindows.current.end
    ).length,
  });
  return { ...joined, googleWindow: { start: gscWindows.current.start, end: gscWindows.current.end } };
}
