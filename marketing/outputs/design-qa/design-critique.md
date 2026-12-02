# BlckBx Growth Dashboard — design critique (no fixes)

Scope: the supplied user screenshot plus a live 1280px audit of `/skills` and the most recent completed run.
Captured evidence: `outputs/design-qa/skills-before.png` (1280 × 1112, full page), `outputs/design-qa/runview-before.png` (1280 × 2908, full page).
Nothing in the product was changed. Every measurement below was read from the live DOM at 1280 × 900.

---

## 1. Which screen the user screenshot shows

**It is the skill _run_ view — specifically the "Skill run" detail for `blog-ideas` / `mimo-check`, started 27 Oct 12:54, `COMPLETED · 8 TOOL CALLS · 37,882 TOKENS · $0.000`.**

Evidence:
- The card is titled **"Skill run"** with the meta line `COMPLETED · 8 TOOL CALLS · 37,882 TOKENS · $0.000` — that is the top run-history row, i.e. the run opened from its `Open →` button, not the skills landing page.
- The eight "Tool calls" boxes in the right rail (`gsc_queries` ×4, `gsc_pages` ×2, `blog_performance` ×2) match the `8 TOOL CALLS` count.
- `Export markdown →` / `Back to skills` only exist on this view; the skills landing page has the two run forms instead.
- The paragraph wraps identically to the live 1280px render ("…so the 28d window / is effectively ~26d)"), so this is the same layout at 2× DPR, scrolled down ~40px: the top edge clips the page description mid-line ("markdown text not rendered, except `create_opportunity`; skills can never run `bash`, `write`, or `edit`.") and the nav/`Skills` H1 are off-screen.

So: **not** the skills list, and **not** a separate route — it is the run view, and it is showing the assistant's markdown as raw source text.

---

## 2. Combined list of design flaws, worst first

1. **The assistant's output is raw, unparsed markdown — the entire run body.** `**Evidence note:**`, `# Blog Idea Research — BlckBx Growth Dashboard`, `## 1. Recommended ideas (3)`, `---`, and pipe tables like `| # | Title angle | Target question | Evidence (90d, measured) | Why now |` are all printed verbatim. The live DOM contains 56 literal `**`, 12 literal `|---`, 4 literal `## ` and 28 backticks inside the response `<div>`, which is styled as plain body copy (16px Inter, 24px line-height, `rgb(64,64,64)`). The document's own headings are therefore *the same size and weight as its body text* — there is no h1/h2/strong/table in the render at all. This is the single biggest defect on the screen: the run view is the product's output surface, and its output is unreadable source.

2. **Two-thirds of the run body is a fake table rendered as line noise.** `| 1 | **"Personal assistant services, costs & subscription options in the UK"** | "How do I hire a PA near me / by subscription?" | 169 imp, 1 click; …` wraps across five lines at 782px, with the pipes landing mid-sentence and the header row `| # | Title angle | … |` immediately followed by `|---|---|---|---|---|`. The full 15-row "Full cluster table" further down is completely unreadable — column boundaries exist only as pipe characters. Roughly 60% of the 2,127px-tall response is this.

3. **A failed run looks exactly like a successful one.** `INTERRUPTED` and `COMPLETED` chips are byte-identical in style: 11px, `letter-spacing: 2px`, colour `rgb(137,132,121)`, 1px `rgb(231,229,228)` border, 2px 6px padding, no radius, no fill. There is no red/amber, no icon, no weight change. A user scanning the table cannot see that the 12:32 run died — it reads as another neutral label, next to a `—` in Tokens that is also the same grey.

4. **All secondary text on the page is one 11px, 2px-tracked, `#898479` treatment — labels, table headers and status chips are the same object.** `TOPIC OR PRODUCT AREA (OPTIONAL FOCUS)` (label), `TOKENS` (table header), and `COMPLETED` (status chip) share font-size 11px, letter-spacing 2px, weight 500 and colour `rgb(137,132,121)`. Three different jobs — field label, column header, state — collapse into one visual role. `COMPLETED` consequently reads as a column heading that happens to be inside the row.

5. **That grey fails contrast where it is used most.** `rgb(137,132,121)` on white is **3.7:1**. At 11px (and even at the 14px `PI SKILLS` eyebrow) that is below WCAG AA's 4.5:1 for normal text. The page's labels and its only status signal are its least legible text.

6. **Nearly every border in the product is invisible.** Cards, inputs, selects, chips and the composer all use `1px solid rgb(231,229,228)` on white — **1.25:1**. That is well under the 3:1 non-text contrast floor. The result: the two skill cards float as faint rectangles, the empty inputs `NUMBER OF IDEAS` and `QUESTION TO RESEARCH *` read as blank white space with no affordance, and the table's row separators almost disappear.

7. **The run view has no page identity of its own.** Opening a run does not change the URL (still `http://localhost:3000/skills`), the nav still highlights `Skills`, and the page still renders `PI SKILLS` → `Skills` (36px Cormorant) → the "Run blog research skills…" blurb *above* the run. So the largest heading on a run page is the word "Skills", and the actual subject — `Skill run` — is a smaller heading demoted into a card, 180px further down. There is no breadcrumb, no run ID, no skill name in the title, and the browser Back button now means something unrelated to "Back to skills".

8. **The response column is 782px wide at 16px — roughly 95–100 characters per line.** There is no max-measure on the assistant output; it simply fills the space beside the 262px tool rail. Combined with 24px line-height and zero paragraph styling, the body is a 2,127px unbroken grey column with no visual entry point.

9. **The two primary CTAs are 62px black slabs of 20px type, and they are misaligned by 81px.** Both `Run skill →` buttons are `width: 510px; height: 62px; font-size: 20px; padding: 21px 35px` on `rgb(23,23,23)`. The left one sits at y=575, the right at y=494 — because the left card has three fields and the right has two. Side-by-side primary buttons that do not line up is the most obvious "unfinished" tell on the page. The button label (20px) is also larger than the card titles (20px, same size) and rivals the H1 (36px).

10. **The skill cards are unequal height with a dead zone.** The right card's last line (`Tools: gsc_queries, gsc_pages, blog_performance, posthog_hogql, funnel, create_opportunity`) ends around y=571 while both cards close at y=686 — ~115px of empty white tail sitting directly beside the left card's `Run skill` button. It reads as a mistake rather than a grid.

11. **Five identical black `Open →` buttons in the table out-shout the page's actual primary action.** `87 × 31px`, `13px`, `rgb(23,23,23)` fill, repeated five times in a 44px-pitch column. Alongside two 62px black `Run skill` buttons, the page has **seven solid-black rectangles competing for attention**, and the run-history action is a repeated high-contrast block that forms a vertical black stripe at the right edge.

12. **"Skills" appears three times in the first 40px of vertical space.** Nav item `Skills` (active, underlined), eyebrow `PI SKILLS`, and H1 `Skills`. The word is also the least informative thing on the page — it names the section twice and then names it again.

13. **The heading scale is internally inconsistent.** H1 `Skills` = 36px/500, card titles `Blog idea research` and `Question deep-dive` = 20px/500, but `Run history` = 24px/400. `Run history` is a *section* heading sitting between the card titles in the hierarchy, yet it is larger **and** lighter than the card titles above it, and lighter than the H1's weight. Nothing establishes a consistent step.

14. **Tokens and cost are left-aligned with proportional figures.** `37,882`, `85,437`, `1,617` and `$0.000`, `$0.093`, `$0.066`, `$0.001` all start at x=790 and x=914 with no `font-variant-numeric: tabular-nums`. The digits do not line up, so the column cannot be scanned or compared — the one thing a cost column exists for. `$0.000` is also three decimals of false precision next to a `37,882` token count.

15. **`27 Oct, 12:54` — a stray comma, no year, no zone.** The date cell is `14px` `rgb(105,105,105)` with a comma that reads like a typo, and the only explanation of the timezone is 300px below the table in the footer (`Read-only dashboard · dates displayed in Europe/London · server data in UTC`, 12px, centred, full-bleed). Anyone reading a timestamp never sees the qualification.

16. **The run's own status is set as a caption, not a status.** `COMPLETED · 8 TOOL CALLS · 37,882 TOKENS · $0.000` sits at 11px, 2px tracking, `#898479`, directly under `Skill run`. The most important fact on the page (did it work?) is the faintest line on it, and the middot chain flattens four unrelated quantities into one run-on string.

17. **The transcript has no author, no role, no container logic.** The response starts at `Research complete. All numbers below come from…` with no "assistant" label, no attribution, no timestamp and no bubble — it is indistinguishable from page copy. There is a card border around the whole run and a *second* border around the message area, so the framing says "message" while the typography says "paragraph".

18. **The tool-calls rail is boxes inside a box, and the disclosure affordance is unstyled.** Eight bordered rows (each `1px #e7e5e4`) inside the bordered run card, each with `gsc_queries` at 14px and `▶ args` at 12px `rgb(105,105,105)`. The triangle is a raw text glyph, not an icon, and the expanded payload is `<pre>` at **10px** monospace with 13.3px line-height — below any readable size at 100% zoom.

19. **The tool rail gives no signal about where the time went.** `3ms`, `4ms`, `5ms`, `8ms`, `14ms`, `15ms`, `2433ms`, `2006ms` are all the same 14px grey right-aligned number. A 2.4-second call is 800× slower than a 3ms one and looks identical. Rows also vary in height (`blog_performance` boxes are taller), so the list has no rhythm.

20. **`Export markdown →` is the only filled button in the run header, and it exports the broken thing.** It is a `163 × 31px` solid black block at 13px, while `Back to skills` (the actual navigation, and the only way out) is a `107 × 31px` outlined ghost. The visual hierarchy says "export" is the primary action on a page whose body is unrendered markdown.

21. **The composer is an unlabelled orphan strip.** `Send a follow-up to continue…` in a 688 × 41px input (`1px #e7e5e4`, 14px, no label above it) with a `86 × 41px` black `Send →` bolted to its right edge, and nothing else in the row. It has no relationship to the 2,127px of text above it, no label, and no visible disabled/empty distinction — `Send` is full black with an empty field.

22. **The run history keeps showing the run you are already reading.** Opening a row leaves all five rows (including that same 12:54 run) below the transcript, in the same state as every other row. There is no active-row treatment, no collapse, no "you are here" — so on a 2,908px page the user must scroll past the table they just used, without confirmation they opened the right thing.

23. **Fine print is not styled as fine print.** `Limits: 2 concurrent, 10/day per user, 15 min timeout per run.` is 14px body grey (`rgb(105,105,105)`) at the same weight and measure as content, sitting 12px under the last table row with no divider or rule.

24. **Nothing anchors a long document.** The run card is 2,234px tall inside a 2,908px page. The run meta, `Export markdown` and `Back to skills` are all at the top; by the time the reader is 1,500px in, every control and every identifying fact is off-screen, and there is no sticky header, no scroll-spy, no in-page contents for the four `##` sections the model actually wrote.

25. **The nav is cramped and its active state is a hairline.** Links `Dashboard`, `Change log`, `Backlog`, `Skills` are 14px at 20px gaps inside a 69px bar, with the wordmark at 16px Cormorant and a 28px black `B` square. Active state = `font-weight: 500` plus a 1px underline sitting tight under the descender of `Skills` only. Change log is spelled with a space where the rest of the product uses hyphenated slugs (`blog-ideas`), so the nav does not match the vocabulary of the content.

26. **Forms have no affordance detail.** `NUMBER OF IDEAS` is a free-text input holding `10`, with no stepper, no unit hint, no constraint; both text inputs are empty with no placeholder, so `TOPIC OR PRODUCT AREA (OPTIONAL FOCUS)` is a label over a void. `ADD RECOMMENDATIONS TO THE BACKLOG?` and `ADD TO THE BACKLOG IF IT PASSES?` are native `<select>`s showing lowercase `no` / `yes` — a binary choice expressed as a dropdown, in a casing that matches nothing else on the page. `QUESTION TO RESEARCH *` carries the page's only colour (a `#b91c1c` asterisk at 11px) and the form's only required marker, while `Run skill` looks fully enabled with it empty.

27. **Vertical rhythm is arbitrary.** Measured: `PI SKILLS` 101–121 → H1 125 (**4px**), H1 166 → description 174 (**8px**), description 223 → card 247 (**24px**), card top → card title 268 (**21px**), card title 294 → first label 334 (**40px**), label text → input (**~17px**), input bottom 403 → next label 415 (**12px**), last input 484 → `Run skill` 575 (**91px**), card bottom 686 → `Run history` 710 (**24px**), heading 740 → table 752 (**12px**). Nine different steps, none repeated. The card gutter is 58px while the page margin is 80px, so the two cards sit closer to each other than to the page edge — the opposite of the intended grouping.

---

## Note on scope

This is diagnosis only. No CSS, markup, content or data was modified, and no fixes are proposed here — the two screenshots are the untouched "before" record.
