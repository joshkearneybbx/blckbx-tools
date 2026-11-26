'use client';

import { useId, useState, type FormEvent } from 'react';
import { useHealth } from '@/components/ui';
import { useJson } from '../hooks';
import { Card, ErrorState, LoadingState } from '../ui';
import { CheckboxRow, Field, inputClass, PrimaryButton, RecentRuns, useRememberedName, useStartRun, type RunSummary } from './shared';
import { IMAGE_COST_NOTE } from './WritePage';

const COUNTS = [5, 10, 15];

export function IdeasPage() {
  const id = useId();
  const health = useHealth();
  const falReady = Boolean(health?.falConfigured);
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(10);
  const [backlog, setBacklog] = useState(false);
  const [image, setImage] = useState(false);
  const [name, setName] = useRememberedName();
  const { start, busy, error } = useStartRun();
  const history = useJson<{ runs: RunSummary[] }>('/api/skills/runs');
  const past = (history.data?.runs ?? []).filter((r) => r.skillId === 'blog-ideas').slice(0, 5);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void start(
      'blog-ideas',
      { topic: topic.trim(), count, create_opportunities: backlog ? 'yes' : 'no', generate_image: image && falReady ? 'yes' : 'no' },
      name
    );
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <Card title="Find ideas">
        <p className="-mt-2 mb-5 text-[14px] leading-[21px] text-grey-800">
          Suggests blog topics people are already searching for. Each idea says what evidence it&apos;s based on, such as Google searches that show
          us but don&apos;t get clicks, and the writer can draft whichever one you pick.
        </p>
        <form onSubmit={submit} className="max-w-xl space-y-5">
          <Field id={`${id}-topic`} label="Any area to focus on?" optional hint="Leave blank to look across everything BlckBx does.">
            <input
              id={`${id}-topic`}
              aria-describedby={`${id}-topic-hint`}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. school admin, Christmas gifting"
              maxLength={200}
              className={inputClass}
            />
          </Field>
          <fieldset>
            <legend className="text-[14px] font-semibold text-ink">How many ideas?</legend>
            <div className="mt-2 flex gap-2">
              {COUNTS.map((n) => (
                <label
                  key={n}
                  className={`inline-flex min-h-11 min-w-14 cursor-pointer items-center justify-center rounded-lg border px-4 text-[14px] font-medium has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink ${
                    count === n ? 'border-ink bg-ink text-sand-50' : 'border-sand-300 bg-white text-ink hover:border-sand-700'
                  }`}
                >
                  <input type="radio" name={`${id}-count`} value={n} checked={count === n} onChange={() => setCount(n)} className="sr-only" />
                  {n}
                </label>
              ))}
            </div>
            <p className="mt-1.5 text-[13px] text-sand-800">It may return fewer if there isn&apos;t enough evidence. Fewer good ideas beat filler.</p>
          </fieldset>
          <CheckboxRow
            id={`${id}-backlog`}
            checked={backlog}
            onChange={setBacklog}
            label="Add the best ideas to the ideas list"
            hint="Saves them under Website → Changes and ideas, so they aren't lost."
          />
          <CheckboxRow
            id={`${id}-image`}
            checked={image && falReady}
            onChange={setImage}
            disabled={!falReady}
            label="Allow a cover image if it drafts an article"
            hint={falReady ? IMAGE_COST_NOTE : "Not available yet: the image service isn't set up."}
          />
          <Field id={`${id}-name`} label="Your name" optional hint="Shown in the draft history.">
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
          {error && (
            <p role="alert" className="text-[14px] text-negative">
              {error}
            </p>
          )}
          <PrimaryButton busy={busy} busyText="Starting…">
            Find ideas
          </PrimaryButton>
        </form>
      </Card>

      <div className="space-y-6">
        <Card title="Where ideas come from">
          <ul className="list-disc space-y-2 pl-5 text-[14px] leading-[21px] text-grey-800 marker:text-sand-600">
            <li>Google Search Console: searches where we appear but few people click, and questions people ask.</li>
            <li>How our existing blog posts perform, so it doesn&apos;t suggest something we already cover well.</li>
            <li>Ideas based on the writer&apos;s judgement rather than data are labelled as such.</li>
            <li>It never promises rankings. Treat ideas as a shortlist to discuss.</li>
          </ul>
        </Card>
        <Card title="Earlier idea searches">
          {history.error ? (
            <ErrorState what="earlier searches" detail={history.error} onRetry={history.retry} />
          ) : history.loading && !history.data ? (
            <LoadingState label="earlier searches" rows={3} />
          ) : (
            <RecentRuns runs={past} empty="None yet." allHref="/blog/drafts" />
          )}
        </Card>
      </div>
    </div>
  );
}
