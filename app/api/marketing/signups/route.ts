import { getEnv } from '@/lib/env';
import { getBrevoSignups } from '@/lib/brevo';
import { getBlckbookReport } from '@/lib/blckbook';
import { getWebsiteReport } from '@/lib/marketing/website';
import { compared, type Compared } from '@/lib/marketing/period';
import { cached, periodFrom } from '@/lib/marketing/respond';

export const dynamic = 'force-dynamic';

type Line =
  | { key: string; label: string; status: 'ok'; count: Compared; detail?: { label: string; count: Compared }[] }
  | { key: string; label: string; status: 'not_connected' | 'error'; message: string };

/**
 * Every kind of sign-up in one place. Each source loads on its own, so one
 * failing never blanks the others. People can appear in more than one line
 * (e.g. a newsletter subscriber who later becomes a member).
 */
export async function GET(request: Request) {
  const env = getEnv();
  const period = periodFrom(new URL(request.url));
  const span = `${period.current.start}:${period.current.end}`;

  const website = (async (): Promise<Line[]> => {
    const r = await cached(`website:${span}`, () => getWebsiteReport(period.current, period.previous));
    if (!r.connected) {
      return [{ key: 'members', label: 'New members (website)', status: 'not_connected', message: r.reason }];
    }
    return [
      { key: 'members', label: 'New members (paid on the website)', status: 'ok', count: r.newMembers },
      { key: 'enquiries', label: 'Enquiries and call requests (website)', status: 'ok', count: r.enquiries },
    ];
  })().catch((err): Line[] => {
    console.error('[marketing:signups] website', err);
    return [{ key: 'members', label: 'New members (website)', status: 'error', message: "Couldn't load the website." }];
  });

  const newsletter = (async (): Promise<Line[]> => {
    if (!env.brevo.available) {
      return [{ key: 'newsletter', label: 'Newsletter sign-ups', status: 'not_connected', message: 'Brevo is not connected yet.' }];
    }
    const r = await cached(`brevo:signups:${span}`, () => getBrevoSignups(period.current, period.previous));
    return [
      {
        key: 'newsletter',
        label: 'New email contacts (Brevo)',
        status: 'ok',
        count: compared(r.current, r.previous),
        detail: r.byList.slice(0, 6).map((l) => ({ label: l.listName, count: compared(l.current, l.previous) })),
      },
    ];
  })().catch((err): Line[] => {
    console.error('[marketing:signups] brevo', err);
    return [{ key: 'newsletter', label: 'Newsletter sign-ups', status: 'error', message: "Couldn't load Brevo." }];
  });

  const blckbook = (async (): Promise<Line[]> => {
    if (!env.blckbook.available) {
      return [{ key: 'blckbook', label: 'BlckBook sign-ups', status: 'not_connected', message: 'BlckBook is not connected yet.' }];
    }
    const r = await cached(`blckbook:${span}`, () => getBlckbookReport(period.current, period.previous));
    return [{ key: 'blckbook', label: 'BlckBook sign-ups', status: 'ok', count: r.signups }];
  })().catch((err): Line[] => {
    console.error('[marketing:signups] blckbook', err);
    return [{ key: 'blckbook', label: 'BlckBook sign-ups', status: 'error', message: "Couldn't load BlckBook." }];
  });

  const lines = (await Promise.all([website, newsletter, blckbook])).flat();
  return Response.json({ period, lines });
}
