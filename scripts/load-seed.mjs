#!/usr/bin/env node
/**
 * Loads a seed file (array of opportunity inputs, see lib/schemas.ts
 * opportunityInputSchema) into the dashboard backlog via the API, so the
 * server computes ICE scores consistently.
 *
 * Usage: node scripts/load-seed.mjs <seed.json> [dashboard-url]
 */
import fs from 'node:fs';

const file = process.argv[2];
const base = (process.argv[3] ?? process.env.DASHBOARD_URL ?? 'http://localhost:3000').replace(/\/$/, '');
if (!file) {
  console.error('Usage: node scripts/load-seed.mjs <seed.json> [dashboard-url]');
  process.exit(1);
}

const items = JSON.parse(fs.readFileSync(file, 'utf8'));
let created = 0;
for (const item of items) {
  const res = await fetch(`${base}/api/opportunities`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`FAILED (${res.status}) ${item.title}:`, body.error ?? body, body.issues ?? '');
    process.exitCode = 1;
    continue;
  }
  created++;
  console.log(`created [${body.opportunity.status}] score ${body.opportunity.score}: ${item.title}`);
}
console.log(`\n${created}/${items.length} opportunities created in ${base}`);
