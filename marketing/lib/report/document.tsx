import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { Document, Font, Page, Path, StyleSheet, Svg, Text, View } from '@react-pdf/renderer';
import type { ReactNode } from 'react';
import {
  countOf,
  describeCountChange,
  describePositionChange,
  describeRateChange,
  formatCount,
  formatDateLong,
  formatDuration,
  formatPercent,
  type ChangeDescription,
} from '../marketing/compare';
import type { Compared } from '../marketing/period';
import { REPORT_SECTIONS, SECTION_TITLES, type ReportData, type ReportSection } from './data';
import { OLD_SITE_BASELINE } from '../marketing/baseline';
import { launchText } from '../marketing/launch';

/**
 * The monthly marketing report: A4 portrait, light background for printing,
 * brand serif headings and Inter body. Page 1 is the summary; channels follow
 * and flow onto as many pages as they need rather than shrinking.
 * It never contains names, emails or member codes.
 */

// ------------------------------------------------------------------ assets

const ASSET_DIR = path.join(process.cwd(), 'lib/report');
const font = (f: string) => path.join(ASSET_DIR, 'fonts', f);

let registered = false;
function registerFonts() {
  if (registered) return;
  Font.register({
    family: 'Inter',
    fonts: [
      { src: font('inter-latin-400-normal.woff'), fontWeight: 400 },
      { src: font('inter-latin-500-normal.woff'), fontWeight: 500 },
      { src: font('inter-latin-600-normal.woff'), fontWeight: 600 },
    ],
  });
  Font.register({
    family: 'Cormorant',
    fonts: [
      { src: font('cormorant-garamond-latin-400-normal.woff'), fontWeight: 400 },
      { src: font('cormorant-garamond-latin-500-normal.woff'), fontWeight: 500 },
    ],
  });
  // Whole words only: hyphenated numbers and names read badly in a report.
  Font.registerHyphenationCallback((word) => [word]);
  registered = true;
}

let logoPaths: { d: string; fill: string }[] | null = null;
function logo() {
  if (!logoPaths) {
    const svg = fs.readFileSync(path.join(ASSET_DIR, 'blckbx-logo-dark.svg'), 'utf8');
    logoPaths = [...svg.matchAll(/<path\b[^>]*\bd="([^"]+)"[^>]*\bfill="([^"]+)"/g)].map((m) => ({ d: m[1], fill: m[2] }));
  }
  return (
    <Svg width={68} height={25.6} viewBox="0 0 85 32">
      {logoPaths.map((p, i) => (
        <Path key={i} d={p.d} fill={p.fill === 'white' ? '#FFFFFF' : p.fill} />
      ))}
    </Svg>
  );
}

// ------------------------------------------------------------------ styles

const C = {
  ink: '#1d1c1b',
  sand100: '#efece6',
  sand200: '#dbd7cf',
  sand300: '#c6c2b8',
  sand700: '#756f65',
  sand800: '#605b52',
  grey800: '#545454',
  positive: '#2f6b3f',
  negative: '#a1422f',
};

const s = StyleSheet.create({
  // No inherited lineHeight: on the page it hides page-number text, and react-pdf inherits it as an
  // absolute size. Text styles that need more room set their own.
  page: { paddingTop: 44, paddingBottom: 64, paddingHorizontal: 48, fontFamily: 'Inter', fontSize: 9.5, color: C.grey800 },
  eyebrow: { fontSize: 7.5, fontWeight: 500, letterSpacing: 1.8, color: C.sand700, textTransform: 'uppercase' },
  title: { fontFamily: 'Cormorant', fontSize: 28, color: C.ink, marginTop: 6, lineHeight: 1.1 },
  sub: { fontSize: 10, color: C.grey800, marginTop: 4, lineHeight: 1.35 },
  small: { fontSize: 8, color: C.sand800, lineHeight: 1.35 },
  h2: { fontFamily: 'Cormorant', fontSize: 19, color: C.ink, lineHeight: 1.15 },
  h3: { fontSize: 9.5, fontWeight: 600, color: C.ink, marginTop: 10, marginBottom: 4 },
  section: { marginTop: 20 },
  sectionHead: { borderBottomWidth: 0.75, borderBottomColor: C.sand300, paddingBottom: 5, marginBottom: 10 },
  panel: { backgroundColor: C.sand100, borderRadius: 6, padding: 14 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  tileWrap: { width: '33.333%', paddingHorizontal: 4, marginBottom: 8 },
  tile: { borderWidth: 0.75, borderColor: C.sand300, borderRadius: 5, padding: 9, minHeight: 74 },
  tileLabel: { fontSize: 8.5, fontWeight: 600, color: C.ink },
  tileValue: { fontFamily: 'Cormorant', fontSize: 22, color: C.ink, marginTop: 2, lineHeight: 1.1 },
  tileNote: { fontSize: 7.5, color: C.sand800, marginTop: 1 },
  change: { fontSize: 7.5, marginTop: 4 },
  row: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: C.sand200, paddingVertical: 5 },
  th: { fontSize: 7.5, fontWeight: 600, color: C.sand800 },
  note: { fontSize: 8.5, color: C.grey800, marginBottom: 3, lineHeight: 1.35 },
  muted: { fontSize: 9, color: C.sand800, lineHeight: 1.35 },
  footerRule: { position: 'absolute', bottom: 40, left: 48, right: 48, borderTopWidth: 0.5, borderTopColor: C.sand300 },
  footerLeft: { position: 'absolute', bottom: 26, left: 48, fontSize: 7.5, lineHeight: 1.2, color: C.sand800 },
  // No lineHeight here or on the page: react-pdf then drops render-prop (page number) text.
  footerRight: { position: 'absolute', bottom: 26, left: 48, right: 48, fontSize: 7.5, color: C.sand800, textAlign: 'right' },
});

// ------------------------------------------------------------------ pieces

const TONE = { good: C.positive, bad: C.negative, neutral: C.sand800 } as const;

function Change({ c }: { c?: ChangeDescription | null }) {
  if (!c) return null;
  if (c.movement === 'none') return <Text style={[s.change, { color: C.sand800 }]}>{c.headline}</Text>;
  const arrow = c.movement === 'up' ? '↑ ' : c.movement === 'down' ? '↓ ' : '';
  return (
    <Text style={s.change}>
      <Text style={{ color: TONE[c.tone], fontWeight: 600 }}>
        {arrow}
        {c.headline}
      </Text>
      <Text style={{ color: C.sand800 }}> {c.context}</Text>
    </Text>
  );
}

function Tile({ label, value, note, change }: { label: string; value: string; note?: string; change?: ChangeDescription | null }) {
  return (
    <View style={s.tileWrap} wrap={false}>
      <View style={s.tile}>
        <Text style={s.tileLabel}>{label}</Text>
        <Text style={s.tileValue}>{value}</Text>
        {note ? <Text style={s.tileNote}>{note}</Text> : null}
        <Change c={change} />
      </View>
    </View>
  );
}

function Section({ title, aside, children, breakBefore }: { title: string; aside?: string; children: ReactNode; breakBefore?: boolean }) {
  return (
    <View style={[s.section, breakBefore ? { marginTop: 0 } : {}]} wrap={false}>
      <View style={s.sectionHead}>
        <Text style={s.h2}>
          {title}
          {aside ? <Text style={{ fontSize: 13, color: C.sand700 }}> {aside}</Text> : null}
        </Text>
      </View>
      {children}
    </View>
  );
}

function Missing({ children }: { children: ReactNode }) {
  return (
    <View style={[s.panel, { padding: 10 }]}>
      <Text style={s.muted}>{children}</Text>
    </View>
  );
}

/** A simple table: first column left-aligned, the rest right-aligned numbers. */
function Table({ head, rows, widths }: { head: string[]; rows: (string | number)[][]; widths: number[] }) {
  return (
    <View>
      <View style={[s.row, { borderBottomColor: C.sand300, paddingVertical: 3 }]} wrap={false}>
        {head.map((h, i) => (
          <Text key={h} style={[s.th, { width: `${widths[i]}%`, textAlign: i === 0 ? 'left' : 'right' }]}>
            {h}
          </Text>
        ))}
      </View>
      {rows.map((r, ri) => (
        <View key={ri} style={s.row} wrap={false}>
          {r.map((cell, i) => (
            <Text key={i} style={{ width: `${widths[i]}%`, textAlign: i === 0 ? 'left' : 'right', color: i === 0 ? C.ink : C.grey800, paddingRight: i === 0 ? 8 : 0 }}>
              {typeof cell === 'number' ? formatCount(cell) : cell}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

function errorNote(what: string) {
  return <Missing>We couldn&apos;t load {what} when this report was made. Try downloading it again.</Missing>;
}

// ------------------------------------------------------------------ page 1

function Cover({ d }: { d: ReportData }) {
  const p = d.period;
  const monthly = p.key === 'last_month';
  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        {logo()}
        <Text style={[s.small, { textAlign: 'right' }]}>Generated {formatDateLong(d.generatedAt)}</Text>
      </View>
      <View style={{ marginTop: 16 }}>
        <Text style={s.eyebrow}>{monthly ? 'Monthly marketing report' : 'Marketing report'}</Text>
        <Text style={s.title}>{p.key === 'since_launch' ? 'Since BlckBook launched' : p.key === 'custom' ? 'Chosen dates' : p.label}</Text>
        <Text style={s.sub}>
          {p.rangeText}
          {p.partial ? ' (so far)' : ''} · {p.comparable ? `Compared with ${p.compareRangeText}` : 'Running totals, so there is no comparison'}
        </Text>
      </View>
      {d.demo ? (
        <View style={[s.panel, { marginTop: 12, backgroundColor: '#fbf3f0' }]}>
          <Text style={{ color: C.negative, fontWeight: 600 }}>Example numbers: this report was made from made-up test data, not real BlckBx figures.</Text>
        </View>
      ) : null}
    </View>
  );
}

function Summary({ d }: { d: ReportData }) {
  if (d.summary.state !== 'ok') return null;
  const sum = d.summary.data;
  return (
    <View style={[s.panel, { marginTop: 14 }]} wrap={false}>
      <Text style={{ fontFamily: 'Cormorant', fontSize: 20, color: C.ink, lineHeight: 1.2 }}>{sum.headline}</Text>
      {sum.sentences.map((t) => (
        <Text key={t} style={{ marginTop: 4, fontSize: 9.5, lineHeight: 1.35 }}>
          {t}
        </Text>
      ))}
    </View>
  );
}

function Signups({ d }: { d: ReportData }) {
  const opts = { compareLabel: d.period.compareLabel };
  return (
    <Section title="Sign-ups and new contacts">
      {d.signups.state !== 'ok' ? (
        errorNote('sign-ups')
      ) : (
        <View>
          {d.signups.data.map((line, i) => (
            <View key={line.key} style={[s.row, { paddingVertical: 6, alignItems: 'center' }]} wrap={false}>
              <View style={{ width: '58%' }}>
                <Text style={{ color: C.ink, fontWeight: 600, fontSize: i === 0 ? 10.5 : 9.5 }}>
                  {line.label} <Text style={{ fontWeight: 400, color: C.grey800 }}>({line.source})</Text>
                </Text>
                {line.status === 'ok' && line.detail?.some((x) => (x.count.value ?? 0) > 0) ? (
                  <Text style={s.small}>
                    {line.detail
                      .filter((x) => (x.count.value ?? 0) > 0)
                      .map((x) => `${x.label}: ${formatCount(x.count.value)}`)
                      .join(' · ')}
                  </Text>
                ) : null}
                {line.status !== 'ok' ? <Text style={s.small}>{line.message}</Text> : null}
              </View>
              <View style={{ width: '42%', alignItems: 'flex-end' }}>
                {line.status === 'ok' ? (
                  <>
                    <Text style={{ fontFamily: 'Cormorant', fontSize: i === 0 ? 26 : 21, color: C.ink, lineHeight: 1 }}>{formatCount(line.count.value)}</Text>
                    {d.period.comparable ? <Change c={describeCountChange(line.count.value, line.count.previous, opts)} /> : null}
                  </>
                ) : (
                  <Text style={s.muted}>{line.status === 'not_connected' ? 'Not connected yet' : line.status === 'no_data' ? 'No data for this period' : "Couldn't load"}</Text>
                )}
              </View>
            </View>
          ))}
          <Text style={[s.small, { marginTop: 6 }]}>One person can appear in more than one row, so these are not added together.</Text>
        </View>
      )}
    </Section>
  );
}

function Trend({ d }: { d: ReportData }) {
  const t = d.trend;
  return (
    <Section title="Sign-ups over time">
      {t.state !== 'ok' ? (
        errorNote('the monthly figures')
      ) : !t.data.connected ? (
        <Missing>
          {t.data.label}: {t.data.reason}
        </Missing>
      ) : (
        <View wrap={false}>
          <Text style={{ marginBottom: 8 }}>
            {t.data.label} each month:{' '}
            {t.data.points.length > 7 ? `since ${t.data.points[0].label}, plus this month so far.` : 'the last six full months and this month so far.'}
          </Text>
          {(() => {
            const pts = t.data.points;
            const max = Math.max(1, ...pts.map((x) => x.value ?? 0));
            const H = 84;
            return (
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: H + 34, borderBottomWidth: 0.75, borderBottomColor: C.sand300 }}>
                {pts.map((x) => (
                  <View key={x.month} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: H + 34, paddingHorizontal: 6 }}>
                    <Text style={{ fontSize: 8, color: C.ink, marginBottom: 2 }}>{x.value === null ? '' : formatCount(x.value)}</Text>
                    {x.value === null ? (
                      <Text style={{ fontSize: 7, color: C.sand700, marginBottom: 4 }}>no data</Text>
                    ) : (
                      <View
                        style={{
                          width: '70%',
                          height: Math.max(1, (H * x.value) / max),
                          backgroundColor: x.complete ? C.sand700 : C.sand200,
                          borderWidth: x.complete ? 0 : 0.75,
                          borderColor: C.sand700,
                          borderStyle: 'dashed',
                          borderTopLeftRadius: 2,
                          borderTopRightRadius: 2,
                        }}
                      />
                    )}
                  </View>
                ))}
              </View>
            );
          })()}
          <View style={{ flexDirection: 'row' }}>
            {t.data.points.map((x) => (
              <Text key={x.month} style={{ flex: 1, textAlign: 'center', fontSize: 8, color: C.sand800, marginTop: 3 }}>
                {x.short}
                {x.complete ? '' : ' (so far)'}
              </Text>
            ))}
          </View>
          {t.data.points.find((x) => x.note)?.note ? <Text style={[s.small, { marginTop: 6 }]}>{t.data.points.find((x) => x.note)!.note}.</Text> : null}
          {t.data.notes.slice(1).map((n) => (
            <Text key={n} style={[s.small, { marginTop: 3 }]}>
              {n}
            </Text>
          ))}
        </View>
      )}
    </Section>
  );
}

// ------------------------------------------------------------------ channels

function cmp(d: ReportData, c: Compared): ChangeDescription | null {
  return d.period.comparable ? describeCountChange(c.value, c.previous, { compareLabel: d.period.compareLabel }) : null;
}

/** Website comparisons only when the earlier period was the new website too. */
function cmpNew(d: ReportData, c: Compared): ChangeDescription | null {
  return c.previous === null ? null : cmp(d, c);
}

function OldVsNew({ d }: { d: ReportData }) {
  const e = d.websiteEras;
  if (!e || e.state !== 'ok') return null;
  const x = e.data;
  const days = x.current.days < 1 ? 'less than a day' : countOf(Math.floor(x.current.days), 'day', 'days');
  return (
    <View wrap={false}>
      <Text style={s.h3}>Old website and new website</Text>
      <Table
        head={['Measure', 'Old site, last 28 days', `New site, ${days}`]}
        widths={[46, 27, 27]}
        rows={[
          ['Visitors a day (average)', formatCount(x.old.visitorsPerDay), formatCount(x.current.visitorsPerDay)],
          ['Average time per visit', formatDuration(x.old.avgVisitSeconds), formatDuration(x.current.avgVisitSeconds)],
          ['Clicked through to pay', x.old.payClicks, x.current.payClicks],
          ['New paying members', x.old.members, x.current.members],
          ['Enquiries', x.old.enquiries, x.current.enquiries],
        ]}
      />
      <Text style={[s.small, { marginTop: 4 }]}>
        Totals cover each column&apos;s own time span.{x.current.days < 7 ? ' Under a week of the new site so far, so treat its column as early.' : ''} Before launch, Google brought{' '}
        {formatCount(OLD_SITE_BASELINE.google.clicks)} visits to the main website in 28 days (average position {OLD_SITE_BASELINE.google.position.toFixed(1)}).
      </Text>
    </View>
  );
}

function WebsiteSection({ d, first }: { d: ReportData; first: boolean }) {
  const w = d.website!;
  return (
    <Section title="Website" aside="(blckbx.co.uk)" breakBefore={first}>
      {w.state !== 'ok' ? (
        errorNote('the website figures')
      ) : !w.data.connected ? (
        <Missing>{w.data.reason}</Missing>
      ) : w.data.beforeLaunch ? (
        <View>
          <Missing>{w.data.message}</Missing>
          <OldVsNew d={d} />
        </View>
      ) : (
        <View>
          {w.data.launch.trimmed ? (
            <Text style={[s.small, { marginBottom: 6 }]}>New website only: figures start when it went live, at {launchText(w.data.launch.at)}.</Text>
          ) : null}
          <View style={s.tiles}>
            <Tile label="New paying members" value={formatCount(w.data.newMembers.value)} change={cmpNew(d, w.data.newMembers)} />
            <Tile label="Enquiries" value={formatCount(w.data.enquiries.value)} change={cmpNew(d, w.data.enquiries)} />
            <Tile label="Visitors" value={formatCount(w.data.visitors.value)} change={cmpNew(d, w.data.visitors)} />
            <Tile label="Visited a joining page" value={formatCount(w.data.visitedJoinPage.value)} change={cmpNew(d, w.data.visitedJoinPage)} />
            <Tile label="Clicked through to pay" value={formatCount(w.data.clickedToPay.value)} change={cmpNew(d, w.data.clickedToPay)} />
            <Tile label="Average time per visit" value={formatDuration(w.data.avgVisitSeconds.value)} change={cmpNew(d, w.data.avgVisitSeconds)} />
          </View>
          {w.data.sources.length ? (
            <>
              <Text style={s.h3}>Where people found us</Text>
              <Table
                head={['Source', 'Visitors', 'New members', 'Enquiries']}
                widths={[46, 18, 18, 18]}
                rows={w.data.sources.slice(0, 7).map((r) => [r.source, r.visitors, r.newMembers, r.enquiries])}
              />
            </>
          ) : null}
          <OldVsNew d={d} />
          {w.data.topBlogPosts.length ? (
            <>
              <Text style={s.h3}>Most-read blog posts</Text>
              <Table head={['Post', 'Readers']} widths={[80, 20]} rows={w.data.topBlogPosts.slice(0, 3).map((b) => [b.title || b.path, b.readers])} />
            </>
          ) : null}
        </View>
      )}
    </Section>
  );
}

function EmailSection({ d, first }: { d: ReportData; first: boolean }) {
  const e = d.email!;
  if (e.state !== 'ok') return <Section title="Email" breakBefore={first}>{errorNote('Brevo')}</Section>;
  if (!e.data.connected) return <Section title="Email" breakBefore={first}><Missing>Brevo isn&apos;t connected yet.</Missing></Section>;
  const r = e.data.report;
  const before = e.data.previousReport;
  if (!r) return <Section title="Email" breakBefore={first}><Missing>No emails have been sent from Brevo yet.</Missing></Section>;
  const vs = { compareLabel: 'the previous email' };
  const sentInPeriod = r.sentAt ? r.sentAt.slice(0, 10) >= d.period.current.start && r.sentAt.slice(0, 10) <= d.period.current.end : false;
  return (
    <Section title="Latest email" breakBefore={first}>
      <Text style={{ color: C.ink, fontWeight: 600 }}>{r.subject || r.name}</Text>
      <Text style={[s.small, { marginBottom: 8 }]}>
        {r.sentAt ? `Sent ${formatDateLong(r.sentAt)}` : 'Send date unknown'} · delivered to {countOf(r.delivered, 'person', 'people')}.{' '}
        {sentInPeriod ? 'Sent during this period.' : 'Sent outside this period.'} Figures are everything since it was sent, up to the date of this report.
      </Text>
      <View style={s.tiles}>
        <Tile label="Clicked something" value={formatPercent(r.clickRate)} note={countOf(r.uniqueClickers, 'person', 'people')} change={before ? describeRateChange(r.clickRate, before.clickRate, vs) : null} />
        <Tile label="Opened it" value={formatPercent(r.openRate)} note={countOf(r.uniqueOpens, 'person', 'people')} change={before ? describeRateChange(r.openRate, before.openRate, vs) : null} />
        <Tile
          label="Top button"
          value={r.links[0] ? formatCount(r.links[0].clicks) : '–'}
          note={r.links[0] ? `clicks on “${r.links[0].label}”` : 'No clicks yet'}
        />
        <Tile
          label="Unsubscribed"
          value={formatCount(r.unsubscribes)}
          note={`${formatPercent(r.unsubscribeRate)} of people`}
          change={before ? describeRateChange(r.unsubscribeRate, before.unsubscribeRate, { ...vs, favourable: 'lower' }) : null}
        />
        <Tile label="Total clicks" value={formatCount(r.totalClicks)} note="including repeat clicks" />
        <Tile label="Didn't arrive" value={formatCount(r.bounces)} note={r.complaints ? countOf(r.complaints, 'spam complaint', 'spam complaints') : 'bounced'} />
      </View>
    </Section>
  );
}

function BlckbookSection({ d, first }: { d: ReportData; first: boolean }) {
  const b = d.blckbook!;
  if (b.state !== 'ok') return <Section title="BlckBook" aside="(blckbook.app)" breakBefore={first}>{errorNote('BlckBook')}</Section>;
  if (!b.data.connected) return <Section title="BlckBook" aside="(blckbook.app)" breakBefore={first}><Missing>BlckBook isn&apos;t connected yet.</Missing></Section>;
  const x = b.data;
  if (x.coverage.current === 'none') {
    return (
      <Section title="BlckBook" aside="(blckbook.app)" breakBefore={first}>
        <Missing>{x.notes[0] ?? 'No BlckBook figures for this period.'}</Missing>
      </Section>
    );
  }
  return (
    <Section title="BlckBook" aside="(blckbook.app)" breakBefore={first}>
      <View style={s.tiles}>
        <Tile label="New sign-ups" value={formatCount(x.signups.value)} change={cmp(d, x.signups)} />
        <Tile label="Went to a shop" value={formatCount(x.peopleWhoWentToShop.value)} note={`${countOf(x.shopClicks.value, 'click', 'clicks')} to shops`} change={cmp(d, x.peopleWhoWentToShop)} />
        <Tile label="Visitors" value={formatCount(x.visitors.value)} change={cmp(d, x.visitors)} />
        <Tile label="Looked at a gift" value={formatCount(x.peopleWhoOpened.value)} note={`${countOf(x.giftOpens.value, 'gift', 'gifts')} opened`} change={cmp(d, x.peopleWhoOpened)} />
        <Tile label="Gifts saved" value={formatCount(x.saves.value)} note={`${countOf(x.shares.value, 'list', 'lists')} shared`} change={cmp(d, x.saves)} />
        <Tile label="Clicked through to BlckBx" value={formatCount(x.peopleWhoClickedToBlckbx.value)} change={cmp(d, x.peopleWhoClickedToBlckbx)} />
      </View>
      {x.shopThrough.rate !== null ? (
        <Text style={{ marginTop: 2 }}>
          {formatPercent(x.shopThrough.rate)} of people who looked at a gift went on to a shop ({formatCount(x.shopThrough.shopped)} of {formatCount(x.shopThrough.opened)}). We can see clicks to shops, not purchases.
        </Text>
      ) : null}
      {x.topGifts.length ? (
        <>
          <Text style={s.h3}>Most popular gifts</Text>
          <Table
            head={['Gift', 'Opened', 'Clicks to a shop', 'Saved']}
            widths={[46, 18, 18, 18]}
            rows={x.topGifts.slice(0, 5).map((g) => [g.name ?? `Gift ${g.id.slice(-6)}`, g.opens, g.shopClicks, g.saves])}
          />
        </>
      ) : null}
      {x.browse.shelves.length || x.browse.personalities.length ? (
        <>
          <Text style={s.h3}>What people browsed most</Text>
          <Text>
            {[...x.browse.shelves.slice(0, 3), ...x.browse.personalities.slice(0, 3)]
              .map((r) => `${r.name} (${countOf(r.people, 'person', 'people')})`)
              .join(' · ')}
          </Text>
        </>
      ) : null}
    </Section>
  );
}

function SearchSection({ d, first }: { d: ReportData; first: boolean }) {
  const q = d.search!;
  if (q.state !== 'ok') return <Section title="Google search" aside="(main website)" breakBefore={first}>{errorNote('Google figures')}</Section>;
  if (!q.data.connected) return <Section title="Google search" aside="(main website)" breakBefore={first}><Missing>{q.data.reason}</Missing></Section>;
  const g = q.data;
  if (!g.windows.current) return <Section title="Google search" aside="(main website)" breakBefore={first}><Missing>{g.windows.lagNote}</Missing></Section>;
  const opts = { compareLabel: d.period.compareLabel };
  const comparable = Boolean(g.windows.previous);
  const ch = (c: Compared) => (comparable ? describeCountChange(c.value, c.previous, opts) : null);
  return (
    <Section title="Google search" aside="(main website)" breakBefore={first}>
      <Text style={[s.small, { marginBottom: 6 }]}>
        blckbx.co.uk pages only, as in the launch-day baseline (Activities in London and other subdomains are left out).
        {g.windows.lagNote ? ` ${g.windows.lagNote}` : ''}
      </Text>
      <View style={s.tiles}>
        <Tile label="Visits from Google" value={formatCount(g.clicks.value)} change={ch(g.clicks)} />
        <Tile label="Searches for BlckBx" value={formatCount(g.branded.impressions.value)} note="times shown for our name" change={ch(g.branded.impressions)} />
        <Tile label="Times shown on Google" value={formatCount(g.impressions.value)} note={`${formatPercent(g.clickRate.value)} led to a visit`} change={ch(g.impressions)} />
        <Tile
          label="Average position"
          value={g.position.value === null ? '–' : g.position.value.toFixed(1)}
          note="1 is the top; lower is better"
          change={comparable ? describePositionChange(g.position.value, g.position.previous, opts) : null}
        />
      </View>
      {g.queries.length ? (
        <>
          <Text style={s.h3}>Search phrases that brought the most visits</Text>
          <Table head={['Search phrase', 'Visits', 'Position']} widths={[64, 18, 18]} rows={g.queries.slice(0, 6).map((r) => [r.label, r.clicks, r.position.toFixed(1)])} />
        </>
      ) : null}
    </Section>
  );
}

function LinkedinSection({ d, first }: { d: ReportData; first: boolean }) {
  const l = d.linkedin!;
  if (l.state !== 'ok') return <Section title="LinkedIn" breakBefore={first}>{errorNote('LinkedIn figures')}</Section>;
  if (!l.data.connected) return <Section title="LinkedIn" breakBefore={first}><Missing>{l.data.reason}</Missing></Section>;
  const x = l.data;
  if (!x.hasData) return <Section title="LinkedIn" breakBefore={first}><Missing>No LinkedIn reports have been uploaded yet.</Missing></Section>;
  const c = x.content.metrics;
  const f = x.followers.metrics;
  const v = x.visitors.metrics;
  if (!c && !f && !v) {
    return (
      <Section title="LinkedIn" breakBefore={first}>
        <Missing>The LinkedIn reports uploaded so far don&apos;t cover these dates.</Missing>
      </Section>
    );
  }
  const opts = { compareLabel: d.period.compareLabel };
  const cov = [x.content, x.followers, x.visitors].map((g) => g.coverageText).find(Boolean);
  const top = x.posts[0];
  return (
    <Section title="LinkedIn" breakBefore={first}>
      {cov ? <Text style={[s.small, { marginBottom: 6 }]}>LinkedIn figures cover {cov}, the days uploaded.</Text> : null}
      <View style={s.tiles}>
        <Tile label="New followers" value={f ? formatCount(f.newFollowers.value) : '–'} change={f && x.followers.coverage.previous ? describeCountChange(f.newFollowers.value, f.newFollowers.previous, opts) : null} />
        <Tile
          label="Engagement rate"
          value={c ? formatPercent(c.engagementRate.value) : '–'}
          note={c ? `${countOf(c.engagements.value, 'interaction', 'interactions')}` : undefined}
          change={c && x.content.coverage.previous ? describeRateChange(c.engagementRate.value, c.engagementRate.previous, opts) : null}
        />
        <Tile label="Total followers" value={x.followerTotal ? formatCount(x.followerTotal.value) : '–'} note={x.followerTotal ? `as entered on ${formatDateLong(x.followerTotal.day)}` : 'Not added yet'} />
        <Tile label="Post impressions" value={c ? formatCount(c.impressions.value) : '–'} change={c && x.content.coverage.previous ? describeCountChange(c.impressions.value, c.impressions.previous, opts) : null} />
        <Tile label="Page views" value={v ? formatCount(v.pageViews.value) : '–'} change={v && x.visitors.coverage.previous ? describeCountChange(v.pageViews.value, v.pageViews.previous, opts) : null} />
        <Tile label="Clicks on posts" value={c ? formatCount(c.clicks.value) : '–'} change={c && x.content.coverage.previous ? describeCountChange(c.clicks.value, c.clicks.previous, opts) : null} />
      </View>
      {top ? (
        <View style={[s.panel, { padding: 10, marginTop: 2 }]} wrap={false}>
          <Text style={s.small}>Most popular post · {formatDateLong(top.createdDay)}</Text>
          <Text style={{ fontFamily: 'Cormorant', fontSize: 14, color: C.ink, marginTop: 2, lineHeight: 1.2 }}>{top.headline}</Text>
          <Text style={[s.small, { marginTop: 3 }]}>
            {countOf(top.impressions, 'impression', 'impressions')} · {countOf(top.engagements, 'interaction', 'interactions')} · {formatPercent(top.engagementRate)} engagement
          </Text>
        </View>
      ) : null}
    </Section>
  );
}

// ------------------------------------------------------------------ notes

function observations(d: ReportData): string[] {
  const out: string[] = [];
  if (d.blckbook?.state === 'ok' && d.blckbook.data.connected) out.push(...d.blckbook.data.attention);
  return out;
}

function limitations(d: ReportData): string[] {
  const has = (k: ReportSection) => d.include.includes(k);
  const out: string[] = [];
  if (!d.period.comparable) out.push('This report shows running totals since launch, so figures are not compared with an earlier period.');
  if (d.period.partial) out.push(`The period runs to ${formatDateLong(d.period.current.end)}, the day this report was made, so the last day is incomplete.`);
  if (has('website')) out.push('Website: sources are where each person first found us. People who block analytics are not counted.');
  if (has('email')) out.push('Email: open rates can be higher than reality because Apple Mail opens emails automatically. Clicks are more reliable.');
  if (has('blckbook')) {
    out.push('BlckBook: we can see clicks to shops, not purchases. BlckBx team visits are included until they can be filtered out.');
    if (d.blckbook?.state === 'ok' && d.blckbook.data.connected) {
      const n = d.blckbook.data.notes.find((x) => x.startsWith('BlckBook data starts'));
      if (n) out.push(n);
    }
  }
  if (has('search')) out.push('Google: main website only (blckbx.co.uk). “Times shown” is how often our pages appeared in results, not the number of searches. Figures run about two days behind.');
  if (has('linkedin')) out.push('LinkedIn: figures come from uploaded exports and only cover uploaded days. New followers do not subtract unfollows.');
  const excluded = REPORT_SECTIONS.filter((k) => !has(k)).map((k) => SECTION_TITLES[k]);
  if (excluded.length) out.push(`Not included in this report: ${excluded.join(', ')}.`);
  out.push('Sign-up rows overlap: one person can be counted in several.');
  return out;
}

function Bullets({ items }: { items: string[] }) {
  return (
    <View>
      {items.map((t) => (
        <View key={t} style={{ flexDirection: 'row', marginBottom: 3 }} wrap={false}>
          <Text style={{ width: 10, color: C.sand700 }}>•</Text>
          <Text style={[s.note, { flex: 1, marginBottom: 0 }]}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

// ------------------------------------------------------------------ footer

/** Fixed Text elements, positioned on the page, so they repeat on every page with the page number. */
function Footer({ d }: { d: ReportData }) {
  return (
    <>
      <View style={s.footerRule} fixed />
      <Text style={s.footerLeft} fixed>
        BlckBx marketing report · {d.period.rangeText}
      </Text>
      <Text style={s.footerRight} fixed render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </>
  );
}

// ------------------------------------------------------------------ document

export function ReportDocument({ d }: { d: ReportData }) {
  registerFonts();
  const obs = observations(d);
  const sections = REPORT_SECTIONS.filter((k) => d.include.includes(k));
  const render: Record<ReportSection, (first: boolean) => ReactNode> = {
    website: (first) => <WebsiteSection key="website" d={d} first={first} />,
    email: (first) => <EmailSection key="email" d={d} first={first} />,
    blckbook: (first) => <BlckbookSection key="blckbook" d={d} first={first} />,
    search: (first) => <SearchSection key="search" d={d} first={first} />,
    linkedin: (first) => <LinkedinSection key="linkedin" d={d} first={first} />,
  };
  const title = `BlckBx marketing report · ${d.period.rangeText}`;

  return (
    <Document title={title} author="BlckBx" subject="Marketing report" creator="BlckBx Marketing dashboard" producer="BlckBx Marketing dashboard" language="en-GB">
      {/* Page 1: the summary. If it ever runs long it continues, and channels still start on a fresh page. */}
      <Page size="A4" style={s.page}>
        <Footer d={d} />
        <Cover d={d} />
        <Summary d={d} />
        <Signups d={d} />
        <Trend d={d} />
      </Page>

      {/* Channels, then notes: flow onto as many pages as they need. */}
      <Page size="A4" style={s.page}>
        <Footer d={d} />
        {sections.map((k, i) => render[k](i === 0))}

        {obs.length ? (
          <Section title="Worth checking">
            <Bullets items={obs} />
          </Section>
        ) : null}

        {d.notes.trim() ? (
          <Section title="Notes from the team">
            <Text style={{ color: C.ink }}>{d.notes.trim()}</Text>
          </Section>
        ) : null}

        <Section title="About these numbers">
          <Bullets items={limitations(d)} />
          <Text style={[s.small, { marginTop: 6 }]}>
            Made on {formatDateLong(d.generatedAt)} at {new Date(d.generatedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' })} (UK time) from the BlckBx
            Marketing dashboard. All figures were loaded together when it was made.
          </Text>
        </Section>
      </Page>
    </Document>
  );
}
