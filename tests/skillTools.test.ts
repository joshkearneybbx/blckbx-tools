import { beforeAll, describe, expect, it } from 'vitest';

beforeAll(() => {
  process.env.MOCK_DATA = '1';
});

describe('skill tools (spec 13.2/13.5: read-only by default)', () => {
  it('registers exactly the allowlisted tools and never bash/write/edit/read', async () => {
    const { buildSkillTools, SKILL_TOOL_NAMES } = await import('@/lib/skillTools');
    const tools = buildSkillTools() as { name: string; parameters: unknown; execute: unknown }[];
    const names = tools.map((t) => t.name).sort();
    expect(names).toEqual([...SKILL_TOOL_NAMES].sort());

    const forbidden = ['bash', 'write', 'edit', 'read', 'grep', 'find', 'ls', 'exec'];
    for (const f of forbidden) expect(names).not.toContain(f);
  });

  it('every tool has a schema and an execute handler', async () => {
    const { buildSkillTools } = await import('@/lib/skillTools');
    for (const t of buildSkillTools() as { name: string; parameters: unknown; execute: unknown }[]) {
      expect(t.parameters, t.name).toBeTruthy();
      expect(typeof t.execute, t.name).toBe('function');
    }
  });

  it('only exposes the explicit opportunity and opt-in image side effects', async () => {
    const { SKILL_TOOL_NAMES } = await import('@/lib/skillTools');
    const sideEffects = (SKILL_TOOL_NAMES as readonly string[]).filter((n) => /create|generate|write|update|delete|insert/i.test(n));
    expect(sideEffects.sort()).toEqual(['create_opportunity', 'generate_blog_image']);
  });

  it('does not call Fal unless image generation was opted in and configured', async () => {
    const { buildSkillTools } = await import('@/lib/skillTools');
    process.env.FAL_KEY = '';
    const tool = (buildSkillTools(false) as unknown as { name: string; execute: (...args: unknown[]) => Promise<{ content: { text: string }[] }> }[])
      .find((t) => t.name === 'generate_blog_image')!;
    const result = await tool.execute('test', { prompt: 'A quiet family kitchen', alt_text: 'A family kitchen' }, undefined, undefined, {});
    expect(result.content[0].text).toMatch(/disabled for this run/i);

    const optedIn = (buildSkillTools(true) as unknown as { name: string; execute: (...args: unknown[]) => Promise<{ content: { text: string }[] }> }[])
      .find((t) => t.name === 'generate_blog_image')!;
    const unconfigured = await optedIn.execute('test', { prompt: 'A quiet family kitchen', alt_text: 'A family kitchen' }, undefined, undefined, {});
    expect(unconfigured.content[0].text).toMatch(/FAL_KEY/i);
  });
});
