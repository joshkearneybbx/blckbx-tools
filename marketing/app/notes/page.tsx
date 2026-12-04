import { PageHeader } from '@/components/marketing/ui';

export const metadata = { title: 'Notes and data limits · BlckBx Marketing' };

const SECTIONS: { title: string; points: string[] }[] = [
  {
    title: 'Dates and comparisons',
    points: [
      'Since launch is a running total with nothing before it to compare with. On the Overview and BlckBook it starts on 7 November 2026, when BlckBook launched. Website figures always start when the new website went live, at 4pm on 27 November 2026.',
      'Last week is Monday to Sunday of the previous full week, compared with the week before.',
      'Chosen dates are compared with the same number of days immediately before.',
      'Last month is a full calendar month, compared with the month before.',
      'This month so far is compared with the same number of days last month, so an unfinished month is never compared with a full one.',
      'Last 30 days is compared with the 30 days before that.',
      'Days follow UK dates. Some sources count days in UTC, which can move an event to the neighbouring day around midnight in summer.',
      'When there is no earlier figure, we say so rather than showing a percentage. A rise from zero reads "Up from 0".',
    ],
  },
  {
    title: 'Sign-ups',
    points: [
      'New paying members are people who reached the website’s payment-successful page.',
      'Enquiries and call requests are people who reached the website’s thank-you page after sending an enquiry.',
      'New email contacts are contacts added to Brevo in the period, shown by the lists they joined. Contacts deleted since are not counted.',
      'BlckBook sign-ups are new BlckBook accounts. Members signing in again are not counted.',
      'One person can be counted in several of these, so they are never added together.',
    ],
  },
  {
    title: 'Website',
    points: [
      'Website figures cover the new website only, from 4pm on 27 November 2026. The old website’s figures are kept separate. Once the new site has enough figures, about four weeks, the two can be shown side by side, never as an up or down change.',
      'Visitors are different people who viewed at least one page, with known bots and speed-testing tools removed. People who block analytics are not counted. Team members checking the site are counted, as there’s no reliable way to tell them apart.',
      'Employer joining pages are on join.blckbx.co.uk, a separate site that staff at partner firms reach from their intranet. Sign-ups there count as new paying members, and the Summary tab shows them by firm.',
      'Where people found us is based on how each person first arrived.',
      'Period totals for the join page, clicks to pay and new members are not necessarily the same people, so we don’t present them as a conversion rate.',
    ],
  },
  {
    title: 'Email',
    points: [
      'Each email’s figures cover everything since it was sent, whatever period is selected, and keep rising for a few days after sending.',
      'Open rates leave out Apple Mail opening emails automatically for privacy, and bot activity such as security scanners (Brevo setting, since 4 December 2026; it applies to earlier emails too). Some email apps block tracking, so the real open rate can be a little higher.',
      'Rates are out of the people the email was delivered to. Changes in a rate are shown in percentage points.',
      'Names of people who unsubscribed are only shown to staff, and are never included in reports.',
    ],
  },
  {
    title: 'BlckBook',
    points: [
      'BlckBook figures start on 7 November 2026, when its analytics began. Earlier periods show no data rather than zero.',
      '“Went to a shop” counts clicks to the shop’s website. Purchases happen there, so we can’t see them.',
      'BlckBx team visits are included until BlckBook can mark team browsers.',
      'Gift and member names are not sent to analytics yet, so these show as codes or numbers.',
    ],
  },
  {
    title: 'Search and LinkedIn',
    points: [
      'Google figures run about two days behind. “Times shown” is how often a page appeared in Google results, not the number of searches.',
      'Google figures cover the main website (blckbx.co.uk) unless you choose All BlckBx sites, which adds Activities in London and our other sites.',
      'Average position: 1 is the top result, so a lower number is better.',
      'Searches for BlckBx are the times we were shown for searches containing our name or a common misspelling. Google hides rare searches for privacy, so this is a minimum.',
      'LinkedIn figures come from the Content, Followers and Visitors exports staff upload. They only cover uploaded days, and are compared only when both periods are fully uploaded.',
      'LinkedIn’s export has no total follower count, so staff type it in when they upload. New followers do not subtract unfollows.',
    ],
  },
];

export default function NotesPage() {
  return (
    <>
      <PageHeader title="Notes and data limits" subtitle={<p>What each number means, and what we can’t measure.</p>} />
      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        {SECTIONS.map((s) => (
          <section key={s.title} aria-labelledby={`notes-${s.title}`} className="rounded-lg border border-sand-300 bg-white p-5 sm:p-6">
            <h2 id={`notes-${s.title}`} className="font-serif text-[26px] leading-[32px] text-ink sm:text-[28px] sm:leading-[34px]">
              {s.title}
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[14px] leading-[21px] text-grey-800 marker:text-sand-600">
              {s.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
