import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { skills } from '@/skills.config';
import { RULES_DOCS, editablePart, findDoc, fullText, originalPath, validateDoc, type RulesDoc } from '@/lib/writingRules/docs';

const original = (doc: RulesDoc) => fs.readFileSync(originalPath(doc), 'utf8');
const draftDoc = findDoc('blog-draft')!;
/** What a save produces from text typed in the editor, on top of the original's header block. */
const saved = (doc: RulesDoc, body: string) => fullText(doc, editablePart(original(doc)).header, body);

describe('writing rules documents', () => {
  it('cover every AI helper and every shared document', () => {
    const ids = RULES_DOCS.map((d) => d.id);
    for (const s of skills) expect(ids).toContain(s.id);
    for (const f of fs.readdirSync('skills/_shared').filter((n) => n.endsWith('.md'))) {
      expect(findDoc(f.replace(/\.md$/, ''))?.kind).toBe('reference');
    }
    for (const d of RULES_DOCS) expect(fs.existsSync(originalPath(d)), d.id).toBe(true);
  });

  it('show the team no developer notes, header blocks or @include lines', () => {
    for (const d of RULES_DOCS) {
      const { body } = editablePart(original(d));
      expect(body, d.id).not.toMatch(/<!--|^@include |^---\nname:/m);
      expect(body.trim().length, d.id).toBeGreaterThan(200);
    }
  });

  it('rebuild every original exactly when nothing was changed', () => {
    for (const d of RULES_DOCS) expect(saved(d, editablePart(original(d)).body), d.id).toBe(original(d));
  });

  it('accept every original as it is', () => {
    for (const d of RULES_DOCS) expect(validateDoc(d, original(d)), d.id).toEqual([]);
  });

  it('always put the shared documents back, whatever was typed', () => {
    const typed = `${editablePart(original(draftDoc)).body}\n@include brand-voice\n`;
    const full = saved(draftDoc, typed);
    expect(full).toMatch(/^@include blog-writing-rules$/m);
    expect(full).toMatch(/^@include messaging-framework$/m);
    expect(full).not.toMatch(/brand-voice/);
    expect(full).toMatch(/^---\nname: blog-draft/);
    expect(validateDoc(draftDoc, full)).toEqual([]);
  });

  it('block edits that would break "Send to website"', () => {
    const body = editablePart(original(draftDoc)).body;
    expect(validateDoc(draftDoc, saved(draftDoc, body.replaceAll('## How BlckBx can help', '## How we help'))).join(' ')).toMatch(/How BlckBx can help/);
    expect(validateDoc(draftDoc, saved(draftDoc, body.replaceAll('Notes for the editor', 'Notes'))).join(' ')).toMatch(/Notes for the editor/);
    expect(validateDoc(draftDoc, saved(draftDoc, '   '))[0]).toMatch(/can’t be empty/);
    expect(validateDoc(draftDoc, 'x'.repeat(60_001)).join(' ')).toMatch(/too long/);
  });

  it('still refuse unknown or nested @include lines stored by other means', () => {
    expect(validateDoc(draftDoc, `${original(draftDoc)}\n@include brand-voice\n`).join(' ')).toMatch(/doesn’t match a shared document/);
    const framework = findDoc('messaging-framework')!;
    expect(validateDoc(framework, `${original(framework)}\n@include blog-writing-rules\n`).join(' ')).toMatch(/can’t include/);
  });

  it('let anything else change freely', () => {
    expect(validateDoc(findDoc('blog-writing-rules')!, '# Our rules\n\nWrite plainly.')).toEqual([]);
  });
});
