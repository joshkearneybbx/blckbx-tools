/**
 * Firms with a joining page on join.blckbx.co.uk. Aliases are the address's first part with
 * everything but letters removed, so /clifford-chance, /cliffordchance and /Clifford-Chance match.
 * Add a firm here when a new employer page goes live; unknown addresses show as "Other addresses".
 */
export const EMPLOYERS: { key: string; name: string; aliases: string[] }[] = [
  { key: 'pwc', name: 'PwC', aliases: ['pwc'] },
  { key: 'mckinsey', name: 'McKinsey', aliases: ['mckinseyandcompany', 'mckinsey', 'ckinseyandcompany'] },
  { key: 'clifford-chance', name: 'Clifford Chance', aliases: ['cliffordchance'] },
  { key: 'xtx', name: 'XTX Markets', aliases: ['xtx', 'xtxmarkets'] },
  { key: 'bain', name: 'Bain & Company', aliases: ['bain', 'bainandcompany'] },
  { key: 'aon', name: 'Aon', aliases: ['aon'] },
  { key: 'oliver-wyman', name: 'Oliver Wyman', aliases: ['oliverwyman'] },
  { key: 'temenos', name: 'Temenos', aliases: ['temenos'] },
  { key: 'powell-gilbert', name: 'Powell Gilbert', aliases: ['powellgilbert'] },
  { key: 'cms', name: 'CMS', aliases: ['cms'] },
  { key: 'blackrock', name: 'BlackRock', aliases: ['blackrock'] },
  { key: 'default', name: 'General joining link (no firm)', aliases: ['default'] },
];

/** Joining-site pages that are not a firm's page: the home page, legal pages, files. */
export const NOT_A_FIRM = new Set(['', 'termsconditions', 'privacypolicy', 'thankyou', 'assets', 'favicon', 'robotstxt']);

export interface EmployerRow {
  key: string;
  name: string;
  /** Different people who opened the firm's joining page. */
  visited: number;
  /** Of those, people who reached the firm's payment-successful page. */
  members: number;
}

const BY_ALIAS = new Map(EMPLOYERS.flatMap((e) => e.aliases.map((a) => [a, e] as const)));

export function employerFor(slug: string): { key: string; name: string } {
  return BY_ALIAS.get(slug) ?? { key: 'other', name: 'Other addresses (tests or typos)' };
}
