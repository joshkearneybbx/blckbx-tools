'use client';

import { useState } from 'react';
import { ExternalLink, Send } from 'lucide-react';
import { useJson } from '../hooks';
import { withBase } from '@/lib/basePath';

type Status = {
  configured: boolean;
  ready: boolean;
  problems: string[];
  state?: 'not_sent' | 'draft' | 'edited_in_wagtail' | 'published' | 'deleted' | 'unknown';
  editUrl?: string | null;
};

const STATE: Record<string, string> = {
  draft: 'Waiting in the website editor, unpublished.',
  edited_in_wagtail: 'An editor has changed it in the website editor. Carry on there.',
  published: 'Published on the website by an editor.',
  deleted: 'It was deleted in the website editor. Sending again creates a new page.',
};

/** "Send to the website for review": puts a finished draft into Wagtail as an unpublished page. */
export function SendToWebsite({ runId }: { runId: string }) {
  const q = useJson<Status>(`/api/skills/runs/${runId}/wagtail`);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string; editUrl?: string | null } | null>(null);
  const s = q.data;
  if (!s) return null;

  async function send() {
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch(withBase(`/api/skills/runs/${runId}/wagtail`), { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      setResult({ ok: Boolean(json.ok), message: json.message ?? json.error ?? "That didn't work. Try again shortly.", editUrl: json.editUrl });
      q.retry();
    } catch {
      setResult({ ok: false, message: "The website editor couldn't be reached just now. Try again shortly." });
    } finally {
      setBusy(false);
    }
  }

  const editUrl = result?.editUrl ?? s.editUrl;
  const locked = s.state === 'edited_in_wagtail' || s.state === 'published';
  return (
    <section aria-label="Send to the website" className="rounded-lg border border-sand-300 bg-white p-4 text-[14px] leading-[21px] text-grey-800">
      <p className="font-semibold text-ink">Send to the website for review</p>
      {!s.configured ? (
        <p className="mt-1">
          Not switched on yet: the website editor needs a small addition first, and the tech team needs to connect it. Until then, use
          &ldquo;Copy text&rdquo; and paste the draft into the website editor.
        </p>
      ) : !s.ready ? (
        <>
          <p className="mt-1">This draft can&apos;t be sent yet:</p>
          <ul className="mt-1 list-disc pl-5">
            {s.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <p className="mt-1">Ask for the fix in the box below the draft.</p>
        </>
      ) : (
        <>
          <p className="mt-1">
            {s.state && STATE[s.state]
              ? STATE[s.state]
              : 'Puts the draft, with its cover photo and notes, into the website editor as an unpublished page. An editor checks it and publishes it there. Nothing goes live from here.'}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {!locked && (
              <button
                type="button"
                onClick={send}
                disabled={busy}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-5 text-[14px] font-medium text-sand-50 disabled:opacity-60"
              >
                <Send aria-hidden size={15} />
                {busy ? 'Sending…' : s.state === 'draft' ? 'Send the latest version' : 'Send to the website'}
              </button>
            )}
            {editUrl && (
              <a href={editUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-ink underline underline-offset-4">
                Open in the website editor <ExternalLink aria-hidden size={14} />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          </div>
        </>
      )}
      {result && (
        <p role="status" className={`mt-2 ${result.ok ? 'text-ink' : 'text-negative'}`}>
          {result.message}
        </p>
      )}
    </section>
  );
}
