// Copies the BlckBx blog writing rules from the website repository, their one source of truth.
// Usage: pnpm sync:writing-rules   (BLCKBX_WEBSITE_DIR defaults to ../blckbx-website)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const site = resolve(process.env.BLCKBX_WEBSITE_DIR ?? '../blckbx-website');
const from = resolve(site, '.pi/skills/blckbx-blog-research/references/writing-rules.md');
const to = resolve('skills/_shared/blog-writing-rules.md');
const day = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const header = `<!-- Copied from blckbx-website/.pi/skills/blckbx-blog-research/references/writing-rules.md on ${day}. Re-copy with "pnpm sync:writing-rules" when the website rules change. Links in it point at the website repository and are for reference only. -->\n\n`;
writeFileSync(to, header + readFileSync(from, 'utf8'));
console.log(`Writing rules copied from ${from}`);
