/**
 * Server-only environment access. Secrets never reach the client:
 * this module is only imported from route handlers / lib server code.
 */
export interface AppEnv {
  /** PostHog reads from fixtures (MOCK_DATA or MOCK_POSTHOG) */
  mockPosthog: boolean;
  /** Search Console reads from the GSC export fixture (MOCK_DATA or MOCK_GSC) */
  mockGsc: boolean;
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
  openseo: {
    url: string;
    apiKey: string;
    /** Optional; otherwise the first project whose domain contains "blckbx". */
    projectId: string;
    available: boolean;
  };
  /** Brevo (email). The API key is full-access, so it never leaves the server. */
  brevo: {
    apiKey: string;
    available: boolean;
  };
  /** BlckBook's own PostHog project (separate from the website/app project). */
  blckbook: {
    host: string;
    projectId: string;
    personalApiKey: string;
    /** Hosts counted as BlckBook (e.g. blckbook.app). */
    siteHosts: string[];
    available: boolean;
  };
  /** blckbx-tools login: the Marketing section calls this API with a PocketBase token. */
  tools: {
    pocketbaseUrl: string;
    /** Browser origins allowed to call /api/marketing (CORS). */
    origins: string[];
    /** Local development only; ignored when NODE_ENV=production. */
    authDisabled: boolean;
  };
  falConfigured: boolean;
  conversionEvent: string;
  conversionTrackingConfirmed: boolean;
  marketingSitePosthogConfirmed: boolean;
  funnelTrackingConfirmed: boolean;
  blogPathPrefix: string;
  blogHosts: string[];
  /** Hosts counted as the marketing website in the page scorecard. */
  websiteHosts: string[];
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

function flag(raw: string | undefined): boolean {
  return raw === '1' || raw === 'true';
}

export function getEnv(): AppEnv {
  const e = process.env;
  // MOCK_DATA mocks both sources; MOCK_POSTHOG / MOCK_GSC mock one source,
  // so each connection can go live on its own.
  const mockBoth = flag(e.MOCK_DATA);
  const mockPosthog = mockBoth || flag(e.MOCK_POSTHOG);
  const mockGsc = mockBoth || flag(e.MOCK_GSC);
  const personalApiKey = e.POSTHOG_PERSONAL_API_KEY ?? '';
  const serviceAccountJson = e.GSC_SERVICE_ACCOUNT_JSON ?? '';
  return {
    mockPosthog,
    mockGsc,
    posthog: {
      host: (e.POSTHOG_HOST ?? 'https://eu.posthog.com').replace(/\/$/, ''),
      projectId: e.POSTHOG_PROJECT_ID ?? '',
      personalApiKey,
      available: mockPosthog || Boolean(personalApiKey && e.POSTHOG_PROJECT_ID),
    },
    gsc: {
      siteUrl: e.GSC_SITE_URL ?? 'sc-domain:blckbx.co.uk',
      serviceAccountJson: serviceAccountJson || null,
      available: mockGsc || Boolean(serviceAccountJson),
    },
    openseo: {
      url: (e.OPENSEO_URL ?? 'https://openseo.blckbx.org').replace(/\/$/, ''),
      apiKey: e.OPENSEO_API_KEY ?? '',
      projectId: e.OPENSEO_PROJECT_ID ?? '',
      available: Boolean(e.OPENSEO_API_KEY),
    },
    brevo: {
      apiKey: e.BREVO_API_KEY ?? '',
      available: Boolean(e.BREVO_API_KEY),
    },
    blckbook: {
      host: (e.BLCKBOOK_POSTHOG_HOST ?? 'https://eu.posthog.com').replace(/\/$/, ''),
      projectId: e.BLCKBOOK_POSTHOG_PROJECT_ID ?? '339307',
      personalApiKey: e.BLCKBOOK_POSTHOG_API_KEY ?? '',
      siteHosts: list(e.BLCKBOOK_HOSTS, ['blckbook.app', 'blckbook.blckbx.co.uk']),
      available: Boolean(e.BLCKBOOK_POSTHOG_API_KEY),
    },
    tools: {
      pocketbaseUrl: (e.TOOLS_POCKETBASE_URL ?? '').replace(/\/$/, ''),
      origins: list(e.TOOLS_ORIGINS, []),
      authDisabled: flag(e.MARKETING_AUTH_DISABLED) && e.NODE_ENV !== 'production',
    },
    falConfigured: Boolean(e.FAL_KEY),
    conversionEvent: e.CONVERSION_EVENT ?? 'signed_up',
    conversionTrackingConfirmed: flag(e.CONVERSION_TRACKING_CONFIRMED),
    marketingSitePosthogConfirmed: flag(e.POSTHOG_MARKETING_SITE_CONFIRMED),
    funnelTrackingConfirmed: flag(e.FUNNEL_TRACKING_CONFIRMED),
    blogPathPrefix: e.BLOG_PATH_PREFIX ?? '/blog/',
    blogHosts: list(e.BLOG_HOSTS, ['blog.blckbx.co.uk']),
    websiteHosts: list(e.WEBSITE_HOSTS, ['blckbx.co.uk', 'www.blckbx.co.uk', 'blog.blckbx.co.uk', 'join.blckbx.co.uk']),
    brandTerms: list(e.BRAND_TERMS, ['blckbx', 'blck bx', 'blkbx', 'blackbx', 'black bx', 'blk bx', 'blcbx']),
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
