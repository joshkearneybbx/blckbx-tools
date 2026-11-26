import { describe, expect, it } from 'vitest';
import { friendlyNote, runHeading, STEP_LABELS, summariseSteps, timeAgo } from '@/components/marketing/blog/runLabels';
import { skills } from '@/skills.config';

describe('AI writer run wording', () => {
  it('has a plain-English label for every tool a helper can use', () => {
    const used = new Set(skills.flatMap((s) => s.tools));
    for (const t of used) expect(STEP_LABELS[t], t).toBeTruthy();
  });

  it('groups repeated steps and keeps first-seen order', () => {
    const steps = summariseSteps([
      { name: 'gsc_queries', isError: false, done: true },
      { name: 'blog_performance', isError: false, done: true },
      { name: 'gsc_queries', isError: true, done: true },
      { name: 'gsc_queries', isError: false, done: false },
      { name: 'something_new', isError: false, done: true },
    ]);
    expect(steps.map((s) => s.label)).toEqual([
      'Checked what people search for on Google',
      'Checked how our blog posts are doing',
      'Looked something up',
    ]);
    expect(steps[0]).toMatchObject({ count: 3, inProgress: true, hadProblem: true });
  });

  it('titles a run by its topic or question', () => {
    expect(runHeading({ topic: 'mental load' }, 'Blog idea research')).toBe('mental load');
    expect(runHeading({ question: 'What does a PA cost?' }, 'Question deep-dive')).toBe('What does a PA cost?');
    expect(runHeading({ continuedFrom: '/x' }, 'Blog idea research')).toBe('Follow-up');
    expect(runHeading({}, 'Blog idea research')).toBe('Blog idea research');
  });

  it('rewords server notes, hiding raw errors', () => {
    expect(friendlyNote('Run was stopped.')).toMatch(/You stopped this/);
    expect(friendlyNote('Run timed out after 15 minutes.')).toMatch(/after 15 minutes/);
    expect(friendlyNote('Error: ECONNRESET socket hang up')).not.toMatch(/ECONNRESET/);
  });

  it('says how long ago in words', () => {
    const now = Date.parse('2026-11-26T12:00:00Z');
    expect(timeAgo('2026-11-26T11:59:30Z', now)).toBe('just now');
    expect(timeAgo('2026-11-26T11:45:00Z', now)).toBe('15 min ago');
    expect(timeAgo('2026-11-26T11:00:00Z', now)).toBe('1 hour ago');
    expect(timeAgo('2026-11-24T12:00:00Z', now)).toBe('2 days ago');
  });
});
