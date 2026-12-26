// LOCAL TESTS ONLY — prepares the local Supabase started with `npm run db:start` (Docker):
//   • writes .env.development.local (local database address and public key; ignored by Git),
//   • creates two local test accounts: an administrator and a plain account (used to prove that a
//     non-administrator can change nothing). Their generated passwords are stored only in that file.
// Never used for the real (cloud) project.
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readEnvFile, ROOT } from './config.mjs';

const status = JSON.parse(execSync('npx --yes supabase@3.7.0 status -o json', { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
const api = status.API_URL;
const publicKey = status.PUBLISHABLE_KEY || status.ANON_KEY;
const serviceKey = status.SERVICE_ROLE_KEY || status.SECRET_KEY;
if (!api || !publicKey || !serviceKey) throw new Error('Local Supabase is not running: npm run db:start');

const file = join(ROOT, '.env.development.local');
const prev = readEnvFile(file);
const env = {
  PUBLIC_SUPABASE_URL: api,
  PUBLIC_SUPABASE_ANON_KEY: publicKey,
  LOCAL_SERVICE_KEY: serviceKey,
  LOCAL_TEST_ADMIN_EMAIL: prev.LOCAL_TEST_ADMIN_EMAIL || 'imen.admin@example.com',
  LOCAL_TEST_ADMIN_PASSWORD: prev.LOCAL_TEST_ADMIN_PASSWORD || `Local-${randomBytes(9).toString('base64url')}`,
  LOCAL_TEST_USER_EMAIL: prev.LOCAL_TEST_USER_EMAIL || 'visiteur@example.com',
  LOCAL_TEST_USER_PASSWORD: prev.LOCAL_TEST_USER_PASSWORD || `Local-${randomBytes(9).toString('base64url')}`,
};
writeFileSync(
  file,
  '# Local test database only (npm run local:setup). Ignored by Git. Never used by `npm run build`.\n' +
    Object.entries(env).map(([k, v]) => `${k}=${v}`).join('\n') +
    '\n',
);

const admin = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' };

async function ensureUser(email, password) {
  const res = await fetch(`${api}/auth/v1/admin/users`, {
    method: 'POST',
    headers: admin,
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  if (res.ok) return console.log(`✓ test account created: ${email}`);
  const body = await res.text();
  if (/already|exists|registered/i.test(body)) {
    // Keep the stored password in sync with the account.
    const list = await (await fetch(`${api}/auth/v1/admin/users?per_page=200`, { headers: admin })).json();
    const user = (list.users ?? []).find((u) => u.email === email);
    if (user) await fetch(`${api}/auth/v1/admin/users/${user.id}`, { method: 'PUT', headers: admin, body: JSON.stringify({ password }) });
    return console.log(`✓ test account exists: ${email}`);
  }
  throw new Error(`Could not create ${email}: ${res.status} ${body}`);
}

await ensureUser(env.LOCAL_TEST_ADMIN_EMAIL, env.LOCAL_TEST_ADMIN_PASSWORD);
await ensureUser(env.LOCAL_TEST_USER_EMAIL, env.LOCAL_TEST_USER_PASSWORD);

const res = await fetch(`${api}/rest/v1/rpc/add_admin`, { method: 'POST', headers: admin, body: JSON.stringify({ p_email: env.LOCAL_TEST_ADMIN_EMAIL }) });
console.log(res.ok ? `✓ ${await res.json()}` : `✗ add_admin: ${res.status} ${await res.text()}`);
console.log(`✓ ${existsSync(file) ? 'wrote' : 'could not write'} .env.development.local — dashboard: http://localhost:4322/imen-lassoued/admin/`);
