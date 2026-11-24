import { useWebsite, type PeriodKey } from "../api";
import { BarList, LoadError, Loading, NotConnected, Notes, Section, Stat, StatGrid } from "../components";
import { formatDuration, formatNumber } from "../format";

export default function WebsiteSection({ period }: { period: PeriodKey }) {
  const q = useWebsite(period);
  if (q.isLoading) return <Loading rows={6} />;
  if (q.error) return <LoadError error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return null;
  if (!q.data.connected) {
    return (
      <NotConnected what="The website">
        <p>{q.data.reason}</p>
        <p>Once it's connected, this page shows:</p>
        <ul>
          <li>Visitors, new members and enquiries, and where they came from</li>
          <li>How many people reached the join page and clicked through to pay</li>
          <li>Average time spent on the website</li>
          <li>Most-read blog posts and most-opened FAQs</li>
        </ul>
      </NotConnected>
    );
  }
  const d = q.data;
  const cmp = d.period.compareLabel;
  const joinToPay = d.visitedJoinPage.value ? (d.clickedToPay.value ?? 0) / d.visitedJoinPage.value : null;

  return (
    <>
      <Section title="At a glance" hint={`${d.period.label}, compared with ${cmp}.`}>
        <StatGrid>
          <Stat label="Visitors" value={d.visitors} compareLabel={cmp} help="Different people who visited blckbx.co.uk" />
          <Stat label="New members" value={d.newMembers} compareLabel={cmp} help="Paid and reached the “payment successful” page" />
          <Stat label="Enquiries" value={d.enquiries} compareLabel={cmp} help="Sent an enquiry or asked for a call" />
          <Stat label="Visited the join page" value={d.visitedJoinPage} compareLabel={cmp} />
          <Stat
            label="Clicked through to pay"
            value={d.clickedToPay}
            compareLabel={cmp}
            help={joinToPay === null ? undefined : `${Math.round(joinToPay * 100)}% of people who saw the join page`}
          />
          <Stat
            label="Average time per visit"
            value={d.avgVisitSeconds}
            display={formatDuration(d.avgVisitSeconds.value)}
            compareLabel={cmp}
          />
        </StatGrid>
      </Section>

      <Section title="Where people came from" hint="Based on how each person first found us.">
        {d.sources.length === 0 ? (
          <p className="mkt-empty">No visits in this period.</p>
        ) : (
        <div className="mkt-table-wrap">
          <table className="mkt-table">
            <thead>
              <tr>
                <th>Source</th>
                <th className="num">Visitors</th>
                <th className="num">New members</th>
                <th className="num">Enquiries</th>
              </tr>
            </thead>
            <tbody>
              {d.sources.map((s) => (
                <tr key={s.source}>
                  <td>{s.source}</td>
                  <td className="num">{formatNumber(s.visitors)}</td>
                  <td className="num">{formatNumber(s.newMembers)}</td>
                  <td className="num">{formatNumber(s.enquiries)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
      </Section>

      <div className="mkt-columns">
        <Section title="Most-read blog posts">
          <BarList
            rows={d.topBlogPosts.map((b) => ({ label: b.title || b.path, value: b.readers, note: b.title ? b.path : undefined }))}
            valueLabel="readers"
            empty="No blog posts were read in this period."
          />
        </Section>
        <Section title="Most-opened FAQs">
          <BarList rows={d.topFaqs.map((f) => ({ label: f.question, value: f.opens }))} valueLabel="opens" empty="FAQ clicks aren't tracked yet." />
        </Section>
      </div>

      <Notes notes={d.notes} />
    </>
  );
}
