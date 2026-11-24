'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { BlogTable, type BlogRowData } from '@/components/BlogTable';
import { Panel } from '@/components/Panel';
import { usePanel } from '@/components/usePanel';
import { Notice, PageIntro, useHealth, websiteTracked } from '@/components/ui';

interface RunSummary { id: string; skillId: string; status: string; requestedBy: string; inputs: Record<string, unknown>; startedAt: string }
interface BlogResponse { rows: BlogRowData[]; unmatched: { path: string; sources: string[] }[] }

export default function BlogPage() {
  const router = useRouter();
  const health = useHealth();
  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState('');
  const [name, setName] = useState('');
  const [image, setImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<RunSummary[]>([]);
  const posts = usePanel<BlogResponse>('/api/posthog/blog-analytics', 90, null);
  const tracked = websiteTracked(health);

  useEffect(() => {
    fetch('/api/skills/runs')
      .then((r) => r.json())
      .then((d) => setDrafts((d.runs ?? []).filter((r: RunSummary) => r.skillId === 'blog-draft')))
      .catch(() => setDrafts([]));
  }, []);

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setBusy(true);
    setError(null);
    const res = await fetch('/api/skills/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        skillId: 'blog-draft',
        requestedBy: name,
        inputs: { topic: topic.trim(), audience: audience.trim(), generate_image: image ? 'yes' : 'no' },
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(false);
      setError(json.error ?? 'The draft could not be started.');
      return;
    }
    router.push(`/skills?run=${json.id}`);
  };

  const rows = (posts.data?.rows ?? []).map((r) => (tracked ? r : { ...r, pageviews: null, readers: null, avgTimeOnPageSeconds: null, signupsFromReaders: null, readerToSignupRate: null }));

  return (
    <div className="space-y-6">
      <PageIntro eyebrow="Content" title="Blog">
        Write a new blog post draft with AI, optionally with a featured image. Drafts stay here for review.
      </PageIntro>
      <Notice>Publishing to the website is switched off for now. Review the draft, check anything marked [VERIFY], then add it to the website by hand.</Notice>

      <Panel title="Write a new draft" source="AI writer · Search Console">
        <form onSubmit={start} className="max-w-2xl space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-[#1d1c1a]">What should the post be about?</span>
            <input required value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. How to plan a stress-free family holiday" className="mt-1 w-full rounded border border-[#d6d1c9] bg-white px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-[#1d1c1a]">Who is it for, or any angle to take? <span className="font-normal text-[#706c67]">(optional)</span></span>
            <input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="e.g. busy parents juggling work and school admin" className="mt-1 w-full rounded border border-[#d6d1c9] bg-white px-3 py-2" />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-[#1d1c1a]">Your name <span className="font-normal text-[#706c67]">(optional, shown in the draft history)</span></span>
            <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded border border-[#d6d1c9] bg-white px-3 py-2" />
          </label>
          <label className={`flex items-start gap-2 text-sm ${health?.falConfigured ? '' : 'opacity-60'}`}>
            <input type="checkbox" className="mt-1" checked={image} disabled={!health?.falConfigured} onChange={(e) => setImage(e.target.checked)} />
            <span>
              <span className="font-medium text-[#1d1c1a]">Also create one featured image with fal.ai</span>
              <span className="block text-[#706c67]">
                {health?.falConfigured
                  ? 'Paid, usually well under 1 cent per image (FLUX schnell, about $0.003 per megapixel). Review the image before using it.'
                  : 'Not set up yet. Ask the dashboard admin to add the fal.ai key.'}
              </span>
            </span>
          </label>
          {error && <p className="text-sm text-[#b73e38]" role="alert">{error}</p>}
          <button type="submit" disabled={busy || !topic.trim()} className="rounded bg-[#1d1c1a] px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
            {busy ? 'Starting…' : 'Write the draft'}
          </button>
          <p className="text-xs text-[#706c67]">Takes a few minutes. You&apos;ll see it being written and can ask for changes when it&apos;s done.</p>
        </form>
      </Panel>

      <Panel title="Recent drafts" source="Draft history">
        {drafts.length === 0 ? <p className="body-copy">No drafts yet.</p> : (
          <ul className="space-y-2 text-sm">
            {drafts.slice(0, 10).map((d) => (
              <li key={d.id} className="flex flex-wrap items-baseline justify-between gap-2 border-t border-[#e4e0da] pt-2">
                <Link href={`/skills?run=${d.id}`} className="link">{String(d.inputs.topic ?? 'Untitled draft')}</Link>
                <span className="text-xs text-[#706c67]">{d.status} · {d.requestedBy} · {new Date(d.startedAt).toLocaleDateString('en-GB')}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="How existing posts are doing" source={tracked ? 'Search Console + PostHog · last 90 days' : 'Search Console · last 90 days (reader numbers once PostHog is connected)'} loading={posts.loading} error={posts.error} onRetry={posts.retry}>
        {posts.data && <BlogTable rows={rows} unmatched={posts.data.unmatched.filter((u) => !u.sources.includes('posthog'))} />}
      </Panel>
    </div>
  );
}
