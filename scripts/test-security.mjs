// Automated security test of the database rules, against the LOCAL test database
// (npm run db:start && npm run local:setup, then: npm run test:security).
// It checks, with real requests, what a visitor, a logged-in non-administrator and the administrator
// can and cannot do. It restores the draft and published content it changes.
import { API, env, KEY, restoreState, saveState } from './local-db.mjs';

const saved = await saveState();

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${!ok && detail ? `  →  ${detail}` : ''}`);
}

async function req(path, { method = 'GET', token, body, headers = {}, raw } = {}) {
  const h = { apikey: KEY, ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  if (body !== undefined && !raw) h['Content-Type'] = 'application/json';
  const res = await fetch(`${API}${path}`, { method, headers: h, body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, json };
}
async function login(email, password) {
  const r = await req('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } });
  if (r.status !== 200) throw new Error(`login ${email}: ${r.status} ${JSON.stringify(r.json)}`);
  return r.json.access_token;
}
const denied = (r) => r.status >= 400 || (Array.isArray(r.json) && r.json.length === 0);
const rows = (r) => (Array.isArray(r.json) ? r.json : []);

const admin = await login(env.LOCAL_TEST_ADMIN_EMAIL, env.LOCAL_TEST_ADMIN_PASSWORD);
const user = await login(env.LOCAL_TEST_USER_EMAIL, env.LOCAL_TEST_USER_PASSWORD);

const draft0 = rows(await req('/rest/v1/site_content?select=id,data,revision', { token: admin })).find((r) => r.id === 'draft');

console.log('\nVisitor (no account)');
let r = await req('/rest/v1/site_content?select=id,data,revision,updated_at');
check('can read the published site', r.status === 200 && rows(r).length === 1 && rows(r)[0].id === 'published', JSON.stringify(r.json).slice(0, 120));
check('cannot read the draft', rows(r).every((x) => x.id !== 'draft'));
r = await req('/rest/v1/site_content?select=updated_by');
check('cannot see who made the last change', r.status >= 400, `${r.status}`);
r = await req('/rest/v1/site_content?id=eq.published', { method: 'PATCH', body: { data: { hacked: true } }, headers: { Prefer: 'return=representation' } });
check('cannot modify the site directly', denied(r), `${r.status} ${JSON.stringify(r.json)}`);
r = await req('/rest/v1/site_content', { method: 'POST', body: { id: 'draft', data: {} } });
check('cannot insert content', r.status >= 400, `${r.status}`);
r = await req('/rest/v1/rpc/save_draft', { method: 'POST', body: { p_data: { hacked: true }, p_revision: draft0.revision } });
check('cannot save a draft', r.status >= 400, `${r.status}`);
r = await req('/rest/v1/rpc/publish_site', { method: 'POST', body: { p_revision: draft0.revision } });
check('cannot publish', r.status >= 400, `${r.status}`);
r = await req('/rest/v1/content_history?select=id');
check('cannot read the history', denied(r), `${r.status} ${JSON.stringify(r.json).slice(0, 80)}`);
r = await req('/rest/v1/admins?select=user_id');
check('cannot read the list of administrators', denied(r), `${r.status}`);
r = await req('/rest/v1/rpc/add_admin', { method: 'POST', body: { p_email: env.LOCAL_TEST_USER_EMAIL } });
check('cannot make anyone an administrator', r.status >= 400, `${r.status}`);
r = await req('/auth/v1/signup', { method: 'POST', body: { email: 'intrus@example.com', password: 'Intrus-123456789' } });
check('cannot create an account (sign-ups disabled)', r.status >= 400, `${r.status} ${JSON.stringify(r.json).slice(0, 100)}`);
r = await req('/storage/v1/object/media/images/intrus.webp', { method: 'POST', raw: true, body: new Blob(['x'], { type: 'image/webp' }), headers: { 'Content-Type': 'image/webp' } });
check('cannot upload a file', r.status >= 400, `${r.status}`);

console.log('\nLogged-in account that is NOT an administrator');
r = await req('/rest/v1/site_content?select=id', { token: user });
check('sees only the published site', rows(r).length === 1 && rows(r)[0].id === 'published', JSON.stringify(r.json));
r = await req('/rest/v1/rpc/is_admin', { method: 'POST', token: user, body: {} });
check('is_admin() answers false', r.json === false, JSON.stringify(r.json));
r = await req('/rest/v1/rpc/save_draft', { method: 'POST', token: user, body: { p_data: { hacked: true }, p_revision: draft0.revision } });
check('cannot save a draft', r.status === 403 || r.status === 401, `${r.status}`);
r = await req('/rest/v1/rpc/publish_site', { method: 'POST', token: user, body: { p_revision: draft0.revision } });
check('cannot publish', r.status === 403 || r.status === 401, `${r.status}`);
r = await req('/rest/v1/admins', { method: 'POST', token: user, body: { user_id: '00000000-0000-0000-0000-000000000000' } });
check('cannot add itself as administrator', r.status >= 400, `${r.status}`);
r = await req('/rest/v1/content_history?select=id', { token: user });
check('cannot read the history', denied(r), `${r.status}`);
r = await req('/storage/v1/object/media/images/intrus.webp', { method: 'POST', token: user, raw: true, body: new Blob(['x'], { type: 'image/webp' }), headers: { 'Content-Type': 'image/webp' } });
check('cannot upload a file', r.status >= 400, `${r.status} ${JSON.stringify(r.json).slice(0, 100)}`);
r = await req('/storage/v1/object/list/media', { method: 'POST', token: user, body: { prefix: 'images', limit: 10 } });
check('cannot list the files', denied(r), `${r.status} ${JSON.stringify(r.json).slice(0, 100)}`);

console.log('\nAdministrator');
r = await req('/rest/v1/site_content?select=id', { token: admin });
check('reads the draft and the published site', rows(r).length === 2);
r = await req('/rest/v1/rpc/save_draft', { method: 'POST', token: admin, body: { p_data: { probe: 1 }, p_revision: draft0.revision + 99 } });
check('an outdated save is refused (409, nothing overwritten)', r.status === 409, `${r.status} ${JSON.stringify(r.json)}`);
r = await req('/rest/v1/rpc/save_draft', { method: 'POST', token: admin, body: { p_data: [1, 2], p_revision: draft0.revision } });
check('content that is not a JSON object is refused', r.status >= 400, `${r.status}`);
r = await req('/rest/v1/rpc/save_draft', { method: 'POST', token: admin, body: { p_data: { probe: 'security-test' }, p_revision: draft0.revision } });
const rev1 = rows(r)[0]?.revision;
check('saves the draft', r.status === 200 && rev1 === draft0.revision + 1, `${r.status} ${JSON.stringify(r.json)}`);
r = await req('/rest/v1/rpc/publish_site', { method: 'POST', token: admin, body: { p_revision: rev1, p_note: 'security test' } });
check('publishes', r.status === 200, `${r.status} ${JSON.stringify(r.json)}`);
r = await req('/rest/v1/site_content?id=eq.published&select=data');
check('visitors immediately see the new publication', rows(r)[0]?.data?.probe === 'security-test', JSON.stringify(r.json).slice(0, 120));
r = await req('/rest/v1/content_history?select=id,kind,note&order=id.desc&limit=1', { token: admin });
check('the publication is in the history', rows(r)[0]?.kind === 'publish' && rows(r)[0]?.note === 'security test', JSON.stringify(r.json));

const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='), (c) => c.charCodeAt(0));
const path = `images/security-test-${Date.now()}.png`;
r = await req(`/storage/v1/object/media/${path}`, { method: 'POST', token: admin, raw: true, body: new Blob([png], { type: 'image/png' }), headers: { 'Content-Type': 'image/png' } });
check('uploads an image', r.status === 200, `${r.status} ${JSON.stringify(r.json)}`);
const pubRes = await fetch(`${API}/storage/v1/object/public/media/${path}`);
check('anyone can view the uploaded image (public link)', pubRes.status === 200, `${pubRes.status}`);
r = await req('/storage/v1/object/media/images/script.svg', { method: 'POST', token: admin, raw: true, body: new Blob(['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'], { type: 'image/svg+xml' }), headers: { 'Content-Type': 'image/svg+xml' } });
check('SVG files (which can contain scripts) are refused', r.status >= 400, `${r.status}`);
r = await req(`/storage/v1/object/media`, { method: 'DELETE', token: user, body: { prefixes: [path] } });
const still = await fetch(`${API}/storage/v1/object/public/media/${path}`);
check('a non-administrator cannot delete it', still.status === 200, `${still.status}`);
r = await req(`/storage/v1/object/media`, { method: 'DELETE', token: admin, body: { prefixes: [path] } });
const gone = await fetch(`${API}/storage/v1/object/public/media/${path}`);
check('the administrator deletes it', r.status === 200 && gone.status >= 400, `${r.status} / ${gone.status}`);

// Put the content and the history back as they were.
await restoreState(saved);

console.log(`\n${failed ? '✗' : '✓'} ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
