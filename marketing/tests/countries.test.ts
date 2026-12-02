import { describe, expect, it } from 'vitest';
import { countryName } from '@/lib/countries';

describe('countryName', () => {
  it('turns Search Console alpha-3 codes into readable names', () => {
    expect(countryName('gbr')).toBe('United Kingdom');
    expect(countryName('usa')).toBe('United States');
    expect(countryName('deu')).toBe('Germany');
    expect(countryName('phl')).toBe('Philippines');
  });
  it('accepts upper case and falls back to the raw code', () => {
    expect(countryName('GBR')).toBe('United Kingdom');
    expect(countryName('zzz')).toBe('ZZZ');
  });
});
