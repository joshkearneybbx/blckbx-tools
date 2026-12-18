/**
 * The documents behind the AI writer that the team can edit on Blog writer → Writing rules.
 * Pure (no database, no file access) so the page, the API and the tests share one definition.
 *
 * - "reference" documents live in skills/_shared/<id>.md and are pulled into a helper's
 *   instructions by a line such as `@include messaging-framework`.
 * - "helper" documents are a helper's own instructions, skills/<id>/SKILL.md.
 *
 * The files on disk are the originals. Saved versions live in the dashboard database and the
 * newest one is what the next run uses (lib/writingRules/store.ts).
 *
 * The team edits in a word-processor view, so the technical parts are kept out of sight: a helper's
 * header block (--- name/description ---) and its `@include` lines are taken off for editing and put
 * back by fullText() on every save. Nobody can delete them by accident.
 *
 * Where the originals came from:
 * - messaging-framework: the owner's "BlckBx messaging framework" (18 December 2026), wording as supplied;
 *   only the embedded logo image and document formatting removed. Its last section, "Applying this to blog
 *   posts", is the dashboard's own guidance on using it with the writing rules.
 * - blog-writing-rules: copied from blckbx-website/.pi/skills/blckbx-blog-research/references/writing-rules.md
 *   on 18 December 2026. The dashboard is now their home. Links in it point at the website repository.
 */

export type RulesDocKind = 'reference' | 'helper';

export interface RequiredText {
  /** Text that must stay in the document. Lines starting "@include " must stay as a line of their own. */
  text: string;
  /** Plain-English reason, shown when someone removes it. */
  why: string;
}

export interface RulesDoc {
  id: string;
  label: string;
  description: string;
  kind: RulesDocKind;
  /** Text the team may not remove, because something depends on it. */
  required: RequiredText[];
  /** Shared documents added after this helper's instructions on every save (never shown in the editor). */
  includes: string[];
}

const WRITER_REFERENCES = ['blog-writing-rules', 'messaging-framework'];

export const RULES_DOCS: RulesDoc[] = [
  {
    id: 'messaging-framework',
    label: 'Messaging framework',
    description: 'How we describe BlckBx: audiences, pillars, what we help with, the words we use and the approved "about BlckBx".',
    kind: 'reference',
    required: [],
    includes: [],
  },
  {
    id: 'blog-writing-rules',
    label: 'Writing rules',
    description: 'How articles are researched and written: style, punctuation, sources, publication checks and the "How BlckBx can help" closing.',
    kind: 'reference',
    required: [],
    includes: [],
  },
  {
    id: 'blog-draft',
    label: 'Draft writer: steps and layout',
    description: 'What "Write a draft" does step by step: title lengths, the draft layout, the cover photo brief and the editor notes.',
    kind: 'helper',
    includes: WRITER_REFERENCES,
    required: [
      { text: '```yaml', why: '"Send to website" reads the title, slug and other details from this block.' },
      { text: 'title:', why: '"Send to website" needs a title in the details block.' },
      { text: 'slug:', why: '"Send to website" uses it for the page address.' },
      { text: '## How BlckBx can help', why: '"Send to website" refuses drafts without this section.' },
      { text: 'Notes for the editor', why: 'this heading keeps the editor notes out of the article sent to the website.' },
    ],
  },
  {
    id: 'blog-ideas',
    label: 'Ideas finder',
    description: 'What "Find ideas" looks at, how it ranks ideas and what it reports.',
    kind: 'helper',
    required: [],
    includes: WRITER_REFERENCES,
  },
  {
    id: 'question-research',
    label: 'Question research',
    description: 'How "Research a question" looks into one customer question and grades its evidence.',
    kind: 'helper',
    required: [],
    includes: [],
  },
];

export const MAX_DOC_CHARS = 60_000;
export const MAX_NOTE_CHARS = 200;

export function findDoc(id: string): RulesDoc | undefined {
  return RULES_DOCS.find((d) => d.id === id);
}

/** Where the original of a document lives, relative to the dashboard folder. */
export function originalPath(doc: RulesDoc): string {
  return doc.kind === 'reference' ? `skills/_shared/${doc.id}.md` : `skills/${doc.id}/SKILL.md`;
}

export const INCLUDE_LINE = /^@include ([a-z0-9-]+)\s*$/gm;

const HEADER_BLOCK = /^---\n[\s\S]*?\n---\n/;

/** The part the team edits, plus the header block kept out of sight. */
export function editablePart(full: string): { header: string; body: string } {
  const header = full.match(HEADER_BLOCK)?.[0] ?? '';
  const body = full.slice(header.length).replace(INCLUDE_LINE, '').trim();
  return { header, body: body ? `${body}\n` : '' };
}

/** The whole document for the AI: the kept header, the team's text, then this helper's shared documents. */
export function fullText(doc: RulesDoc, header: string, body: string): string {
  const text = body.replace(/\r\n/g, '\n').replace(INCLUDE_LINE, '').trim();
  const head = header ? `${header.trimEnd()}\n\n` : '';
  const includes = doc.includes.map((n) => `\n@include ${n}\n`).join('');
  return `${head}${text}\n${includes}`;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keeps(body: string, required: RequiredText): boolean {
  if (required.text.startsWith('@include ')) {
    return new RegExp(`^${escapeRegExp(required.text)}\\s*$`, 'm').test(body);
  }
  return body.includes(required.text);
}

/**
 * Reasons a version can't be saved, in plain English. Empty means it is fine.
 * Only things that would break the writer or "Send to website" are blocked.
 */
export function validateDoc(doc: RulesDoc, body: string): string[] {
  const problems: string[] = [];
  if (!editablePart(body).body.trim()) return ['This can’t be empty. To go back to the original, load "Original" below and save it.'];
  if (body.length > MAX_DOC_CHARS) {
    problems.push(`This is too long (${body.length.toLocaleString('en-GB')} characters; the limit is ${MAX_DOC_CHARS.toLocaleString('en-GB')}).`);
  }

  const includes = [...body.matchAll(INCLUDE_LINE)].map((m) => m[1]);
  if (doc.kind === 'reference' && includes.length) {
    problems.push('Shared documents can’t include other documents. Remove the "@include" line.');
  }
  for (const name of includes) {
    const target = findDoc(name);
    if (doc.kind === 'helper' && (!target || target.kind !== 'reference')) {
      const names = RULES_DOCS.filter((d) => d.kind === 'reference').map((d) => d.id).join(', ');
      problems.push(`"@include ${name}" doesn’t match a shared document. Use one of: ${names}.`);
    }
  }

  for (const r of doc.required) {
    if (!keeps(body, r)) problems.push(`Keep "${r.text}": ${r.why}`);
  }
  return problems;
}
