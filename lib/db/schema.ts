import {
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
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
});

export type SkillRun = typeof skillRuns.$inferSelect;
export type NewSkillRun = typeof skillRuns.$inferInsert;
