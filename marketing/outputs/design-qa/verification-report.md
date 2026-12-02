# BlckBx Growth Dashboard — post-fix verification

Headless Chromium, 1280px viewport, `localhost:3000`, mock-data mode.
Screenshots re-taken (full page): `outputs/design-qa/{home,changes,skills}.png`.

Verdict: 2 of 4 defects fully fixed, 1 fixed but with a new clipping trade-off, 1 (nav) still visually ambiguous.

## (1) Blog analysis table gutters — FIXED, with a new clipping trade-off
Evidence: cells now carry 10px horizontal padding and the header reads cleanly
("Post / Organic clicks ↓ / Impressions / CTR / Position / Pageviews / Readers /
Reader→signup / TIME ON PAGE / SIGNUPS / LAST CHANGE"); row values are distinct
(`1 | 132 | 0.8% | 1.5`), no `1320.8%`-style collisions anywhere in 27 rows.
Caveat (new): the table is now 1306px wide inside a 1118px `overflow-x-auto`
wrapper, so SIGNUPS and LAST CHANGE are clipped 208px past the card edge in the
default view — the full-page screenshot ends mid-table at TIME ON PAGE.

## (2) "Top 3 things to try next" on / — FIXED
Evidence: panel lists exactly 3 scored opportunities (SCORE 60 "Measure the real
conversion funnel…", SCORE 48 "millie and maisie", SCORE 48 "the cove playground"),
each with its rationale; no empty-state message.

## (3) Disabled button contrast on /skills and /login — FIXED
Evidence: both disabled buttons are now `#696969` bg with white text (was `#9c9c9c`),
computed 5.5:1 contrast — passes WCAG AA for normal text; labels legible in both crops.

## (4) Nav active state + hidden on /login — PARTIAL
- /login: FIXED — only the brand link renders (`nav a` count 1); no Dashboard/Change log/Backlog/Skills.
- Active state: STILL BROKEN — every nav link computes `text-decoration: underline`
  with `text-decoration-color: rgb(23,23,23)`, so all four are visibly underlined on
  every page. The current page differs only by `aria-current="page"` and font-weight
  500 vs 400, which is barely perceptible ("Dashboard" bold on /, "Skills" on /skills).

## New / remaining visible issues
- NEW: blog table horizontal overflow described in (1) — last two columns require
  scrolling and the card shows no scroll affordance.
- PRE-EXISTING, unchanged: blog post titles and URL lines are still ellipsised to
  ~300px ("The Concierge Will See you Never the…"), and the "3 paths missing…" line
  keeps its stray ◇ bullet.
- No other regressions found: KPI cards, traffic chart, channel mix, signup funnel,
  AI referrals, top landing pages and top queries all render cleanly; no horizontal
  page overflow on any page (scrollWidth = clientWidth = 1280); /changes empty states
  are clean and the previously seen stray ◇ before the empty-state line is gone.

No fixes were applied.
