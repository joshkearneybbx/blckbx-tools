'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

const PRIMARY_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/search', label: 'Search' },
  { href: '/visitors', label: 'Visitors' },
  { href: '/working', label: "What's working" },
  { href: '/blog', label: 'Blog' },
  { href: '/ideas', label: 'Ideas' },
];

/** The Ideas item stays highlighted on its sub-pages. */
const IDEAS_PATHS = ['/ideas', '/changes', '/backlog', '/skills'];

const OPENSEO_URL = 'https://openseo.blckbx.org';

export function SiteHeader() {
  const pathname = usePathname();
  const onLogin = pathname === '/login';
  const [menuOpen, setMenuOpen] = useState(false);

  if (onLogin) return null;

  const active = (href: string) => pathname === href || (href === '/ideas' && IDEAS_PATHS.includes(pathname));
  const navLinks = (links: typeof PRIMARY_LINKS) => links.map((item) => (
    <Link
      key={item.href}
      href={item.href}
      aria-current={active(item.href) ? 'page' : undefined}
      onClick={() => setMenuOpen(false)}
      className={`flex min-h-10 items-center border-l-2 px-4 text-sm transition-colors ${
        active(item.href)
          ? 'border-[#bc5a3d] bg-white/10 font-medium text-white'
          : 'border-transparent text-white/75 hover:bg-white/5 hover:text-white'
      }`}
    >
      {item.label}
    </Link>
  ));

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col bg-[#1f2021] text-white lg:flex" aria-label="Main navigation">
        <Link href="/" className="flex h-[84px] items-center gap-3 border-b border-white/10 px-5" aria-label="BlckBx Growth overview">
          <span aria-hidden className="flex h-9 w-9 items-center justify-center border border-white/50 text-xl" style={{ fontFamily: 'var(--font-heading), serif' }}>B</span>
          <span className="font-serif text-lg">BlckBx <span className="text-white/55">Growth</span></span>
        </Link>
        <nav className="mt-5 space-y-1" aria-label="Reports">{navLinks(PRIMARY_LINKS)}</nav>
        <p className="mt-8 px-5 text-[10px] font-semibold tracking-[0.12em] text-white/60">OTHER TOOLS</p>
        <nav className="mt-2 space-y-1" aria-label="Other tools">
          <a href={OPENSEO_URL} target="_blank" rel="noopener noreferrer" aria-label="Open OpenSEO in a new tab" className="flex min-h-10 items-center border-l-2 border-transparent px-4 text-sm text-white/75 transition-colors hover:bg-white/5 hover:text-white">OpenSEO ↗</a>
        </nav>
        <div className="mt-auto border-t border-white/10 px-5 py-4 text-xs leading-5 text-white/50">BlckBx Growth<br />Data: Search Console · PostHog · OpenSEO</div>
      </aside>

      <header className="sticky top-0 z-40 flex min-h-14 items-center justify-between border-b border-[#e4e0da] bg-[#f8f7f4] px-4 lg:hidden">
        <Link href="/" className="flex items-center gap-2 font-serif text-lg text-[#1d1c1a]">
          <span aria-hidden className="flex h-8 w-8 items-center justify-center border border-[#1d1c1a]">B</span>
          BlckBx Growth
        </Link>
        <button
          type="button"
          className="chip"
          aria-expanded={menuOpen}
          aria-controls="mobile-report-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? 'Close' : 'Menu'}
        </button>
        {menuOpen && (
          <nav id="mobile-report-navigation" className="absolute inset-x-0 top-full border-b border-[#e4e0da] bg-[#1f2021] py-2 text-white shadow-lg" aria-label="Mobile navigation">
            {navLinks(PRIMARY_LINKS)}
            <p className="px-4 pb-1 pt-4 text-[10px] font-semibold tracking-[0.12em] text-white/60">OTHER TOOLS</p>
            <a href={OPENSEO_URL} target="_blank" rel="noopener noreferrer" aria-label="Open OpenSEO in a new tab" onClick={() => setMenuOpen(false)} className="flex min-h-10 items-center border-l-2 border-transparent px-4 text-sm text-white/75 transition-colors hover:bg-white/5 hover:text-white">OpenSEO ↗</a>
          </nav>
        )}
      </header>
    </>
  );
}
