'use client';

import { useId, useState, type FormEvent } from 'react';
import { Check, Copy, ExternalLink, ImageIcon, Loader2, Search } from 'lucide-react';
import { coverFrom, splitDraft } from '@/lib/blog/handover';
import type { RealPhoto } from '@/lib/blog/unsplash';
import type { RunCover } from '@/lib/skillRunner';
import { useJson } from '../hooks';
import { inputClass, useRememberedName } from './shared';
import { withBase } from '@/lib/basePath';

interface Call {
  name: string;
  args: unknown;
  isError: boolean;
  durationMs?: number;
  output?: string;
}

/** People-focused searches: Unsplash leans towards scenery (buses, stations) unless asked for people. */
const SUGGESTIONS = ['businesswoman phone street', 'professional walking city', 'woman laptop train', 'man working late office', 'woman working late office'];

const link = 'inline-flex min-h-11 items-center gap-1.5 font-medium text-ink underline underline-offset-4';
const box = 'mb-6 rounded-lg border border-sand-300 bg-white p-4 text-[14px] leading-[21px] text-grey-800';

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={link}
      onClick={() =>
        void navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        })
      }
    >
      {done ? <Check aria-hidden size={14} /> : <Copy aria-hidden size={14} />}
      {done ? 'Copied' : label}
    </button>
  );
}

/** "Photo by Jane Smith on Unsplash", with the links Unsplash asks for. */
function Credit({ p }: { p: RealPhoto }) {
  return (
    <>
      Photo by{' '}
      <a href={p.authorUrl} target="_blank" rel="noreferrer" className="underline underline-offset-4">
        {p.author}
      </a>{' '}
      on{' '}
      <a href={p.photoUrl} target="_blank" rel="noreferrer" className="underline underline-offset-4">
        Unsplash
      </a>
    </>
  );
}

/** Ten real photos to choose from, with a search box and suggestions. */
function Picker({ runId, start, onChosen, onCancel }: { runId: string; start: string; onChosen: (c: RunCover) => void; onCancel: () => void }) {
  const id = useId();
  const [typed, setTyped] = useState(start);
  const [query, setQuery] = useState(start);
  const [selected, setSelected] = useState<RealPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name] = useRememberedName();
  const q = useJson<{ configured: boolean; photos: RealPhoto[] }>(query ? `/api/marketing/photos?q=${encodeURIComponent(query)}` : null);
  const photos = q.data?.photos ?? [];
  const suggestions = [...new Set([start, ...SUGGESTIONS])].filter(Boolean).slice(0, 6);

  const search = (e: FormEvent) => {
    e.preventDefault();
    if (typed.trim()) {
      setQuery(typed.trim());
      setSelected(null);
    }
  };

  async function choose() {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(withBase(`/api/skills/runs/${runId}/cover`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoId: selected.id, chosenBy: name }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "That photo couldn't be chosen just now. Try again shortly.");
      onChosen(json.cover as RunCover);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That photo couldn't be chosen just now.");
    } finally {
      setBusy(false);
    }
  }

  if (q.data && !q.data.configured) {
    return (
      <p className="mt-3">
        Real photos aren&apos;t set up yet. Ask the tech team to add the Unsplash key.{' '}
        <button type="button" onClick={onCancel} className="font-medium text-ink underline underline-offset-4">
          Close
        </button>
      </p>
    );
  }

  return (
    <div className="mt-3 border-t border-sand-200 pt-4">
      <form onSubmit={search} className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor={`${id}-q`} className="block text-[14px] font-semibold text-ink">
            Search real photos
          </label>
          <p id={`${id}-hint`} className="text-[13px] text-sand-800">
            Free photos from Unsplash. Plain words about a person work best, such as &ldquo;woman laptop train&rdquo;.
          </p>
          <input
            id={`${id}-q`}
            aria-describedby={`${id}-hint`}
            value={typed}
            maxLength={100}
            onChange={(e) => setTyped(e.target.value)}
            className={`${inputClass} mt-2`}
          />
        </div>
        <button type="submit" className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-4 text-[14px] font-medium text-sand-50">
          <Search aria-hidden size={15} /> Search
        </button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Suggested searches">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={query === s}
            onClick={() => {
              setTyped(s);
              setQuery(s);
              setSelected(null);
            }}
            className={`inline-flex min-h-11 items-center rounded-full border px-3.5 text-[13px] ${
              query === s ? 'border-ink bg-ink text-sand-50' : 'border-sand-300 bg-white text-ink hover:border-sand-700'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <p role="status" className="sr-only">
        {q.loading ? 'Searching…' : q.data ? `${photos.length} photos found` : ''}
      </p>
      {q.error ? (
        <p role="alert" className="mt-4 text-negative">
          {q.error}
        </p>
      ) : q.loading ? (
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} aria-hidden className="aspect-[3/2] animate-pulse rounded-md bg-sand-100" />
          ))}
        </div>
      ) : !photos.length ? (
        <p className="mt-4">No photos found. Try fewer or simpler words.</p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {photos.map((p, i) => (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={selected?.id === p.id}
                onClick={() => setSelected(p)}
                className={`block w-full overflow-hidden rounded-md outline-offset-2 ${
                  selected?.id === p.id ? 'ring-[3px] ring-ink ring-offset-2' : 'hover:opacity-90'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- Unsplash asks for its own image addresses */}
                <img src={p.thumb} alt={p.alt || `Photo ${i + 1} by ${p.author}`} loading="lazy" className="aspect-[3/2] w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={choose}
          disabled={!selected || busy}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-5 text-[14px] font-medium text-sand-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Use this photo'}
        </button>
        <button type="button" onClick={onCancel} className="inline-flex min-h-11 items-center px-1 text-[14px] font-medium text-ink underline underline-offset-4">
          Cancel
        </button>
        {selected && (
          <span className="text-[13px] text-sand-800">
            Selected: <Credit p={selected} />
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-negative">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * The draft's cover: a chosen real photo, else the AI photo from the photo step, with the option to
 * pick from ten real photos instead. Shows progress while an AI photo is being made.
 */
export function CoverPhoto({ runId, calls, running, output }: { runId: string; calls: Call[]; running: boolean; output: string }) {
  const saved = useJson<{ cover: RunCover | null }>(`/api/skills/runs/${runId}/cover`);
  const [override, setOverride] = useState<{ cover: RunCover | null } | null>(null);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const real = (override ?? saved.data)?.cover ?? null;

  const photoCalls = calls.filter((c) => c.name === 'generate_blog_image');
  const last = photoCalls[photoCalls.length - 1];
  const ai = coverFrom(photoCalls.map((c) => ({ toolName: c.name, output: c.output, args: c.args })));
  const making = Boolean(last) && last.durationMs === undefined && running;
  const { meta, title } = splitDraft(output);
  const start = (meta.photo_search || '').trim() || (title ? SUGGESTIONS[0] : '');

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
  // Nothing to show or choose until the draft is written.
  if (running || !output) return null;

  async function removeReal() {
    setError(null);
    const res = await fetch(withBase(`/api/skills/runs/${runId}/cover`), { method: 'DELETE' }).catch(() => null);
    if (res?.ok) setOverride({ cover: null });
    else setError("That didn't work. Try again shortly.");
  }

  const shown = real
    ? { url: real.photo.preview, full: real.photo.full, alt: real.photo.alt }
    : ai
      ? { url: ai.url, full: ai.url, alt: ai.alt }
      : null;

  return (
    <section aria-label="Cover photo" className={box}>
      <p className="mb-3 font-semibold text-ink">
        Cover photo{real ? ' (real photo)' : ai ? ' (made with AI)' : ''}
      </p>
      {shown ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- shown from its source, as Unsplash and fal provide it */}
          <img src={shown.url} alt={shown.alt} className="aspect-video w-full rounded-md bg-sand-100 object-cover" />
          {real && (
            <p className="mt-2 text-[13px] text-sand-800">
              <Credit p={real.photo} />. Free to use; keep this credit with the photo where you can.
            </p>
          )}
          {shown.alt && (
            <p className="mt-3">
              <span className="text-[13px] text-sand-800">Description for screen readers: </span>
              {shown.alt}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-5">
            <a href={shown.full} target="_blank" rel="noreferrer" className={link}>
              Open full size to save it <ExternalLink aria-hidden size={14} />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
            {shown.alt && <CopyButton text={shown.alt} label="Copy the description" />}
            {!picking && (
              <button type="button" onClick={() => setPicking(true)} className={link}>
                <Search aria-hidden size={14} /> {real ? 'Choose a different real photo' : 'Find a real photo instead'}
              </button>
            )}
            {real && !picking && (
              <button type="button" onClick={removeReal} className={link}>
                {ai ? 'Use the AI photo instead' : 'Remove this photo'}
              </button>
            )}
          </div>
          {!real && ai && (
            <p className="mt-1 text-[13px] text-sand-800">Check faces, hands and any writing before using it. Save a copy to upload in the website editor.</p>
          )}
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="flex gap-2">
            <ImageIcon aria-hidden size={17} className="mt-0.5 shrink-0 text-sand-800" />
            {last ? "The AI cover photo couldn't be made this time." : 'No cover photo yet.'}
          </p>
          {!picking && (
            <button type="button" onClick={() => setPicking(true)} className={link}>
              <Search aria-hidden size={14} /> Find a real photo
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-negative">
          {error}
        </p>
      )}
      {picking && (
        <Picker
          runId={runId}
          start={start}
          onCancel={() => setPicking(false)}
          onChosen={(c) => {
            setOverride({ cover: c });
            setPicking(false);
          }}
        />
      )}
    </section>
  );
}
