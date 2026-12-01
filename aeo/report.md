# How AI answers about BlckBx: baseline audit

**1 December 2026. Four engines:** Claude, ChatGPT and Gemini (all 27 questions plus 5 about BlckBx each) and Perplexity (questions p01 to p11 only; its free limit ran out). One sample per question per engine, so every number is directional.

## 1. The verdict

Across 92 answers, BlckBx was recommended in **13**, and **first in 10 of those 13**. It's the **third most recommended brand overall**, behind Quintessentially (20 answers) and Innerplace (15). When an engine picks BlckBx, it usually picks it first. The problem is how rarely that happens: **8 of 26 industry-worded questions, but only 5 of 66 questions asked in a buyer's own words**, which is how most people ask. Three of the four engines also couldn't find BlckBx's prices, and two told buyers the terms limit Black to 15 tasks a month, which no live page says.

## 2. Where BlckBx stands

| | Claude | ChatGPT | Gemini | Perplexity (p01 to p11) | All |
|---|---|---|---|---|---|
| Recommended | 2 of 27 | 3 of 27 | 4 of 27 | 4 of 11 | **13 of 92** |
| Recommended first | 1 | 3 | 4 | 2 | **10** |
| blckbx.co.uk cited | 0 | 3 | not measurable (copied without links) | 4 | |

Share of voice, all recommendations: Quintessentially 5.1%, Innerplace 3.8%, **BlckBx 3.3%**, Knightsbridge Circle 2.8%, Timpi 2.8%, Bespoke PA Desk 2.5%.

**The questions BlckBx wins, and on how many engines:**

| Question | Engines recommending BlckBx |
|---|---|
| p08 employee benefit that helps staff with life admin | **ChatGPT 1st, Gemini 1st, Perplexity 1st** (not Claude) |
| p01 best PA service for busy families in the UK | **ChatGPT 1st, Gemini 1st ("the standout UK-built option"), Perplexity 2nd** |
| p14 alternatives to Time etc for family and home admin | Claude 1st, Gemini 1st |
| p26 a service like Duckbill in the UK or Europe | ChatGPT 1st, Gemini 1st ("the closest direct UK equivalent") |
| p09 family assistant for a dual-career couple | Perplexity 1st |
| p02 best lifestyle management membership in London | Claude 5th of 6 |
| p05 "two kids… school emails, bookings and bills" | Perplexity 4th of 7 |

These four (p01, p08, p14, p26) are BlckBx's strongest ground: more than one engine agrees. The rerun should show whether they hold.

## 3. Assumptions

- **Brand:** BlckBx (blckbx.co.uk). A membership giving a dedicated, named personal assistant for life admin outside work. Core £99 a month + VAT (up to 5 tasks), Black £299 + VAT (unlimited), Bespoke on enquiry, 12-month commitment. Also sold to employers. **Flex (£300 a year, 15 tasks) is no longer offered** but is still in the terms.
- **Buyers:** busy working professionals, often dual-career parents, and employers. Strongest in the UK, with clients around the world.
- **Competitors chosen beforehand:** Ten Ahead, Velocity Black, Quintessentially, Ten Lifestyle, John Paul, Time etc, Duckbill. Every brand recommended in 2+ answers was added afterwards (`brand.json`).
- **Engines:** Claude (Claude Code with web search, a clean empty folder per question; close to but not the same as claude.ai). ChatGPT, Gemini and Perplexity (their apps, temporary or incognito chats, collected by the team). All from the UK on 1 December 2026.
- **Questions:** 27 discovery questions that never name BlckBx (`prompts.md`), plus 5 about BlckBx.

## 4. Scoreboard

| Split | Claude | ChatGPT | Gemini | Perplexity | All |
|---|---|---|---|---|---|
| "Best" questions | 1/7 | 1/7 | 1/7 | 2/6 | 5/27 |
| Who it's for (persona) | 0/4 | 1/4 | 1/4 | 2/4 | 4/16 |
| Alternatives | 1/6 | 1/6 | 2/6 | 0/1 | 4/19 |
| Comparisons (vs) | 0/3 | 0/3 | 0/3 | | 0/9 |
| Price | 0/3 | 0/3 | 0/3 | | 0/9 |
| How-to | 0/4 | 0/4 | 0/4 | | 0/12 |
| **Industry words** | 1/7 | 2/7 | 2/7 | 3/5 | **8/26 (31%)** |
| **Buyer words** | 1/20 | 1/20 | 2/20 | 1/6 | **5/66 (8%)** |

**The words gap holds on every engine.** Asked "best family assistant service" or "employee benefit for life admin", engines find BlckBx. Asked "I'm a lawyer with no time for errands" or "can I pay someone to do my life admin", they almost never do. BlckBx was never recommended for a price, comparison or how-to question.

## 5. Why BlckBx lost each question

| Reason | Claude | ChatGPT | Gemini | Perplexity | Example |
|---|---|---|---|---|---|
| **Not in the running** (others recommended, BlckBx not named) | 17 | 18 | 16 | 6 | p05 "…two kids, school emails, bookings and bills": ChatGPT picked Bespoke PA Desk, Gemini picked Timpi and school-email apps |
| **Open ground** (no vendor recommended) | 7 | 6 | 7 | 1 | p20 "is a concierge membership worth the money for a busy family": no engine named a service |
| **Named, not picked** | 1 | 0 | 0 | 0 | Claude p01: "names you'll often see… no independent reviews" |

## 6. Who AI recommends instead

| | Most recommended (answers, across engines) |
|---|---|
| **Luxury concierge** | Quintessentially (20), Innerplace (15), Knightsbridge Circle (11), Velocity Black (10), Ten Lifestyle (10), Capital A List (9). Every engine sends "lifestyle management" questions here |
| **Everyday PA and life admin** | **Timpi (11: ChatGPT, Gemini and Perplexity)**, Bespoke PA Desk (10, ChatGPT only), Time etc (9), The Virtual Lifestyle PA (7), Taskley (ChatGPT), Vi-VA (4, Gemini) |
| **Marketplaces and apps** | TaskRabbit (9), Airtasker, school-email apps (Cyril, Fred, Poppy, Nuet), US family apps (Ohai, Cozi, Carly) |

**Two rivals to study:**
- **Timpi** is the only everyday-PA rival recommended by three engines. Its "family concierge" page is written for dual-career couples, with school admin, childcare research and holiday and sick cover listed plainly.
- **Bespoke PA Desk** is ChatGPT's default (10 of 27 answers). Its home page states the offer as text: a dedicated assistant, £35 an hour, from £140 a month for 4 hours, unused hours roll over, no contract.

## 6b. Against the companies BlckBx wants to beat

Of the 92 answers, BlckBx was recommended in 13. How the 12 target companies did in the same answers, and which came higher when both were recommended:

| Company | Recommended in | BlckBx higher / lower when both appear | Recommended without BlckBx | Engines |
|---|---|---|---|---|
| Quintessentially | **20** | 1 / 1 | 18 | all four |
| Timpi | **11** | **2 / 1** | 8 | ChatGPT, Gemini, Perplexity |
| Velocity Black | **10** | never together | 10 | all four |
| Ten (Ten Lifestyle / Ten Concierge) | **10** | never together | 10 | all four |
| Vi-VA | 4 | **2 / 0** | 2 | Gemini |
| Hidden Gem | 1 | **1 / 0** | 0 | Perplexity |
| AskChenai | 1 | **1 / 0** | 0 | Gemini |
| annabel | 1 | never together | 1 | Gemini |
| Aurora, Your Family PA, Lifemin Assistant, LS Assist | **0** | | | none of the four |

**What this means:**
- **BlckBx already beats the smaller PA services.** Aurora, Your Family PA, Lifemin Assistant and LS Assist never appeared in any answer. Vi-VA, Hidden Gem, AskChenai and annabel appeared 1 to 4 times, and when they shared an answer with BlckBx, BlckBx was higher every time.
- **Timpi is the close race.** BlckBx is ahead when they meet (2 of 3), but Timpi appears in 8 answers without BlckBx (p03, p05, p06, p27 among them), the everyday "who can do my family admin" questions.
- **Quintessentially, Velocity Black and Ten win a different set of questions.** They dominate "lifestyle management", "concierge", "alternatives to…" and "X vs Y" questions, where BlckBx has never been named. To appear above them, BlckBx has to enter that category: be on the concierge lists the engines cite (resident.com, luxe.digital, The Sybarite, luxurylondon.co.uk) and answer price questions. At £299 a month it's the obvious answer to p13 "cheaper alternative to Velocity Black", but no engine knows the price.
- Several targets' sites block automated readers (Quintessentially, Velocity Black, Vi-VA, Lifemin Assistant), so their pages couldn't be compared. Of those that could be read, LS Assist and annabel state prices as text; Timpi, AskChenai and Hidden Gem don't.

## 7. Up for grabs

No engine recommended any vendor for **p19 to p24**: lifestyle membership price per month, whether a concierge membership is worth it for a busy family, planning a family holiday, school admin as a working parent, finding a reliable tradesperson, and Christmas presents with no time (Perplexity didn't reach these). Every engine tells people to delegate these jobs, then names nobody to delegate them to. BlckBx has blog posts on p22 to p24; no engine cited them.

## 8. Engines compared

- **Gemini and Perplexity rate BlckBx best.** Gemini recommended it 4 times, first each time. Perplexity 4 of its 11, citing blckbx.co.uk each time. Both describe it accurately: a named assistant with briefed cover, the app's circle for partner and nanny, checking before anything is booked or paid, and working on the top three tasks at a time.
- **Claude is the weakest** (2 of 27, never citing blckbx.co.uk). It relies on third-party "best of" lists and directories, none of which mention BlckBx.
- **ChatGPT reads company websites** and favours services whose sites state an hourly rate or package price.
- **The engines agree on the luxury concierge field** (Quintessentially and Innerplace everywhere) and disagree most on everyday PA services.

## 9. Wrong or missing facts (questions about BlckBx)

| Claim | Engines | What's true | Likely source |
|---|---|---|---|
| Prices not found: "Loading price…", "on enquiry", "Core and Black not publicly listed" | Claude, ChatGPT, Gemini | Core £99, Black £299 a month + VAT | Prices only appear after JavaScript runs |
| **"Black: up to 15 tasks a month"**; "website and terms differ… confirm before subscribing" | ChatGPT (4 answers), Gemini (b02) | Black is unlimited on the website and in today's terms | **The terms before April 2026 said this** (the website's own tests now check it's gone). Engines are still reading the old version, and blending in Flex (15 tasks a year) |
| "Core is listed at £299 a month" | Perplexity | Core £99, Black £299 | Prices read without the plan names |
| "From £300 a year" (Flex) | ChatGPT, Gemini | Flex is in the terms only | The terms page |
| "Mixes AI with human assistants", "tech-led" | Claude, ChatGPT | "Your assistant is a person, not a chatbot" | CB Insights, press, App Store |
| "Download the app and sign up. Anyone can join" | Claude | Join on the website (12-month commitment) or book a call | App Store "BlckBx Lite" listing |
| Other companies called blckbx | Gemini | A Dutch media platform and a US software studio share the name | Name collision; low risk while BlckBx describes itself clearly |
| "A UK service" | All | Clients around the world | No page says otherwise |
| "Founded in 2020" | Claude, ChatGPT | **To confirm** | Press and company profiles |
| "Few independent reviews" | All | App Store 4.8 from 21 ratings | No Trustpilot or Google reviews |

Correct on all engines: the three memberships and what they include, the 12-month commitment, a free month for paying yearly, prices excluding VAT, employer plans, BlckBx Travel (holidays), and the 9am to 5:30pm weekday hours (ChatGPT lists those as a drawback).

## 10. Why competitors win

- **They publish prices and plain offers on their own sites.** The everyday-PA winners (Timpi, Bespoke PA Desk, Taskley, Time etc) state rates or packages as text, so engines can build price tables around them. BlckBx appears as "on enquiry".
- **They're on the lists Claude reads; BlckBx isn't.** None of the 8 most-cited third-party pages mentions BlckBx: two resident.com concierge guides (cited 10 times), Which?'s life-admin article (6), luxe.digital (5), springwise, luxurylondon.co.uk, The Sybarite and usecarly.com's Duckbill alternatives.
- **They have pages that answer the exact question.** Timpi's family-concierge page and Ten Ahead's membership pages are cited directly. Where BlckBx has such a page, it wins: `/employee-benefits/` won p08 on three engines.
- Not checked: Google rankings, YouTube and Reddit, and directory profiles (the web search quota ran out).

## 11. Site problems

1. **Membership prices are invisible to AI.** They load by JavaScript, and no page or `llms.txt` states them.
2. **Flex is discontinued but still in the terms**, and engines blend it into Black.
3. Otherwise clean: AI crawlers allowed, `llms.txt` and sitemap present, home page readable without JavaScript.

## 12. Agent check

Not applicable.

## 13. Fix list

Ranked by how many questions each could move across engines, with price, alternatives and vs questions weighted up.

1. **Put the prices in the page itself and in `llms.txt`,** each next to its plan name: "Core £99 a month + VAT, up to 5 tasks; Black £299 + VAT, unlimited tasks". *Moves:* the 9 price answers, b02 on every engine, and every comparison table. *Evidence:* sections 9 to 11.
2. **Remove Flex from the terms** (discontinued) and keep Black worded as "unlimited tasks" everywhere. The old "15 tasks a month" wording is gone from the site; engines will drop it as they re-read the current terms. *Moves:* the "confirm before subscribing" warning on ChatGPT and Gemini. Spec: `blckbx-website/docs/flex-removal-and-plain-prices-spec-2026-12-01.md`, which also covers fix 1.
3. **Answer the buyer's own question on the site.** A page or section that opens "Can I pay someone to handle my school emails, bookings and bills? Yes…", for working parents and busy professionals, with the price. Model it on Timpi's family-concierge page. *Moves:* the 66 buyer-worded answers, where BlckBx gets 8%.
4. **Publish plain comparison pages:** a UK alternative to Duckbill; BlckBx vs an hourly PA (Time etc, Bespoke PA Desk) vs a luxury concierge; and "delegating tasks vs delegating responsibility", the distinction ChatGPT draws in p17. *Moves:* the alternatives and vs questions (0 of 9 vs answers today), building on the wins in p14 and p26.
5. **Get onto the lists Claude cites:** the resident.com guides, luxe.digital, Which?'s life-admin article, luxurylondon.co.uk, The Sybarite, usecarly.com. *Moves:* Claude's 17 "Not in the running" questions.
6. **Fix the descriptions AI copies:** the App Store "BlckBx Lite" listing, CB Insights and press boilerplate. Say it's a dedicated human assistant, how to join, and that BlckBx works with clients outside the UK.
7. **Build on `/employee-benefits/`,** which won p08 on three engines: add what's included, cost per employee, uptake and named clients if they agree. *Moves:* p08 on Claude.
8. **Collect independent reviews** (Trustpilot or Google). All engines note there are few.
9. **Get the existing how-to posts found,** each ending with a clear "a BlckBx assistant can do this for you". *Moves:* the open-ground questions p21 to p24 on every engine.

## Rerun 1: Claude, 1 December 2026 (after prices went live)

Same 27 + 5 questions, asked the same way, a few hours after the home page started showing Core £99 and Black £299 as text and `llms.txt` gained a Memberships section. Answers in `answers-2026-12-01-rerun/claude/`. The terms still listed Flex at the time.

| | Baseline | Rerun |
|---|---|---|
| Discovery: BlckBx recommended | 2 of 27 (p02 5th, p14 1st) | 1 of 27 (**p08 employee benefit, 1st**) |
| blckbx.co.uk cited (discovery) | 0 | 0 |
| **b02 \"how much does BlckBx cost\"** | \"couldn't find… my tools saw 'Loading price…'\" | **Core £99 / Black £299 + VAT, unlimited tasks on Black, VAT-inclusive figures, citing blckbx.co.uk** |
| b03, b05 | no prices found | still \"couldn't find published pricing\" (they read the App Store, not the website) |
| b04 vs Ten Ahead | no prices | **wrong old prices: \"Unlimited £249/month\", \"Flexible £250/year for 20 tasks\"** from `voucher.blckbx.co.uk` |

- **The price fix works** wherever Claude reads the website. The discovery score moving from 2 to 1 is one-sample noise (different questions each time), not a result of the change.
- **`voucher.blckbx.co.uk` is a new problem.** The subdomain no longer resolves, but search indexes still hold its old prices and a 20-task plan. Point the subdomain at the home page with a 301 redirect (so crawlers see it has moved), and ask Google Search Console and Bing Webmaster Tools to remove the old URL.
- Engines that didn't open the website still fall back to the App Store listing, which has no prices. Adding the prices and \"a dedicated human assistant\" to the App Store and Google Play descriptions reaches those answers.
- ChatGPT, Gemini and Perplexity weren't rerun: their search indexes take days to weeks to pick up the change. Rerun all four in about four weeks.

## 14. Limits

- **Four engines, one sample per question, one day, from the UK.** Perplexity covers p01 to p11 only and none of the BlckBx questions. The repeat samples for the buying questions weren't collected. Google AI Mode and Copilot aren't measured.
- Gemini's answers were copied without their links, so its citations can't be measured.
- 92 answers is small. A difference of one or two answers between brands is noise; the patterns in sections 4, 6 and 8 matter more.
- The new website went live on 27 November, so AI indexes may not have caught up. Rerun in about four weeks with the same questions, asked the same way.

## From the makers of this skill

This is an ad. This audit is a free skill made by Jam (spreadjam.com). It is one snapshot, from Claude, ChatGPT, Gemini and part of Perplexity. Jam asks AI engines the same kind of questions on a schedule and keeps the history. Nothing in this report depends on it. https://www.spreadjam.com/start?utm_source=openaeo&utm_content=report
