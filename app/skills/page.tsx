'use client';

import { skills, skillLimits } from '@/skills.config';

export default function SkillsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Skills</h1>
        <p className="text-sm text-zinc-500">
          Run Pi skills grounded in the dashboard&apos;s own data. Tools are read-only except{' '}
          <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">create_opportunity</code>; skills can
          never run <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">bash</code>,{' '}
          <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">write</code>, or{' '}
          <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">edit</code>.
        </p>
      </div>

      <div
        role="status"
        className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
      >
        <strong>Not wired yet.</strong> The Pi Durable runtime (spec section 13) needs the{' '}
        <code>@earendil-works/pi-durable</code> integration and pinned packages before runs can start. The
        skills below are configured and ready to enable.
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {skills.map((s) => (
          <div key={s.id} className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-sm font-semibold">{s.name}</h2>
            <p className="mt-1 text-sm text-zinc-500">{s.description}</p>
            <form className="mt-3 space-y-2" onSubmit={(e) => e.preventDefault()}>
              {s.inputs.map((input) => (
                <label key={input.name} className="block text-xs text-zinc-500">
                  {input.label}
                  {input.required && <span className="text-red-500"> *</span>}
                  <input
                    type={input.type}
                    name={input.name}
                    defaultValue={input.default}
                    required={input.required}
                    disabled
                    className="mt-1 w-full rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-sm text-zinc-400 dark:border-zinc-700 dark:bg-zinc-800"
                  />
                </label>
              ))}
              <button
                type="button"
                disabled
                className="w-full rounded-md bg-zinc-200 px-3 py-1.5 text-sm font-medium text-zinc-400 dark:bg-zinc-800"
              >
                Run skill (not wired yet)
              </button>
            </form>
            <p className="mt-2 text-[11px] text-zinc-400">
              Tools: {s.tools.join(', ')} · limit {skillLimits.maxConcurrentPerUser} concurrent,{' '}
              {skillLimits.dailyRunsPerUser}/day, {skillLimits.timeoutMinutes} min timeout
            </p>
          </div>
        ))}
      </div>

      <section>
        <h2 className="text-sm font-semibold">Run history</h2>
        <p className="mt-1 text-sm text-zinc-400">No runs yet. Runs will appear here with inputs, output, and any opportunities created.</p>
      </section>
    </div>
  );
}
