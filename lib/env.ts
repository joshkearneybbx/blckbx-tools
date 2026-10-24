/**
 * Server-only environment access. Secrets never reach the client:
 * this module is only imported from route handlers / lib server code.
 */
export interface AppEnv {
  mockData: boolean;
  posthog: {
    host: string;
    projectId: string;
    personalApiKey: string;
    available: boolean;
  };
  gsc: {
    siteUrl: string;
    serviceAccountJson: string | null;
    available: boolean;
  };
  conversionEvent: string;
  blogPathPrefix: string;
  blogHosts: string[];
  brandTerms: string[];
  aiReferrerDomains: string[];
  searchEngineDomains: string[];
  socialDomains: string[];
  databaseUrl: string | null;
  seoLogToken: string;
  cronSecret: string;
  dashboardPassword: string | null;
}

function list(raw: string | undefined, fallback: string[]): string[] {
  if (!raw) return fallback;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getEnv(): AppEnv {
  const e = process.env;
  const mockData = e.MOCK_DATA === '1' || e.MOCK_DATA === 'true';
  const personalApiKey = e.POSTHOG_PERSONAL_API_KEY ?? '';
  const serviceAccountJson = e.GSC_SERVICE_ACCOUNT_JSON ?? '';
  return {
    mockData,
    posthog: {
      host: (e.POSTHOG_HOST ?? 'https://eu.posthog.com').replace(/\/$/, ''),
      projectId: e.POSTHOG_PROJECT_ID ?? '',
      personalApiKey,
      available: mockData || Boolean(personalApiKey && e.POSTHOG_PROJECT_ID),
    },
    gsc: {
      siteUrl: e.GSC_SITE_URL ?? 'sc-domain:blckbx.co.uk',
      serviceAccountJson: serviceAccountJson || null,
      available: mockData || Boolean(serviceAccountJson),
    },
    conversionEvent: e.CONVERSION_EVENT ?? 'signed_up',
    blogPathPrefix: e.BLOG_PATH_PREFIX ?? '/blog/',
    blogHosts: list(e.BLOG_HOSTS, ['blog.blckbx.co.uk']),
    brandTerms: list(e.BRAND_TERMS, ['blckbx', 'blck bx', 'blkbx', 'blackbx', 'black bx', 'blk bx']),
    aiReferrerDomains: list(e.AI_REFERRER_DOMAINS, [
      'chatgpt.com',
      'chat.openai.com',
      'perplexity.ai',
      'www.perplexity.ai',
      'claude.ai',
      'gemini.google.com',
      'copilot.microsoft.com',
    ]),
    searchEngineDomains: list(e.SEARCH_ENGINE_DOMAINS, ['google.', 'bing.com', 'duckduckgo.com', 'yahoo.']),
    socialDomains: list(e.SOCIAL_DOMAINS, [
      'twitter.com',
      'x.com',
      'linkedin.com',
      'facebook.com',
      'instagram.com',
      'reddit.com',
      'youtube.com',
      'tiktok.com',
    ]),
    databaseUrl: e.DATABASE_URL ?? null,
    seoLogToken: e.SEO_LOG_TOKEN ?? '',
    cronSecret: e.CRON_SECRET ?? '',
    dashboardPassword: e.DASHBOARD_PASSWORD ?? null,
  };
}
