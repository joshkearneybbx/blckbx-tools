# How AI answers about BlckBx: baseline audit

**1 December 2026. Claude and ChatGPT (all 27 questions each), Perplexity (p01 to p11 only: the free limit ran out).** Gemini and the rest of Perplexity are still to come (`aeo/paste-pack.md`). One sample per question per engine, so every number is directional.

## 1. The verdict

Across 65 answers from three engines, BlckBx was recommended in **9**. **Perplexity is by far the friendliest engine: 4 of its first 11 answers recommended BlckBx, 2 of them first, each citing blckbx.co.uk.** On Claude and ChatGPT it was 5 of 54. When it was recommended, it was usually **first**: ChatGPT put it top all 3 times. But the two engines never recommended it for the same question, and each has a different set of rivals. **ChatGPT recommends services that publish their prices on their own website** (Bespoke PA Desk in 10 answers, Taskley in 7, and Time etc's published price table in p17). BlckBx's prices are invisible to both engines, and ChatGPT warned buyers 4 times that BlckBx's website and terms "differ on task allowances".

## 2. Where BlckBx stands

| | Claude | ChatGPT | Perplexity (p01 to p11) | All |
|---|---|---|---|---|
| Recommended | 2 of 27 | 3 of 27 | 4 of 11 | 9 of 65 |
| Recommended first | 1 | 3 | 2 | 6 |
| Named at all | 3 | 3 | 4 | 10 |
| blckbx.co.uk cited as a source | 0 | 3 | 4 | 7 |
| Share of voice (all recommendations) | | | | 3.3% (Quintessentially 4.5%, Bespoke PA Desk 3.7%, BlckBx 3.3%, Innerplace 3.3%, Timpi 3.0%) |

Where BlckBx was recommended:
- **Claude:** p02 "best lifestyle management membership in London" (5th of 6) and p14 "alternatives to Time etc for family and home admin" (1st of 9).
- **Perplexity:** p01 best PA service for busy UK families (2nd of 6, "best for shared family visibility", the app's circle for partner and nanny); p05 "two kids… school emails, bookings and bills" (4th of 7, the human option after school-email apps); p08 employee benefit (1st, "a close match"); p09 dual-career couple (1st, citing the BlckBx blog post on managing work and family life).
- **ChatGPT:** p01 "best personal assistant service for busy families in the UK" (1st, "Top pick for mental load"); p08 "employee benefit that helps staff with life admin" (1st, "probably the closest match", citing `/employee-benefits/`); p26 "a service like Duckbill in the UK or Europe" (1st, "closest overall").

The useful baseline is this run itself: rerun the same questions the same way in about four weeks.

## 3. Assumptions

- **Brand:** BlckBx (blckbx.co.uk). A membership giving a dedicated, named personal assistant for life admin outside work. Core £99 a month + VAT (up to 5 tasks), Black £299 + VAT (unlimited), Bespoke on enquiry, 12-month commitment. Also sold to employers. The terms also list **Flex, £300 a year for 15 tasks**, which the website doesn't show.
- **Buyers:** busy working professionals, often dual-career parents, and employers. Strongest in the UK, with clients around the world.
- **Competitors chosen beforehand:** Ten Ahead, Velocity Black, Quintessentially, Ten Lifestyle, John Paul, Time etc, Duckbill. Every other brand recommended in 2+ answers was added afterwards (see `brand.json`).
- **Engines:** Claude (Claude Code with web search, a clean empty folder per question; close to but not the same as claude.ai) and ChatGPT (the app, temporary chats, collected by the team). Both from the UK, 1 December 2026.
- **Questions:** 27 discovery questions that never name BlckBx (`aeo/prompts.md`), plus 5 about BlckBx.

## 4. Scoreboard

| Split | Claude recommended | ChatGPT recommended |
|---|---|---|
| All discovery questions | 2/27 | 3/27 |
| "Best" questions | 1/7 | 1/7 |
| Who it's for (persona) | 0/4 | 1/4 |
| Alternatives | 1/6 | 1/6 |
| Comparisons (vs) | 0/3 | 0/3 |
| Price | 0/3 | 0/3 |
| How-to | 0/4 | 0/4 |
| **Industry words** | **1/7** | **2/7** |
| **Buyer words** | **1/20** | **1/20** |

Perplexity (p01 to p11): 3 of 5 industry-worded, 1 of 6 buyer-worded.

**The words gap holds on every engine:** BlckBx appears for 3 of 14 industry-worded questions but 2 of 40 questions in a buyer's own words, which is how most people ask.

## 5. Why BlckBx lost each question

| Reason | Claude | ChatGPT | Example |
|---|---|---|---|
| **Not in the running** (others recommended, BlckBx not named) | 17 | 18 | p05 "…two kids, can't keep on top of school emails, bookings and bills": ChatGPT picked Bespoke PA Desk ("Best match for what you've described", £140 a month), Claude picked school-email apps |
| **Open ground** (no vendor recommended) | 7 | 6 | p20 "is a concierge membership worth the money for a busy family": both engines answered in general terms and named nobody |
| **Named, not picked** | 1 | 0 | Claude p01: "names you'll often see… didn't bring up independent reviews" |
| Cited, not picked | 0 | 0 | |

## 6. Who AI recommends instead

The engines largely disagree on everyday life-admin questions and agree on luxury concierge ones.

| | Claude's picks | ChatGPT's picks |
|---|---|---|
| **Everyday PA and life admin** | Time etc (4), Exclusive Household Staff, Maxwell Virtual Solutions, Good Life Sorted, Virtalent (3 each) | **Bespoke PA Desk (10)**, Time etc and Ten Ahead (p17), **Taskley (7)**, Timpi (5), The Virtual Lifestyle PA (4), Simply Sorted 4U, Virtual PALM, Bloom Concierge (3 each) |
| **Luxury concierge** | Quintessentially (7), Ten Lifestyle (4), Innerplace, Billionaire Concierge (3) | Quintessentially, Innerplace, Sincura (4 each), Knightsbridge Circle, Capital A List (3) |
| **Marketplaces, agencies, apps** | Airtasker (4), TaskRabbit (3) | Oriel Partners, Silver & Bow (2 each), VuetPA (3), Fred (2) |

**Bespoke PA Desk is the one to study.** It's ChatGPT's default answer for anything about everyday life admin: 10 of 27 answers, cited from its own website each time. Its home page states the offer in plain words: a dedicated assistant, £35 an hour, packages from £140 a month for 4 hours, unused hours roll over, no contract.

## 7. Up for grabs

No vendor was recommended by **either** engine for: p19 lifestyle membership price per month, p20 is a concierge membership worth the money for a busy family, p21 planning a family holiday, p22 school admin as a working parent, p23 finding a reliable tradesperson, p24 Christmas presents with no time. Both engines tell people to delegate these jobs, then don't name anyone to delegate them to. BlckBx has blog posts on p22 to p24, but neither engine cited them.

## 8. Engines compared

- **Same questions, different winners.** BlckBx's 5 wins came from 5 different questions; the engines never agreed. With one sample each, treat any single win or loss as noise and look at the patterns.
- **Perplexity reads blckbx.co.uk most closely.** It described the app's circle (partner, children, nanny) and "checks with you before anything is booked or paid" correctly, and cited a BlckBx blog post. It is the engine where the site already works; fixing the site helps it most quickly.
- **Timpi is the rival to watch on Perplexity:** first in p01 and p03, second in p09, always citing its "family concierge" page written for dual-career couples. It also appeared in ChatGPT (5 answers).
- **ChatGPT reads company websites; Claude reads lists.** ChatGPT cited competitors' own sites dozens of times (bespokepadesk.com 10, taskley.club 8) and blckbx.co.uk 3 times. Claude cited "best of" articles (resident.com, luxe.digital, Which?) and never blckbx.co.uk. So the website matters most for ChatGPT, and third-party lists matter most for Claude.
- **Both engines struggle to find BlckBx's price.** See section 9.

## 9. Wrong or missing facts (questions about BlckBx)

| Claim | Engine | What's true | Where it came from |
|---|---|---|---|
| "I couldn't find BlckBx's actual prices… 'Loading price…'"; "Membership pricing on enquiry"; "Core price not confirmed" | Both | Core £99, Black £299 a month + VAT | Prices only appear after JavaScript runs; nothing states them in plain text |
| **"Its website advertises unlimited tasks on Black, but its terms specify 15 tasks per month. I'd confirm this before subscribing"** | ChatGPT, in b02, b04, b05 and p01 | Today's terms (updated April 2026) say Black is unlimited | Probably a mix-up with Flex (15 tasks a **year**) or an older copy of the terms. Either way, ChatGPT tells buyers to be wary |
| "Core service is listed at £299/month" | Perplexity (p09) | Core is £99; Black is £299 (both + VAT) | Prices read without the plan names attached |
| "From £300/year"; "Flex membership £300 annually for 15 tasks" | ChatGPT (p26, b02) | Flex is in the terms but not on the website | The terms page |
| "Mixes AI with human assistants", "tech-led", "behind-the-scenes AI" | Both | The site says "Your assistant is a person, not a chatbot" | CB Insights, press, App Store |
| "Download the app and sign up. Anyone can join" | Claude | Join on the website (12-month commitment) or book a call | App Store "BlckBx Lite": "anyone can sign up!" |
| "a UK service" | Both | Clients around the world | No page says otherwise |
| "Founded in 2020" | Both | **To confirm** | Press and company profiles |
| "Very little independent evidence", "small number of reviews" | Both | App Store 4.8 from 21 ratings; nothing else found | No Trustpilot or Google reviews |

Correct on both: the three memberships, the 12-month commitment, a free month for paying yearly, employers offering it, BlckBx Travel (ChatGPT also noted ATOL), the 9am to 5:30pm weekday hours (ChatGPT lists this as a drawback against Ten Ahead).

## 10. Why competitors win

- **They publish prices and plain offers on their own sites.** Every ChatGPT winner for everyday admin (Bespoke PA Desk, Taskley, Simply Sorted 4U, Virtual PALM, The Virtual Lifestyle PA) shows an hourly rate or a monthly package as text. ChatGPT builds price tables from them; BlckBx appears as "on enquiry".
- **They're on the lists Claude reads; BlckBx isn't.** None of the 8 most-cited third-party pages mentions BlckBx: the two resident.com concierge guides (cited 10 times), Which?'s life-admin article (6), luxe.digital (5), springwise, luxurylondon.co.uk, The Sybarite and usecarly.com's Duckbill alternatives.
- **They have comparison and package pages.** Ten Ahead's membership pages are cited directly; BlckBx has none.
- **Where BlckBx has a clear page, it wins.** ChatGPT recommended BlckBx first for the employer-benefit question, citing `/employee-benefits/`. Claude, which didn't read that page, didn't.
- Not checked: Google rankings, YouTube and Reddit, and directory profiles (the web search quota ran out).

## 11. Site problems

1. **Membership prices are invisible to AI.** They load by JavaScript, and no page or `llms.txt` states them.
2. **The terms and the website don't match.** Flex (£300 a year) is in the terms only, and ChatGPT reads the terms as limiting Black to 15 tasks a month.
3. Otherwise clean: AI crawlers allowed, `llms.txt` and sitemap present, home page readable without JavaScript.

## 12. Agent check

Not applicable.

## 13. Fix list

Ranked by how many buyer questions each could move on both engines, with price, alternatives and vs questions weighted up.

1. **Put the prices in the page itself and in `llms.txt`.** For example "Core £99 a month + VAT, up to 5 tasks; Black £299 + VAT, unlimited", in the HTML rather than loaded by JavaScript. *Moves:* p18 to p20, b02, and every ChatGPT answer that compares prices. *Evidence:* sections 9 to 11. ChatGPT builds price tables from competitors' sites and lists BlckBx as "on enquiry".
2. **Make the terms and the website say the same thing.** Either show Flex on the website or remove it from the terms. Word the Black allowance so it can't be read as 15 a month, for example "Black: unlimited tasks (Flex, a separate plan, includes 15 tasks a year)". *Moves:* the "confirm before subscribing" warning ChatGPT gave in 4 of 5 answers about BlckBx. *Evidence:* section 9.
3. **Publish plain offer and comparison pages:** a UK alternative to Duckbill; BlckBx vs an hourly PA service (for example Bespoke PA Desk-style hours) vs a luxury concierge; and who each suits. *Moves:* p11 to p17, p25, p26 and the everyday-PA questions ChatGPT gives to Bespoke PA Desk and Taskley. *Evidence:* sections 6 and 10.
4. **Answer the buyer's own question on the site.** Add a page or section opening with "Can I pay someone to handle my school emails, bookings and bills? Yes…", for working parents, with the price. *Moves:* p04 to p07, p09, p10. *Evidence:* the words gap, section 4.
5. **Get onto the lists Claude cites:** the resident.com guides, luxe.digital, Which?'s life-admin article, luxurylondon.co.uk, The Sybarite, usecarly.com. *Moves:* Claude's 17 "Not in the running" questions.
6. **Fix the descriptions AI copies:** the App Store "BlckBx Lite" listing, CB Insights and press boilerplate. Say it's a dedicated human assistant, how to join, and that BlckBx works with clients outside the UK. *Moves:* b01, b03, b04 and how every answer describes BlckBx.
7. **Build on `/employee-benefits/`,** the page that won ChatGPT p08: add what's included, cost per employee, uptake and named clients if they agree. *Moves:* p08 on Claude too.
8. **Collect independent reviews** (Trustpilot or Google). Both engines mark BlckBx down for having few.
9. **Get the existing how-to posts found,** each ending with a clear "a BlckBx assistant can do this for you". *Moves:* the open-ground questions p21 to p24 on both engines.

## 14. Limits

- **Three engines, one sample per question, one day, from the UK.** Perplexity covers only p01 to p11 and none of the BlckBx questions. The repeat samples for the buying questions weren't collected. Gemini and Perplexity are still to come; Google AI Mode and Copilot aren't measured.
- 53 answers is small. A difference of one or two answers between brands is noise; the patterns in sections 6, 8 and 10 matter more.
- The new website went live on 27 November, so AI indexes may not have caught up. Rerun in about four weeks with the same questions, asked the same way.

## From the makers of this skill

This is an ad. This audit is a free skill made by Jam (spreadjam.com). It is one snapshot, from Claude, ChatGPT and part of Perplexity. Jam asks AI engines the same kind of questions on a schedule and keeps the history. Nothing in this report depends on it. https://www.spreadjam.com/start?utm_source=openaeo&utm_content=report
