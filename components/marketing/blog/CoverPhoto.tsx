'use client';

import { useState } from 'react';
import { Check, Copy, ExternalLink, ImageIcon, Loader2 } from 'lucide-react';
import { coverFrom } from '@/lib/blog/handover';

interface Call {
  name: string;
  args: unknown;
  isError: boolean;
  durationMs?: number;
  output?: string;
}

/**
 * The cover photo, taken from the photo step itself rather than the draft text, so it always shows
 * even when the writer only mentions it in the notes. Shows progress while it is being made.
 */
export function CoverPhoto({ calls, running }: { calls: Call[]; running: boolean }) {
  const [copied, setCopied] = useState(false);
  const photoCalls = calls.filter((c) => c.name === 'generate_blog_image');
  if (!photoCalls.length) return null;
  const last = photoCalls[photoCalls.length - 1];
  const cover = coverFrom(photoCalls.map((c) => ({ toolName: c.name, output: c.output, args: c.args })));
  const making = last.durationMs === undefined && running;

  const box = 'mb-6 rounded-lg border border-sand-300 bg-white p-4 text-[14px] leading-[21px] text-grey-800';
  if (making) {
    return (
      <section aria-label="Cover photo" className={box}>
        <div className="flex aspect-video w-full items-center justify-center gap-2 rounded-md bg-sand-100 text-sand-800">
          <Loader2 aria-hidden size={18} className="animate-spin" />
          Making the cover photo. This takes about a minute.
        </div>
      </section>
    );
  }
  if (!cover) {
    return (
      <section aria-label="Cover photo" className={box}>
        <p className="flex gap-2">
          <ImageIcon aria-hidden size={17} className="mt-0.5 shrink-0 text-sand-800" />
          The cover photo couldn&apos;t be made this time. The draft is unaffected; ask for a new photo below if you need one.
        </p>
      </section>
    );
  }

  const copyAlt = async () => {
    try {
      await navigator.clipboard.writeText(cover.alt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* select and copy by hand */
    }
  };

  return (
    <section aria-label="Cover photo" className={box}>
      <p className="mb-3 font-semibold text-ink">Cover photo</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- fal's own address, shown as it is */}
      <img src={cover.url} alt={cover.alt} className="aspect-video w-full rounded-md bg-sand-100 object-cover" />
      <p className="mt-3">
        <span className="text-[13px] text-sand-800">Description for screen readers: </span>
        {cover.alt}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-5">
        <a
          href={cover.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-1.5 font-medium text-ink underline underline-offset-4"
        >
          Open full size to save it <ExternalLink aria-hidden size={14} />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        <button type="button" onClick={copyAlt} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-ink underline underline-offset-4">
          {copied ? <Check aria-hidden size={14} /> : <Copy aria-hidden size={14} />}
          {copied ? 'Copied' : 'Copy the description'}
        </button>
      </div>
      <p className="mt-1 text-[13px] text-sand-800">
        Check faces, hands and any writing before using it. Save a copy to upload in the website editor.
      </p>
    </section>
  );
}
