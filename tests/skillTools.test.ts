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

  it('create_opportunity is the only tool that writes', async () => {
    const { SKILL_TOOL_NAMES } = await import('@/lib/skillTools');
    const writeLike = (SKILL_TOOL_NAMES as readonly string[]).filter((n) => /create|write|update|delete|insert/i.test(n));
    expect(writeLike).toEqual(['create_opportunity']);
  });
});
