/**
 * The old website's last figures before the new site went live, recorded in
 * blckbx-website/docs/baseline-before-launch-2026-11-27.md (CHG-415).
 * Google figures are blckbx.co.uk pages only (not subdomains), 28 days to 26 November.
 * Speed is Lighthouse, middle of three runs, same server and conditions.
 */
export const OLD_SITE_BASELINE = {
  source: 'Baseline recorded on launch day, 27 November 2026',
  google: {
    period: '28 days to 26 November 2026, main website only',
    clicks: 427,
    impressions: 6936,
    clickRate: 0.062,
    position: 6.1,
    clicksPerWeek: 111,
  },
  facts: [
    'Almost all Google visits came from people searching for BlckBx by name: other searches brought 96 visits in 12 months.',
    'The homepage took 95% of visits from Google over 12 months.',
  ],
  speed: [
    { page: 'Homepage on a phone', old: 67, new: 94, oldPaint: '8.5 s', newPaint: '3.0 s' },
    { page: 'Homepage on a computer', old: 87, new: 100, oldPaint: '1.8 s', newPaint: '0.8 s' },
  ],
  compareAfter: 'Compare Google figures about four weeks after launch: Google takes one to three weeks to settle.',
} as const;
