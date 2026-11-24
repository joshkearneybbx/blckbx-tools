import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { useBlckbook, useEmailReport, useSignups, useWebsite, type PeriodKey } from "../api";
import { LoadError, Loading, Section, Stat, StatGrid } from "../components";
import { describeChange, formatDate, formatNumber, formatPercent } from "../format";

function SeeMore({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="mkt-text-button inline-flex items-center gap-1.5">
      {children}
      <ArrowRight className="h-4 w-4" aria-hidden />
    </Link>
  );
}

function Signups({ period }: { period: PeriodKey }) {
  const q = useSignups(period);
  if (q.isLoading) return <Loading rows={3} />;
  if (q.error) return <LoadError error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return null;
  const cmp = q.data.period.compareLabel;
  return (
    <Section
      title="Sign-ups"
      hint={`${q.data.period.label}, compared with ${cmp}. Someone can appear in more than one line, e.g. a newsletter reader who later joins.`}
    >
      <ul className="mkt-summary-list">
        {q.data.lines.map((line) => {
          if (line.status !== "ok") {
            return (
              <li key={line.key} className="mkt-summary-item">
                <span className="mkt-summary-label">{line.label}</span>
                <span className="mkt-summary-value mkt-muted">–</span>
                <span className="mkt-summary-sub">{line.message}</span>
              </li>
            );
          }
          const change = describeChange(line.count, cmp);
          return (
            <li key={line.key} className="mkt-summary-item">
              <span className="mkt-summary-label">{line.label}</span>
              <span className="mkt-summary-value">{formatNumber(line.count.value)}</span>
              <span className={`mkt-summary-sub is-${change.tone}`}>{change.text}</span>
              {line.detail && line.detail.length > 0 && (
                <span className="mkt-summary-sub">
                  {line.detail
                    .filter((d) => (d.count.value ?? 0) > 0)
                    .map((d) => `${d.label}: ${formatNumber(d.count.value)}`)
                    .join(" · ") || "No new contacts in this period"}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function LatestEmail() {
  const q = useEmailReport();
  if (q.isLoading) return <Loading rows={4} />;
  if (q.error) return <LoadError error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data?.connected || !q.data.report) return null;
  const r = q.data.report;
  return (
    <Section
      title="Latest email"
      hint={`“${r.subject || r.name}”${r.sentAt ? `, sent ${formatDate(r.sentAt)}` : ""}`}
      action={<SeeMore href="/marketing/email">Email details</SeeMore>}
    >
      <StatGrid>
        <Stat label="Opened it" display={formatPercent(r.openRate)} help={`${formatNumber(r.uniqueOpens)} people`} />
        <Stat label="Clicked something" display={formatPercent(r.clickRate)} help={`${formatNumber(r.totalClicks)} clicks in total`} />
        <Stat label="Top button" display={r.links[0] ? formatNumber(r.links[0].clicks) : "–"} help={r.links[0] ? `clicks on “${r.links[0].label}”` : undefined} />
        <Stat label="Unsubscribed" display={formatNumber(r.unsubscribes)} help={`${formatPercent(r.unsubscribeRate, 2)} of people`} />
      </StatGrid>
    </Section>
  );
}

function Website({ period }: { period: PeriodKey }) {
  const q = useWebsite(period);
  if (q.isLoading) return <Loading rows={3} />;
  if (q.error) return <LoadError error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data?.connected) return null;
  const d = q.data;
  return (
    <Section title="Website" action={<SeeMore href="/marketing/website">Website details</SeeMore>}>
      <StatGrid>
        <Stat label="Visitors" value={d.visitors} compareLabel={d.period.compareLabel} />
        <Stat label="Clicked through to pay" value={d.clickedToPay} compareLabel={d.period.compareLabel} />
        <Stat label="Top blog post" display={d.topBlogPosts[0] ? formatNumber(d.topBlogPosts[0].readers) : "–"} help={d.topBlogPosts[0] ? `readers of “${d.topBlogPosts[0].title || d.topBlogPosts[0].path}”` : undefined} />
      </StatGrid>
    </Section>
  );
}

function Blckbook({ period }: { period: PeriodKey }) {
  const q = useBlckbook(period);
  if (q.isLoading) return <Loading rows={3} />;
  if (q.error) return <LoadError error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data?.connected) return null;
  const d = q.data;
  return (
    <Section title="BlckBook" action={<SeeMore href="/marketing/blckbook">BlckBook details</SeeMore>}>
      <StatGrid>
        <Stat label="Visitors" value={d.visitors} compareLabel={d.period.compareLabel} />
        <Stat label="Went to the shop" value={d.peopleWhoWentToShop} compareLabel={d.period.compareLabel} help={`${formatNumber(d.shopClicks.value)} clicks to shops`} />
        <Stat label="Gifts saved" value={d.saves} compareLabel={d.period.compareLabel} />
      </StatGrid>
    </Section>
  );
}

export default function OverviewSection({ period }: { period: PeriodKey }) {
  return (
    <>
      <Signups period={period} />
      <LatestEmail />
      <Website period={period} />
      <Blckbook period={period} />
    </>
  );
}
