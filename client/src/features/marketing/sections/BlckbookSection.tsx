import { useBlckbook, type PeriodKey } from "../api";
import { BarList, LoadError, Loading, NotConnected, Notes, Section, Stat, StatGrid } from "../components";
import { formatNumber, formatPercent } from "../format";

export default function BlckbookSection({ period }: { period: PeriodKey }) {
  const q = useBlckbook(period);
  if (q.isLoading) return <Loading rows={6} />;
  if (q.error) return <LoadError error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data?.connected) {
    return (
      <NotConnected what="BlckBook">
        Ask the tech team to connect BlckBook's analytics.
      </NotConnected>
    );
  }
  const d = q.data;
  const cmp = d.period.compareLabel;

  return (
    <>
      <Section title="At a glance" hint={`${d.period.label}, compared with ${cmp}.`}>
        <StatGrid>
          <Stat label="Visitors" value={d.visitors} compareLabel={cmp} help="Different people who used BlckBook" />
          <Stat label="New sign-ups" value={d.signups} compareLabel={cmp} help="Created a BlckBook account" />
          <Stat
            label="Looked at a gift"
            value={d.peopleWhoOpened}
            compareLabel={cmp}
            help={`${formatNumber(d.giftOpens.value)} gifts opened in total`}
          />
          <Stat
            label="Went to the shop"
            value={d.peopleWhoWentToShop}
            compareLabel={cmp}
            help={`${formatNumber(d.shopClicks.value)} clicks to shops · ${formatPercent(d.shopClickThrough)} of people who looked at a gift`}
          />
          <Stat label="Gifts saved" value={d.saves} compareLabel={cmp} help={`${formatNumber(d.shares.value)} lists shared`} />
          <Stat
            label="Clicked through to BlckBx"
            value={d.peopleWhoClickedToBlckbx}
            compareLabel={cmp}
            help={`${formatNumber(d.blckbxClicks.value)} clicks to blckbx.co.uk`}
          />
        </StatGrid>
      </Section>

      <Section title="Most popular gifts" hint="Ranked by how often people opened them.">
        {d.topGifts.length ? (
          <div className="mkt-table-wrap">
            <table className="mkt-table">
              <thead>
                <tr>
                  <th>Gift</th>
                  <th className="num">Opened</th>
                  <th className="num">Went to shop</th>
                  <th className="num">Saved</th>
                </tr>
              </thead>
              <tbody>
                {d.topGifts.slice(0, 5).map((g) => (
                  <tr key={g.id}>
                    <td>
                      {g.name ?? <span title={g.id}>Gift {g.id.slice(-6)}</span>}
                      <div className="mkt-muted">
                        {formatNumber(g.openers)} different {g.openers === 1 ? "person" : "people"}
                      </div>
                    </td>
                    <td className="num">{formatNumber(g.opens)}</td>
                    <td className="num">
                      {formatNumber(g.shopClicks)}
                      {g.shopClickers > 0 && (
                        <div className="mkt-muted">
                          {formatNumber(g.shopClickers)} {g.shopClickers === 1 ? "person" : "people"}
                        </div>
                      )}
                    </td>
                    <td className="num">{formatNumber(g.saves)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mkt-empty">No gifts were opened in this period.</p>
        )}
      </Section>

      <div className="mkt-columns">
        <Section title="What people browsed" hint="Shelves and gift personalities, by number of people.">
          <BarList rows={d.topShelves.map((s) => ({ label: `${s.name} · ${s.kind.toLowerCase()}`, value: s.people }))} valueLabel="people" />
        </Section>

        <Section title="Most active members" hint="Signed-up members who used BlckBook the most.">
          {d.topMembers.length ? (
            <div className="mkt-table-wrap">
              <table className="mkt-table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th className="num">Opened</th>
                    <th className="num">Saved</th>
                    <th className="num">To shop</th>
                  </tr>
                </thead>
                <tbody>
                  {d.topMembers.map((m) => (
                    <tr key={m.label}>
                      <td>
                        {m.label}
                        <div className="mkt-muted">active on {m.activeDays} {m.activeDays === 1 ? "day" : "days"}</div>
                      </td>
                      <td className="num">{formatNumber(m.opens)}</td>
                      <td className="num">{formatNumber(m.saves)}</td>
                      <td className="num">{formatNumber(m.shopClicks)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mkt-empty">No signed-up members used BlckBook in this period.</p>
          )}
        </Section>
      </div>

      <Notes notes={d.notes} />
    </>
  );
}
