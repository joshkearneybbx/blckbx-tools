import 'server-only';
import { and, desc, eq, gte, isNotNull, lte, sql } from 'drizzle-orm';
import { getDb } from '../db/client';
import {
  linkedinAudience,
  linkedinDaily,
  linkedinFollowerTotals,
  linkedinPosts,
  linkedinUploads,
} from '../db/schema';
import type { ParsedLinkedin } from './parse';

export interface ImportResult {
  kind: ParsedLinkedin['kind'];
  start: string;
  end: string;
  days: number;
  /** Days that already had figures from an earlier upload and were replaced with these. */
  replaced: number;
  posts: number;
}

function requireDb() {
  const db = getDb();
  if (!db) throw new Error('The dashboard database is not set up (DATABASE_URL).');
  return db;
}

/**
 * Saves one parsed export in a single transaction. Each file type only writes
 * its own columns, so a followers upload never clears content figures.
 * Overlapping days are replaced by the newer upload, which LinkedIn may have
 * revised (its data can be delayed up to two days).
 */
export async function importLinkedin(parsed: ParsedLinkedin, fileName: string): Promise<ImportResult> {
  const db = requireDb();
  const ownColumn =
    parsed.kind === 'content' ? linkedinDaily.impressions : parsed.kind === 'followers' ? linkedinDaily.newFollowers : linkedinDaily.pageViews;

  return db.transaction(async (tx) => {
    const [{ n: replaced }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(linkedinDaily)
      .where(and(gte(linkedinDaily.day, parsed.start), lte(linkedinDaily.day, parsed.end), isNotNull(ownColumn)));

    const [upload] = await tx
      .insert(linkedinUploads)
      .values({
        kind: parsed.kind,
        fileName: fileName.slice(0, 200),
        coverageStart: parsed.start,
        coverageEnd: parsed.end,
        daysImported: parsed.days.length,
        daysReplaced: replaced,
        postsImported: parsed.kind === 'content' ? parsed.posts.length : 0,
      })
      .returning({ id: linkedinUploads.id });

    if (parsed.kind === 'content') {
      for (const d of parsed.days) {
        const values = {
          impressions: d.impressions,
          uniqueImpressions: d.uniqueImpressions,
          clicks: d.clicks,
          reactions: d.reactions,
          comments: d.comments,
          reposts: d.reposts,
          contentUploadId: upload.id,
        };
        await tx.insert(linkedinDaily).values({ day: d.day, ...values }).onConflictDoUpdate({ target: linkedinDaily.day, set: values });
      }
      const asOf = parsed.end;
      for (const p of parsed.posts) {
        const values = { ...p, asOf, uploadId: upload.id };
        await tx.insert(linkedinPosts).values(values).onConflictDoUpdate({ target: linkedinPosts.link, set: values });
      }
    } else {
      for (const d of parsed.days) {
        const values =
          parsed.kind === 'followers'
            ? { newFollowers: (d as { newFollowers: number }).newFollowers, followersUploadId: upload.id }
            : {
                pageViews: (d as { pageViews: number }).pageViews,
                uniqueVisitors: (d as { uniqueVisitors: number }).uniqueVisitors,
                visitorsUploadId: upload.id,
              };
        await tx.insert(linkedinDaily).values({ day: d.day, ...values }).onConflictDoUpdate({ target: linkedinDaily.day, set: values });
      }
      // The breakdown is a snapshot: keep only the newest one for this file type.
      if (parsed.audience.length) {
        await tx.delete(linkedinAudience).where(eq(linkedinAudience.kind, parsed.kind));
        await tx
          .insert(linkedinAudience)
          .values(parsed.audience.map((a) => ({ kind: parsed.kind, dimension: a.dimension, name: a.name, value: a.value, uploadId: upload.id })));
      }
    }

    return {
      kind: parsed.kind,
      start: parsed.start,
      end: parsed.end,
      days: parsed.days.length,
      replaced,
      posts: parsed.kind === 'content' ? parsed.posts.length : 0,
    };
  });
}

/** The follower count shown on the LinkedIn page, for a given (UK) day. */
export async function saveFollowerTotal(day: string, total: number): Promise<void> {
  const db = requireDb();
  await db
    .insert(linkedinFollowerTotals)
    .values({ day, total })
    .onConflictDoUpdate({ target: linkedinFollowerTotals.day, set: { total, enteredAt: new Date() } });
}

// ---------------------------------------------------------------- reads

export async function readDays(from: string, to: string) {
  return requireDb()
    .select()
    .from(linkedinDaily)
    .where(and(gte(linkedinDaily.day, from), lte(linkedinDaily.day, to)))
    .orderBy(linkedinDaily.day);
}

export async function readPosts(from: string, to: string) {
  return requireDb()
    .select()
    .from(linkedinPosts)
    .where(and(gte(linkedinPosts.createdDay, from), lte(linkedinPosts.createdDay, to)));
}

export async function readAudience(kind: 'followers' | 'visitors') {
  return requireDb().select().from(linkedinAudience).where(eq(linkedinAudience.kind, kind));
}

export async function readUploads(limit = 8) {
  return requireDb().select().from(linkedinUploads).orderBy(desc(linkedinUploads.uploadedAt)).limit(limit);
}

/** Latest follower total on or before a day, and the latest before another day. */
export async function readFollowerTotal(onOrBefore: string) {
  const [row] = await requireDb()
    .select()
    .from(linkedinFollowerTotals)
    .where(lte(linkedinFollowerTotals.day, onOrBefore))
    .orderBy(desc(linkedinFollowerTotals.day))
    .limit(1);
  return row ?? null;
}
