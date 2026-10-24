/**
 * Path normalisation shared by every source before joining (spec 5.7):
 * strip domain, strip query string and hash, lowercase, remove trailing slashes.
 */
export function normalizePath(urlOrPath: string): string {
  let p = urlOrPath.trim();
  try {
    if (/^https?:\/\//i.test(p)) p = new URL(p).pathname;
  } catch {
    // not a URL; treat as path
  }
  p = p.split('#')[0].split('?')[0];
  p = p.toLowerCase();
  if (!p.startsWith('/')) p = `/${p}`;
  p = p.replace(/\/+$/, '');
  return p === '' ? '/' : p;
}

/** A URL counts as a blog post when it matches the prefix or the blog host. */
export function isBlogPath(urlOrPath: string, blogPathPrefix: string, blogHosts: string[]): boolean {
  const normalizedPrefix = blogPathPrefix.toLowerCase().replace(/\/+$/, '');
  let host = '';
  let path = urlOrPath;
  try {
    if (/^https?:\/\//i.test(urlOrPath)) {
      const u = new URL(urlOrPath);
      host = u.hostname.toLowerCase();
      path = u.pathname;
    }
  } catch {
    /* path-only */
  }
  if (host && blogHosts.some((h) => host === h.toLowerCase())) return true;
  return path.toLowerCase().replace(/\/+$/, '').startsWith(normalizedPrefix);
}

const SMALL_WORDS = new Set([
  'and',
  'the',
  'of',
  'for',
  'to',
  'in',
  'with',
  'a',
  'an',
  'that',
  'how',
  'why',
  'what',
  'when',
  'your',
  'you',
  'are',
  'is',
  'on',
  'at',
  'from',
  'by',
]);

/** Title from slug: "27-life-admin-tasks..." -> "27 Life Admin Tasks..." */
export function titleFromSlug(urlOrPath: string): string {
  const normalized = normalizePath(urlOrPath);
  const slug = normalized.split('/').filter(Boolean).pop() ?? normalized;
  return slug
    .split('-')
    .map((w, i) => {
      const lower = w.toLowerCase();
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');
}
