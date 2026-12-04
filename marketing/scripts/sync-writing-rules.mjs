// Copies the BlckBx blog writing rules from the website repository, their one source of truth.
// Usage: pnpm sync:writing-rules
// Looks in BLCKBX_WEBSITE_DIR first, then the usual checkouts: this repo sits at
// ~/Developer/Tools/blckbx-tools/marketing, so the website is three levels up.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const RULES = '.pi/skills/blckbx-blog-research/references/writing-rules.md';
const candidates = [
  process.env.BLCKBX_WEBSITE_DIR,
  resolve('../../../blckbx-website'), // ~/Developer/blckbx-website
  resolve('../blckbx-website'), // a plain checkout next to the old dashboard
].filter(Boolean);
const site = candidates.find((dir) => dir && existsSync(join(dir, RULES)));
if (!site) {
  console.error(`Could not find the website repository. Tried:\n  ${candidates.join('\n  ')}\nSet BLCKBX_WEBSITE_DIR to its folder.`);
  process.exit(1);
}
const from = join(site, RULES);
const to = resolve('skills/_shared/blog-writing-rules.md');
const day = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const header = `<!-- Copied from blckbx-website/${RULES} on ${day}. Re-copy with "pnpm sync:writing-rules" when the website rules change. Links in it point at the website repository and are for reference only. -->\n\n`;
writeFileSync(to, header + readFileSync(from, 'utf8'));
console.log(`Writing rules copied from ${from}`);
