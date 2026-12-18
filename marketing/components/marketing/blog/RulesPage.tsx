'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { withBase } from '@/lib/basePath';
import { useJson } from '../hooks';
import { Field, inputClass, useRememberedName } from './shared';

interface VersionInfo {
  id: string;
  savedAt: string;
  savedBy: string;
  note: string | null;
}

interface DocSummary {
  id: string;
  label: string;
  description: string;
  kind: 'reference' | 'helper';
  current: VersionInfo | null;
}

interface DocDetail extends DocSummary {
  body: string;
  versionId: string;
  versions: VersionInfo[];
  required: { text: string; why: string }[];
  canSave: boolean;
  you: string | null;
}

const ORIGINAL = 'original';

/** The word-processor editor runs in the browser only. */
const RulesEditor = dynamic(() => import('./RulesEditor'), {
  ssr: false,
  loading: () => (
    <div role="status" className="h-[480px] animate-pulse rounded-lg bg-sand-100">
      <span className="sr-only">Loading the editor…</span>
    </div>
  ),
});

function when(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Europe/London',
  });
}

function lastChanged(v: VersionInfo | null): string {
  return v ? `Changed ${when(v.savedAt)} by ${v.savedBy}` : 'Original, not changed yet';
}

const secondaryButton =
  'inline-flex h-11 items-center rounded-lg border border-sand-300 bg-white px-4 text-[14px] font-medium text-ink hover:border-sand-700 disabled:cursor-not-allowed disabled:opacity-60';
const linkButton = 'text-[13px] font-medium text-ink underline underline-offset-4 hover:text-sand-800 disabled:opacity-60';

/**
 * Blog writer → Writing rules: the team edits the documents the AI writer follows. Every save is a new
 * version (who, when, what changed); the newest is what the next run uses, and any earlier one, or the
 * original, can be loaded back and saved again.
 */
export function RulesPage() {
  const list = useJson<{ docs: DocSummary[] }>('/api/writing-rules');
  const [selected, setSelected] = useState('messaging-framework');
  const loaded = useJson<DocDetail>(`/api/writing-rules/${selected}`);
  const docs = list.data?.docs ?? null;
  const listError = list.error ?? null;
  const doc = loaded.data ?? null;
  const docError = loaded.error ?? null;
  // Edits belong to the version they started from: when a newer version loads (after saving, or after
  // someone else saved), the editor shows that instead.
  const docKey = doc ? `${doc.id}:${doc.versionId}` : '';
  const inUse = doc?.body ?? '';
  // What is open in the editor: the version in use, or an earlier one someone chose to look at. `n` reopens it.
  const [opened, setOpened] = useState<{ key: string; text: string; n: number } | null>(null);
  const shown = opened?.key === docKey ? opened : { key: docKey, text: inUse, n: 0 };
  const editorKey = `${docKey}:${shown.n}`;
  // The editor tidies the text as it opens (for example how bullets are marked). The tidied version in use is
  // the baseline, so opening a document never counts as a change.
  const [baseline, setBaseline] = useState<{ key: string; md: string } | null>(null);
  const [edited, setEdited] = useState<{ key: string; md: string } | null>(null);
  const baselineMd = baseline?.key === docKey ? baseline.md : inUse;
  const draft = edited?.key === editorKey ? edited.md : shown.text;
  const [plainWanted, setPlainWanted] = useState(false);
  const [editorFailed, setEditorFailed] = useState<{ key: string; message: string } | null>(null);
  const failed = editorFailed?.key === docKey ? editorFailed.message : null;
  const plain = plainWanted || failed !== null;

  const onEditorChange = (md: string, initial: boolean) => {
    if (initial && draft === inUse) setBaseline((b) => (b?.key === docKey ? b : { key: docKey, md }));
    setEdited({ key: editorKey, md });
  };
  const reopen = (text: string) => {
    setOpened({ key: docKey, text, n: shown.n + 1 });
    setEdited(null);
  };
  const [note, setNote] = useState('');
  const [name, setName] = useRememberedName();
  const [saving, setSaving] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [conflict, setConflict] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const dirty = doc !== null && draft !== baselineMd;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const okToLeave = () => !dirty || window.confirm('You have changes that aren’t saved. Discard them?');

  const choose = (id: string) => {
    if (id === selected || !okToLeave()) return;
    setStatus(null);
    setNote('');
    setProblems([]);
    setConflict(false);
    setOpened(null);
    setEdited(null);
    setSelected(id);
  };

  const loadVersion = async (versionId: string, label: string) => {
    if (!doc || !okToLeave()) return;
    setProblems([]);
    try {
      const res = await fetch(withBase(`/api/writing-rules/${doc.id}/versions/${versionId}`), { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      if (json.body === doc.body) {
        setStatus(`${label} is the same as the version in use now.`);
      } else {
        reopen(json.body);
        setNote(versionId === ORIGINAL ? 'Back to the original' : `Back to the version from ${label}`);
        setStatus(`Loaded ${label}. Check it, then save to make it the version the writer uses.`);
      }
    } catch (err) {
      setProblems([err instanceof Error && err.message ? err.message : "That version couldn't be loaded."]);
    }
  };

  const save = async () => {
    if (!doc || !dirty || saving) return;
    setSaving(true);
    setProblems([]);
    setStatus(null);
    try {
      const res = await fetch(withBase(`/api/writing-rules/${doc.id}`), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: draft, note, name, baseVersionId: doc.versionId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProblems(json.problems ?? ["Your changes couldn't be saved. Try again in a moment."]);
        setConflict(res.status === 409);
        return;
      }
      setNote('');
      setConflict(false);
      loaded.retry();
      list.retry();
      setStatus('Saved. The next draft or idea search uses this version. Drafts already written don’t change.');
    } catch {
      setProblems(["Couldn't reach the dashboard. Check your connection and try again."]);
    } finally {
      setSaving(false);
    }
  };

  const reloadAfterConflict = () => {
    if (!doc || !window.confirm('Reloading shows the newer version and discards your unsaved changes. Copy anything you want to keep first.')) return;
    setStatus(null);
    setProblems([]);
    setConflict(false);
    setOpened(null);
    setEdited(null);
    loaded.retry();
  };

  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-[14px] leading-[21px] text-grey-800">
        These are the instructions the AI writer follows. Anyone with access to Marketing can change them. Changes apply to the next draft or
        idea search; drafts already written stay as they are. Every save is kept, so you can always go back to an earlier version or the
        original.
      </p>

      {listError && (
        <p role="alert" className="text-[14px] text-negative">
          {listError}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
        <nav aria-label="Writing rules documents">
          <ul className="space-y-2">
            {(docs ?? []).map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => choose(d.id)}
                  aria-current={d.id === selected ? 'page' : undefined}
                  className={`w-full rounded-lg border px-4 py-3 text-left ${
                    d.id === selected ? 'border-ink bg-white' : 'border-sand-300 bg-sand-50 hover:border-sand-700'
                  }`}
                >
                  <span className="block text-[14px] font-semibold text-ink">{d.label}</span>
                  <span className="mt-0.5 block text-[12px] leading-[17px] text-sand-800">{lastChanged(d.current)}</span>
                </button>
              </li>
            ))}
            {!docs && !listError && <li className="h-40 animate-pulse rounded-lg bg-sand-100" />}
          </ul>
        </nav>

        <section aria-labelledby="rules-doc-title" className="min-w-0 space-y-5">
          {docError && (
            <p role="alert" className="text-[14px] text-negative">
              {docError}
            </p>
          )}
          {!doc && !docError && (
            <div role="status" className="h-[420px] animate-pulse rounded-lg bg-sand-100">
              <span className="sr-only">Loading…</span>
            </div>
          )}
          {doc && (
            <>
              <div>
                <h2 id="rules-doc-title" className="font-serif text-[28px] leading-[32px] text-ink">
                  {doc.label}
                </h2>
                <p className="mt-1 text-[14px] leading-[21px] text-grey-800">{doc.description}</p>
                {doc.required.length > 0 && (
                  <details className="mt-2 text-[13px] leading-[19px] text-sand-800">
                    <summary className="cursor-pointer">What has to stay in this document</summary>
                    <ul className="mt-2 list-disc space-y-1 pl-5">
                      {doc.required.map((r) => (
                        <li key={r.text}>
                          <code className="rounded bg-sand-100 px-1">{r.text}</code>: {r.why}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>

              {!doc.canSave && (
                <p role="status" className="rounded-lg bg-sand-100 px-4 py-3 text-[14px] text-ink">
                  The dashboard&apos;s database isn&apos;t set up here, so you can read these but not save changes.
                </p>
              )}

              {failed && (
                <p role="status" className="rounded-lg bg-sand-100 px-4 py-3 text-[14px] text-ink">
                  This document couldn&apos;t open in the normal editor, so it&apos;s shown as plain text. You can still edit and save it.
                </p>
              )}

              {plain ? (
                <div>
                  <label htmlFor="rules-text" className="sr-only">
                    {doc.label} text
                  </label>
                  <textarea
                    id="rules-text"
                    value={draft}
                    onChange={(e) => {
                      setEdited({ key: editorKey, md: e.target.value });
                      setStatus(null);
                    }}
                    spellCheck
                    rows={28}
                    className="block min-h-[420px] w-full rounded-lg border border-sand-300 bg-white p-4 font-mono text-[13px] leading-[20px] text-ink hover:border-sand-700"
                  />
                  <p className="mt-1 text-[12px] text-sand-800">
                    Plain text shows the formatting codes: # starts a heading, ** around words makes them bold, - starts a bullet point.
                  </p>
                </div>
              ) : (
                <div data-rules-editor>
                  <RulesEditor
                    key={editorKey}
                    markdown={draft}
                    onChange={(md, initial) => {
                      onEditorChange(md, initial);
                      if (!initial) setStatus(null);
                    }}
                    onError={(message) => setEditorFailed({ key: docKey, message })}
                  />
                  <p className="mt-1 text-[12px] text-sand-800">
                    Use the toolbar for headings, bold, bullet points, links and tables. Grey boxes are exact layouts the AI copies as
                    written, so change them with care.
                  </p>
                </div>
              )}
              {!failed && (
                <button type="button" onClick={() => setPlainWanted((p) => !p)} className={linkButton}>
                  {plain ? 'Back to the normal editor' : 'Edit as plain text (shows the formatting codes)'}
                </button>
              )}

              <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
                <Field id="rules-note" label="What did you change?" optional>
                  <input id="rules-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className={inputClass} />
                </Field>
                {!doc.you && (
                  <Field id="rules-name" label="Your name" optional>
                    <input id="rules-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className={inputClass} />
                  </Field>
                )}
              </div>

              {problems.length > 0 && (
                <div role="alert" className="rounded-lg border border-negative/40 bg-white px-4 py-3 text-[14px] text-negative">
                  <p className="font-semibold">{conflict ? 'Someone else changed this' : 'This can’t be saved yet'}</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {problems.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                  {conflict && (
                    <button type="button" onClick={reloadAfterConflict} className={`${linkButton} mt-2`}>
                      Reload the newer version
                    </button>
                  )}
                </div>
              )}
              {status && (
                <p role="status" className="text-[14px] text-ink">
                  {status}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={save}
                  disabled={!dirty || saving || !doc.canSave}
                  className="inline-flex h-11 items-center rounded-lg bg-ink px-5 text-[14px] font-medium text-sand-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    reopen(inUse);
                    setProblems([]);
                    setStatus(null);
                  }}
                  disabled={!dirty || saving}
                  className={secondaryButton}
                >
                  Discard changes
                </button>
                <span className="text-[13px] text-sand-800">{dirty ? 'Unsaved changes' : lastChanged(doc.versions[0] ?? null)}</span>
              </div>

              <div>
                <h3 className="text-[14px] font-semibold text-ink">Earlier versions</h3>
                <p className="text-[13px] leading-[18px] text-sand-800">
                  Load one into the editor to look at it. Saving it makes it the version the writer uses; nothing is lost.
                </p>
                <ul className="mt-3 divide-y divide-sand-200 rounded-lg border border-sand-300 bg-white">
                  {doc.versions.map((v, i) => (
                    <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-[14px] text-ink">
                          {when(v.savedAt)} · {v.savedBy}
                          {i === 0 && <span className="ml-2 rounded bg-sand-100 px-1.5 py-0.5 text-[12px] font-medium">In use</span>}
                        </p>
                        {v.note && <p className="text-[13px] text-sand-800">{v.note}</p>}
                      </div>
                      {i > 0 && (
                        <button type="button" onClick={() => loadVersion(v.id, when(v.savedAt))} className={linkButton}>
                          Load this version
                        </button>
                      )}
                    </li>
                  ))}
                  <li className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <div>
                      <p className="text-[14px] text-ink">
                        Original
                        {doc.versions.length === 0 && (
                          <span className="ml-2 rounded bg-sand-100 px-1.5 py-0.5 text-[12px] font-medium">In use</span>
                        )}
                      </p>
                      <p className="text-[13px] text-sand-800">The version that came with the dashboard.</p>
                    </div>
                    {doc.versions.length > 0 && (
                      <button type="button" onClick={() => loadVersion(ORIGINAL, 'the original')} className={linkButton}>
                        Load the original
                      </button>
                    )}
                  </li>
                </ul>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
