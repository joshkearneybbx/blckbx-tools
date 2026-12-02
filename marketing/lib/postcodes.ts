/**
 * UK postcode helpers for partner-coverage analysis.
 *
 * PostHog's GeoIP gives an approximate postcode derived from the visitor's
 * network, so these are areas and districts, never a household: "NW6", not
 * "NW6 4AA". Used to see where demand clusters, e.g. when deciding which part
 * of a city to recruit tradespeople in.
 */
export function ukPostcodeDistrict(postcode: string): string | null {
  const outward = String(postcode ?? '').trim().toUpperCase().split(/\s+/)[0];
  // Outward code: one or two letters, a digit, then an optional letter/digit.
  return /^[A-Z]{1,2}\d[A-Z\d]?$/.test(outward) ? outward : null;
}

export function ukPostcodeArea(postcode: string): string | null {
  const district = ukPostcodeDistrict(postcode);
  const match = district ? /^([A-Z]{1,2})/.exec(district) : null;
  return match ? match[1] : null;
}

export interface PostcodeRow {
  postcode: string;
  city: string;
  region: string;
  country: string;
  visitors: number;
  previousVisitors: number;
}

export interface AreaRow {
  area: string;
  visitors: number;
  previousVisitors: number;
  /** False for non-UK rows, which are grouped by country instead. */
  uk: boolean;
}

const UK = new Set(['united kingdom', 'great britain', 'gb', 'uk']);

const isUk = (country: string) => UK.has(String(country ?? '').trim().toLowerCase());

/**
 * Rolls postcodes up into areas for partner planning. A person with two
 * different postcodes in the period appears in both groups, so areas can add
 * up to more than the total number of visitors.
 */
export function groupPostcodes(rows: PostcodeRow[]): { areas: AreaRow[]; districts: (PostcodeRow & { district: string | null; area: string | null })[] } {
  const areas = new Map<string, AreaRow>();
  const districts = rows
    .map((r) => ({ ...r, district: ukPostcodeDistrict(r.postcode), area: ukPostcodeArea(r.postcode) }))
    .sort((a, b) => b.visitors - a.visitors);

  for (const r of districts) {
    const uk = isUk(r.country);
    // Unknown UK postcodes still count toward "postcode not identified".
    const key = uk ? r.area ?? 'Unknown area' : r.country || 'Unknown country';
    const existing = areas.get(key) ?? { area: key, visitors: 0, previousVisitors: 0, uk };
    existing.visitors += r.visitors;
    existing.previousVisitors += r.previousVisitors;
    areas.set(key, existing);
  }
  return {
    areas: [...areas.values()].sort((a, b) => b.visitors - a.visitors),
    districts,
  };
}
