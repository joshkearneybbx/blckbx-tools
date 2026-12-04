/**
 * Skills that appear on the Skills tab. Each runs as an in-process Pi agent
 * (SDK) with the dashboard's read-only tools plus create_opportunity —
 * never bash/write/edit. Skill bodies live in skills/<id>/SKILL.md.
 */
export interface SkillInput {
  name: string;
  label: string;
  type: 'text' | 'number' | 'select';
  required?: boolean;
  default?: string | number;
  options?: string[];
}

export interface SkillConfig {
  id: string;
  name: string;
  description: string;
  inputs: SkillInput[];
  tools: string[];
}

export const skills: SkillConfig[] = [
  {
    id: 'blog-draft',
    name: 'Write a blog draft',
    description: 'Writes one complete blog post on your topic, in the website’s style. Nothing is published.',
    inputs: [
      { name: 'topic', label: 'What should the post be about?', type: 'text', required: true },
      { name: 'audience', label: 'Who is it for, or any angle? (optional)', type: 'text' },
      {
        name: 'generate_image',
        label: 'Also create a cover photo? (costs about 6 US cents)',
        type: 'select',
        default: 'no',
        options: ['no', 'yes'],
      },
    ],
    tools: ['gsc_queries', 'gsc_pages', 'blog_performance', 'generate_blog_image'],
  },
  {
    id: 'blog-ideas',
    name: 'Find blog ideas',
    description: 'Suggests blog topics people already search for, with the evidence, and can draft one',
    inputs: [
      { name: 'topic', label: 'Any area to focus on? (optional)', type: 'text' },
      { name: 'count', label: 'How many ideas?', type: 'number', default: 10 },
      {
        name: 'generate_image',
        label: 'Allow a cover photo if it drafts a post? (costs about 6 US cents)',
        type: 'select',
        default: 'no',
        options: ['no', 'yes'],
      },
      {
        name: 'create_opportunities',
        label: 'Add the best ideas to the ideas list?',
        type: 'select',
        default: 'no',
        options: ['no', 'yes'],
      },
    ],
    tools: ['gsc_queries', 'gsc_pages', 'blog_performance', 'posthog_hogql', 'create_opportunity', 'generate_blog_image'],
  },
  {
    id: 'question-research',
    name: 'Research a question',
    description: 'Looks into one customer question in depth, and says how strong the evidence is for each point',
    inputs: [
      { name: 'question', label: 'What question should it look into?', type: 'text', required: true },
      {
        name: 'create_opportunities',
        label: 'Add it to the ideas list if it’s worth doing?',
        type: 'select',
        default: 'no',
        options: ['no', 'yes'],
      },
    ],
    tools: ['gsc_queries', 'gsc_pages', 'blog_performance', 'posthog_hogql', 'funnel', 'create_opportunity'],
  },
];

export const skillLimits = {
  maxConcurrentPerUser: 2,
  dailyRunsPerUser: 10,
  timeoutMinutes: 15,
};

/** The one model skill runs use (provider/id as resolved by Pi's ModelRuntime).
 * Claude Sonnet 5.5 through OpenRouter: $2 per million input tokens, $10 per million
 * output (about 10-15p a draft). Credentials: OPENROUTER_API_KEY. Before 4 December 2026
 * this was xiaomi-token-plan-ams/mimo-v2.6-pro (credentials in ~/.pi/agent/auth.json). */
export const skillModel = 'openrouter/anthropic/claude-sonnet-5.5';
