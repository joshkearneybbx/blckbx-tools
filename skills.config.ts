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
    id: 'blog-ideas',
    name: 'Blog idea research',
    description: 'Finds blog topics from real Google search demand and gaps',
    inputs: [
      { name: 'topic', label: 'Topic or product area (optional focus)', type: 'text' },
      { name: 'count', label: 'Number of ideas', type: 'number', default: 10 },
      {
        name: 'create_opportunities',
        label: 'Add recommendations to the backlog?',
        type: 'select',
        default: 'no',
        options: ['no', 'yes'],
      },
    ],
    tools: ['gsc_queries', 'gsc_pages', 'blog_performance', 'posthog_hogql', 'create_opportunity'],
  },
  {
    id: 'question-research',
    name: 'Question deep-dive',
    description: 'Researches one question into an evidence-labelled dossier',
    inputs: [
      { name: 'question', label: 'Question to research', type: 'text', required: true },
      {
        name: 'create_opportunities',
        label: 'Add to the backlog if it passes?',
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

/** The one model skill runs use (provider/id as resolved by Pi's ModelRuntime). */
export const skillModel = 'xiaomi-token-plan-ams/mimo-v2.6-pro';
