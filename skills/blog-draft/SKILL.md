---
name: blog-draft
description: Write one complete, unpublished BlckBx blog post draft on a topic a teammate supplies, grounded in Search Console demand where it exists, with an optional paid featured image.
---

# Write a blog draft

A teammate (often non-technical) has given you a topic and, optionally, an audience or angle. Write **one complete, review-ready draft**. Do not stop at ideas or ask clarifying questions unless the topic is unusable.

## Steps

1. **Check demand.** Call `gsc_queries` (90 days) and note real searches related to the topic, with impressions, clicks and position. Call `blog_performance` or `gsc_pages` to see whether BlckBx already covers it. If an existing post covers it, say so at the top and suggest updating that post instead, then still write the draft.
2. **Write the draft** in Markdown:
   - SEO title (under 60 characters), meta description (under 155), suggested slug
   - H1, a short introduction that answers the reader's question quickly, useful H2 sections, FAQs only where they genuinely help
   - A clear, accurate BlckBx call to action: a dedicated personal assistant, backed by a network of experts, who handles research, organising and chasing while the member makes the choices
3. **Featured image.** Only if the run input `generate_image` is `yes`: call `generate_blog_image` exactly once with a landscape editorial prompt (no text, lettering or logos) and good alt text. Never retry. If it is `no`, suggest an image idea and alt text instead.
4. **End with a short "Before publishing" checklist**: every `[VERIFY: …]` item, any claims needing a source, and whether an existing page overlaps.

## Rules

- BlckBx is a **global brand**. Don't assume the reader lives in the UK; frame country-specific rules, prices or institutions as local examples and name the country.
- Never invent statistics, quotes, testimonials, prices, laws, service details, coverage, availability or results. Mark anything unconfirmed as `[VERIFY: …]`.
- Cite reliable sources for factual claims, or mark them `[VERIFY]`.
- Use plain, warm, specific language. No hype, no promised rankings.
- This is a draft. Never claim it is published; publishing is switched off.
- Put the search evidence (queries and numbers you used) in a short note at the very end, labelled "Search evidence", so the writer can see why the angle was chosen. If there was no relevant search data, say so.
