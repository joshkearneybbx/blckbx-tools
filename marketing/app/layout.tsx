import type { Metadata } from "next";
import localFont from "next/font/local";
import { AppShell } from "@/components/marketing/AppShell";
import "./globals.css";

/*
 * Self-hosted fonts (OFL, from Fontsource), the same files the PDF report embeds.
 * No request to Google Fonts at build or run time.
 */
const cormorant = localFont({
  src: [
    { path: "../lib/report/fonts/cormorant-garamond-latin-400-normal.woff", weight: "400", style: "normal" },
    { path: "../lib/report/fonts/cormorant-garamond-latin-500-normal.woff", weight: "500", style: "normal" },
    { path: "../lib/report/fonts/cormorant-garamond-latin-600-normal.woff", weight: "600", style: "normal" },
  ],
  variable: "--font-heading",
  display: "swap",
  fallback: ["Georgia", "serif"],
});

const inter = localFont({
  src: [
    { path: "../lib/report/fonts/inter-latin-400-normal.woff", weight: "400", style: "normal" },
    { path: "../lib/report/fonts/inter-latin-500-normal.woff", weight: "500", style: "normal" },
    { path: "../lib/report/fonts/inter-latin-600-normal.woff", weight: "600", style: "normal" },
    { path: "../lib/report/fonts/inter-latin-700-normal.woff", weight: "700", style: "normal" },
  ],
  variable: "--font-body",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  title: "BlckBx Marketing",
  description: "BlckBx marketing dashboard: sign-ups, website, email, BlckBook, search and the blog writer",
  // Internal: never in search results (also sent as a header, next.config.ts).
  robots: { index: false, follow: false, nocache: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cormorant.variable} ${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-sand-50">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
