import 'server-only';
import { BLOG_IMAGE_COST, BLOG_IMAGE_MODEL } from './blog/images';
import { Type, type Static, type TSchema } from 'typebox';
import type { ToolDefinition } from '@earendil-works/pi-coding-agent';
import { getGscPages, getGscQueries } from './gsc';
import { getAiReferrals, getChannels, getFunnel, getPosthogKpis } from './posthog';
import { getBlogAnalytics } from './blog';
import { getDb } from './db/client';
import { opportunities, seoChanges, type NewOpportunity } from './db/schema';
import { desc } from 'drizzle-orm';
import { iceScore } from './opportunity.config';
import { isBrandedQuery } from './classify';
import { getEnv } from './env';

/**
 * Dashboard skills get read-only access to dashboard data, plus the explicit
 * opportunity and opt-in paid image tools. Built-in filesystem and shell tools
 * (bash, write, edit, read, …) are never enabled.
 */

interface ToolResult {
  content: { type: 'text'; text: string }[];
  details?: Record<string, unknown>;
}

function tool<T extends TSchema>(def: {
  name: string;
  label: string;
  description: string;
  parameters: T;
  execute: (toolCallId: string, params: Static<T>) => Promise<ToolResult>;
}): ToolDefinition<T> {
  return {
    name: def.name,
    label: def.label,
    description: def.description,
    parameters: def.parameters,
    execute: def.execute as ToolDefinition<T>['execute'],
  };
}

const text = (t: string): ToolResult => ({ content: [{ type: 'text', text: t }] });

const RangeParam = Type.Union([Type.Literal(7), Type.Literal(28), Type.Literal(90)], {
  description: 'Look-back window in days',
});
const num = (n: number | null | undefined, digits = 0) =>
  n == null ? 'n/a' : Number(n).toLocaleString('en-GB', { maximumFractionDigits: digits });

/**
 * Wraps the writer's scene in the photo brief from the 3 November 2026 cover review, so covers look like real
 * photographs: no made-up lettering on paperwork, believable hands, ordinary settings, nothing staged.
 */
export function blogPhotoPrompt(scene: string): string {
  return [
    `Candid reportage photograph taken in the United Kingdom: ${scene.trim().replace(/\.$/, '')}.`,
    'The person is a busy working professional in their thirties or forties, in ordinary smart work clothes, caught mid-action doing something specific, not posing and not gazing wistfully into the distance; the mood is thoughtful and real, not distressed.',
    'Unmistakably British: a London street or another UK city, with Georgian or Victorian brick and stone buildings, narrow pavements, UK street furniture and, in the far background only, a red bus or black cab if it fits. Nothing American: no yellow taxis, wide avenues or skyscraper canyons.',
    'Shot quickly on a 35mm camera at eye level by a photographer who was simply there: the subject stands in the left or right third of the frame, not the centre, at about half the frame height; slightly imperfect, tilted-a-touch framing; passers-by and objects partly cut off by the edges; no symmetrical vanishing-point street behind them.',
    'Overcast, flat grey British daylight, soft and shadowless, the subject lit exactly like everything around them with no rim light or glow on the face. Aperture around f/8, so the background is in reasonable focus and recognisable; no heavy background blur, no glowing bokeh, fairy-light orbs or lens flare.',
    'Natural, slightly muted colour with no cinematic grade, no teal and orange, no glow, no HDR. An ordinary-looking person, not a model: little or no make-up, everyday hair, real skin texture, creased clothes. It should look like a newspaper photo, not a stock image or an advert.',
    'Avoid shop windows and reflective glass; plain building fronts without shop signs.',
    'Not a domestic chores or homemaker scene: no aprons, cleaning, laundry or cosy kitchen tea moments.',
    'People look like real people, not models, and are not looking at the camera. Anyone shown has two arms and two believable hands with normal fingers; keep hands relaxed and not the focus.',
    'Any notebook or paper is completely blank. Laptops and phones may appear but their screens face away or are dark. No paperwork, mail, receipts, calendars, documents, labels, writing, numbers, logos, signs or text anywhere in the image.',
    'Landscape composition with comfortable space around the subject.',
  ].join(' ');
}

export { BLOG_IMAGE_COST, BLOG_IMAGE_MODEL };

export function buildSkillTools(allowFalImageGeneration = false): ToolDefinition<TSchema>[] {
  const env = getEnv();

  return [
    tool({
      name: 'gsc_queries',
      label: 'GSC queries',
      description:
        'Top Google search queries for a date range with clicks, impressions, CTR, position and change vs the previous period. Use this for real search demand evidence.',
      parameters: Type.Object({
        range: RangeParam,
        filter: Type.Optional(
          Type.Union([Type.Literal('all'), Type.Literal('branded'), Type.Literal('non-branded')], {
            description: 'Branded = query contains a BlckBx brand term',
          })
        ),
        limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 50, default: 25 })),
      }),
      execute: async (_id, p) => {
        const { rows } = await getGscQueries(p.range ?? 28);
        const limit = Math.min(p.limit ?? 25, 50);
        const filtered = rows
          .filter((r) =>
            p.filter === 'branded'
              ? isBrandedQuery(r.query, env.brandTerms)
              : p.filter === 'non-branded'
                ? !isBrandedQuery(r.query, env.brandTerms)
                : true
          )
          .slice(0, limit);
        const lines = filtered.map(
          (r) =>
            `| ${r.query} | ${r.clicks} | ${r.impressions} | ${(r.ctr * 100).toFixed(1)}% | ${r.position.toFixed(1)} | ${r.clicks - r.prevClicks > 0 ? '+' : ''}${r.clicks - r.prevClicks} |`
        );
        return text(
          `Top queries (${p.range ?? 28}d, ${p.filter ?? 'all'}; GSC lags 2 days):\n| query | clicks | impressions | CTR | position | Δclicks |\n|---|---|---|---|---|---|\n${lines.join('\n')}`
        );
      },
    }),

    tool({
      name: 'gsc_pages',
      label: 'GSC pages',
      description:
        'Per-page Google search metrics (clicks, impressions, CTR, position) for a date range, with change vs the previous period.',
      parameters: Type.Object({
        range: RangeParam,
        page_contains: Type.Optional(Type.String({ description: 'Only pages whose URL contains this' })),
        limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 50, default: 25 })),
      }),
      execute: async (_id, p) => {
        const { rows } = await getGscPages(p.range ?? 28, { pageContains: p.page_contains });
        const lines = rows
          .slice(0, Math.min(p.limit ?? 25, 50))
          .map(
            (r) =>
              `| ${r.page} | ${r.clicks} | ${r.impressions} | ${(r.ctr * 100).toFixed(1)}% | ${r.position.toFixed(1)} | ${r.clicks - r.prevClicks > 0 ? '+' : ''}${r.clicks - r.prevClicks} |`
          );
        return text(
          `Pages (${p.range ?? 28}d${p.page_contains ? `, containing "${p.page_contains}"` : ''}):\n| page | clicks | impressions | CTR | position | Δclicks |\n|---|---|---|---|---|---|\n${lines.join('\n')}`
        );
      },
    }),

    tool({
      name: 'posthog_hogql',
      label: 'PostHog metrics',
      description:
        'Runs an allowlisted saved PostHog query (no free-form SQL): website KPIs, channel mix, or AI-assistant referrals.',
      parameters: Type.Object({
        saved_query: Type.Union([
          Type.Literal('kpis'),
          Type.Literal('channels'),
          Type.Literal('ai_referrals'),
        ]),
        range: RangeParam,
      }),
      execute: async (_id, p) => {
        const range = p.range ?? 28;
        if (p.saved_query === 'kpis') {
          const k = await getPosthogKpis(range);
          return text(
            `Website KPIs (${range}d): visitors ${k.current.visitors} (prev ${k.previous.visitors}), signups ${k.current.signups} (prev ${k.previous.signups}), conversion ${(k.current.conversion * 100).toFixed(2)}%.`
          );
        }
        if (p.saved_query === 'channels') {
          const { rows } = await getChannels(range);
          return text(
            `Attributed pageview events by channel (${range}d): ${rows.map((r) => `${r.channel} ${r.pageviews} (prev ${r.previousPageviews})`).join('; ')}`
          );
        }
        const ai = await getAiReferrals(range);
        return text(
          `AI assistant referrals (${range}d): visitors ${ai.current.visitors}, signups ${ai.current.signups}. By assistant: ${ai.current.byAssistant.map((a) => `${a.assistant} ${a.visitors}`).join('; ') || 'none'}. Floor, not total.`
        );
      },
    }),

    tool({
      name: 'blog_performance',
      label: 'Blog performance',
      description:
        'Joined per-post blog table: organic clicks, impressions, CTR, position, pageviews, readers, reader-to-signup rate, plus summary cards.',
      parameters: Type.Object({ range: RangeParam }),
      execute: async (_id, p) => {
        const r = await getBlogAnalytics(p.range ?? 28);
        const lines = r.rows.slice(0, 30).map(
          (row) =>
            `| ${row.title} | ${row.path} | ${num(row.organicClicks)} | ${num(row.impressions)} | ${row.position != null ? row.position.toFixed(1) : 'n/a'} | ${num(row.readers)} | ${row.readerToSignupRate != null ? (row.readerToSignupRate * 100).toFixed(1) + '%' : 'n/a'} |`
        );
        return text(
          `Blog posts (${p.range ?? 28}d). Blog share of organic clicks: ${r.summary.blogShareOfOrganicClicks != null ? (r.summary.blogShareOfOrganicClicks * 100).toFixed(1) + '%' : 'n/a'}; signups from readers ${r.summary.signupsFromBlogReaders}; ${r.unmatched.length} paths missing from at least one source.\n| title | path | clicks | impressions | position | readers | reader→signup |\n|---|---|---|---|---|---|---|\n${lines.join('\n')}`
        );
      },
    }),

    tool({
      name: 'funnel',
      label: 'Signup funnel',
      description: 'Current signup funnel step counts and the largest drop, vs the previous period.',
      parameters: Type.Object({ range: RangeParam }),
      execute: async (_id, p) => {
        const f = await getFunnel(p.range ?? 28);
        return text(
          `Funnel (${p.range ?? 28}d): ${f.current.steps.map((s) => `${s.step} ${s.count}`).join(' → ')}. Largest drop: ${f.current.largestDrop ? `${f.current.largestDrop.from} → ${f.current.largestDrop.to} (${f.current.largestDrop.dropPoints.toFixed(0)} pts)` : 'none'}. Previous-period drop: ${f.previous.largestDrop ? f.previous.largestDrop.dropPoints.toFixed(0) + ' pts' : 'n/a'}.`
        );
      },
    }),

    tool({
      name: 'seo_changes',
      label: 'SEO change log',
      description: 'Recent logged SEO/CRO changes and their measured results.',
      parameters: Type.Object({ limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 20, default: 10 })) }),
      execute: async (_id, p) => {
        const db = getDb();
        if (!db) return text('No database configured; change log is empty.');
        const rows = await db.select().from(seoChanges).orderBy(desc(seoChanges.shippedAt)).limit(Math.min(p.limit ?? 10, 20));
        if (rows.length === 0) return text('No changes logged yet.');
        return text(
          `Recent changes:\n${rows.map((c) => `- ${c.shippedAt.toISOString().slice(0, 10)} [${c.changeType}] ${c.pagePath}: ${c.summary} (target ${c.targetMetric})`).join('\n')}`
        );
      },
    }),

    tool({
      name: 'opportunities_list',
      label: 'Opportunities backlog',
      description: 'Current SEO/CRO opportunity backlog with hypotheses, evidence and ICE scores.',
      parameters: Type.Object({ status: Type.Optional(Type.Union([Type.Literal('open'), Type.Literal('all')])) }),
      execute: async (_id, p) => {
        const db = getDb();
        if (!db) return text('No database configured; backlog is empty.');
        const rows = await db.select().from(opportunities).orderBy(desc(opportunities.score)).limit(30);
        const filtered = (p.status ?? 'open') === 'open' ? rows.filter((o) => ['idea', 'planned', 'in_progress'].includes(o.status)) : rows;
        if (filtered.length === 0) return text('Backlog is empty.');
        return text(
          `Backlog:\n${filtered.map((o) => `- [${o.status}, score ${o.score}] ${o.title} — ${o.hypothesis}`).join('\n')}`
        );
      },
    }),

    tool({
      name: 'generate_blog_image',
      label: 'Generate cover photo',
      description:
        'Generates one paid, photo-realistic landscape cover photo with fal.ai Nano Banana 2.1 (about $0.06). Use only when the run input says generate_image: yes, once per run. Show a busy working professional, not a domestic scene. Never retry automatically.',
      parameters: Type.Object({
        prompt: Type.String({
          minLength: 10,
          maxLength: 1000,
          description:
            'The scene only, as a photographer would brief it. Readers are busy professionals (lawyers, consultants, people in finance), often parents, juggling demanding work with life admin. Show one such person, man or woman, in work clothes, in a working-life setting: between meetings, on a train or platform, walking through the city with a phone, at an office desk late in the day, in a hotel lobby, or at home in the evening still in work clothes with a laptop. Mood: busy and thoughtful, not despairing. Give the person something specific to do that links to the article (for Christmas planning, carrying gift bags back to the office at lunchtime; for school holidays, on a call on the platform with a school backpack over their arm), never just standing and gazing. Set it in the UK. Not domestic chores or a homemaker scene. No text, paperwork, visible screens, signs, logos or brand names.',
        }),
        alt_text: Type.String({ minLength: 5, maxLength: 240, description: 'Plain description of the photo for screen readers.' }),
      }),
      execute: async (_id, p) => {
        if (!allowFalImageGeneration) return text('Image generation is disabled for this run. Start a run with the paid image option enabled first.');
        const key = process.env.FAL_KEY;
        if (!key) return text('Fal image generation is not configured. Set the server-side FAL_KEY environment variable.');
        const response = await fetch(`https://fal.run/${BLOG_IMAGE_MODEL}`, {
          method: 'POST',
          headers: { Authorization: `Key ${key}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: blogPhotoPrompt(p.prompt),
            num_images: 1,
            aspect_ratio: '16:9',
            resolution: '2K',
            output_format: 'jpeg',
            limit_generations: true,
            enable_web_search: false,
            thinking_level: 'medium',
          }),
          signal: AbortSignal.timeout(180_000),
        });
        const result = (await response.json().catch(() => ({}))) as {
          images?: { url?: string }[];
          detail?: string;
          message?: string;
        };
        if (!response.ok) return text(`Fal image generation failed (HTTP ${response.status}): ${(result.detail ?? result.message ?? 'request rejected').slice(0, 300)}`);
        const url = result.images?.[0]?.url;
        if (!url || !url.startsWith('https://')) return text('Fal returned no usable image URL. No automatic retry was made.');
        return text(`![${p.alt_text}](${url})\n\nCover photo made with fal.ai Nano Banana 2.1 (about $0.06). Check faces, hands and any lettering before using it.`);
      },
    }),

    tool({
      name: 'create_opportunity',
      label: 'Create opportunity',
      description:
        'Adds one item to the opportunities backlog (source: skill). Use only with evidence from the other tools; never invent numbers.',
      parameters: Type.Object({
        title: Type.String(),
        hypothesis: Type.String({ description: 'If we X, then Y will improve because Z' }),
        category: Type.Union([
          Type.Literal('seo'),
          Type.Literal('cro'),
          Type.Literal('content'),
          Type.Literal('technical'),
        ]),
        page_path: Type.Optional(Type.String()),
        evidence: Type.String({ description: 'The numbers that triggered this, from tool outputs' }),
        impact: Type.Integer({ minimum: 1, maximum: 5 }),
        confidence: Type.Integer({ minimum: 1, maximum: 5 }),
        ease: Type.Integer({ minimum: 1, maximum: 5 }),
      }),
      execute: async (_id, p) => {
        const db = getDb();
        if (!db) return text('No database configured — cannot create opportunities.');
        const row: NewOpportunity = {
          pagePath: p.page_path ?? null,
          category: p.category,
          title: p.title,
          hypothesis: p.hypothesis,
          evidence: { rule: 'skill', details: p.evidence },
          source: 'skill',
          impact: p.impact,
          confidence: p.confidence,
          ease: p.ease,
          score: iceScore(p.impact, p.confidence, p.ease),
          status: 'idea',
        };
        const [inserted] = await db.insert(opportunities).values(row).returning();
        return text(`Created opportunity ${inserted.id} (score ${inserted.score}, source skill, status idea): ${p.title}`);
      },
    }),
  ];
}

/** Names of tools a dashboard skill may call — used for allowlisting. */
export const SKILL_TOOL_NAMES = [
  'gsc_queries',
  'gsc_pages',
  'posthog_hogql',
  'blog_performance',
  'funnel',
  'seo_changes',
  'opportunities_list',
  'create_opportunity',
  'generate_blog_image',
] as const;
