import { isDbAvailable } from '@/lib/db/client';
import { LinkedinFileError, parseLinkedinFile } from '@/lib/linkedin/parse';
import { importLinkedin, saveFollowerTotal, type ImportResult } from '@/lib/linkedin/store';
import { londonToday } from '@/lib/marketing/period';

export const dynamic = 'force-dynamic';

const MAX_FILES = 3;
// 3 files × 3 MB stays under the proxy's 10 MB request buffer. Real exports are ~50 KB.
const MAX_BYTES = 3 * 1024 * 1024;
/** Excel 97 (.xls) and Excel 2007+ (.xlsx) file signatures. */
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const ZIP = [0x50, 0x4b, 0x03, 0x04];

type FileResult = { fileName: string } & ({ ok: true; result: ImportResult } | { ok: false; error: string });

function startsWith(bytes: Uint8Array, sig: number[]) {
  return sig.every((b, i) => bytes[i] === b);
}

/**
 * Same-origin requests from the dashboard's own page, or Tools requests that
 * carry a sign-in token (checked in proxy.ts). Blocks other sites posting here.
 */
function allowed(request: Request): boolean {
  if (request.headers.get('authorization')) return true;
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host || origin === `${new URL(request.url).protocol}//${request.headers.get('host')}`;
  } catch {
    return false;
  }
}

/** Upload one to three LinkedIn page exports, plus an optional follower total. */
export async function POST(request: Request) {
  if (!allowed(request)) return Response.json({ error: 'Uploads must come from the dashboard.' }, { status: 403 });
  if (!isDbAvailable()) return Response.json({ error: "The dashboard's database isn't set up, so uploads can't be saved." }, { status: 503 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: 'Choose at least one LinkedIn file to upload.' }, { status: 400 });
  }

  const files = form.getAll('files').filter((f): f is File => typeof f === 'object' && f !== null && 'arrayBuffer' in f);
  const totalRaw = String(form.get('followerTotal') ?? '').replace(/[,\s]/g, '');
  if (!files.length && !totalRaw) return Response.json({ error: 'Choose at least one LinkedIn file to upload.' }, { status: 400 });
  if (files.length > MAX_FILES) return Response.json({ error: `Upload up to ${MAX_FILES} files at a time.` }, { status: 400 });

  let total: number | null = null;
  if (totalRaw) {
    total = /^\d{1,8}$/.test(totalRaw) ? Number(totalRaw) : NaN;
    if (!Number.isFinite(total) || total < 1) {
      return Response.json({ error: 'Total followers should be a whole number, like 3,612.' }, { status: 400 });
    }
  }

  const results: FileResult[] = [];
  for (const file of files) {
    const fileName = file.name.slice(0, 200) || 'file';
    if (!/\.(xls|xlsx)$/i.test(fileName)) {
      results.push({ fileName, ok: false, error: 'Only the .xls files LinkedIn exports can be uploaded.' });
      continue;
    }
    if (file.size > MAX_BYTES) {
      results.push({ fileName, ok: false, error: 'This file is larger than 3 MB, which is bigger than a LinkedIn export should be.' });
      continue;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!startsWith(bytes, OLE) && !startsWith(bytes, ZIP)) {
      results.push({ fileName, ok: false, error: "This isn't an Excel file. Upload the file exactly as LinkedIn exported it." });
      continue;
    }
    try {
      results.push({ fileName, ok: true, result: await importLinkedin(parseLinkedinFile(bytes), fileName) });
    } catch (err) {
      if (err instanceof LinkedinFileError) {
        results.push({ fileName, ok: false, error: err.message });
      } else {
        console.error('[marketing:linkedin-upload]', err);
        results.push({ fileName, ok: false, error: "We couldn't save this file. Try again in a moment." });
      }
    }
  }

  let totalSaved: { day: string; total: number } | null = null;
  if (total !== null) {
    const day = new Date(londonToday()).toISOString().slice(0, 10);
    try {
      await saveFollowerTotal(day, total);
      totalSaved = { day, total };
    } catch (err) {
      console.error('[marketing:linkedin-total]', err);
      return Response.json({ results, error: "We couldn't save the follower total." }, { status: 500 });
    }
  }

  return Response.json({ results, totalSaved });
}
