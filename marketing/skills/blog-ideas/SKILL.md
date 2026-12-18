---
name: blog-ideas
description: Find blog topics from real Google search demand and gaps, grounded in Search Console data; can write a complete unpublished draft for a selected idea. Use for blog ideas, topic discovery, "what should we write about", or drafting from a researched recommendation.
---

# Blog idea research (question-led, evidence-labelled)

**Goal:** find 5–15 distinct, evidence-backed content opportunities in BlckBx's space (life admin, mental load, caregiving, travel, gifting, household management) and recommend the best few to act on. Fewer genuinely evidenced ideas beat a full quota of speculation. Never promise rankings or virality.

## Method

1. **Demand evidence first.** Pull `gsc_queries` for 90d, then 28d (all and non-branded). Note real queries with impressions but weak clicks — these are what the audience is actually asking.
2. **Cluster questions.** Group queries into 5–15 distinct question clusters (same underlying need). Name each cluster by the question it answers.
3. **Coverage check.** For each cluster call `gsc_pages` / `blog_performance` to see whether BlckBx already has a page. Classify each cluster as:
   - **existing** — a page ranks and earns (opportunity: refresh/expand),
   - **gap** — demand exists, no page ranks above position 20 (opportunity: new content),
   - **thin** — a page exists but underperforms its query demand.
4. **Evidence labels.** Every idea carries its numbers: impressions, clicks, CTR, position, trend (Δ clicks vs previous period). Label demand strength honestly: **measured** (GSC numbers), **estimated**, or **unknown**. GSC lags two days; say so when it matters.
5. **Rank and recommend.** Score each cluster on demand × fit × effort. Recommend the best 3–5 with a one-line rationale each.
6. **Offer the next steps.** Ask which recommendation the user wants to develop. Add it to the ideas list via `create_opportunity` only when the run inputs say `create_opportunities: yes`. Ideas there are read by non-technical staff: give each a short plain title (for example "Write about school holiday childcare") and a reason in one or two plain sentences with the numbers, no jargon.

## Drafting a selected idea

Research is the default; don't draft automatically. If the user explicitly asks in the run inputs or a follow-up to draft a named or recommended idea, write one complete draft that follows the BlckBx blog writing rules at the end of these instructions in full, including the "How BlckBx can help" closing and no dashes. Use the same output format as the "Write a blog draft" helper: a YAML block (title, slug, seo_title, search_description, standfirst, category, need, cover_alt), the body starting at `##` headings, `## How BlckBx can help`, `## Sources`, then "Notes for the editor". Titles are 60 characters or fewer, ideally 6 to 9 words, in sentence case, with no colon subtitles.

If the run input `generate_image` is `yes`, call `generate_blog_image` once, only for a requested draft. Show one busy working professional in their working life (commuting, between meetings, at a desk late, at home still in work clothes), not a domestic or homemaker scene, with no paperwork, visible screens, signs or text. Never retry.

## Deliverable (markdown)

Write it for a non-technical marketing team: plain words such as "times shown on Google", "visits", "click rate" and "position", not impressions, CTR or SERP.

1. Recommended ideas (3 to 5): a short working title (60 characters or fewer), the question it answers, the evidence numbers, why now.
2. The full cluster table: cluster | question | impressions | clicks | CTR | best position | classification | demand label.
3. Watchlist (clusters worth revisiting in 4 weeks) with what would change the call.
4. Gaps in the data (queries seen without pages, paths missing from sources).
5. If drafting was requested: the complete draft with SEO title, meta description, slug, and any `[VERIFY]` items. If image generation was requested and enabled: the generated featured image and alt-text suggestion.

## Rules

- Never invent query volumes or percentages; every number comes from a tool.
- Research first; draft only after an explicit request. Never publish.
- Ideas and drafts follow the BlckBx messaging framework at the end: each recommended idea names the pillar it lands, and any draft follows the framework's "Applying this to blog posts" section.
- If a cluster rests on fewer than 3 queries or < 50 impressions, label it **thin** rather than dropping it silently.

@include blog-writing-rules

@include messaging-framework
