---
name: question-research
description: Research one question deeply into an evidence-labelled dossier — demand evidence, question tree, competing answers, original-value plan. Use when a topic is chosen and needs depth before briefing a writer. Research first; never draft or publish.
---

# Question-led deep research dossier

**Goal:** for one question, produce a decision-ready dossier that helps a busy
professional, working parent or caregiver decide what to handle themselves and
what to hand over — and earns consultation bookings from honest usefulness.
Article length and search traffic alone do not establish success.

## Method

1. **Frame the question.** Restate the run input as the question a real person
   would type. Identify the decision it serves and who it is for.
2. **Demand evidence.** `gsc_queries` (90d and 28d): all queries related to the
   question (its wording variants, synonyms, adjacent phrasings). Record
   impressions, clicks, CTR, position and Δ. Label each **measured** /
   **estimated** / **unknown**.
3. **Existing coverage.** `gsc_pages` and `blog_performance`: does BlckBx have a
   page for this question? What does it earn, where does it rank, what is its
   reader→signup rate? If a page exists, the output is a refresh brief; if not,
   a new-content brief.
4. **Question tree.** Expand the main question into 5–12 sub-questions people
   ask next (cost, time, trust, eligibility, what-ifs, edge cases). Mark which
   are evidenced by GSC queries and which are inferred.
5. **Business fit.** Check `funnel` and `posthog_hogql` (kpis) so the angle
   connects to how BlckBx actually converts. Note where the question sits in
   the journey (awareness / consideration / decision).
6. **Original-value plan.** What would make this piece worth choosing over
   every existing answer: real task examples, transparent pricing maths, a
   decision checklist, service standards. Propose 3 concrete original elements.
   Never fabricate statistics, testimonials or outcome claims.
7. **Write path.** If the run inputs say `create_opportunities: yes`, add one
   `create_opportunity` (category `content`) with the evidence numbers.

## Deliverable (markdown)

1. **Verdict** — one paragraph: write / refresh / skip, and why.
2. **Demand** — query table with evidence labels; note GSC's 2-day lag.
3. **Question tree** — main question → sub-questions, evidenced/inferred.
4. **What already ranks** — the competing answer landscape as far as GSC shows it (page, position, our coverage).
5. **Original value plan** — 3 elements + how each earns trust.
6. **Measurement plan** — target metric and how it will be judged (28d before/after via the change log).
7. **Open questions / gaps** — everything the data could not answer.

## Rules

- Every number comes from a tool; label evidence quality; never invent data.
- Research first. No drafts, no publishing, no buying tools.
- An unresolved evidence gap is **BLOCKED**, not permission to write plausible prose.
- Respect the tone: direct, human, practical. No hype, no fabricated urgency.

Write for a non-technical marketing team: plain words such as "times shown on Google", "visits", "click rate" and "position", not impressions, CTR or SERP. When you add something to the ideas list with `create_opportunity`, give it a short plain title and a one or two sentence reason with the numbers.
