#!/usr/bin/env node
/**
 * One-off recovery for `clients.dietary`.
 *
 * Changing that field's type from `select` to `json` in the PocketBase admin
 * recreates the column, which silently wiped the existing values on all 203
 * client records. This restores the 19 records that actually held a value.
 *
 * The data below was captured from the live API before the change.
 *
 * Usage (dry run — prints, writes nothing):
 *   PB_URL=https://pocketbase.blckbx.co.uk \
 *   PB_ADMIN_EMAIL=you@example.com \
 *   PB_ADMIN_PASSWORD=... \
 *   node scripts/restore-dietary.mjs
 *
 * Then actually write:
 *   ... node scripts/restore-dietary.mjs --apply
 *
 * Flags:
 *   --apply   perform the writes (default is dry run)
 *   --force   overwrite records that already have a non-empty dietary value
 *
 * You can also set PB_ADMIN_TOKEN instead of email/password.
 */

const IN_SCOPE = [
  { id: "inmxxim1lm7cb5u", dietary: ["high_protein"] },
  { id: "kd3dsz556s7cynr", dietary: ["high_protein"] },
  { id: "xrtltzvwcov8nnu", dietary: ["low_carb", "high_protein"] },
  { id: "5rff3amihimefl9", dietary: ["high_protein", "low_carb"] },
  { id: "0aem25apmfblqoj", dietary: ["high_protein"] },
  { id: "aiden958t603ezi", dietary: ["high_protein"] },
  { id: "ohywmsrjm9xdqkf", dietary: ["vegetarian"] },
  { id: "2qsmyukqmxyfp4s", dietary: ["nut_free"] },
  { id: "7cmf1zqt19nlxwz", dietary: ["low_carb", "high_protein"] },
  { id: "xa1nrattebteum9", dietary: ["high_protein"] },
  { id: "i8kozqjvbvwk6n4", dietary: ["nut_free", "gluten_free"] },
  { id: "3rnd7qsb37v72cd", dietary: ["high_protein"] },
  { id: "6p7yb18q2765384", dietary: ["vegetarian", "high_protein"] },
  { id: "y0m8pnuzk7uuspu", dietary: ["high_protein"] },
  { id: "z7zjmguuwyx8imv", dietary: ["vegetarian"] },
  { id: "61eb9l9be4lt0m8", dietary: ["high_protein"] },
  { id: "81th5k6qepxlgiw", dietary: ["vegetarian"] },
  { id: "kackoiri7wouqa7", dietary: ["high_protein"] },
  { id: "1xhi1qubq0tkikf", dietary: ["nut_free"] },
];

const KNOWN_TAG_KEYS = [
  "vegetarian", "vegan", "gluten_free", "halal", "nut_free", "dairy_free",
  "low_carb", "high_protein", "keto", "paleo", "low_calories",
];

const apply = process.argv.includes("--apply");
const force = process.argv.includes("--force");

const PB_URL = (process.env.PB_URL || process.env.VITE_POCKETBASE_URL || "").replace(/\/+$/, "");
const EMAIL = process.env.PB_ADMIN_EMAIL;
const PASSWORD = process.env.PB_ADMIN_PASSWORD;
let TOKEN = process.env.PB_ADMIN_TOKEN || "";

function die(message) {
  console.error(`\n  ✖ ${message}\n`);
  process.exit(1);
}

if (!PB_URL) die("Set PB_URL (e.g. PB_URL=https://pocketbase.blckbx.co.uk)");
if (!TOKEN && (!EMAIL || !PASSWORD)) die("Set PB_ADMIN_TOKEN, or both PB_ADMIN_EMAIL and PB_ADMIN_PASSWORD");

// Guard: every value we are about to write must exist in the tag vocabulary.
const unknown = [...new Set(IN_SCOPE.flatMap((r) => r.dietary))].filter((k) => !KNOWN_TAG_KEYS.includes(k));
if (unknown.length) die(`Refusing to run — value(s) not in the tag list: ${unknown.join(", ")}`);

async function authenticate() {
  if (TOKEN) return;
  // PocketBase v0.23+ uses _superusers; older versions use admins.
  for (const path of ["/api/collections/_superusers/auth-with-password", "/api/admins/auth-with-password"]) {
    const res = await fetch(`${PB_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identity: EMAIL, password: PASSWORD }),
    });
    if (res.ok) {
      const body = await res.json();
      TOKEN = body.token;
      console.log(`  authenticated via ${path}`);
      return;
    }
    if (res.status !== 404) {
      die(`Auth failed at ${path}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    }
  }
  die("Could not find a superuser auth endpoint — check PB_URL and credentials.");
}

async function getRecord(id) {
  const res = await fetch(`${PB_URL}/api/collections/clients/records/${id}`, {
    headers: { Authorization: TOKEN },
  });
  if (!res.ok) throw new Error(`GET ${id} -> HTTP ${res.status}`);
  return res.json();
}

async function patchRecord(id, dietary) {
  const res = await fetch(`${PB_URL}/api/collections/clients/records/${id}`, {
    method: "PATCH",
    headers: { Authorization: TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify({ dietary }),
  });
  if (!res.ok) throw new Error(`PATCH ${id} -> HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

async function main() {
  console.log(`\n  ${apply ? "APPLYING" : "DRY RUN"} — restore clients.dietary for ${IN_SCOPE.length} records`);
  console.log(`  target: ${PB_URL}\n`);

  await authenticate();

  let restored = 0, skipped = 0, failed = 0;

  for (const { id, dietary } of IN_SCOPE) {
    let current;
    try {
      current = await getRecord(id);
    } catch (error) {
      console.log(`  ?  ${id}  cannot read (${error.message})`);
      failed += 1;
      continue;
    }

    const existing = Array.isArray(current.dietary) ? current.dietary.filter(Boolean) : [];
    if (existing.length > 0 && !force) {
      console.log(`  =  ${id}  already has ${JSON.stringify(existing)} — skipping (use --force to overwrite)`);
      skipped += 1;
      continue;
    }

    if (!apply) {
      console.log(`  →  ${id}  would set ${JSON.stringify(dietary)}`);
      continue;
    }

    try {
      await patchRecord(id, dietary);
      console.log(`  ✔  ${id}  set ${JSON.stringify(dietary)}`);
      restored += 1;
    } catch (error) {
      console.log(`  ✖  ${id}  ${error.message}`);
      failed += 1;
    }
  }

  console.log(
    apply
      ? `\n  restored ${restored}, skipped ${skipped}, failed ${failed}\n`
      : `\n  dry run complete — re-run with --apply to write\n`
  );
  if (failed) process.exit(1);
}

main().catch((error) => die(error.stack || String(error)));
