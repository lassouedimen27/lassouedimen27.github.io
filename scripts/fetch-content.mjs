// Runs before `npm run dev` and `npm run build`.
// Reads the PUBLISHED content from Supabase and saves it as src/content/snapshot.json. The build bakes it into
// the HTML, so the page displays instantly and still works if the database is unreachable. In the browser,
// the page then checks Supabase for a newer publication (so edits appear WITHOUT rebuilding the site).
// Without a database, or before the first publication, the initial content (src/content/seed.json) is used.
//
//   node scripts/fetch-content.mjs --mode development|production
//   REQUIRE_DB=1 → fail instead of falling back (used by `npm run deploy`, so a database outage
//                  can never publish old content as the baked-in version).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { resolveConfig, ROOT } from './config.mjs';

const i = process.argv.indexOf('--mode');
const mode = i > -1 ? process.argv[i + 1] : 'production';
const cfg = resolveConfig(mode);
const out = join(ROOT, 'src', 'content', 'snapshot.json');
const strict = process.env.REQUIRE_DB === '1';

function save(snap) {
  writeFileSync(out, JSON.stringify(snap, null, 1) + '\n');
}
function useSeed(reason) {
  console.log(`ⓘ ${reason} → initial content (src/content/seed.json).`);
  const seed = JSON.parse(readFileSync(join(ROOT, 'src', 'content', 'seed.json'), 'utf8'));
  save({ source: 'seed', revision: 0, updatedAt: null, data: seed });
}

if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
  if (strict) throw new Error('No database configured: PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY are empty (see .env.example).');
  useSeed('No database configured yet');
} else {
  try {
    const res = await fetch(`${cfg.supabaseUrl}/rest/v1/site_content?id=eq.published&select=data,revision,updated_at`, {
      headers: { apikey: cfg.supabaseAnonKey },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const [row] = await res.json();
    if (row?.data && Object.keys(row.data).length) {
      save({ source: cfg.supabaseUrl, revision: row.revision, updatedAt: row.updated_at, data: row.data });
      console.log(`✓ Published content read from ${new URL(cfg.supabaseUrl).host} (revision ${row.revision}).`);
    } else {
      useSeed('Nothing published yet in the database');
    }
  } catch (e) {
    const msg = `Could not read the published content from ${cfg.supabaseUrl} (${e.message}).`;
    if (strict) throw new Error(msg + ' Is the Supabase project paused? Open supabase.com → the project → "Restore".');
    // Keep the last version read from THIS database (never one read from another, e.g. the local test database).
    const prev = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null;
    if (prev?.source === cfg.supabaseUrl) console.warn(`⚠ ${msg} Keeping the previous snapshot.`);
    else useSeed(`⚠ ${msg}`);
  }
}
