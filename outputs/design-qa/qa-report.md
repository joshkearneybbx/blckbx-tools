# Design QA — BlckBx Growth Dashboard (restyle)

Checked in headless Chromium at 1280px wide, `localhost:3000`, mock-data mode.
Screenshots: `outputs/design-qa/{home,backlog,changes,skills,login}.png` (full page).

Baseline that is working everywhere: Cormorant Garamond (400/500) and Inter both load
(`document.fonts.status = loaded`), headings render in the serif, body copy in Inter,
no rounded corners anywhere (0 elements with border-radius), warm hairline borders
consistent, black square buttons with trailing arrows where enabled, no horizontal
page overflow (scrollWidth = clientWidth on all five pages).

## Home (`/`)

**Blog analysis table is broken (the one real layout failure).**
- Columns have no horizontal gutter, so adjacent values run together: `1320.8%` is
  132 impressions + 0.8% CTR; `210.0%`, `90.0%`, `00.0%` are the same collision.
  Last-change column does the same: `n/a—`, `0—`, `1—`.
- Header row collides the same way and reads as one string:
  `Organic clicks ↓Impressions CTRPositionPageviewsReadersReader→signupTIME ON PAGESIGNUPSLAST CHANGE`.
- `LAST CHANGE` overflows the card's right padding edge (header ends at the card border).
- Post titles are clipped to ~263px, 20 rows ellipsised
  ("The Concierge Will See you Never th…", "Measure the real conversion funnel…"),
  and the URL line under each title is clipped too.
- Stat tiles misalign: the first label ("BLOG SHARE OF ORGANIC CLICKS") wraps to two
  lines, so `1.4%` sits ~15px lower than `3`, `46`, `45.5%`.

**Empty panel that should be populated:** "Top 3 things to try next" says
"No open opportunities yet", while `/backlog` lists 16 opportunities.

Rest of the page is correct: KPI cards, traffic chart, channel-mix bars, signup funnel
(red bar is the intentional 81% drop callout), AI assistant referrals, top landing
pages, top search queries table all render cleanly.

## Backlog (`/backlog`)

Looks correct. Serif card titles at 20px, Inter body, score badges, status/impact/
confidence/ease controls and Copy brief buttons aligned, no clipping or overlap.

## Changes (`/changes`)

Renders correctly, but the page is empty in mock-data mode: 0 / 0 / 0 / 0 stat tiles,
"No changes match these filters", "No changes logged yet". No visual defect; content
is just absent (also a stray ◇ glyph before the empty-state line).

## Skills (`/skills`)

Layout is correct (card, inputs, run history all placed properly). One visible problem:
the disabled "Run skill (not wired yet) →" button renders flat grey `#9c9c9c` with white
text — roughly 2.5:1 contrast, hard to read, and off-system (buttons should be black).

## Login (`/login`)

Same button problem: the disabled "Enter →" button is `#9c9c9c` with white text, also
~2.5:1 contrast. Otherwise the page is correct.

## Cross-page

All five nav links are permanently underlined on every page (no active/hover
differentiation), so the current page is not indicated. Nav links are also shown on
`/login`.

## Not checked / out of scope

No interaction testing beyond page loads, no responsive widths other than 1280px,
nothing fixed.
