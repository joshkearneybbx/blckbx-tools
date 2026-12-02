/**
 * The dashboard is served inside BlckBx Tools at tools.blckbx.co.uk/marketing
 * (Tools' nginx forwards /marketing to this app). Next applies the base path to
 * <Link>, router calls and redirect(), but not to fetch(), EventSource or
 * plain <img>/<a> paths: wrap those in withBase().
 */
export const BASE_PATH = '/marketing';

/** Where BlckBx Tools itself lives on the same site. */
export const TOOLS_HOME = '/';

export function withBase(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  if (path === BASE_PATH || path.startsWith(`${BASE_PATH}/`)) return path;
  return `${BASE_PATH}${path}`;
}
