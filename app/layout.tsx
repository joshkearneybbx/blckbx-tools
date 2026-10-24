import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "BlckBx Growth Dashboard",
  description: "Personal, read-only growth dashboard for BlckBx (PostHog + Search Console)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
        <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <nav className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
            <Link href="/" className="text-sm font-semibold tracking-tight">
              BlckBx <span className="font-normal text-zinc-500">Growth</span>
            </Link>
            <div className="flex gap-3 text-sm text-zinc-600 dark:text-zinc-300">
              <Link href="/" className="hover:text-zinc-900 dark:hover:text-white">Dashboard</Link>
              <Link href="/changes" className="hover:text-zinc-900 dark:hover:text-white">Change log</Link>
              <Link href="/backlog" className="hover:text-zinc-900 dark:hover:text-white">Backlog</Link>
              <Link href="/skills" className="hover:text-zinc-900 dark:hover:text-white">Skills</Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
        <footer className="border-t border-zinc-200 py-3 text-center text-xs text-zinc-400 dark:border-zinc-800">
          Read-only dashboard · dates displayed in Europe/London · server data in UTC
        </footer>
      </body>
    </html>
  );
}
