'use client';

import { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';
import { splitDraft } from '@/lib/blog/handover';

const FIELDS: { key: string; label: string }[] = [
  { key: 'title', label: 'Title' },
  { key: 'slug', label: 'Slug (web address)' },
  { key: 'standfirst', label: 'Standfirst' },
  { key: 'seo_title', label: 'SEO title' },
  { key: 'search_description', label: 'Search description' },
];

/**
 * Copies a finished draft for the website editor: the article alone (no details block, no notes for
 * the editor) as formatted text, so headings, bold, lists and links survive the paste. Plain text is
 * included for anything that can't take formatting.
 */
export function CopyForWebsite({ output }: { output: string }) {
  const { meta, body, title } = splitDraft(output);
  const html = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const done = (key: string) => {
    setCopied(key);
    setFailed(false);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 2000);
  };

  async function copyArticle() {
    try {
      const markup = html.current?.innerHTML ?? '';
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([markup], { type: 'text/html' }),
            'text/plain': new Blob([html.current?.innerText ?? body], { type: 'text/plain' }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(html.current?.innerText ?? body);
      }
      done('article');
    } catch {
      setFailed(true);
    }
  }

  async function copyField(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      done(key);
    } catch {
      setFailed(true);
    }
  }

  const values: Record<string, string> = { ...meta, title: meta.title || title };
  const fields = FIELDS.filter((f) => values[f.key]);
  const icon = (key: string) => (copied === key ? <Check aria-hidden size={15} /> : <Copy aria-hidden size={15} />);

  return (
    <section aria-label="Copy for the website" className="rounded-lg border border-sand-300 bg-white p-4 text-[14px] leading-[21px] text-grey-800">
      <p className="font-semibold text-ink">Copy for the website</p>
      <p className="mt-1">
        Copies the article only, with its headings, bold, lists and links, ready to paste into the website editor. The details at the top
        and the notes for the editor are left out.
      </p>
      <button
        type="button"
        onClick={copyArticle}
        className="mt-3 inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-5 text-[14px] font-medium text-sand-50"
      >
        {icon('article')}
        {copied === 'article' ? 'Article copied' : 'Copy the article'}
      </button>
      {fields.length > 0 && (
        <ul className="mt-4 divide-y divide-sand-200 border-y border-sand-200">
          {fields.map((f) => (
            <li key={f.key} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0">
                <span className="block text-[13px] text-sand-800">{f.label}</span>
                <span className="block text-ink [overflow-wrap:anywhere]">{values[f.key]}</span>
              </div>
              <button
                type="button"
                onClick={() => copyField(f.key, values[f.key])}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-[13px] font-medium text-ink underline underline-offset-4"
              >
                {icon(f.key)}
                {copied === f.key ? 'Copied' : 'Copy'}
                <span className="sr-only"> {f.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {failed && (
        <p role="alert" className="mt-2 text-negative">
          Couldn&apos;t copy. Your browser may have blocked it; select the text and copy it instead.
        </p>
      )}
      <p role="status" className="sr-only">
        {copied ? 'Copied' : ''}
      </p>
      {/* Plain HTML of the article, read when copying. Off screen (not display:none, so line breaks survive in the plain-text copy) and hidden from screen readers. */}
      <div ref={html} aria-hidden inert className="pointer-events-none fixed top-0 -left-[10000px] w-[600px]">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{body}</ReactMarkdown>
      </div>
    </section>
  );
}
