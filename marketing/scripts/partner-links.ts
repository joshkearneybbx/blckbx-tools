/** Writes partner-links.csv: one tracking link per partner company. Run with `pnpm partner-links`. */
import { writeFileSync } from 'node:fs';
import { PARTNERS, partnerLink, partnerTag } from '../lib/marketing/partnerLinks';

const cell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const lines = ['Partner,Tag,Link', ...PARTNERS.map((n) => [n, partnerTag(n), partnerLink(n)].map(cell).join(','))];
writeFileSync('partner-links.csv', lines.join('\n') + '\n');
console.log(`Wrote ${PARTNERS.length} links to partner-links.csv`);
