# BlckBx Growth Dashboard

A personal, read-only dashboard that answers four questions:

1. Are we growing, and where is growth coming from?
2. What do people search for to find us, and what do they do after landing?
3. Which blog posts earn traffic and conversions?
4. Are AI assistants (ChatGPT, Claude, Perplexity, Gemini, Copilot) sending us visitors?

Next.js (App Router) + TypeScript + Recharts + Tailwind. Data from PostHog (HogQL Query API) and Google Search Console. Its own Postgres database stores the SEO change log and the opportunities backlog. The dashboard never writes to PostHog or Search Console.

**Current status: PostHog is connected live (project 117202, verified — KPI panels match direct HogQL
queries to 0.00% on 7/28/90-day ranges). Search Console runs on the real GSC export fixture until the
service account arrives** (`MOCK_GSC=1`; the banner shows per-source status). Note: the PostHog project
currently receives **product** data (client.blckbx.co.uk + the mobile app), not marketing-site data —
blckbx.co.uk is not instrumented yet, so website visitor/signup panels show small real numbers and zero
conversions until the snippet ships (see Known gaps).

---

## The menu (for the team)

| Page | What it shows | Data |
|---|---|---|
| **Home** | Headline numbers, Google visits over time, pages needing attention, top ideas | Search Console, PostHog, OpenSEO |
| **Search** | Google visits, searches, page positions, **where people search from**, OpenSEO health check and keyword positions | Search Console, OpenSEO |
| **Visitors** | Visitors, where they came from, **where they are (postcode area + district)**, what they clicked, top pages | PostHog (website project only) |
| **What's working** | Every website page rated *Working / Keep an eye on / Needs attention*, with reasons and the last logged change | Search Console + OpenSEO + PostHog |
| **Blog** | Write an AI draft (optional fal.ai image), draft history, how existing posts perform, and **Writing rules**: the messaging framework, writing rules and each AI helper's instructions, edited in a word-processor view by anyone with Marketing access, with every saved version kept | AI writer, Search Console, dashboard database (`writing_rule_versions`; the files in `skills/` are the originals) |
| **Ideas** | Change log, ideas backlog and AI helpers | Dashboard database |

Missing sources say *Not tracked yet* / *Not connected yet*, never 0. Publishing to the website is switched off: drafts stay in the dashboard.

### Location, bots and privacy

- **Search location** is country only. Search Console has no city or postcode dimension and reports no individuals — so partner-coverage planning cannot come from Google data.
- **Visitor location** uses country, region and **postcode**, aggregated to UK postcode *areas* (N, NW, EC) with districts (NW6) as detail. This is what drives "where do we recruit partners" — e.g. a cluster in NW/E/EC means north and east London.
- Areas and districts are **estimates from the visitor's network address**, not from a form: VPNs, mobile carriers and offices create false clusters (this project's own data shows US hits in Ashburn and Boardman, both data-centre towns). The bot filter removes much of that noise, but treat single-visitor areas as noise.
- UK postcode parsing lives in `lib/postcodes.ts`; anything unrecognised counts as "Unknown area" rather than disappearing. A person who visits from two areas counts in both, so area totals can exceed total visitors.
- Coordinates (`$geoip_latitude`, `$geoip_longitude`) are never read; `tests/locations.test.ts` fails if that changes. Postcode is the finest detail the dashboard uses.
- **PostHog stores more at ingest** than the dashboard reads (including coordinates). The dashboard's own behaviour is what this repo controls; narrower storage or retention is a PostHog project setting.
- **Bots** are excluded from visitor counts via `BOT_FILTER_SQL`: `$virt_is_bot`, non-browser `$lib` values, and crawler/monitoring user agents. It is NULL-safe on purpose — a plain `NOT IN` would drop real visitors when a property is missing. Bot filtering matters most for postcode data, where a data-centre cluster would otherwise look like a real neighbourhood.
- Update the privacy notice to mention approximate location (country, region, postcode area) from IP, and settle the consent position. Postcode is more identifying than country, so this is now a required follow-up rather than optional.

- **OpenSEO**: set `OPENSEO_API_KEY` (an `oseo_` key from OpenSEO → Settings → API keys). Only free, read-only tools are called (`list_projects`, `get_audit_issues`, `get_rank_tracker`); audits and paid research are run in OpenSEO itself.
- **PostHog**: visitor pages stay hidden until `POSTHOG_PROJECT_ID` points at the website project and `POSTHOG_MARKETING_SITE_CONFIRMED=1`. Click data needs the website events in `blckbx-website/docs/analytics-events.md`.
- **fal.ai**: set `FAL_KEY` to enable the optional featured image on blog drafts.
- **Search Console scope**: the `sc-domain:` property covers every `blckbx.co.uk` subdomain. Headline totals include them; *What's working* rates only `WEBSITE_HOSTS`.

## Quick start (local)

This project uses **pnpm** (version pinned in `package.json`; run `corepack enable` once). Install scripts
are allowed only for the packages listed under `allowBuilds` in `pnpm-workspace.yaml`.

```bash
pnpm install
cp .env.example .env.local      # already created in this repo
docker compose up -d postgres   # Postgres for change log + backlog
pnpm db:push                 # create tables (POSTGRES_PORT=5433 if 5432 is taken)
pnpm dev                     # http://localhost:3000
```

`pnpm build && pnpm start` for the production build. `pnpm test` runs the unit tests (50 tests covering
channel rules, date windows, path joins, impact verdicts, and the mock data layer).

---

## Morning runbook (go live)

1. **PostHog** — in `.env.local` set:
   - `POSTHOG_PROJECT_ID` (Project Settings → Project ID)
   - `POSTHOG_PERSONAL_API_KEY` (Personal API key with **query read** access; keep it server-only)
   - confirm `POSTHOG_HOST` (EU cloud is `https://eu.posthog.com`)
2. **Search Console** — set `GSC_SERVICE_ACCOUNT_JSON` (raw service-account JSON or base64), and share the
   `blckbx.co.uk` GSC property with that service account's email (Settings → Users and permissions → Add user,
   **Restricted** is enough for read). `GSC_SITE_URL=sc-domain:blckbx.co.uk` covers the subdomains seen in
   the export (activitiesinlondon, blog, app, …).
3. **Unset mock mode**: mock flags are per source — `MOCK_POSTHOG=1` / `MOCK_GSC=1` mock one source
   (`MOCK_DATA=1` mocks both), so PostHog and Search Console can go live one at a time. The dashboard
   banner shows which source is mock vs live. Clear the flag(s) for whichever credentials are in place.
4. **Confirm these three values** (nobody knows them yet — set them to reality):
   - `CONVERSION_EVENT` — currently `signed_up`. The site has a `/payment-successful/` page, so this may be wrong.
   - `FUNNEL_PRICING_PATH` / `FUNNEL_SIGNUP_START_PATH` — currently `/pricing/` and `/signup/`.
   - `BRAND_TERMS` — currently `blckbx,blck bx,blkbx,blackbx,black bx,blk bx,blcbx` (the export shows many misspellings).

### Verification checklist (spec section 7)

- [ ] KPI cards match the same figures computed directly in PostHog for a test range (within 1%).
- [ ] Organic clicks match the GSC UI for the same range (GSC lags 2 days; the UI notes this).
- [ ] Switching 7 / 28 / 90 days updates every panel and every change percentage.
- [ ] Channel rules: see `tests/classify.test.ts` (one sample per channel, all passing).
- [ ] Clicking a channel filters the traffic chart and the blog table.
- [ ] Blog joins correct for ≥5 known posts; unmatched paths listed under the blog table (and in server logs).
- [ ] AI panel shows zero rows without errors when no AI traffic exists.
- [ ] If PostHog is unreachable the GSC panels still load, and the reverse (each panel fails in isolation).
- [ ] No API key in the browser network tab or the JS bundle (verified: only env var *names* appear, in UI text).

---

## What was built (and where)

| Spec | Where |
|---|---|
| 5.1 KPI row (visitors, signups, conversion, organic clicks + sparklines) | `app/page.tsx`, `components/KpiCard.tsx` |
| 5.2 Traffic chart (visitors + GSC clicks, ship markers, data-table fallback) | `components/TrafficChart.tsx` |
| 5.3 Search queries (branded toggle, striking distance, sortable) | `components/QueryTable.tsx` |
| 5.4 Channel mix (multiIf rules server-side, click-to-filter) | `lib/classify.ts`, `components/ChannelMix.tsx` |
| 5.5 Signup funnel (`funnel.config.ts` step paths, largest drop) | `components/Funnel.tsx` |
| 5.6 AI assistant referrals (per-assistant, landing pages, trend, floor-not-total note) | `components/AiReferrals.tsx` |
| 5.7 Blog analysis (sitemap + GSC + PostHog join, signups-from-readers, unmatched-path log) | `lib/blog.ts`, `components/BlogTable.tsx` |
| 11 SEO change log (DB table, write API, import, impact measurement, chart markers) | `lib/db/`, `lib/seoImpact.ts`, `app/changes/`, `app/api/seo-changes/` |
| 12 Opportunities backlog (rules engine, dedup, status flow, ICE, copy brief) | `lib/opportunities.ts`, `app/backlog/`, `app/api/opportunities/`, `app/api/cron/opportunities/` |
| 13 Skills tab | `app/skills/`, `lib/skillRunner.ts`, `lib/skillTools.ts`, `skills/` — **working**: Pi SDK runs with read-only tools, streaming, stop/steer, run history with continue |
| Auth (optional password) | `proxy.ts`, `app/login/` |
| Mock data (real GSC export) | `lib/mock/`, `lib/fixtures/gsc-export.json`, `scripts/build-gsc-fixture.mjs` |

Every API route accepts `?range=7|28|90` and returns current **and** previous period. GSC routes cache
1 h (`revalidate = 3600`), PostHog routes 5 min (`revalidate = 300`). Panels load independently and fail
independently, each with its own error + retry.

---

## Logging SEO changes (instruction for the coding agent)

> After shipping any change to titles, meta descriptions, headings, content, internal links, schema,
> redirects, canonicals, sitemap, CTAs, forms, layout, or page speed, POST one entry per page to
> `/api/seo-changes` with the before and after values, the hypothesis, and the commit SHA. For site-wide
> changes, use `page_path: "*"`.

```bash
curl -X POST https://<dashboard-host>/api/seo-changes \
  -H "Authorization: Bearer $SEO_LOG_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "shipped_at": "2026-10-25",
    "page_path": "/blog/some-post/",
    "change_type": "title",
    "summary": "Front-loaded the main keyword in the title",
    "before": "Old title",
    "after": "New title",
    "hypothesis": "If we X, then CTR will improve because Y",
    "target_metric": "ctr",
    "commit_sha": "abc123",
    "source": "coding_agent"
  }'
```

Bulk entries: send a JSON array. Backfill: POST `seo-changes.jsonl` content to `/api/seo-changes/import`
(same token) — duplicates by `commit_sha` + `page_path` + `change_type` are skipped. Logging with
`opportunity_id` moves that backlog item to **shipped** automatically.

## Nightly opportunities job

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://<dashboard-host>/api/cron/opportunities
```

Runs rules 1–6 (striking distance, low CTR, traffic-no-conversions, funnel leak, decaying posts, content
gap), stores the evidence behind each item, and never duplicates an item while an open one exists for the
same rule + page + query. Schedule it however you like (Coolify cron, crontab, GitHub Action).

### Seeded research items (CRO claim audit)

`seed/cro-audit-2026-10-24.json` holds six CRO hypotheses distilled from the BlckBx conversion case-study
claim audit (24 Oct 2026, in the website repo: `reports/cro/conversion-case-study-claim-audit-2026-10-24.md`).
Each item keeps the audit's evidence-quality verdict and guardrails (no borrowed logos, no artificial
urgency, no forecasted lifts) in its `evidence` JSON. Load them with:

```bash
pnpm seed:cro-audit          # POSTs to http://localhost:3000 by default
DASHBOARD_URL=https://host pnpm seed:cro-audit
```

---

## Deployment (Coolify + Cloudflare Zero Trust)

`Dockerfile` builds a standalone Next.js image; `docker-compose.yaml` runs app + Postgres. On Coolify:

1. Create a Postgres database (or keep the compose one) and set `DATABASE_URL`.
2. Set every env var from `.env.example` (this file is the contract).
3. Run `pnpm db:push` once against the production `DATABASE_URL` (or run the container with
   `pnpm exec drizzle-kit push` in a one-off shell).
4. Put Cloudflare Zero Trust in front of the domain. `DASHBOARD_PASSWORD` can stay empty then — the app's
   own password is optional defense-in-depth and tested both ways.
5. Schedule the nightly job (above). No Vercel anywhere.

---

## Marketing dashboard (redesign, phase 1)

The dashboard is now a standalone marketing workspace (design spec: dark sidebar, sand canvas). Menu:
Overview `/`, Website `/website`, Email `/email`, BlckBook `/blckbook`, Search & social `/search`,
Blog writer `/blog`, plus Notes & data limits `/notes`. Earlier pages keep their addresses. Website is a
tabbed section (`app/(website)/layout.tsx`): Summary `/website`, Visitors `/visitors`, What's working
`/working`, Google and page health `/snapshot` (the old home page), Changes and ideas `/ideas` (with
`/changes`, `/backlog`). `/skills` sits under Blog writer.

- **Built:** shell, design tokens (`app/globals.css` `@theme`), shared components (`components/marketing/`),
  Overview (sign-ups, trend, latest email, website, BlckBook), BlckBook page, Notes. The summary headline
  (`/api/marketing/summary`) is kept for the PDF report but not shown on the Overview. Website, Email and BlckBook pages are holding pages until phase 2; the PDF report
  button is marked "Soon".
- **Shared rules:** `lib/marketing/compare.ts` (counts in %, rates in percentage points, positions in places,
  "Up from 0", no-baseline wording), `lib/marketing/summary.ts` (the factual headline: mixed results never
  read as growth), `lib/marketing/period.ts` (UK dates; periods: since launch (default, running totals with no comparison, from
  `NEXT_PUBLIC_MARKETING_LAUNCH_DATE`), last week (Mon–Sun), last 30 days, this month so far, last month, and
  chosen dates (`period=custom&from=&to=`, compared with the same number of days before)). Tested in
  `tests/marketingLogic.test.ts`.
- **BlckBook page** (`components/marketing/blckbook/`): six headline figures (people and event counts kept
  apart), day-by-day chart, shopping interest (per person: of people who opened a gift, how many went to a
  shop), top five gifts with "View on BlckBook" links (names aren't public: the BlckBook API needs a signed-in
  account), shelves / personalities / categories, most active members as stable codes, and real problems
  (such as gift-list load failures) shown as "Worth checking".
- **Search & social** (`app/(search)/`, tabs): *Google search* (`/search`, `lib/marketing/search.ts`: visits,
  searches for BlckBx via an `includingRegex` brand filter, times shown, average position in places, day by day,
  search phrases, pages, countries; ends two days ago for Search Console's lag), *LinkedIn* (`/linkedin`), and
  *All Google data* (`/search/details`, the earlier page).
- **LinkedIn uploads:** staff upload the page's Content, Followers and Visitors `.xls` exports
  (`POST /api/marketing/linkedin/upload`; ≤3 files, ≤3 MB, Excel signature checked, columns found by header
  name, `lib/linkedin/parse.ts`). Read with SheetJS 0.20.3 from cdn.sheetjs.com (the npm 0.18.5 build has known
  CVEs). Stored per day in Postgres (`linkedin_*` tables); re-uploaded days are replaced, not added. Figures
  only compare when both periods are fully uploaded (`lib/linkedin/windows.ts`). The export has no follower
  total, so staff can type it in.
- **Blog writer** (`app/(blog)/`, tabs, no reporting period): *Write a draft* (`/blog`), *Find ideas*
  (`/blog/ideas`), *Drafts* (`/blog/drafts`, run history with plain statuses: Writing, Ready to review, Failed,
  Stopped, Interrupted), *How posts are doing* (`/blog/performance`), *All AI helpers* (`/skills`, the live run
  view with stop and follow-up instructions). Runs start through `/api/skills/runs` as before. "Send to the
  website for review" is shown as coming later: the Wagtail endpoints in
  `blckbx-website/docs/blog-creator-wagtail-handover-spec-2026-11-05.md` aren't built or approved yet.
- **PDF report** (Download report, on Overview, BlckBook and Search & social): a dialog picks sections, the
  chart's sign-up measure and optional staff notes for the selected period, then `POST /api/marketing/report`
  returns an A4 PDF (`lib/report/`: `data.ts` loads everything once through the same cached loaders as the
  pages; `document.tsx` lays it out with @react-pdf/renderer; Inter and Cormorant Garamond are embedded from
  `lib/report/fonts`, OFL). Page 1 is the summary, sign-ups and monthly chart; channels follow, each kept whole,
  then notes, limitations and generation time, with page numbers. Member rows and unsubscriber names are never
  included. File name `blckbx-marketing-2026-10.pdf` for a calendar month, exact dates otherwise. Note: a
  `lineHeight` on the page (or on the page-number text) makes react-pdf drop the page number.
- **Website** (`lib/marketing/website.ts`, Summary tab `/website`): PostHog project "Phoenix" (170327), hosts
  blckbx.co.uk + join.blckbx.co.uk (employer pages). Definitions checked against live data on 27 Nov 2026:
  members = any `…/payment-successful` page, enquiries = `…/thank-you`, joining page = `/join/` or any employer
  page, pay click = "Continue to checkout" / "Start my application" / "Pay now", FAQ opens = `.faq-toggle`
  clicked while closed, sources = the session's entry referrer (no person-level first touch in this project),
  time per visit = sessions that started on these hosts. New site live 16:00 on 27 Nov 2026 (`NEXT_PUBLIC_WEBSITE_LAUNCH_AT`): website figures start there, earlier periods are labelled as the old site, comparisons only between new-site periods, and `/api/marketing/website/eras` puts the old site's last 28 days next to the new site (with the launch-day baseline in `lib/marketing/baseline.ts`).
- **No fake zeros:** BlckBook figures start on its first recorded day (7 November 2026). Earlier periods and
  chart months show "no data", and a partly covered earlier window is not used for comparison.
- **Data:** pages read `/api/marketing/*` (also `summary` and `trend?metric=`), all via `lib/marketing/sources.ts`
  with a 5-minute cache. Same-origin calls use the dashboard's normal access; calls with a Tools token are
  checked against PocketBase.
- **Design review:** `MARKETING_DEMO=1 pnpm dev` serves example numbers (never in production). There is
  no on-page banner, so only use it locally.
  Review screenshots: `outputs/design-qa/overview-2026-11-25/`.

## Marketing API for blckbx-tools

The team uses the **Marketing** section of BlckBx Tools (`~/Developer/Tools/blckbx-tools`,
`client/src/features/marketing/`). Its pages call `/api/marketing/*` here. The Brevo and PostHog keys stay on
this server; the browser only sends the user's BlckBx Tools (PocketBase) sign-in token.

| Endpoint | What it returns |
|---|---|
| `GET /api/marketing/status` | Which sources are connected |
| `GET /api/marketing/signups?period=` | Website members and enquiries, new Brevo contacts by list, BlckBook sign-ups |
| `GET /api/marketing/website?period=` | Visitors, join page, clicked to pay, paid, time per visit, sources, top blog posts and FAQs |
| `GET /api/marketing/email?campaign=` | Recent sent Brevo campaigns and one full report (rates, top buttons by their text, by list) |
| `GET /api/marketing/email/unsubscribes?campaign=` | Who unsubscribed and which lists they left (Brevo export, takes a few seconds) |
| `GET /api/marketing/blckbook?period=` | BlckBook visitors, sign-ups, gifts opened, clicks to shops, saves, top gifts, shelves, members |

`period` is `30d` (default), `this_month` or `last_month`; each is compared with the matching earlier window.

**Where it lives.** The dashboard is served inside BlckBx Tools at `tools.blckbx.co.uk/marketing`.
It is built with `basePath: '/marketing'` (`lib/basePath.ts`), so all paths in this README sit under
`/marketing` (e.g. `/marketing/api/health`). `<Link>`, router calls and `redirect()` add it automatically;
`fetch`, `EventSource` and plain `<img>`/`<a>` paths must use `withBase()`. The code lives in the
blckbx-tools repo under `marketing/` and runs as its own Coolify app on the `/marketing` path.

**Access.** When `TOOLS_POCKETBASE_URL` is set, `proxy.ts` requires a Tools sign-in on every page and API.
Tools keeps its PocketBase sign-in in the browser, so `/signin` sends that token once to `/api/session`;
the proxy asks PocketBase (`auth-refresh`) whether it is valid and the user's `allowed_tools` contains
`marketing` or `all`, then sets a signed `mk_session` cookie for 8 hours (`MARKETING_SESSION_SECRET`).
Not signed in to Tools: off to the Tools login, which returns to the same page. API calls may also send
the Tools token as a Bearer header. `/api/seo-changes` and `/api/cron/*` keep their own tokens.
`MARKETING_AUTH_DISABLED=1` skips the check for local development and is ignored in production.
Locally, run Tools (`npm run dev` in the repo root, which forwards `/marketing` to port 3100) and this
app (`pnpm dev -p 3100` in `marketing/`), then open Tools and its Marketing tile.

**Database changes.** Change `lib/db/schema.ts`, run `pnpm db:generate` and commit the new file in
`drizzle/`. Production applies it on start-up (`instrumentation.ts`); locally `pnpm db:push` still works.

**Sign-ups on the website** use pages the site already has, so no new tracking is needed:
`/join/` → "Continue to checkout" (Stripe) → `/payment-successful/` (new member); `/thank-you/` (enquiry).
Override with `WEBSITE_*` settings if those change. New BlckBook sign-ups are `verification_succeeded`
excluding `source = existing_verification` (a returning member signing in again).

### Going live on Coolify

The Tools app itself is unchanged. Add a second application next to it:

1. **New resource → Application** from the same GitHub repo (`blckbx-tools`), branch `main`.
   - Build pack **Dockerfile**, **Base directory** `/marketing`, port **3000**.
   - **Domain** `https://tools.blckbx.co.uk/marketing`.
   - Advanced → Proxy: turn **Strip Prefixes off** (the app expects `/marketing` in the path).
   - Health check path `/marketing/api/health`.
   - Watch paths `marketing/**`, so Tools-only commits don't rebuild it (and set the Tools app's
     watch paths to exclude `marketing/**` if you want the reverse).
2. **New resource → PostgreSQL** (16) in the same project; copy its internal URL into `DATABASE_URL`.
   Tables are created on the first start.
3. **Environment variables:** `DATABASE_URL`, `TOOLS_POCKETBASE_URL=https://pocketbase.blckbx.co.uk`,
   `MARKETING_SESSION_SECRET` (any long random string), `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID=170327`,
   `POSTHOG_MARKETING_SITE_CONFIRMED=1`, `BLCKBOOK_POSTHOG_API_KEY`, `GSC_SERVICE_ACCOUNT_JSON`, `BREVO_API_KEY`,
   `OPENSEO_API_KEY`, `OPENSEO_PROJECT_ID`, `FAL_KEY`, `UNSPLASH_ACCESS_KEY` (its own production key),
   `SEO_LOG_TOKEN`, `CRON_SECRET`. Leave out anything you don't set: an empty value replaces a default.
4. **Storage:** a volume at `/app/.skill-sessions` (saved blog-writer runs) and the blog writer's AI login
   at `/root/.pi/agent/auth.json` (see "Skills tab" below).
5. Brevo may refuse an unknown server IP: approve it in Brevo → Security → Authorised IPs.
6. In PocketBase, give the right people `marketing` in `allowed_tools` (already an option in Tools).

---

## Skills tab (Pi SDK)

Skills run as in-process Pi agent sessions (`@earendil-works/pi-coding-agent`, pinned) with **only** the
dashboard's data tools active: `gsc_queries`, `gsc_pages`, `posthog_hogql` (allowlisted saved queries),
`blog_performance`, `funnel`, `seo_changes`, `opportunities_list`, and `create_opportunity` as the single
write. Built-in `bash`/`write`/`edit`/`read` can never run — the allowlist names custom tools explicitly
(Pi keeps unlisted custom tools inactive), enforced again with `excludeTools` and covered by
`tests/skillTools.test.ts`.

- **Skill bodies** live in `skills/<id>/SKILL.md`; `skills.config.ts` controls which appear in the UI and
  their run forms. `blog-ideas` (topic discovery from GSC demand) and `question-research` (evidence-labelled
  dossier) are included.
- **Model:** skill runs use exactly one model — `openrouter/anthropic/claude-sonnet-5.5` (set in
  `skills.config.ts`, $2/$10 per million tokens). No fallbacks: if its credentials are missing the run fails
  clearly. Credentials come from the `OPENROUTER_API_KEY` environment variable (set on the Coolify app).
  Thinking level is `low` (`SKILL_THINKING` in `lib/skillRunner.ts`).
- **Runs:** stream via SSE, stop mid-run, steer with follow-ups, export markdown. Past runs reopen their
  saved pi session (`.skill-sessions/`) and continue. Limits: 2 concurrent / 10 per day per user, 15-min
  timeout, tokens + cost logged per run.
- **Known limitation:** runs are in-process — a server restart mid-run marks it `interrupted` (reconciled
  automatically); the saved session can be continued after restart. True resume-through-restart needs
  Pi Durable, which targets Vercel; on Coolify the pragmatic path is "interrupted + continue".

## Known gaps / decisions to make

0. **The marketing site is not instrumented in PostHog yet.** Project 117202 receives events from
   `client.blckbx.co.uk` and the mobile app (Application Opened etc.), plus a little localhost dev traffic —
   not from `blckbx.co.uk`. Until the posthog-js snippet ships on the marketing site, the PostHog half of the
dashboard shows real-but-product data (e.g. 23 web visitors/28d) and no conversions. Also no signup event
   exists yet: `CONVERSION_EVENT=signed_up` matches nothing. Next step: add the snippet + fire `signed_up`
on join completion (or name the real event and update `.env.local`).

1. ~~**Skills tab (spec §13) is not wired.**~~ **Done** — Pi SDK wired per the section above. Remaining
   spec items: monthly cost total on the Skills page, and `web_search` as a tool (no search API on the
   server yet; skills are written to work without it).
2. **Funnel + conversion event are placeholders** (see morning runbook) — change the env values, no code.
3. **Opportunity rule 7 (mobile gap)** needs device-level conversion per page and isn't generated yet
   (rules 1–6 are). The content-gap rule approximates "no page ranks above 20" from query position alone;
   a proper query×page crosstab would improve it.
4. **Query table has no per-row "last change" column** (spec §11.4) — queries aren't pages, so it needs the
   GSC query×page crosstab to map them. The blog table has the column.
5. **Change impact for `conversion_rate`** compares PostHog reader→signup before/after; time-on-page uses
   `$pageleave` when present and shows "n/a" otherwise (never estimated). Spec 5.7 rule.
6. **`blckbx.co.uk/sitemap.xml` currently 404s in production** (the Wagtail view may not be deployed yet).
   The blog panel falls back to GSC-known pages when the sitemap can't be read; point `SITEMAP_URLS` at a
   working sitemap when it ships. `blog.blckbx.co.uk` is a 2023 HubSpot blog with 2 posts and is included
   via `BLOG_HOSTS`.
7. **Titles in the blog table come from URL slugs** (title-case). If real titles matter, the post list can
   read `<title>` from each page or a CMS field.

## AI assistant tracking (spec §10)

The referral panel measures the visible slice only: visits where the assistant sent a referrer. Many
AI-driven visits arrive as Direct, so treat the panel as a floor, not a total. Brand-mention tracking in
assistant answers (a fixed list of buying-intent prompts run on a schedule) is deliberately not built yet.
