'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';

export interface SectionTab {
  href: string;
  label: string;
  /** Other addresses that belong to this tab (e.g. sub-pages). */
  also?: string[];
  /** Only this exact address, not pages under it (when a sibling tab lives below it). */
  exact?: boolean;
}

/**
 * Tabs across the pages of one section. Each tab is a real page with its own
 * address, so these are navigation links (aria-current), not an ARIA tablist.
 */
export function SectionTabs({ tabs, label }: { tabs: SectionTab[]; label: string }) {
  const pathname = usePathname();
  const activeRef = useRef<HTMLAnchorElement>(null);

  // On narrow screens the tab row scrolls; keep the current tab in view.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [pathname]);

  return (
    <nav aria-label={label} className="mt-6 border-b border-sand-300">
      <ul className="-mb-px flex gap-x-7 overflow-x-auto [scrollbar-width:thin]">
        {tabs.map((t) => {
          const active = t.exact
            ? pathname === t.href
            : [t.href, ...(t.also ?? [])].some((p) => pathname === p || pathname.startsWith(`${p}/`));
          return (
            <li key={t.href} className="shrink-0">
              <Link
                ref={active ? activeRef : undefined}
                href={t.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-11 items-center whitespace-nowrap border-b-2 px-0.5 text-[14px] leading-5 transition-colors ${
                  active
                    ? 'border-ink font-semibold text-ink'
                    : 'border-transparent font-medium text-sand-800 hover:border-sand-400 hover:text-ink'
                }`}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Pages inside a tabbed section use a second-level heading under the section title. */
const InSectionContext = createContext(false);

export function InSection({ children }: { children: ReactNode }) {
  return <InSectionContext.Provider value={true}>{children}</InSectionContext.Provider>;
}

export function useInSection(): boolean {
  return useContext(InSectionContext);
}

/** Heading for a page that may sit inside a tabbed section: h1 on its own, h2 under section tabs. */
export function PageTitle({ children }: { children: ReactNode }) {
  const inSection = useInSection();
  return inSection ? (
    <h2 className="font-serif text-[26px] font-normal leading-[32px] text-ink sm:text-[28px] sm:leading-[34px]">{children}</h2>
  ) : (
    <h1 className="heading-1 mt-1">{children}</h1>
  );
}
