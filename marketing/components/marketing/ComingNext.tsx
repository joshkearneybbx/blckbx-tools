import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PageHeader } from './ui';

/** Holding page for a section whose redesign follows the Overview review. */
export function ComingNext({
  title,
  subtitle,
  summary,
  links = [],
}: {
  /** Omit inside a section that already has a header. */
  title?: string;
  subtitle?: string;
  summary: string;
  links?: { href: string; label: string; text: string }[];
}) {
  return (
    <>
      {title && <PageHeader title={title} subtitle={subtitle ? <p>{subtitle}</p> : undefined} />}
      <section className={`${title ? 'mt-8 ' : ''}rounded-lg bg-sand-100 p-6 sm:p-8`}>
        <h2 className="font-serif text-[28px] leading-[34px] text-ink">This page is being redesigned next</h2>
        <p className="mt-2 max-w-2xl text-[15px] leading-6 text-grey-800">{summary}</p>
      </section>
      {links.length > 0 && (
        <section aria-labelledby="existing-pages" className="mt-6">
          <h2 id="existing-pages" className="text-[15px] font-semibold text-ink">
            Detailed pages you can use now
          </h2>
          <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="flex h-full flex-col rounded-lg border border-sand-300 bg-white p-5 hover:border-sand-700">
                  <span className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-ink">
                    {l.label}
                    <ArrowRight aria-hidden size={15} />
                  </span>
                  <span className="mt-1 text-[14px] leading-[21px] text-grey-800">{l.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
