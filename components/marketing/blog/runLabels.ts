/**
 * Plain-English wording for the AI writer's run screen. Pure, so it is tested
 * without a browser.
 */

/** What each tool the writer can use means to a non-technical reader. */
export const STEP_LABELS: Record<string, string> = {
  gsc_queries: 'Checked what people search for on Google',
  gsc_pages: 'Checked how our pages do on Google',
  blog_performance: 'Checked how our blog posts are doing',
  posthog_hogql: 'Checked the website analytics',
  funnel: 'Checked the sign-up journey',
  opportunities_list: 'Read the ideas list',
  seo_changes: 'Read the website change log',
  create_opportunity: 'Added an idea to the ideas list',
  generate_blog_image: 'Created a cover image',
};

/** The same steps while they are happening. */
export const STEP_ACTIVE_LABELS: Record<string, string> = {
  gsc_queries: 'Checking what people search for on Google',
  gsc_pages: 'Checking how our pages do on Google',
  blog_performance: 'Checking how our blog posts are doing',
  posthog_hogql: 'Checking the website analytics',
  funnel: 'Checking the sign-up journey',
  opportunities_list: 'Reading the ideas list',
  seo_changes: 'Reading the website change log',
  create_opportunity: 'Adding an idea to the ideas list',
  generate_blog_image: 'Making the cover photo. This takes about a minute',
};

export interface StepInput {
  name: string;
  isError: boolean;
  done: boolean;
}

export interface Step {
  label: string;
  /** Wording while it is still happening. */
  activeLabel: string;
  count: number;
  /** Still working on at least one. */
  inProgress: boolean;
  /** At least one attempt didn't work. */
  hadProblem: boolean;
}

/** Groups repeated steps (for example four Google search checks), in first-seen order. */
export function summariseSteps(calls: StepInput[]): Step[] {
  const steps = new Map<string, Step>();
  for (const c of calls) {
    const label = STEP_LABELS[c.name] ?? 'Looked something up';
    const activeLabel = STEP_ACTIVE_LABELS[c.name] ?? 'Looking something up';
    const s = steps.get(label) ?? { label, activeLabel, count: 0, inProgress: false, hadProblem: false };
    s.count += 1;
    if (!c.done) s.inProgress = true;
    if (c.isError) s.hadProblem = true;
    steps.set(label, s);
  }
  return [...steps.values()];
}

/** The run's title: its topic or question, not the helper's name. */
export function runHeading(inputs: Record<string, unknown> | undefined, helperName: string): string {
  if (!inputs) return helperName;
  if (inputs.continuedFrom) return 'Follow-up';
  const topic = String(inputs.topic ?? inputs.question ?? '').trim();
  return topic || helperName;
}

/** Server notes and errors, reworded where they are technical. */
export function friendlyNote(note: string): string {
  if (note === 'Run was stopped.') return 'You stopped this. Anything written so far is kept.';
  const timeout = /^Run timed out after (\d+) minutes\.$/.exec(note);
  if (timeout) return `This stopped after ${timeout[1]} minutes, the time limit. Anything written so far is kept; ask for changes below to carry on.`;
  if (note.startsWith('Error:')) return 'Something went wrong while writing. Anything written so far is kept; you can ask it to try again below.';
  return note;
}

/** How long ago, in words. */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const s = Math.max(1, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ${h === 1 ? 'hour' : 'hours'} ago`;
  const d = Math.round(h / 24);
  return `${d} ${d === 1 ? 'day' : 'days'} ago`;
}
