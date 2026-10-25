'use client';

import { skills, skillLimits } from '@/skills.config';

export default function SkillsPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="pre-heading">Pi skills</p>
        <h1 className="heading-1 mt-1">Skills</h1>
        <p className="body-copy mt-2 max-w-2xl">
          Run Pi skills grounded in the dashboard&apos;s own data. Tools are read-only except{' '}
          <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1">create_opportunity</code>; skills can
          never run <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1">bash</code>,{' '}
          <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1">write</code>, or{' '}
          <code className="border border-[#e7e5e4] bg-[#f7f5f2] px-1">edit</code>.
        </p>
      </div>

      <div
        role="status"
        className="px-4 py-3 text-sm text-[#404040]"
        style={{ background: 'var(--wash)', borderLeft: '3px solid var(--taupe)' }}
      >
        <strong className="text-[#171717]">Not wired yet.</strong> The Pi Durable runtime (spec section 13)
        needs the <code className="border border-[#e7e5e4] bg-white px-1">@earendil-works/pi-durable</code>{' '}
        integration and pinned packages before runs can start. The skills below are configured and ready to
        enable.
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {skills.map((s) => (
          <div key={s.id} className="surface p-5">
            <h2 className="heading-3">{s.name}</h2>
            <p className="mt-1 text-sm text-[#404040]">{s.description}</p>
            <form className="mt-4 space-y-3" onSubmit={(e) => e.preventDefault()}>
              {s.inputs.map((input) => (
                <label key={input.name} className="block">
                  <span className="pre-heading-sm">
                    {input.label}
                    {input.required && <span style={{ color: 'var(--neg)' }}> *</span>}
                  </span>
                  <input
                    type={input.type}
                    name={input.name}
                    defaultValue={input.default}
                    required={input.required}
                    disabled
                    className="field mt-1 w-full opacity-50"
                  />
                </label>
              ))}
              <button type="button" disabled className="btn-primary w-full justify-center opacity-45">
                Run skill (not wired yet) <span aria-hidden>→</span>
              </button>
            </form>
            <p className="mt-3 text-xs text-[#696969]">
              Tools: {s.tools.join(', ')} · limit {skillLimits.maxConcurrentPerUser} concurrent,{' '}
              {skillLimits.dailyRunsPerUser}/day, {skillLimits.timeoutMinutes} min timeout
            </p>
          </div>
        ))}
      </div>

      <section>
        <h2 className="heading-2">Run history</h2>
        <p className="body-copy mt-1">
          No runs yet. Runs will appear here with inputs, output, and any opportunities created.
        </p>
      </section>
    </div>
  );
}
