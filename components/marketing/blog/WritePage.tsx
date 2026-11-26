'use client';

import { useId, useState, type FormEvent } from 'react';
import { useHealth } from '@/components/ui';
import { useJson } from '../hooks';
import { Card, DataState, ErrorState, LoadingState } from '../ui';
import {
  CheckboxRow,
  Field,
  inputClass,
  PrimaryButton,
  RecentRuns,
  useRememberedName,
  useStartRun,
  type RunSummary,
} from './shared';

/** Fal's published price for the current image model; the spec asks for a configured price, never a guess. */
export const IMAGE_COST_NOTE = 'Costs a little extra: about $0.003 per image megapixel (fal.ai FLUX schnell), usually under 1p.';

const STEPS = [
  {
    title: 'The writer researches and drafts',
    text: 'It looks at what people search for on Google and how our existing posts do, then writes a full post. This takes a few minutes. You can watch it, stop it or give it extra instructions while it works.',
  },
  {
    title: 'You review it',
    text: 'Read the draft, ask for changes, and check every claim marked [VERIFY]. Remove the marker once the fact is confirmed.',
  },
  {
    title: 'It goes to the website for review',
    text: 'For now, copy the finished draft into the website editor by hand. The AI never publishes anything.',
  },
];

export function WritePage() {
  const id = useId();
  const health = useHealth();
  const falReady = Boolean(health?.falConfigured);
  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState('');
  const [name, setName] = useRememberedName();
  const [image, setImage] = useState(false);
  const { start, busy, error } = useStartRun();
  const history = useJson<{ runs: RunSummary[] }>('/api/skills/runs');
  const drafts = (history.data?.runs ?? []).filter((r) => r.skillId === 'blog-draft').slice(0, 5);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    void start('blog-draft', { topic: topic.trim(), audience: audience.trim(), generate_image: image && falReady ? 'yes' : 'no' }, name);
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <Card title="Write a draft">
        <p className="-mt-2 mb-5 text-[14px] leading-[21px] text-grey-800">
          Give the writer a topic and it drafts a full blog post in the BlckBx style. Drafts are saved here and nothing is published.
        </p>
        <form onSubmit={submit} className="max-w-xl space-y-5" noValidate={false}>
          <Field id={`${id}-topic`} label="What should the post be about?">
            <input
              id={`${id}-topic`}
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. How to plan a stress-free family holiday"
              maxLength={300}
              className={inputClass}
            />
          </Field>
          <Field id={`${id}-audience`} label="Who is it for, or what angle?" optional hint="Helps the writer pitch it right.">
            <input
              id={`${id}-audience`}
              aria-describedby={`${id}-audience-hint`}
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="e.g. busy parents juggling work and school admin"
              maxLength={300}
              className={inputClass}
            />
          </Field>
          <Field id={`${id}-name`} label="Your name" optional hint="Shown in the draft history. Remembered on this computer.">
            <input
              id={`${id}-name`}
              aria-describedby={`${id}-name-hint`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              maxLength={60}
              className={`${inputClass} max-w-xs`}
            />
          </Field>
          <CheckboxRow
            id={`${id}-image`}
            checked={image && falReady}
            onChange={setImage}
            disabled={!falReady}
            label="Also create a cover image"
            hint={falReady ? `${IMAGE_COST_NOTE} Check the image before using it.` : "Not available yet: the image service isn't set up."}
          />
          {error && (
            <p role="alert" className="text-[14px] text-negative">
              {error}
            </p>
          )}
          <PrimaryButton busy={busy} disabled={!topic.trim()} busyText="Starting…">
            Write the draft
          </PrimaryButton>
        </form>
      </Card>

      <div className="space-y-6">
        <Card title="What happens next">
          <ol className="space-y-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-3">
                <span aria-hidden className="figures flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sand-100 text-[13px] font-semibold text-ink">
                  {i + 1}
                </span>
                <div>
                  <p className="text-[14px] font-semibold text-ink">{s.title}</p>
                  <p className="mt-0.5 text-[14px] leading-[21px] text-grey-800">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-5">
            <DataState kind="not_connected" title="Send to the website for review: coming later">
              A button that puts the draft into the website editor as an unpublished page, for an editor to check and publish. The website side
              hasn&apos;t been built yet.
            </DataState>
          </div>
        </Card>

        <Card title="Recent drafts">
          {history.error ? (
            <ErrorState what="your drafts" detail={history.error} onRetry={history.retry} />
          ) : history.loading && !history.data ? (
            <LoadingState label="drafts" rows={3} />
          ) : (
            <RecentRuns runs={drafts} empty="No drafts yet. Your first one will appear here." allHref="/blog/drafts" />
          )}
        </Card>
      </div>
    </div>
  );
}
