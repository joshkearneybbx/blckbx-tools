import {
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const changeTypeEnum = pgEnum('change_type', [
  'title',
  'meta_description',
  'headings',
  'content',
  'internal_links',
  'schema_markup',
  'images_alt',
  'page_speed',
  'canonical',
  'redirect',
  'sitemap',
  'cta',
  'layout',
  'form',
  'other',
]);

export const targetMetricEnum = pgEnum('target_metric', [
  'clicks',
  'ctr',
  'position',
  'conversion_rate',
  'other',
]);

export const changeSourceEnum = pgEnum('change_source', ['coding_agent', 'manual']);

export const seoChanges = pgTable('seo_changes', {
  id: uuid('id').defaultRandom().primaryKey(),
  shippedAt: timestamp('shipped_at', { withTimezone: true }).notNull(),
  pagePath: text('page_path').notNull(), // normalised path, or '*' for site-wide
  changeType: changeTypeEnum('change_type').notNull(),
  summary: text('summary').notNull(),
  before: text('before'),
  after: text('after'),
  hypothesis: text('hypothesis'),
  targetMetric: targetMetricEnum('target_metric').notNull(),
  commitSha: text('commit_sha'),
  prUrl: text('pr_url'),
  source: changeSourceEnum('source').notNull().default('coding_agent'),
  opportunityId: uuid('opportunity_id'),
});

export const opportunityCategoryEnum = pgEnum('opportunity_category', [
  'seo',
  'cro',
  'content',
  'technical',
]);

export const opportunitySourceEnum = pgEnum('opportunity_source', ['rule', 'skill', 'manual']);

export const opportunityStatusEnum = pgEnum('opportunity_status', [
  'idea',
  'planned',
  'in_progress',
  'shipped',
  'measured',
  'rejected',
]);

export const opportunities = pgTable('opportunities', {
  id: uuid('id').defaultRandom().primaryKey(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  pagePath: text('page_path'),
  category: opportunityCategoryEnum('category').notNull(),
  title: text('title').notNull(),
  hypothesis: text('hypothesis').notNull(),
  evidence: jsonb('evidence').notNull(),
  source: opportunitySourceEnum('source').notNull(),
  impact: integer('impact').notNull(),
  confidence: integer('confidence').notNull(),
  ease: integer('ease').notNull(),
  score: integer('score').notNull(),
  status: opportunityStatusEnum('status').notNull().default('idea'),
  statusReason: text('status_reason'),
  seoChangeIds: uuid('seo_change_ids').array().notNull().default([]),
});

/**
 * Saved versions of the AI writer's documents (Blog writer → Writing rules). Append-only: the newest
 * row for a document is what runs use; no rows means the original file in skills/.
 */
export const writingRuleVersions = pgTable(
  'writing_rule_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    docId: text('doc_id').notNull(),
    body: text('body').notNull(),
    note: text('note'),
    savedBy: text('saved_by').notNull(),
    savedAt: timestamp('saved_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('writing_rule_versions_doc_idx').on(t.docId, t.savedAt.desc())]
);

export type WritingRuleVersion = typeof writingRuleVersions.$inferSelect;

export type SeoChange = typeof seoChanges.$inferSelect;
export type NewSeoChange = typeof seoChanges.$inferInsert;
export type Opportunity = typeof opportunities.$inferSelect;
export type NewOpportunity = typeof opportunities.$inferInsert;

export const skillRunStatusEnum = pgEnum('skill_run_status', [
  'running',
  'completed',
  'failed',
  'stopped',
  'interrupted',
]);

/** Spec 13.3: every skill run saved with who ran it, inputs, output, costs. */
export const skillRuns = pgTable('skill_runs', {
  id: uuid('id').defaultRandom().primaryKey(),
  skillId: text('skill_id').notNull(),
  requestedBy: text('requested_by').notNull().default('anonymous'),
  inputs: jsonb('inputs').notNull(),
  status: skillRunStatusEnum('status').notNull().default('running'),
  error: text('error'),
  transcript: jsonb('transcript').notNull().default([]), // RunEvent[]
  output: text('output'), // final assistant markdown
  stats: jsonb('stats'), // tokens + cost
  sessionPath: text('session_path'), // pi session file, for reopen/continue
  /** A real cover photo chosen for this draft (Unsplash), used instead of any AI photo. */
  cover: jsonb('cover'),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
});

export type SkillRun = typeof skillRuns.$inferSelect;
export type NewSkillRun = typeof skillRuns.$inferInsert;

// ---------------------------------------------------------------- LinkedIn
// Staff upload LinkedIn's page exports (content, followers, visitors). Each
// file fills its own columns per day; uploading overlapping days replaces them.

export const linkedinFileKindEnum = pgEnum('linkedin_file_kind', ['content', 'followers', 'visitors']);

export const linkedinUploads = pgTable('linkedin_uploads', {
  id: uuid('id').defaultRandom().primaryKey(),
  uploadedAt: timestamp('uploaded_at', { withTimezone: true }).notNull().defaultNow(),
  kind: linkedinFileKindEnum('kind').notNull(),
  fileName: text('file_name').notNull(),
  coverageStart: date('coverage_start', { mode: 'string' }).notNull(),
  coverageEnd: date('coverage_end', { mode: 'string' }).notNull(),
  daysImported: integer('days_imported').notNull(),
  daysReplaced: integer('days_replaced').notNull(),
  postsImported: integer('posts_imported').notNull().default(0),
});

export const linkedinDaily = pgTable('linkedin_daily', {
  /** UTC day, as LinkedIn reports it. */
  day: date('day', { mode: 'string' }).primaryKey(),
  // content file
  impressions: integer('impressions'),
  uniqueImpressions: integer('unique_impressions'),
  clicks: integer('clicks'),
  reactions: integer('reactions'),
  comments: integer('comments'),
  reposts: integer('reposts'),
  contentUploadId: uuid('content_upload_id'),
  // followers file
  newFollowers: integer('new_followers'),
  followersUploadId: uuid('followers_upload_id'),
  // visitors file
  pageViews: integer('page_views'),
  uniqueVisitors: integer('unique_visitors'),
  visitorsUploadId: uuid('visitors_upload_id'),
});

export const linkedinPosts = pgTable('linkedin_posts', {
  link: text('link').primaryKey(),
  title: text('title').notNull(),
  postedBy: text('posted_by'),
  createdDay: date('created_day', { mode: 'string' }).notNull(),
  contentType: text('content_type'),
  impressions: integer('impressions'),
  views: integer('views'),
  clicks: integer('clicks'),
  likes: integer('likes'),
  comments: integer('comments'),
  reposts: integer('reposts'),
  follows: integer('follows'),
  /** Post figures are lifetime totals as of this export. */
  asOf: date('as_of', { mode: 'string' }).notNull(),
  uploadId: uuid('upload_id'),
});

/** Latest follower/visitor breakdown (location, industry, …); replaced on each upload of that file. */
export const linkedinAudience = pgTable('linkedin_audience', {
  id: uuid('id').defaultRandom().primaryKey(),
  kind: linkedinFileKindEnum('kind').notNull(),
  dimension: text('dimension').notNull(),
  name: text('name').notNull(),
  value: integer('value').notNull(),
  uploadId: uuid('upload_id').notNull(),
});

/** Total followers as shown on the LinkedIn page, typed in by staff (the export doesn't include it). */
export const linkedinFollowerTotals = pgTable('linkedin_follower_totals', {
  day: date('day', { mode: 'string' }).primaryKey(),
  total: integer('total').notNull(),
  enteredAt: timestamp('entered_at', { withTimezone: true }).notNull().defaultNow(),
});
