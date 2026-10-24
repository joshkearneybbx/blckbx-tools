/**
 * Skills that appear on the Skills tab. The Pi Durable runtime (spec 13) is
 * not wired yet; the tab currently lists configured skills and run limits.
 */
export interface SkillInput {
  name: string;
  label: string;
  type: 'text' | 'number';
  required?: boolean;
  default?: string | number;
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
    description: 'Finds blog topics based on search demand and gaps',
    inputs: [
      { name: 'topic', label: 'Topic or product area', type: 'text', required: true },
      { name: 'count', label: 'Number of ideas', type: 'number', default: 10 },
    ],
    tools: ['gsc_queries', 'gsc_pages', 'blog_performance', 'web_search', 'create_opportunity'],
  },
];

export const skillLimits = {
  maxConcurrentPerUser: 2,
  dailyRunsPerUser: 10,
  timeoutMinutes: 15,
};
