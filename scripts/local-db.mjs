// Helpers for the automated tests. They use the all-powerful local key, so they refuse to run
// against anything but the LOCAL test database (Docker, npm run db:start).
import { join } from 'node:path';
import { readEnvFile, ROOT } from './config.mjs';

export const env = readEnvFile(join(ROOT, '.env.development.local'));
export const API = env.PUBLIC_SUPABASE_URL;
export const KEY = env.PUBLIC_SUPABASE_ANON_KEY;
if (!API || !KEY || !env.LOCAL_SERVICE_KEY) throw new Error('Local test database not ready: npm run db:start, then npm run local:setup');
if (!['127.0.0.1', 'localhost'].includes(new URL(API).hostname)) throw new Error(`These tests only run on the local test database, not on ${API}`);

const headers = { apikey: env.LOCAL_SERVICE_KEY, Authorization: `Bearer ${env.LOCAL_SERVICE_KEY}`, 'Content-Type': 'application/json' };
export async function service(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

export const row = async (id) => (await service(`/rest/v1/site_content?id=eq.${id}&select=data,revision`))[0];
export const setRow = async (id, data) => service(`/rest/v1/site_content?id=eq.${id}`, { method: 'PATCH', body: { data, revision: (await row(id)).revision + 1 } });
export const history = () => service('/rest/v1/content_history?select=id,kind,note&order=id.desc');
export const listFiles = async () => {
  const out = [];
  for (const prefix of ['images', 'files']) for (const f of await service('/storage/v1/object/list/media', { method: 'POST', body: { prefix, limit: 1000 } })) if (f.id) out.push(`${prefix}/${f.name}`);
  return out;
};
export const deleteFiles = (prefixes) => (prefixes.length ? service('/storage/v1/object/media', { method: 'DELETE', body: { prefixes } }) : null);

/** Sets the password of a test account back to the one in .env.development.local. */
export async function resetPassword(email, password) {
  const { users } = await service('/auth/v1/admin/users?per_page=200');
  const user = users.find((u) => u.email === email);
  if (user) await service(`/auth/v1/admin/users/${user.id}`, { method: 'PUT', body: { password } });
}

export async function saveState() {
  return { draft: (await row('draft')).data, published: (await row('published')).data, lastHistory: (await history())[0]?.id ?? 0, files: await listFiles() };
}
/** Puts back the content, and removes the history entries and files added since saveState(). */
export async function restoreState(s) {
  await setRow('draft', s.draft);
  await setRow('published', s.published);
  await service(`/rest/v1/content_history?id=gt.${s.lastHistory}`, { method: 'DELETE' });
  await deleteFiles((await listFiles()).filter((f) => !s.files.includes(f)));
}
