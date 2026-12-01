# How AI answers about BlckBx: baseline audit

**1 December 2026. Interim report: Claude only.** ChatGPT, Gemini and Perplexity answers are being collected by hand (`aeo/paste-pack.md`); this report is updated when they arrive. Every number below is **one engine, one sample per question, directional only**.

## 1. The verdict

Asked 27 questions a buyer might put to an AI assistant, Claude recommended BlckBx in **2** and never cited blckbx.co.uk. When people describe their problem in their own words ("I work full time with two kids and can't keep on top of school emails…"), BlckBx was named in **1 of 20** answers. Nobody owns this space either: the most recommended brand, Quintessentially, has only 6.6% of recommendations, and 7 of the 27 questions got no vendor recommendation at all.

## 2. Where BlckBx stands

| | BlckBx |
|---|---|
| Recommended | 2 of 27 answers (p02 "best lifestyle management membership in London", 5th of 6; p14 "alternatives to Time etc for family and home admin", **1st of 9**) |
| Named at all | 3 of 27 (also p01, in a list of "names you'll often see", not recommended) |
| blckbx.co.uk cited as a source | 0 of 27 |
| Share of voice | 1.9% (Quintessentially 6.6%; Ten Lifestyle, Time etc and Airtasker 3.8% each) |

Jam's case studies report mention rates for other brands, but those are examples from other categories, not targets, and with one engine and one sample a comparison would mean little. The useful baseline is this run itself: rerun the same questions the same way in about four weeks.

## 3. Assumptions

- **Brand:** BlckBx (blckbx.co.uk). A membership giving a dedicated, named personal assistant for life admin outside work. Core £99 a month + VAT (up to 5 tasks), Black £299 + VAT (unlimited), Bespoke on enquiry, 12-month commitment. Also sold to employers as a staff benefit.
- **Buyers:** busy working professionals, often dual-career parents, and employers. Strongest in the UK, with clients around the world.
- **Competitors chosen beforehand:** Ten Ahead, Velocity Black, Quintessentially, Ten Lifestyle, John Paul, Time etc, Duckbill. **Added after the answers** (recommended in 2+ answers): Airtasker, TaskRabbit, Fiverr, Exclusive Household Staff, Maxwell Virtual Solutions, Innerplace, Billionaire Concierge, Good Life Sorted, Virtalent, Mummy PA, Chapters Concierge Bureau, Knightsbridge Circle, Fambot, Otium On-Demand, Perfect.live, Fancy Hands, Faye, Ohai, Carly.
- **Engine:** Claude (Claude Code with web search, run from an empty folder per question, so nothing on this computer influenced it). Close to, but not the same as, claude.ai. Run from the UK.
- **Questions:** 27 discovery questions that never name BlckBx (`aeo/prompts.md`), plus 5 about BlckBx for the accuracy check.

## 4. Scoreboard

| Split | Recommended | Named |
|---|---|---|
| All discovery questions | 2/27 | 3/27 |
| "Best" questions | 1/7 | 2/7 |
| Alternatives | 1/6 | 1/6 |
| Who it's for (persona) | 0/4 | 0/4 |
| Comparisons (vs) | 0/3 | 0/3 |
| Price | 0/3 | 0/3 |
| How-to | 0/4 | 0/4 |
| **Industry words** ("lifestyle management membership") | **1/7** | 2/7 |
| **Buyer words** ("can I pay someone to do all my life admin") | **1/20** | 1/20 |

**The words gap:** BlckBx appears a little when people use the industry's words and almost never when they describe their own situation. That is how most buyers ask.

## 5. Why BlckBx lost each question

| Reason | Count | Example |
|---|---|---|
| **Not in the running** (other brands recommended, BlckBx not named) | 17 | p05 "…two kids, can't keep on top of school emails, bookings and bills. is there a service that just handles it?": Claude suggested school-email apps (Cyril, Fambot) and freelance VAs |
| **Open ground** (no vendor recommended) | 7 | p18 "how much does a personal assistant for home life cost in London": Claude priced an employed PA at about **£870 a month for one day a week** and named no service |
| **Named, not picked** | 1 | p01 "best personal assistant service for busy families in the UK": BlckBx listed among "names you'll often see", with "my searches didn't bring up independent reviews" |
| Cited, not picked | 0 | |
| Wrong facts | 0 in discovery answers | (see section 9 for the BlckBx questions) |

## 6. Who AI recommends instead

Brands recommended ahead of BlckBx in 2 or more answers, with the number of answers recommending them:

- **Luxury concierges:** Quintessentially (7), Ten Lifestyle (4), Innerplace (3), Billionaire Concierge (3), Knightsbridge Circle (2), Velocity Black (2), John Paul (2), Perfect.live (2)
- **Life-admin and virtual-assistant services:** Time etc (4), Exclusive Household Staff (3), Maxwell Virtual Solutions (3), Good Life Sorted (3), Virtalent (3), Mummy PA (2), Otium On-Demand (2), Chapters Concierge Bureau (2)
- **Marketplaces:** Airtasker (4), TaskRabbit (3), Fiverr (2)
- **US family-assistant and AI apps:** Faye, Ohai, Carly, Fancy Hands, Fambot (2 each); Duckbill (1)

Claude splits the field in two: **luxury concierges** for "lifestyle management" questions, and **cheap virtual assistants or marketplaces** for everyday admin. BlckBx sits between the two, and Claude rarely puts it in either group.

## 7. Up for grabs

No vendor was recommended for: p18 home PA cost in London; p19 lifestyle membership price per month; p20 is a concierge membership worth the money for a busy family; p21 planning a family holiday when both too busy; p22 school admin as a working parent; p23 finding a reliable tradesperson in London; p24 Christmas presents with no time.

BlckBx already has blog posts on p22, p23 and p24 (school holidays when you both work; how to find a reliable tradesperson; Christmas gifting without the scramble), but Claude cited none of them.

Also: asked "is there a service like Duckbill in the UK or Europe" (p26), Claude said **"I couldn't find a direct UK or European equivalent of Duckbill"**. That is a description of BlckBx.

## 8. Engines compared

Only Claude so far. ChatGPT, Gemini and Perplexity to follow. The claude.ai-versus-agent and second-country spot checks were not run.

## 9. Wrong or missing facts (questions about BlckBx)

| Claim | What's true | Where it came from |
|---|---|---|
| "I couldn't find BlckBx's actual prices… my tools saw 'Loading price…'" (b02; also p02, b03) | Core £99, Black £299 a month + VAT | The prices only appear after JavaScript runs. No page, and not `llms.txt`, states them in plain text |
| BlckBx "mixes AI with human assistants", "a broader, tech-led service" (b01, b03, b04) | The site says "Your assistant is a person, not a chatbot" | Third-party profiles (CB Insights; press); not the BlckBx site |
| "Download the app and sign up. Anyone can join" (b04) | You join on the website (12-month commitment) or book a call first | The App Store listing, "BlckBx Lite": "anyone can sign up!" |
| Founder "Kath Clarke"; "founded in 2020" (b01, b05) | Founder is Kath Rosier Clarke. The founding year isn't on the site, **to confirm** | Press and company profiles |
| "a London personal assistant service… for busy people and families in the UK" (b03) | Clients around the world | No page says BlckBx serves clients outside the UK |
| "very little independent evidence", "couldn't find any independent reviews" (b03, b05, p01) | The App Store shows 4.8 from 21 ratings; no other reviews were found | No Trustpilot or Google reviews were found in the sources it used |

Correct: the three memberships and what they include, the 12-month commitment and the free month for paying yearly, prices excluding VAT, employers offering it (Oliver Wyman named), family holiday planning, sharing tasks with a partner.

**Where Claude learns about BlckBx:** the App Store listing (6 citations), CB Insights (4), BlckBx job adverts (5) and an NZ Herald article (2). blckbx.co.uk itself was barely used.

## 10. Why competitors win

- **They're on the lists AI reads; BlckBx isn't.** The 8 most-cited third-party pages are listed below. None mentions BlckBx. Two resident.com "best luxury concierge" guides are cited in 10 answers and name Quintessentially and Ten dozens of times.

  | Page | Cited in | Names |
  |---|---|---|
  | resident.com: best luxury concierge services 2026 | 6 | Quintessentially, Ten |
  | which.co.uk: life admin services for older people | 6 | Good Life Sorted, Extra Help and others |
  | luxe.digital: best luxury concierge | 5 | Quintessentially, Ten |
  | springwise.com: concierge service for busy mums | 4 | Mummy PA |
  | resident.com: best luxury concierge and lifestyle management platforms 2026 | 4 | Quintessentially, Ten |
  | luxurylondon.co.uk: luxury concierge companies London | 3 | Quintessentially |
  | thesybarite.co: best luxury concierge companies London | 3 | Velocity Black, Quintessentially, Knightsbridge Circle |
  | usecarly.com: Duckbill alternatives | 2 | Carly, Ohai, Fambot, Duckbill |

- **Competitors publish prices and comparisons.** Innerplace (£100 a month) and Quintessentially (about £100 a month entry) are quoted in price answers. Ten Ahead's membership pages are cited directly in p17 and b04. BlckBx has no page an AI can quote a price from, and no comparison pages.
- **No page answers the buyer's question directly.** For "employee benefit that helps staff with life admin" (p08), Claude cited Bright Horizons, Everywhen and Personnel Today. BlckBx's `/employee-benefits/` page wasn't used, even though BlckBx is offered at PwC, McKinsey and Clifford Chance.
- Not checked: Google rankings for the same questions, YouTube and Reddit (search quota ran out), and directory profiles (Trustpilot, Google Business, LinkedIn, Crunchbase).

## 11. Site problems

1. **Membership prices are invisible to AI and search crawlers.** They load by JavaScript, and no page or `llms.txt` states them. The kit's automatic site check missed this because it found other £ figures on the home page.
2. Otherwise clean: every AI crawler is allowed and can fetch the site, `llms.txt` and the sitemap are present, and the home page text is readable without JavaScript.

## 12. Agent check

Not applicable (not a developer tool).

## 13. Fix list

Ranked by how many buyer questions each could move, with questions close to buying (price, alternatives, vs) weighted up.

1. **Put the prices in the page itself, and in `llms.txt`.** Render "Core £99 a month + VAT, up to 5 tasks; Black £299 + VAT, unlimited" in the HTML, not by JavaScript, and add a short "Memberships and prices" section to `llms.txt`. *Moves:* p18, p19, p20 (open ground) and b02. *Evidence:* sections 9 and 11. Claude priced an employed London PA at about £870 a month; BlckBx is the cheaper answer and can't be seen.
2. **Publish "A UK alternative to Duckbill" and honest comparison pages:** BlckBx vs Time etc, vs a part-time PA, vs a luxury concierge. Each should say who each option suits. *Moves:* p11 to p17, p25, p26 (9 questions). *Evidence:* p26 says no UK equivalent exists, and p14 already puts BlckBx first against Time etc.
3. **Get onto the cited lists.** In order: the two resident.com concierge guides (10 citations), luxe.digital (5), the Which? life-admin article (6, contact Which? for any update), luxurylondon.co.uk, The Sybarite and the usecarly.com Duckbill-alternatives list. *Moves:* the 17 "Not in the running" questions. *Evidence:* section 10.
4. **Fix the descriptions AI copies.** Update the App Store "BlckBx Lite" description, CB Insights and press boilerplate to say a dedicated human assistant (not AI-led), how to join, and that BlckBx works with clients outside the UK. *Moves:* b01, b03, b04 and how every answer describes BlckBx. *Evidence:* section 9.
5. **Answer the buyer's own question on the site.** Add a page or a home-page section that answers "can I pay someone to handle my school emails, bookings and bills?" in the first paragraph, for working parents, with the price. *Moves:* p04, p05, p06, p07, p09, p10 (buyer-words questions). *Evidence:* section 5, the words gap.
6. **Make `/employee-benefits/` quotable:** what's included, typical cost per employee, uptake, and the firms using it (if they agree). *Moves:* p08. *Evidence:* section 10.
7. **Collect independent reviews** (Trustpilot or Google) and say how many there are. Claude marked BlckBx down three times for "no independent reviews". *Moves:* p01, b03, b05.
8. **Get the existing how-to posts found.** The school holidays, tradesperson and Christmas posts match open-ground questions p22 to p24 but weren't cited. Check they're indexed and that each ends with a clear "a BlckBx assistant can do this for you" line. *Moves:* p21 to p24.

## 14. Limits

- **One engine (Claude, agent with web search), one sample per question, one day (1 December 2026), from the UK.** Answers change from run to run. ChatGPT, Gemini and Perplexity are still to come, and buyers also use Google AI Mode and Copilot, which aren't measured.
- 27 questions is a small set. A difference of one or two answers between brands is noise.
- The new website went live on 27 November; AI search indexes may not have caught up yet. Rerun in about four weeks with the same questions, asked the same way.

## From the makers of this skill

This is an ad. This audit is a free skill made by Jam (spreadjam.com). It is one snapshot, from Claude only. Jam asks AI engines the same kind of questions on a schedule and keeps the history. Nothing in this report depends on it. https://www.spreadjam.com/start?utm_source=openaeo&utm_content=report
