import { z } from 'zod';

export const changeEntrySchema = z.object({
  shipped_at: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)),
  page_path: z.string().min(1),
  change_type: z.enum([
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
  ]),
  summary: z.string().min(1),
  before: z.string().nullable().optional(),
  after: z.string().nullable().optional(),
  hypothesis: z.string().nullable().optional(),
  target_metric: z.enum(['clicks', 'ctr', 'position', 'conversion_rate', 'other']),
  commit_sha: z.string().nullable().optional(),
  pr_url: z.string().nullable().optional(),
  source: z.enum(['coding_agent', 'manual']).default('coding_agent'),
  opportunity_id: z.string().uuid().nullable().optional(),
});

export type ChangeEntry = z.infer<typeof changeEntrySchema>;

export const opportunityInputSchema = z.object({
  page_path: z.string().nullable().optional(),
  category: z.enum(['seo', 'cro', 'content', 'technical']),
  title: z.string().min(1),
  hypothesis: z.string().min(1),
  evidence: z.record(z.string(), z.unknown()).default({}),
  source: z.enum(['rule', 'skill', 'manual']).default('manual'),
  impact: z.number().int().min(1).max(5),
  confidence: z.number().int().min(1).max(5),
  ease: z.number().int().min(1).max(5),
  status: z
    .enum(['idea', 'planned', 'in_progress', 'shipped', 'measured', 'rejected'])
    .default('idea'),
});

export const opportunityPatchSchema = z.object({
  status: z.enum(['idea', 'planned', 'in_progress', 'shipped', 'measured', 'rejected']).optional(),
  status_reason: z.string().nullable().optional(),
  impact: z.number().int().min(1).max(5).optional(),
  confidence: z.number().int().min(1).max(5).optional(),
  ease: z.number().int().min(1).max(5).optional(),
});
