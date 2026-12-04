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

describe('blog writing rules', () => {
  it('match the website repository when it is checked out next to the dashboard', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    // This repo lives at ~/Developer/Tools/blckbx-tools/marketing, so the website checkout is three levels up.
    const rules = '.pi/skills/blckbx-blog-research/references/writing-rules.md';
    const candidates = [process.env.BLCKBX_WEBSITE_DIR, path.resolve('../../../blckbx-website'), path.resolve('../blckbx-website')].filter(Boolean);
    const dir = candidates.find((d) => d && fs.existsSync(path.join(d as string, rules)));
    const source = dir ? path.join(dir as string, rules) : path.resolve('../../../blckbx-website', rules);
    const copy = fs.readFileSync('skills/_shared/blog-writing-rules.md', 'utf8');
    expect(copy).toMatch(/How BlckBx can\s+help/);
    if (!fs.existsSync(source)) return; // Not checked out here (CI, Docker): nothing to compare.
    expect(copy.replace(/^<!--[\s\S]*?-->\n\n/, '')).toBe(fs.readFileSync(source, 'utf8'));
  });

  it('are included in the drafting helpers', async () => {
    const fs = await import('node:fs');
    for (const id of ['blog-draft', 'blog-ideas']) {
      expect(fs.readFileSync(`skills/${id}/SKILL.md`, 'utf8')).toMatch(/^@include blog-writing-rules\s*$/m);
    }
  });
});

describe('send to the website (Wagtail handover)', () => {
  const draft = [
    '```yaml',
    'title: How to find a reliable tradesperson',
    'slug: find-a-reliable-tradesperson',
    'seo_title: How to find a reliable tradesperson',
    'search_description: What to check and agree before anyone starts work.',
    'standfirst: A short plan for hiring someone you can trust.',
    'category: Home and life admin',
    'need: A safe, working home; it frees an evening of phone calls.',
    'cover_alt: A plumber fixing a kitchen tap',
    '```',
    '',
    '# How to find a reliable tradesperson',
    '',
    '## Start with recommendations',
    '',
    'Ask neighbours. [VERIFY: trade body name]',
    '',
    '## How BlckBx can help',
    '',
    'Your assistant can shortlist people. [Book a call](/book-a-call/)',
    '',
    '## Sources',
    '',
    '- Example source',
    '',
    '---',
    '',
    '## Notes for the editor',
    '',
    '- Before publishing: check the trade body.',
  ].join('\n');

  it('builds the request from a finished draft', async () => {
    const { buildHandover } = await import('@/lib/blog/handover');
    const r = buildHandover('run-1', draft, { url: 'https://v3b.fal.media/files/x.jpg', alt: 'A plumber', prompt: 'scene' }, 'fal google/nano-banana-2.1');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.payload).toMatchObject({
      draft_id: 'run-1',
      title: 'How to find a reliable tradesperson',
      slug: 'find-a-reliable-tradesperson',
      category_slug: 'home-life-admin',
      author_id: null,
      cover_image: { url: 'https://v3b.fal.media/files/x.jpg', alt: 'A plumber', generator: 'fal google/nano-banana-2.1' },
    });
    expect(r.payload.body_markdown.startsWith('## Start with recommendations')).toBe(true);
    expect(r.payload.body_markdown).not.toMatch(/^# /m);
    expect(r.payload.body_markdown).not.toContain('Notes for the editor');
    expect(r.payload.editor_notes).toContain('check the trade body');
    expect(r.payload.editor_notes).toContain('Need it serves');
  });

  it('refuses drafts without the closing section and explains why', async () => {
    const { buildHandover } = await import('@/lib/blog/handover');
    const r = buildHandover('run-2', draft.replace('## How BlckBx can help', '## Next steps'), null, 'x');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.join(' ')).toContain('How BlckBx can help');
  });

  it('only takes cover photos from fal', async () => {
    const { coverFrom } = await import('@/lib/blog/handover');
    expect(coverFrom([{ toolName: 'generate_blog_image', output: '![a](https://evil.example/x.jpg)' }])).toBeNull();
    expect(coverFrom([{ toolName: 'generate_blog_image', output: '![a](https://v3b.fal.media/x.jpg)', args: { prompt: 'p' } }])?.prompt).toBe('p');
  });

  it('maps unknown categories to an existing one', async () => {
    const { categorySlug } = await import('@/lib/blog/handover');
    expect(categorySlug('Family life (editor to confirm)')).toBe('family-life');
    expect(categorySlug('Something new')).toBe('blckbx-guides');
  });
});

describe('copy for the website', () => {
  it('keeps only the article: no details block, no H1, no notes for the editor', async () => {
    const { splitDraft } = await import('@/lib/blog/handover');
    const d = splitDraft('Intro line.\n\n```yaml\ntitle: Short title\nslug: short-title\n```\n\n# Short title\n\n## First\n\nText.\n\n## How BlckBx can help\n\nHelp.\n\n---\n\n## Notes for the editor\n\n- Check X');
    expect(d.title).toBe('Short title');
    expect(d.meta.slug).toBe('short-title');
    expect(d.body.startsWith('## First')).toBe(true);
    expect(d.body).not.toContain('Notes for the editor');
    expect(d.notes).toContain('Check X');
  });
});

describe('how posts are doing', () => {
  it('reads the publish date and title from a post page', async () => {
    const { postDetailsFromHtml } = await import('@/lib/blog');
    const html = '<title>x</title><meta property="og:title" content="27 life admin tasks | BlckBx blog"><meta property="article:published_time" content="2026-10-15" />';
    expect(postDetailsFromHtml(html)).toEqual({ publishedAt: '2026-10-15', title: '27 life admin tasks' });
    expect(postDetailsFromHtml('<p>no meta</p>').publishedAt).toBeNull();
  });

  it('counts only the days a post was live for visits a week', async () => {
    const { daysLive } = await import('@/components/marketing/blog/PerformancePage');
    const w = { start: '2026-11-01', end: '2026-11-28' };
    expect(daysLive('2026-10-15', w)).toBe(28);
    expect(daysLive('2026-11-20', w)).toBe(9);
    expect(daysLive('2026-12-01', w)).toBe(0);
    expect(daysLive(null, w)).toBeNull();
  });
});

describe('real cover photos (Unsplash)', () => {
  it('keeps the credit links and asks for a large JPEG for the website', async () => {
    const { toRealPhoto } = await import('@/lib/blog/unsplash');
    const p = toRealPhoto({
      id: 'abc123',
      width: 6000,
      height: 4000,
      alt_description: 'a man walking past a red bus',
      urls: { raw: 'https://images.unsplash.com/photo-1?ixid=x', regular: 'https://images.unsplash.com/r', small: 'https://images.unsplash.com/s' },
      links: { html: 'https://unsplash.com/photos/abc123', download_location: 'https://api.unsplash.com/photos/abc123/download?ixid=x' },
      user: { name: 'Jane Smith', links: { html: 'https://unsplash.com/@jane' } },
    });
    expect(p.alt).toBe('A man walking past a red bus');
    expect(p.full).toBe('https://images.unsplash.com/photo-1?ixid=x&w=2400&fm=jpg&q=85&fit=max');
    expect(p.authorUrl).toContain('utm_source=blckbx_marketing_dashboard');
    expect(p.photoUrl).toContain('utm_medium=referral');
  });

  it('puts the credit in the editor notes when a real photo is sent', async () => {
    const { buildHandover } = await import('@/lib/blog/handover');
    const out = '```yaml\ntitle: T\n```\n\n## A\n\nx\n\n## How BlckBx can help\n\ny';
    const r = buildHandover('r', out, { url: 'https://images.unsplash.com/p.jpg', alt: 'a', prompt: '', credit: 'Photo by Jane Smith on Unsplash (https://unsplash.com/photos/abc)' }, 'Unsplash: photo by Jane Smith');
    expect(r.ok && r.payload.cover_image?.generator).toBe('Unsplash: photo by Jane Smith');
    expect(r.ok && r.payload.editor_notes).toContain('Cover photo credit: Photo by Jane Smith');
  });
});

describe('AI service stop messages', () => {
  it('explains a content filter in plain words', async () => {
    const { providerErrorText } = await import('@/lib/skillRunner');
    expect(providerErrorText('Provider finish_reason: content_filter')).toMatch(/refused to write about this topic/);
    expect(providerErrorText('rate limited')).toMatch(/stopped before finishing \(rate limited\)/);
  });
});
