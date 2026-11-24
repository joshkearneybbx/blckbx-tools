import Link from 'next/link';

const AREAS = [
  {
    href: '/changes',
    title: 'Change log',
    text: 'Everything we changed on the website, when, and whether it helped. Log a change here so the dashboard can measure it.',
  },
  {
    href: '/backlog',
    title: 'Ideas to try',
    text: 'A ranked list of improvements, each with the evidence behind it. Move ideas from planned to done as they ship.',
  },
  {
    href: '/skills',
    title: 'AI helpers',
    text: 'Research blog topics, dig into a customer question, or write a blog draft, using the dashboard’s own data.',
  },
];

export default function IdeasPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="pre-heading">Plan and learn</p>
        <h1 className="heading-1 mt-1">Ideas</h1>
        <p className="body-copy mt-2 max-w-2xl">
          Track what we&apos;ve changed, what to try next, and whether it worked. Pair this with{' '}
          <Link href="/working" className="link">What&apos;s working</Link> to see which pages need help.
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-3">
        {AREAS.map((a) => (
          <Link key={a.href} href={a.href} className="surface block rounded-[var(--growth-radius)] p-5 transition-colors hover:border-[#1d1c1a]">
            <p className="heading-3">{a.title} →</p>
            <p className="body-copy mt-2">{a.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
