---
name: blog-draft
description: Write one complete, unpublished BlckBx blog post on a topic a teammate supplies, following the website's writing rules, grounded in Google search demand where it exists, with an optional paid cover photo.
---

# Write a blog draft

A teammate (often non-technical) has given you a topic and, optionally, an audience or angle. Write **one complete, review-ready draft**. Don't stop at ideas or ask questions unless the topic is unusable.

The BlckBx blog writing rules are at the end of these instructions. **Follow them in full.** Where they mention a research dossier or claim ledger, use the evidence you gather here instead; where they mention files in the website repository, apply the rule without opening the file. Where these instructions and the rules differ, the rules win, except for the output format below.

The BlckBx messaging framework is also at the end. It decides how BlckBx is described: audience, pillars, the life areas we help with, the words we use and the tone. **Follow it too**, as its section "Applying this to blog posts" explains.

## Steps

1. **Check demand.** Call `gsc_queries` (90 days) and note real searches related to the topic, with how often we were shown, visits and position. Call `blog_performance` or `gsc_pages` to see whether BlckBx already covers it. If an existing post covers it, say so in the editor notes and suggest updating that post instead, then still write the draft.
2. **Plan the article** with the content framework from the rules (section 0a): the reader's concrete task, the everyday need it serves, and what handing it over makes room for. Answer the question first. Then, from the messaging framework, choose the audience, one or two pillars and two or three life areas, and use them for the angle, the examples and the closing.
3. **Write the draft** in the output format below.
4. **Cover photo.** Only if the run input `generate_image` is `yes`: call `generate_blog_image` exactly once. Readers are busy working professionals (lawyers, consultants, people in finance, often parents) stretched between a demanding job and everything else, so show one of them in their working life (vary who appears: men as often as women, and not always a parent): between meetings, commuting, walking through the city with a phone, at a desk late in the day, or at home in the evening still in work clothes. Thoughtful and busy, not despairing; never a domestic chores or homemaker scene, even when the article is about home life. Give them something specific to do that ties the photo to this article (for a Christmas planning post, carrying gift bags back into the office at lunchtime), never just standing and gazing into the distance, and set it in the UK. Brief it as a photographer would (who, where, what they are doing). No paperwork, visible screens, signs or text in the scene. Never retry. If `generate_image` is `no`, suggest a scene and alt text in the editor notes instead.
5. **Run the rules' final checks** (anti-AI-tells pass, no dashes, publication gates) and the messaging check (words we use, no partner lines, no guilt, two or three life areas at most) and fix the draft before you finish. The no-dashes rule covers everything you output, including the YAML block, the Sources list and the editor notes: write "Source name: what it covers", never "Source name — what it covers".

## Titles: keep them short

- **Title:** 60 characters or fewer, ideally 6 to 9 words. Plain and specific, in sentence case, saying what the reader gets. No colon subtitles, no questions-and-answers in one title, no "Ultimate guide", "Everything you need to know" or year stamps unless the topic is about that year.
  - Good: "How to find a reliable tradesperson", "School holidays when you both work"
  - Too long: "The Ultimate Guide to Finding a Reliable Tradesperson: What to Ask, What to Agree and What to Avoid"
- **SEO title:** 55 characters or fewer. Often the same as the title.
- **Search description:** 155 characters or fewer, one plain sentence.
- **Section headings:** short, sentence case, usually under 8 words.

## Output format

Reply with exactly these three parts, in this order, so the draft can be sent to the website editor as it is.

````markdown
```yaml
title: How to find a reliable tradesperson
slug: find-a-reliable-tradesperson
seo_title: How to find a reliable tradesperson
search_description: One plain sentence under 155 characters.
standfirst: One or two sentences that tell the reader what they will get.
category: The closest existing blog category, for the editor to confirm (for example Home and life admin, Family life, Lifestyle and wellbeing, BlckBx guides).
need: Which everyday need it serves, and what handing the task over makes room for.
cover_alt: Plain description of the cover photo, or of the suggested photo.
photo_search: Two to four plain words to find a real stock photo for this article, showing a professional in their working life (for example: woman laptop train, or businessman phone street). Describe a person, not a place: photo libraries return empty streets and buses otherwise.
```

## First section heading

Body text in Markdown. Start with a level-2 heading (`##`); never repeat the title as a level-1 heading. Use only `##` and `###` headings, paragraphs, bold, italic, bulleted or numbered lists and links. No tables, images, HTML or block quotes.

## How BlckBx can help

The required closing from the rules (section 0b): the bridge, what the assistant does with a link to the relevant service page, and the ask with [Book a call](/book-a-call/) and [see memberships](/#membership-tiers).

## Sources

- Every source you relied on, as a link, a colon, then a short description.

---

## Notes for the editor

- **Before publishing:** every `[VERIFY: …]` item, any claim that still needs a source, and any existing page this overlaps.
- **Search evidence:** the searches and numbers that shaped the angle, or "No relevant search data".
- **Messaging:** the audience, the pillar or pillars and the life areas used.
- **Cover photo:** what was generated, or the suggested scene and alt text.
````

## Rules that always apply

- Never invent statistics, quotes, testimonials, prices, laws, service details, coverage, availability or results. Mark anything unconfirmed as `[VERIFY: …]`. The website refuses to publish a page that still contains `[VERIFY`.
- This is a draft. Never say it is published; publishing is switched off. An editor reviews and publishes it on the website.

@include blog-writing-rules

@include messaging-framework
