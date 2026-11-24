import type { Metadata } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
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
      <body className="min-h-full bg-[#f8f7f4] text-[#1d1c1a]">
        <SiteHeader />
        <div className="min-h-screen lg:pl-[232px]">
          <main className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
          <footer className="border-t border-[#e4e0da] px-4 py-4 text-center text-xs text-[#706c67] sm:px-6 lg:px-8">
            Read-only analytics · dates displayed in Europe/London · server data in UTC
          </footer>
        </div>
      </body>
    </html>
  );
}
