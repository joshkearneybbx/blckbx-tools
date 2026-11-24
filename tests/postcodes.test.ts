import { describe, expect, it } from 'vitest';
import { groupPostcodes, ukPostcodeArea, ukPostcodeDistrict } from '@/lib/postcodes';

describe('UK postcode parsing', () => {
  it('extracts areas from outward codes and full postcodes', () => {
    expect(ukPostcodeArea('NW6')).toBe('NW');
    expect(ukPostcodeArea('EC1A')).toBe('EC');
    expect(ukPostcodeArea('BS1')).toBe('BS');
    expect(ukPostcodeArea('nw6 4aa')).toBe('NW');
    expect(ukPostcodeArea('SW1A 1AA')).toBe('SW');
  });
  it('keeps districts intact', () => {
    expect(ukPostcodeDistrict('NW6')).toBe('NW6');
    expect(ukPostcodeDistrict('EC1A 1BB')).toBe('EC1A');
    expect(ukPostcodeDistrict('EH11')).toBe('EH11');
  });
  it('rejects non-UK and empty values', () => {
    expect(ukPostcodeArea('97818')).toBeNull();
    expect(ukPostcodeDistrict('')).toBeNull();
    expect(ukPostcodeArea('BS')).toBeNull();
  });
});

describe('groupPostcodes', () => {
  const rows = [
    { postcode: 'NW6', city: 'Camden', region: 'England', country: 'United Kingdom', visitors: 4, previousVisitors: 1 },
    { postcode: 'NW3', city: 'Hampstead', region: 'England', country: 'United Kingdom', visitors: 2, previousVisitors: 0 },
    { postcode: 'N1', city: 'Islington', region: 'England', country: 'United Kingdom', visitors: 3, previousVisitors: 2 },
    { postcode: '97818', city: 'Boardman', region: 'Oregon', country: 'United States', visitors: 4, previousVisitors: 0 },
  ];

  it('rolls districts up into areas, biggest first', () => {
    const { areas } = groupPostcodes(rows);
    expect(areas[0]).toMatchObject({ area: 'NW', visitors: 6, previousVisitors: 1, uk: true });
    expect(areas.find((a) => a.area === 'N')?.visitors).toBe(3);
  });

  it('groups non-UK postcodes by country instead of pretending they are areas', () => {
    const { areas } = groupPostcodes(rows);
    expect(areas.find((a) => a.area === 'United States')).toMatchObject({ visitors: 4, uk: false });
  });

  it('keeps districts for detail', () => {
    const { districts } = groupPostcodes(rows);
    expect(districts.map((d) => d.district)).toContain('NW6');
    expect(districts[0].visitors).toBeGreaterThanOrEqual(districts[districts.length - 1].visitors);
  });

  it('counts UK rows without a usable postcode rather than dropping them', () => {
    const { areas } = groupPostcodes([
      { postcode: '', city: 'Leeds', region: 'England', country: 'United Kingdom', visitors: 2, previousVisitors: 0 },
    ]);
    expect(areas[0]).toMatchObject({ area: 'Unknown area', visitors: 2 });
  });
});
