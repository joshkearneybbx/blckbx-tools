import { useState } from "react";
import { Users } from "lucide-react";
import { useEmailReport, useUnsubscribers, type CampaignReport } from "../api";
import { BarList, LoadError, Loading, NotConnected, Notes, Section, Stat, StatGrid } from "../components";
import { formatDate, formatNumber, formatPercent } from "../format";

/** "Up 4 points on the previous email (38%)" — rates compare in points, not percent-of-percent. */
function rateHelp(now: number | null, before: number | null | undefined) {
  if (now === null || before === null || before === undefined) return undefined;
  const diff = (now - before) * 100;
  if (Math.abs(diff) < 0.5) return `About the same as the previous email (${formatPercent(before)})`;
  const up = diff > 0;
  return `${up ? "Up" : "Down"} ${Math.abs(diff).toFixed(diff > -10 && diff < 10 ? 1 : 0).replace(/\.0$/, "")} points on the previous email (${formatPercent(before)})`;
}

function Unsubscribers({ campaignId, count }: { campaignId: number; count: number }) {
  const [show, setShow] = useState(false);
  const q = useUnsubscribers(campaignId, show);

  if (count === 0) return <p className="mkt-empty">Nobody unsubscribed from this email.</p>;
  if (!show) {
    return (
      <button type="button" className="mkt-button" onClick={() => setShow(true)}>
        <Users className="h-4 w-4" aria-hidden />
        Show who unsubscribed
      </button>
    );
  }
  if (q.isLoading) return <p className="mkt-empty">Asking Brevo for the list. This can take up to half a minute…</p>;
  if (q.error) return <LoadError error={q.error} onRetry={() => q.refetch()} />;
  const people = q.data?.people ?? [];
  if (!people.length) return <p className="mkt-empty">Brevo didn't return any names for this email.</p>;
  return (
    <div className="mkt-table-wrap">
      <table className="mkt-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Lists they left</th>
          </tr>
        </thead>
        <tbody>
          {people.map((p) => (
            <tr key={p.email}>
              <td>{p.name || <span className="mkt-muted">No name</span>}</td>
              <td>{p.email}</td>
              <td>{p.lists.length ? p.lists.join(", ") : <span className="mkt-muted">Not known</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Report({ r, before }: { r: CampaignReport; before?: CampaignReport }) {
  const topLink = r.links[0];
  return (
    <>
      <Section
        title={r.subject || r.name}
        hint={`${r.name}${r.sentAt ? ` · sent ${formatDate(r.sentAt)}` : ""} · delivered to ${formatNumber(r.delivered)} people`}
      >
        <StatGrid>
          <Stat
            label="Opened it"
            display={formatPercent(r.openRate)}
            help={[`${formatNumber(r.uniqueOpens)} people`, rateHelp(r.openRate, before?.openRate)].filter(Boolean).join(" · ")}
          />
          <Stat
            label="Clicked something"
            display={formatPercent(r.clickRate)}
            help={[`${formatNumber(r.uniqueClickers)} people`, rateHelp(r.clickRate, before?.clickRate)].filter(Boolean).join(" · ")}
          />
          <Stat label="Total clicks" display={formatNumber(r.totalClicks)} help="Includes people clicking more than once" />
          <Stat
            label="Top button"
            display={topLink ? formatNumber(topLink.clicks) : "–"}
            help={topLink ? `clicks on “${topLink.label}”` : "No clicks yet"}
          />
          <Stat
            label="Unsubscribed"
            display={formatNumber(r.unsubscribes)}
            help={[formatPercent(r.unsubscribeRate, 2) + " of people", rateHelp(r.unsubscribeRate, before?.unsubscribeRate)]
              .filter(Boolean)
              .join(" · ")}
          />
          <Stat label="Didn't arrive (bounced)" display={formatNumber(r.bounces)} help={r.complaints ? `${r.complaints} marked it as spam` : undefined} />
        </StatGrid>
      </Section>

      <div className="mkt-columns">
        <Section title="What people clicked" hint="Each button or link in the email, most clicked first.">
          <BarList
            rows={r.links.slice(0, 8).map((l) => ({ label: l.label, value: l.clicks, note: l.label !== l.url ? l.url : undefined }))}
            valueLabel="clicks"
            empty="Nobody has clicked a link in this email yet."
          />
        </Section>

        <Section title="By list" hint="How each mailing list responded.">
          {r.byList.length ? (
            <div className="mkt-table-wrap">
              <table className="mkt-table">
                <thead>
                  <tr>
                    <th>List</th>
                    <th className="num">Opened</th>
                    <th className="num">Clicked</th>
                    <th className="num">Left</th>
                  </tr>
                </thead>
                <tbody>
                  {r.byList.map((l) => (
                    <tr key={l.listId}>
                      <td>
                        {l.listName}
                        <div className="mkt-muted">{formatNumber(l.delivered)} delivered</div>
                      </td>
                      <td className="num">{formatPercent(l.delivered ? l.uniqueOpens / l.delivered : null)}</td>
                      <td className="num">{formatPercent(l.delivered ? l.uniqueClickers / l.delivered : null)}</td>
                      <td className="num">{formatNumber(l.unsubscribes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mkt-empty">Brevo didn't split this email by list.</p>
          )}
        </Section>
      </div>

      <Section title="Who unsubscribed" hint="Names and emails come from Brevo. Please don't share them outside the team.">
        <Unsubscribers campaignId={r.id} count={r.unsubscribes} />
      </Section>

      <Notes
        notes={[
          "Open rates are higher than reality: Apple Mail opens emails automatically for privacy. Clicks are the more reliable number.",
          "Numbers keep rising for a few days after sending.",
        ]}
      />
    </>
  );
}

export default function EmailSection() {
  const [campaign, setCampaign] = useState<number | undefined>();
  const q = useEmailReport(campaign);
  const campaigns = q.data && q.data.connected ? q.data.campaigns : [];
  const shownId = q.data && q.data.connected ? q.data.report?.id : undefined;
  const idx = campaigns.findIndex((c) => c.id === shownId);
  const beforeId = idx >= 0 ? campaigns[idx + 1]?.id : undefined;
  const before = useEmailReport(beforeId, beforeId !== undefined);

  if (q.isLoading) return <Loading rows={6} />;
  if (q.error) return <LoadError error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data?.connected) {
    return (
      <NotConnected what="Brevo">
        Ask the tech team to connect Brevo. Email results will appear here straight away.
      </NotConnected>
    );
  }
  if (!q.data.report) return <p className="mkt-empty">No emails have been sent from Brevo yet.</p>;

  return (
    <>
      <div className="mkt-section mkt-campaign-picker">
        <label>
          <span className="mkt-stat-label">Email </span>
          <select value={shownId} onChange={(e) => setCampaign(Number(e.target.value))}>
            {campaigns.map((c, i) => (
              <option key={c.id} value={c.id}>
                {i === 0 ? "Latest: " : ""}
                {c.subject || c.name}
                {c.sentAt ? ` (${formatDate(c.sentAt)})` : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Report
        r={q.data.report}
        before={
          beforeId !== undefined && before.data?.connected && before.data.report?.id === beforeId
            ? before.data.report
            : undefined
        }
      />
    </>
  );
}
