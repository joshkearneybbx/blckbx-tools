#!/usr/bin/env node
/**
 * Builds lib/fixtures/gsc-export.json from a Google Search Console
 * "Performance on Search" bulk export zip (the CSV download from the GSC UI).
 *
 * Usage: node scripts/build-gsc-fixture.mjs <path-to-export.zip-or-dir>
 *
 * The fixture powers MOCK_DATA=1 mode so the dashboard can be exercised
 * with real BlckBx numbers before API credentials arrive.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const input = process.argv[2];
if (!input) {
  console.error('Usage: node scripts/build-gsc-fixture.mjs <export.zip | export-dir>');
  process.exit(1);
}

let dir = input;
if (input.endsWith('.zip')) {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gsc-export-'));
  execFileSync('unzip', ['-o', '-q', input, '-d', dir]);
}

const readCsv = (name) => {
  const file = path.join(dir, name);
  const [header, ...lines] = fs.readFileSync(file, 'utf8').trim().split('\n');
  const cols = header.split(',');
  return lines
    .filter((l) => l.trim())
    .map((line) => {
      // GSC exports quote fields containing commas.
      const cells = [];
      let cur = '';
      let inQuotes = false;
      for (const ch of line) {
        if (ch === '"') inQuotes = !inQuotes;
        else if (ch === ',' && !inQuotes) {
          cells.push(cur);
          cur = '';
        } else cur += ch;
      }
      cells.push(cur);
      return Object.fromEntries(cols.map((c, i) => [c, cells[i] ?? '']));
    });
};

const pct = (s) => parseFloat(String(s).replace('%', '')) / 100;

const daily = readCsv('Chart.csv').map((r) => ({
  date: r.Date,
  clicks: Number(r.Clicks),
  impressions: Number(r.Impressions),
  ctr: pct(r.CTR),
  position: Number(r.Position),
}));

const queries = readCsv('Queries.csv').map((r) => ({
  query: r['Top queries'],
  clicks: Number(r.Clicks),
  impressions: Number(r.Impressions),
  ctr: pct(r.CTR),
  position: Number(r.Position),
}));

const pages = readCsv('Pages.csv').map((r) => ({
  page: r['Top pages'],
  clicks: Number(r.Clicks),
  impressions: Number(r.Impressions),
  ctr: pct(r.CTR),
  position: Number(r.Position),
}));

const devices = readCsv('Devices.csv').map((r) => ({
  device: r.Device,
  clicks: Number(r.Clicks),
  impressions: Number(r.Impressions),
}));

const countries = readCsv('Countries.csv').map((r) => ({
  country: r.Country,
  clicks: Number(r.Clicks),
  impressions: Number(r.Impressions),
}));

const fixture = {
  meta: {
    siteUrl: 'sc-domain:blckbx.co.uk',
    source: 'GSC UI export: blckbx.co.uk-Performance-on-Search-2026-10-23.zip',
    generatedAt: new Date().toISOString(),
    rangeStart: daily[0].date,
    rangeEnd: daily[daily.length - 1].date,
  },
  daily,
  queries,
  pages,
  devices,
  countries,
};

const out = path.join(process.cwd(), 'lib', 'fixtures', 'gsc-export.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(fixture, null, 1));
console.log(
  `Wrote ${out}: ${daily.length} days (${fixture.meta.rangeStart} -> ${fixture.meta.rangeEnd}), ` +
    `${queries.length} queries, ${pages.length} pages`
);
