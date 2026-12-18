import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import { and, desc, eq, sql } from 'drizzle-orm';
import { getDb } from '../db/client';
import { writingRuleVersions } from '../db/schema';
import { INCLUDE_LINE, MAX_NOTE_CHARS, RULES_DOCS, editablePart, findDoc, fullText, validateDoc, type RulesDoc } from './docs';

/** The original, shipped with the dashboard. The table is created by the drizzle migrations at startup. */
export const ORIGINAL = 'original';

export async function readOriginal(doc: RulesDoc): Promise<string> {
  // Paths stay inside skills/ written out here, so the build traces only that folder (see originalPath).
  const file =
    doc.kind === 'reference'
      ? path.join(process.cwd(), 'skills', '_shared', `${doc.id}.md`)
      : path.join(process.cwd(), 'skills', doc.id, 'SKILL.md');
  return fs.readFile(file, 'utf8');
}

async function latest(docId: string) {
  const db = getDb();
  if (!db) return null;
  const [row] = await db
    .select()
    .from(writingRuleVersions)
    .where(eq(writingRuleVersions.docId, docId))
    .orderBy(desc(writingRuleVersions.savedAt))
    .limit(1);
  return row ?? null;
}

/** The text a run uses: the newest saved version, or the original when none is saved or the database is down. */
export async function currentText(docId: string): Promise<string> {
  const doc = findDoc(docId);
  if (!doc) throw new Error(`Unknown writing rules document: ${docId}`);
  try {
    const row = await latest(docId);
    if (row) return row.body;
  } catch (err) {
    console.warn(`[writing-rules] Using the original "${docId}": the saved versions could not be read.`, err);
  }
  return readOriginal(doc);
}

/** A helper's instructions with each `@include name` line replaced by that shared document. */
export async function loadHelperInstructions(skillId: string): Promise<string> {
  const body = await currentText(skillId);
  const names = [...new Set([...body.matchAll(INCLUDE_LINE)].map((m) => m[1]))];
  const texts = await Promise.all(names.map((n) => currentText(n)));
  const byName = new Map(names.map((n, i) => [n, texts[i]]));
  return body.replace(INCLUDE_LINE, (_, n: string) => `\n<reference name="${n}">\n${byName.get(n)}\n</reference>\n`);
}

export interface VersionInfo {
  id: string;
  savedAt: string;
  savedBy: string;
  note: string | null;
}

export interface DocSummary {
  id: string;
  label: string;
  description: string;
  kind: RulesDoc['kind'];
  /** The version runs use now; null means the original. */
  current: VersionInfo | null;
}

function info(row: { id: string; savedAt: Date; savedBy: string; note: string | null }): VersionInfo {
  return { id: row.id, savedAt: row.savedAt.toISOString(), savedBy: row.savedBy, note: row.note };
}

export async function listDocs(): Promise<{ docs: DocSummary[]; canSave: boolean }> {
  const db = getDb();
  const newest = new Map<string, VersionInfo>();
  if (db) {
      const rows = await db
      .selectDistinctOn([writingRuleVersions.docId], {
        id: writingRuleVersions.id,
        docId: writingRuleVersions.docId,
        savedAt: writingRuleVersions.savedAt,
        savedBy: writingRuleVersions.savedBy,
        note: writingRuleVersions.note,
      })
      .from(writingRuleVersions)
      .orderBy(writingRuleVersions.docId, desc(writingRuleVersions.savedAt));
    for (const r of rows) newest.set(r.docId, info(r));
  }
  return {
    canSave: Boolean(db),
    docs: RULES_DOCS.map((d) => ({ id: d.id, label: d.label, description: d.description, kind: d.kind, current: newest.get(d.id) ?? null })),
  };
}

export async function getDoc(doc: RulesDoc) {
  const db = getDb();
  let versions: VersionInfo[] = [];
  let body: string | null = null;
  if (db) {
      const rows = await db
      .select()
      .from(writingRuleVersions)
      .where(eq(writingRuleVersions.docId, doc.id))
      .orderBy(desc(writingRuleVersions.savedAt))
      .limit(100);
    versions = rows.map(info);
    body = rows[0]?.body ?? null;
  }
  return {
    id: doc.id,
    label: doc.label,
    description: doc.description,
    kind: doc.kind,
    required: doc.required,
    /** Only the part the team edits; the header block and @include lines are kept out of sight. */
    body: editablePart(body ?? (await readOriginal(doc))).body,
    /** Send this back when saving, so two people's edits can't silently overwrite each other. */
    versionId: versions[0]?.id ?? ORIGINAL,
    versions,
    canSave: Boolean(db),
  };
}

/** The editable part of one saved version, or of the original. */
export async function getVersionBody(doc: RulesDoc, versionId: string): Promise<string | null> {
  if (versionId === ORIGINAL) return editablePart(await readOriginal(doc)).body;
  if (!/^[0-9a-f-]{36}$/i.test(versionId)) return null;
  const db = getDb();
  if (!db) return null;
  const [row] = await db
    .select({ body: writingRuleVersions.body })
    .from(writingRuleVersions)
    .where(and(eq(writingRuleVersions.docId, doc.id), eq(writingRuleVersions.id, versionId)))
    .limit(1);
  return row ? editablePart(row.body).body : null;
}

export type SaveResult =
  | { ok: true; version: VersionInfo }
  | { ok: false; status: 400 | 409 | 503; problems: string[] };

/** Saves the team's edited text as a new version; `input.body` is the editable part only. */
export async function saveDoc(
  doc: RulesDoc,
  input: { body: string; note: string; savedBy: string; baseVersionId: string }
): Promise<SaveResult> {
  const db = getDb();
  if (!db) return { ok: false, status: 503, problems: ["The dashboard's database isn't set up, so changes can't be saved."] };
  // Check the text before touching the database (the header block never affects these checks).
  const problems = validateDoc(doc, fullText(doc, '', input.body));
  if (problems.length) return { ok: false, status: 400, problems };

  return db.transaction(async (tx) => {
    // One save per document at a time, so the "has someone else saved?" check below can't race.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${'writing-rules:' + doc.id}))`);
    const [newest] = await tx
      .select()
      .from(writingRuleVersions)
      .where(eq(writingRuleVersions.docId, doc.id))
      .orderBy(desc(writingRuleVersions.savedAt))
      .limit(1);
    if ((newest?.id ?? ORIGINAL) !== input.baseVersionId) {
      const who = newest ? `${newest.savedBy} saved a newer version` : 'This was reset';
      return {
        ok: false as const,
        status: 409 as const,
        problems: [`${who} while you were editing. Copy your changes, reload, then apply them again.`],
      };
    }
    const currentBody = newest?.body ?? (await readOriginal(doc));
    const body = fullText(doc, editablePart(currentBody).header, input.body);
    if (currentBody === body) return { ok: false as const, status: 400 as const, problems: ['There are no changes to save.'] };

    const [row] = await tx
      .insert(writingRuleVersions)
      .values({ docId: doc.id, body, note: input.note.trim().slice(0, MAX_NOTE_CHARS) || null, savedBy: input.savedBy })
      .returning();
    return { ok: true as const, version: info(row) };
  });
}
