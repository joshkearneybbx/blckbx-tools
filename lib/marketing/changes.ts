/** Plain-English labels for the website change log, usable on the server and in the browser. */

/** A page address from what someone typed: "https://blckbx.co.uk/about/" → "/about/"; "whole website" → "*". */
export function pagePathFrom(raw: string): string {
  const t = raw.trim();
  if (t === '*' || /^(whole|all|entire)\b/i.test(t)) return '*';
  try {
    if (/^https?:\/\//i.test(t)) return new URL(t).pathname || '/';
  } catch {}
  return t.startsWith('/') ? t : `/${t}`;
}

/** What each kind of change means, in the words staff use. */
export const CHANGE_KINDS: Record<string, string> = {
  title: 'Page title (shown on Google)',
  meta_description: 'Description shown on Google',
  headings: 'Headings',
  content: 'Page text',
  internal_links: 'Links between our pages',
  images_alt: 'Image descriptions',
  page_speed: 'Page speed',
  cta: 'Buttons',
  layout: 'Layout or design',
  form: 'Forms',
  redirect: 'Old address sent to a new one',
  schema_markup: 'Extra details for Google (structured data)',
  canonical: 'Which address Google should use',
  sitemap: 'List of pages for Google (sitemap)',
  other: 'Something else',
};

/** What the before-and-after check measures. */
export const CHANGE_TARGETS: Record<string, string> = {
  clicks: 'visits from Google',
  ctr: 'share of Google appearances that led to a visit',
  position: 'average position on Google',
  conversion_rate: 'share of visitors who signed up',
  other: 'the page overall',
};

/** The check's verdicts in plain English. */
export const VERDICTS: Record<string, { label: string; className: string }> = {
  Improved: { label: 'Improved', className: 'bg-[#e6f2ec] text-[#1f6b4b]' },
  'No clear change': { label: 'No clear change', className: 'bg-sand-100 text-grey-800' },
  Worse: { label: 'Worse', className: 'bg-[#f8e7e5] text-[#9a302b]' },
  Measuring: { label: 'Still measuring', className: 'bg-white text-grey-800 border border-sand-300' },
  Partial: { label: 'Still measuring', className: 'bg-white text-grey-800 border border-sand-300' },
  'Not enough data': { label: 'Not enough visits to tell', className: 'bg-white text-grey-800 border border-sand-300' },
};
