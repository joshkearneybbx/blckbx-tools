# Skills page — post-polish design verification

**Target:** `http://localhost:3000/skills` and the most recent completed run (`/skills?run=909a4d13-833d-4779-9d27-88fbad4aa516`)
**Method:** live DOM audit in headless Chromium, 1280 × 900 viewport (DPR 1), full-page screenshots
**Compared against:** `outputs/design-qa/design-critique.md` (27 items)
**Nothing was changed.** No CSS, markup, content or data was edited.

Screenshots: `outputs/design-qa/skills-after.png` (1280 × 1290), `outputs/design-qa/runview-after.png` (1280 × 4320) — both also written to the dashboard repo at `/Users/josh.seelan/Developer/blckbx-growth-dashboard/outputs/design-qa/`.

---

## 1. The eight requested checks

| # | Claim | Verdict | Evidence (one line) |
|---|---|---|---|
| 1 | Assistant markdown is rendered | **Fixed** | Output container has 8 headings, 28 `<strong>`, 3 `<table>`, 18 `<li>`; literal `**` = 0, `\|` = 0, `\|---` = 0, `## ` = 0, backticks = 0. |
| 2 | Status chips distinct per status | **Partially fixed** | `completed` = `#f0fdf4` fill + `#bbf7d0` border; `interrupted` = white fill + `#e7e5e4` border, i.e. no state colour; chip *text* is grey `#6b665c` for every status. |
| 3 | Small grey labels readable | **Fixed** | Labels are `#6b665c` at 11px/2px tracking = **5.71:1** on white (was `#898479`, 3.7:1). |
| 4 | Form-field borders visible | **Fixed** | Every input/select is 1px `#8b8780` = **3.57:1** against white (was `#e7e5e4`, 1.26:1), above the 3:1 non-text floor. |
| 5 | Two Run skill buttons align | **Fixed** | Both CTAs are 500 × 62 at **y = 664** (identical y, x = 105 / 675); both cards 472px tall. |
| 6 | Run view has its own identity | **Fixed** | H1 is **“Blog idea research”** (36px Cormorant), eyebrow “SKILL RUN”, `← All skills`, and URL changed to `/skills?run=909a4d13-…`; Back returns to `/skills` with H1 “Skills”. |
| 7 | Slow tool calls look different | **Fixed (subtle)** | 2443ms / 2006ms render at 10px **600 weight `#171717`**; 3–15ms render at 10px **400 weight `#696969`**; row borders/backgrounds are unchanged. |
| 8 | Composer labelled + Send disabled when empty | **Fixed** | Visible “FOLLOW-UP” label; empty field → `disabled: true`, opacity 0.45, `cursor: not-allowed`; typing flips it to enabled/opacity 1. |

---

## 2. Status of the 27 critique items

| # | Critique item | Status | Note |
|---|---|---|---|
| 1 | Raw unparsed markdown body | **Fixed** | `react-markdown` + `remark-gfm`; headings/bold/tables/lists all real elements. |
| 2 | Fake pipe table = line noise | **Partially fixed** | Tables are real, but the 7-column table overflows its 681px container and the last column is cut (see regression R1). |
| 3 | Failed run looks like a success | **Partially fixed** | `completed` now has a green fill/border; `interrupted` still has a neutral white fill and grey border — it reads as a normal chip, not a failure. `failed` is styled red in source but no failed run exists in the data to observe. |
| 4 | All secondary text is one object | **Partially fixed** | Labels/table headers/status chips still share 11px + 2px tracking + `#6b665c`; chips are now separated by fill only. |
| 5 | Grey fails contrast | **Fixed** | 5.71:1 measured. |
| 6 | Borders invisible | **Partially fixed** | Inputs/cards/Open chips now use `#8b8780` or `#d6d3d1`; table row rules and the interrupted chip still use `#e7e5e4` (1.26:1). |
| 7 | Run view has no page identity | **Fixed** | See check 6. |
| 8 | 95–100 character measure | **Fixed** | `MarkdownView` caps at `72ch`; measured prose width **681px at 15px** (~78 characters). |
| 9 | CTAs misaligned / oversized | **Partially fixed** | Alignment and equal card heights fixed; buttons are still 62px tall at 20px type. |
| 10 | Unequal card height / dead zone | **Fixed** | Both cards 472px, both buttons at y = 664. |
| 11 | Five black Open buttons dominate | **Fixed** | All five are now white `chip` buttons, 79 × 31, `#d6d3d1` border. |
| 12 | “Skills” three times in 40px | **Partially fixed** | Eyebrow changed to “BLOG RESEARCH”; nav item + H1 still repeat “Skills”. |
| 13 | Inconsistent heading scale | **Fixed** | H1 36/500; card titles and “Run history” are both 24/400. |
| 14 | Tokens/cost unaligned | **Fixed** | `text-align: right` **and** `font-variant-numeric: tabular-nums`. |
| 15 | Stray comma, no year/zone | **Partially fixed / changed** | Dates are now relative (“1h ago”); no absolute timestamp anywhere in the row and the timezone note is still only in the footer. |
| 16 | Run status set as a caption | **Fixed** | Now a chip directly under the H1, before the token count. |
| 17 | Transcript has no author/role | **Still broken** | Output begins directly with “Research complete…”; no “assistant” label, timestamp or message framing. |
| 18 | Tool rail boxes + 10px payload | **Partially fixed** | Payload `<pre>` is 13px (was 10px); rows are still bordered boxes and the disclosure is still a raw `▶ args` text glyph. |
| 19 | No signal where time went | **Fixed (subtle)** | Slow calls bold/dark, fast calls light; see check 7. |
| 20 | Export is the only filled button | **Fixed** | Export is now a ghost `chip`; `← All skills` is the visible exit at top. |
| 21 | Unlabelled orphan composer | **Fixed** | Label + disabled state; see check 8. |
| 22 | Run history shows the run you are reading | **Fixed** | Active row gets `bg-[#f7f5f2]` (verified on the opened row only). |
| 23 | Fine print not styled as fine print | **Fixed-ish** | Limits moved to a right-aligned “2 CONCURRENT · 10/DAY · 15 MIN/RUN” note in the header block. |
| 24 | Nothing anchors a long document | **Still broken** | No sticky header/TOC; the page is now **4320px** tall (was 2908px) because tables render, so controls are off-screen longer. |
| 25 | Cramped nav / hairline active state | **Still broken** | Nav unchanged; “Change log” still two words; active state still a 1px underline. |
| 26 | Forms lack affordance | **Partially fixed** | Placeholders added, `type=number` spins, Yes/No capitalised; the two backlog choices are still native `<select>` dropdowns. |
| 27 | Arbitrary vertical rhythm | **Fixed** | Consistent steps; cards equal height, CTAs share a baseline, Run history spacing regular. |

---

## 3. New / remaining visual regressions

**R1 — Wide markdown tables are clipped, with no scroll affordance.** The “Full cluster table” is 754px wide inside a 681px `overflow-x-auto` wrapper (`min-w-[520px]`, `th` set to `whitespace-nowrap`). At rest the last column is visibly cut: header reads “DEMAN”, cells read “measu (small)” mid-word, and no scrollbar is visible on macOS. See `runview-after.png` around y≈1580.

**R2 — Narrow table columns collapse to one word per line.** In the 5-column “Recommended ideas” table the `TITLE ANGLE` column is ~100px, so a title renders as “Personal / assistant / services, / costs & / subscription / options in the / UK”, and the 3-row table is ~700px tall. Header `whitespace-nowrap` reserves width for headers while body cells wrap hard.

**R3 — Tool-call durations shrank to 10px.** Previously 14px, now 10px (fast calls `#696969`, slow calls `#171717` 600). The slow/fast distinction exists, but the number is now the smallest text on the page and the fast-call timings are hard to read.

**R4 — Status-chip text colour is overridden and never changes.** `STATUS_STYLE` sets `text-[#15803d]` / `text-[#b91c1c]`, but `.pre-heading-sm { color: var(--label) }` wins the cascade: every chip renders grey `#6b665c`. State therefore depends entirely on fill/border, which is why `interrupted` (white fill, `#e7e5e4` border) still looks neutral rather than failed.

**R5 — Timestamps became less precise.** Rows now show only relative time (“1h ago”, “2h ago”); there is no absolute date/time in the row and no year, so a run cannot be cited precisely from the table.

**R6 — Run page grew to 4320px with no persistent controls.** Rendering the tables more than doubled page height (2908 → 4320); the sticky-header/TOC gap from critique item 24 is now more costly, since the reader scrolls ~3.5 screens past the last control.

**No other new regressions observed.** The skills list itself is materially improved: equal cards, aligned CTAs, legible labels, visible field borders, ghost Open buttons, green completed chips, tabular figures, and distinct run-view identity with a working `?run=` deep link.

---

## 4. Evidence notes

- Computed colours/contrast: labels `#6b665c` = 5.71:1; field borders `#8b8780` = 3.57:1; body `#404040` = 10.37:1; `#e7e5e4` rules = 1.26:1.
- Run output: 6440 characters, 0 literal markdown tokens, 8 headings (max H2→H3 mapping), 28 bold, 3 tables, 18 list items.
- Composer: `input[placeholder="Ask a follow-up to continue this run…"]`, visible “FOLLOW-UP” label, `Send →` `disabled=true` at rest.
- Deep link: `http://localhost:3000/skills?run=909a4d13-833d-4779-9d27-88fbad4aa516`; `history.back()` → `/skills`.
- No `failed` run exists in the current data set, so the red `failed` chip could only be checked in source (`STATUS_STYLE.failed`), not in a live render.
