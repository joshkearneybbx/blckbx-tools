import type { Metadata } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-heading",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: "BlckBx Growth Dashboard",
  description: "Personal, read-only growth dashboard for BlckBx (PostHog + Search Console)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cormorant.variable} ${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-white text-[#404040]">
        <header className="border-b border-[#e7e5e4] bg-white">
          <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-4">
            {/* Logo mark: black square with serif glyph (scaled from 110×110) */}
            <Link href="/" className="flex items-center gap-3" aria-label="BlckBx Growth Dashboard home">
              <span
                aria-hidden
                className="flex h-9 w-9 items-center justify-center bg-[#171717] text-[#ffffff]"
                style={{ fontFamily: "var(--font-heading), serif", fontSize: "20px" }}
              >
                B
              </span>
              <span className="heading-3">
                BlckBx <span className="muted" style={{ fontWeight: 400 }}>Growth</span>
              </span>
            </Link>
            <div className="flex gap-5 text-sm text-[#404040]">
              <Link href="/" className="link decoration-transparent hover:decoration-[#171717]">
                Dashboard
              </Link>
              <Link href="/changes" className="link decoration-transparent hover:decoration-[#171717]">
                Change log
              </Link>
              <Link href="/backlog" className="link decoration-transparent hover:decoration-[#171717]">
                Backlog
              </Link>
              <Link href="/skills" className="link decoration-transparent hover:decoration-[#171717]">
                Skills
              </Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t border-[#e7e5e4] py-4 text-center text-xs text-[#696969]">
          Read-only dashboard · dates displayed in Europe/London · server data in UTC
        </footer>
      </body>
    </html>
  );
}
