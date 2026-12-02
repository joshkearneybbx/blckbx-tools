/** Position → expected organic CTR (simple guide for the low-CTR rule). */
export const EXPECTED_CTR_BY_POSITION: { maxPosition: number; ctr: number }[] = [
  { maxPosition: 1, ctr: 0.28 },
  { maxPosition: 2, ctr: 0.15 },
  { maxPosition: 3, ctr: 0.1 },
  { maxPosition: 4, ctr: 0.07 },
  { maxPosition: 5, ctr: 0.05 },
  { maxPosition: 6, ctr: 0.04 },
  { maxPosition: 7, ctr: 0.033 },
  { maxPosition: 8, ctr: 0.028 },
  { maxPosition: 9, ctr: 0.024 },
  { maxPosition: 10, ctr: 0.02 },
];

export function expectedCtr(position: number): number {
  for (const row of EXPECTED_CTR_BY_POSITION) {
    if (position <= row.maxPosition) return row.ctr;
  }
  return 0.015;
}

/** Impact scoring (ICE-style: impact × confidence × ease, each 1–5). */
export function iceScore(impact: number, confidence: number, ease: number): number {
  return impact * confidence * ease;
}
