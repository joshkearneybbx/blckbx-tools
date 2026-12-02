'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import {
  BarChart3,
  ExternalLink,
  Gift,
  House,
  Info,
  Mail,
  Menu,
  Monitor,
  PenLine,
  X,
  ArrowLeft,
  type LucideIcon,
} from 'lucide-react';
import { TOOLS_HOME, withBase } from '@/lib/basePath';

interface NavItem {
  href: string;
  label: string;
  Icon: LucideIcon;
  /** Existing detailed pages that belong under this item. */
  also?: string[];
}

const NAV: NavItem[] = [
  { href: '/', label: 'Overview', Icon: House },
  {
    href: '/website',
    label: 'Website',
    Icon: Monitor,
    also: ['/visitors', '/working', '/snapshot', '/ideas', '/changes', '/backlog'],
  },
  { href: '/email', label: 'Email', Icon: Mail },
  { href: '/blckbook', label: 'BlckBook', Icon: Gift },
  { href: '/search', label: 'Search & social', Icon: BarChart3, also: ['/linkedin'] },
  { href: '/blog', label: 'Blog writer', Icon: PenLine, also: ['/skills'] },
];

const OPENSEO_URL = 'https://openseo.blckbx.org';

function isActive(item: NavItem, pathname: string): boolean {
  if (item.href === '/') return pathname === '/';
  return [item.href, ...(item.also ?? [])].some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function Wordmark() {
  return (
    <Link href="/" className="block rounded-sm" aria-label="BlckBx Marketing, overview">
      {/* eslint-disable-next-line @next/next/no-img-element -- static brand SVG */}
      <img src={withBase('/brand/blckbx-logo-light.svg')} alt="" width={85} height={32} className="h-8 w-auto" />
      <span className="mt-2.5 block text-[11px] font-medium uppercase leading-4 tracking-[0.28em] text-sand-400">
        Marketing
      </span>
    </Link>
  );
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <ul className="space-y-1">
      {NAV.map((item) => {
        const active = isActive(item, pathname);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-[14px] leading-5 transition-colors ${
                active
                  ? 'bg-white/[0.12] font-semibold text-sand-50'
                  : 'font-medium text-sand-200 hover:bg-white/[0.06] hover:text-sand-50'
              }`}
            >
              {/* Active is shown by a bar and weight as well as colour. */}
              {active && <span aria-hidden className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-sand-200" />}
              <item.Icon aria-hidden size={19} strokeWidth={1.6} className={active ? 'text-sand-50' : 'text-sand-400'} />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function UtilityLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const notesActive = pathname === '/notes';
  return (
    <ul className="space-y-1">
      <li>
        {/* A full page load: BlckBx Tools is a separate app on the same site. */}
        <a
          href={TOOLS_HOME}
          className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-[14px] font-medium leading-5 text-sand-200 hover:bg-white/[0.06] hover:text-sand-50"
        >
          <ArrowLeft aria-hidden size={18} strokeWidth={1.6} className="text-sand-400" />
          Back to BlckBx Tools
        </a>
      </li>
      <li>
        <Link
          href="/notes"
          onClick={onNavigate}
          aria-current={notesActive ? 'page' : undefined}
          className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-[14px] leading-5 ${
            notesActive ? 'bg-white/[0.12] font-semibold text-sand-50' : 'font-medium text-sand-200 hover:bg-white/[0.06] hover:text-sand-50'
          }`}
        >
          <Info aria-hidden size={18} strokeWidth={1.6} className="text-sand-400" />
          Notes &amp; data limits
        </Link>
      </li>
      <li>
        <a
          href={OPENSEO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-[14px] font-medium leading-5 text-sand-200 hover:bg-white/[0.06] hover:text-sand-50"
        >
          <ExternalLink aria-hidden size={18} strokeWidth={1.6} className="text-sand-400" />
          OpenSEO
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </li>
    </ul>
  );
}

function MobileNav({ pathname }: { pathname: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  const close = () => dialog.current?.close();

  // Close when the route changes (e.g. browser back).
  useEffect(() => {
    dialog.current?.close();
  }, [pathname]);

  return (
    <>
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between bg-ink px-4 sm:px-6 lg:hidden">
        <Link href="/" className="flex items-center gap-3 rounded-sm" aria-label="BlckBx Marketing, overview">
          {/* eslint-disable-next-line @next/next/no-img-element -- static brand SVG */}
          <img src={withBase('/brand/blckbx-logo-light.svg')} alt="" width={85} height={32} className="h-7 w-auto" />
          <span className="pt-px text-[11px] font-medium uppercase leading-4 tracking-[0.24em] text-sand-400">Marketing</span>
        </Link>
        <button
          ref={opener}
          type="button"
          onClick={() => dialog.current?.showModal()}
          aria-haspopup="dialog"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/25 px-3.5 text-[14px] font-medium text-sand-50"
        >
          <Menu aria-hidden size={18} />
          Menu
        </button>
      </header>

      <dialog
        ref={dialog}
        aria-label="Main navigation"
        onClose={() => opener.current?.focus()}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
        className="mk-drawer mk-nav m-0 h-full max-h-none w-[min(320px,86vw)] max-w-none bg-ink p-0 text-sand-50"
      >
        <div className="flex h-full flex-col px-3 pb-6 pt-5">
          <div className="flex items-start justify-between px-3">
            <Wordmark />
            <button
              type="button"
              onClick={close}
              className="-mr-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-sand-200 hover:bg-white/[0.08]"
            >
              <X aria-hidden size={20} />
              <span className="sr-only">Close menu</span>
            </button>
          </div>
          <nav className="mt-8" aria-label="Sections">
            <NavLinks pathname={pathname} onNavigate={close} />
          </nav>
          <div className="mt-auto border-t border-white/10 pt-4">
            <UtilityLinks pathname={pathname} onNavigate={close} />
          </div>
        </div>
      </dialog>
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/login' || pathname === '/signin') return <>{children}</>;

  return (
    <div className="mk-shell min-h-screen bg-sand-50 text-grey-800">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-ink px-4 py-3 text-sand-50 focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <aside
        className="mk-nav fixed inset-y-0 left-0 z-30 hidden w-[208px] flex-col bg-ink px-3 pb-6 pt-8 lg:flex xl:w-[240px]"
        aria-label="Main navigation"
      >
        <div className="px-3">
          <Wordmark />
        </div>
        <nav className="mt-10" aria-label="Sections">
          <NavLinks pathname={pathname} />
        </nav>
        <div className="mt-auto border-t border-white/10 pt-4">
          <UtilityLinks pathname={pathname} />
        </div>
      </aside>

      <MobileNav pathname={pathname} />

      <div className="lg:pl-[208px] xl:pl-[240px]">
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-6 sm:px-6 sm:pt-8 xl:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
