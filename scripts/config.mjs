// Technical settings of the site, for the Node scripts and astro.config.mjs. They all come from environment
// variables or from a .env file (model: .env.example); no account, address or key is written in the code.
//
// Order: environment variables > .env.development.local (local test database, development only) > .env.
// A production build never reads .env.development.local, so the local test database can't leak into the real site.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export function readEnvFile(file) {
  const out = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

/** GitHub Actions gives "owner/repository": enough to know the address of the site on GitHub Pages. */
function githubPagesUrl() {
  const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? '').toLowerCase().split('/');
  if (!owner || !repo) return '';
  return repo === `${owner}.github.io` ? `https://${repo}/` : `https://${owner}.github.io/${process.env.GITHUB_REPOSITORY.split('/')[1]}/`;
}

function isSecretKey(key) {
  if (/^(sb_secret_|service_role)/.test(key)) return true;
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role === 'service_role';
  } catch {
    return false;
  }
}

export function resolveConfig(mode = 'production') {
  const env = {
    ...readEnvFile(join(ROOT, '.env')),
    ...(mode === 'development' ? readEnvFile(join(ROOT, '.env.development.local')) : {}),
  };
  const pick = (key) => (process.env[key] || env[key] || '').trim();

  const given = pick('SITE_URL') || githubPagesUrl();
  if (given && !/^https?:\/\//.test(given)) throw new Error(`SITE_URL must be a full address starting with https:// (found: ${given})`);
  const site = new URL(given || 'https://your-login.github.io/imen-lassoued/'); // placeholder: local use only

  const rawUrl = pick('PUBLIC_SUPABASE_URL');
  if (rawUrl && !/^https?:\/\//.test(rawUrl)) throw new Error(`PUBLIC_SUPABASE_URL must look like https://abcdefgh.supabase.co (found: ${rawUrl})`);
  const supabaseUrl = rawUrl ? new URL(rawUrl).origin : '';
  const supabaseAnonKey = pick('PUBLIC_SUPABASE_ANON_KEY');
  if (!supabaseUrl !== !supabaseAnonKey) throw new Error('PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY go together: one of them is missing.');
  // This value is copied into the public page: a secret key here would give everyone full access to the database.
  if (isSecretKey(supabaseAnonKey))
    throw new Error('PUBLIC_SUPABASE_ANON_KEY contains a SECRET key. Use the "publishable" (or "anon") key, and replace the secret key in Supabase → Settings → API Keys.');

  return {
    siteUrl: site.origin,
    siteUrlKnown: !!given,
    base: site.pathname.replace(/\/*$/, '/'),
    deployRepo: pick('DEPLOY_REPO'),
    supabaseUrl,
    supabaseAnonKey,
    mediaBase: supabaseUrl ? `${supabaseUrl}/storage/v1/object/public/media` : '',
  };
}
