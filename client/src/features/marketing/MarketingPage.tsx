import { useEffect, useState } from "react";
import { useRoute } from "wouter";
import { PERIOD_OPTIONS, type PeriodKey } from "./api";
import { MarketingShell } from "./components";
import OverviewSection from "./sections/OverviewSection";
import WebsiteSection from "./sections/WebsiteSection";
import EmailSection from "./sections/EmailSection";
import BlckbookSection from "./sections/BlckbookSection";
import { BlogSection, SearchSocialSection } from "./sections/ComingNext";

const PERIOD_KEY = "blckbx_marketing_period";

function usePeriod(): [PeriodKey, (p: PeriodKey) => void] {
  const [period, setPeriod] = useState<PeriodKey>(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem(PERIOD_KEY) : null;
    return PERIOD_OPTIONS.some((o) => o.key === saved) ? (saved as PeriodKey) : "30d";
  });
  useEffect(() => {
    window.localStorage.setItem(PERIOD_KEY, period);
  }, [period]);
  return [period, setPeriod];
}

const PAGES: Record<string, { title: string; intro: string; usesPeriod: boolean }> = {
  "": {
    title: "Overview",
    intro: "The headline numbers across the website, email and BlckBook, compared with the period before.",
    usesPeriod: true,
  },
  website: {
    title: "Website",
    intro: "Who visited blckbx.co.uk, where they came from, and how many joined.",
    usesPeriod: true,
  },
  email: {
    title: "Email",
    intro: "How each Brevo email did: who opened it, what they clicked and who unsubscribed.",
    usesPeriod: false,
  },
  blckbook: {
    title: "BlckBook",
    intro: "How people use the BlckBook gift guide, and which gifts they go on to buy.",
    usesPeriod: true,
  },
  "search-social": {
    title: "Search & social",
    intro: "Google searches for BlckBx and how our LinkedIn page is doing.",
    usesPeriod: false,
  },
  blog: {
    title: "Blog writer",
    intro: "Write blog drafts with AI, ready for the team to review.",
    usesPeriod: false,
  },
};

export default function MarketingPage() {
  const [, params] = useRoute("/marketing/:section");
  const section = params?.section && params.section in PAGES ? params.section : "";
  const page = PAGES[section];
  const [period, setPeriod] = usePeriod();

  return (
    <MarketingShell
      title={page.title}
      intro={page.intro}
      period={page.usesPeriod ? period : undefined}
      onPeriodChange={page.usesPeriod ? setPeriod : undefined}
    >
      {section === "" && <OverviewSection period={period} />}
      {section === "website" && <WebsiteSection period={period} />}
      {section === "email" && <EmailSection />}
      {section === "blckbook" && <BlckbookSection period={period} />}
      {section === "search-social" && <SearchSocialSection />}
      {section === "blog" && <BlogSection />}
    </MarketingShell>
  );
}
