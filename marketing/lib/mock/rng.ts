/** Deterministic pseudo-random for mock data: same key -> same number. */
export function seededUnit(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Jitter multiplier around 1, e.g. jitter(key, 0.2) -> 0.8..1.2 */
export function jitter(key: string, spread: number): number {
  return 1 + (seededUnit(key) - 0.5) * 2 * spread;
}

export function seededInt(key: string, min: number, max: number): number {
  return Math.floor(min + seededUnit(key) * (max - min + 1));
}
