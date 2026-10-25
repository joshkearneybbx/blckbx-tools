'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Dashboard' },
  { href: '/changes', label: 'Change log' },
  { href: '/backlog', label: 'Backlog' },
  { href: '/skills', label: 'Skills' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const onLogin = pathname === '/login';

  return (
    <header className="border-b border-[#e7e5e4] bg-white">
      <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-4">
        {/* Logo mark: black square with serif glyph (scaled from 110×110) */}
        <Link href="/" className="flex items-center gap-3" aria-label="BlckBx Growth Dashboard home">
          <span
            aria-hidden
            className="flex h-9 w-9 items-center justify-center bg-[#171717] text-[#ffffff]"
            style={{ fontFamily: 'var(--font-heading), serif', fontSize: '20px' }}
          >
            B
          </span>
          <span className="heading-3">
            BlckBx <span className="muted" style={{ fontWeight: 400 }}>Growth</span>
          </span>
        </Link>
        {!onLogin && (
          <div className="flex gap-5 text-sm">
            {LINKS.map((l) => {
              const active = pathname === l.href;
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? 'page' : undefined}
                  className={
                    active
                      ? 'font-medium text-[#171717] underline decoration-[#171717] underline-offset-2'
                      : 'text-[#404040] hover:text-[#171717] hover:underline hover:underline-offset-2'
                  }
                >
                  {l.label}
                </Link>
              );
            })}
          </div>
        )}
      </nav>
    </header>
  );
}
