import { ComingNext } from '@/components/marketing/ComingNext';

export const metadata = { title: 'Website performance · BlckBx Marketing' };

export default function WebsitePage() {
  return (
    <ComingNext
      title="Website performance"
      subtitle="blckbx.co.uk"
      summary="It will show visitors, new paying members and enquiries, where people found us, the join and payment journey, and the most-read blog posts. The Overview already shows the headline figures."
      links={[
        { href: '/visitors', label: 'Visitors', text: 'Where visitors came from, where they are, what they clicked and the top pages.' },
        { href: '/working', label: "What's working", text: 'Every website page rated Working, Keep an eye on or Needs attention, with reasons.' },
        { href: '/snapshot', label: 'Google and page health', text: 'Visits from Google over time, pages that need attention and ideas to try next.' },
        { href: '/ideas', label: 'Changes and ideas', text: 'What we changed on the website, whether it helped, and what to try next.' },
      ]}
    />
  );
}
