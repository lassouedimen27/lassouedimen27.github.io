// Publishes the built site (dist/) from this computer, to the gh-pages branch of the repository named in DEPLOY_REPO.
// Alternative to the GitHub workflow (.github/workflows/deploy.yml), which does it without this computer.
// Needs a .env file (model: .env.example) with the four values.
//
//   npm run deploy                 build and publish
//   npm run deploy -- --dry-run    build and prepare, but publish nothing
//
// Only needed when the CODE or the hosting changes. Content and design changes made in the dashboard appear
// on the site without it. Only dist/ is sent, with a normal (non-forced) push: never the source code.
import { execFileSync, execSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveConfig, ROOT } from './config.mjs';

const dryRun = process.argv.includes('--dry-run');
const cfg = resolveConfig('production');
const remote = cfg.deployRepo;
const git = (args, cwd = ROOT) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

if (!cfg.siteUrlKnown || !remote || !cfg.supabaseUrl) throw new Error('Fill in SITE_URL, DEPLOY_REPO, PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY in the .env file first (model: .env.example).');
if (!dryRun && /\/\/(localhost|127\.0\.0\.1)/.test(cfg.supabaseUrl)) throw new Error('PUBLIC_SUPABASE_URL points to the local test database.');

console.log('→ Building the site with the published content…');
execSync('npm run build', { cwd: ROOT, stdio: 'inherit', env: { ...process.env, REQUIRE_DB: '1' } });
for (const f of ['index.html', 'admin/index.html']) if (!existsSync(join(ROOT, 'dist', f))) throw new Error(`dist/${f} was not built`);

const tmp = mkdtempSync(join(tmpdir(), 'imen-deploy-'));
try {
  console.log(`→ Preparing the gh-pages branch of ${remote}…`);
  const hasBranch = !!git(['ls-remote', '--heads', remote, 'gh-pages']);
  if (hasBranch) git(['clone', '--quiet', '--depth', '1', '--branch', 'gh-pages', '--single-branch', remote, tmp]);
  else {
    git(['init', '--quiet', '-b', 'gh-pages'], tmp);
    git(['remote', 'add', 'origin', remote], tmp);
  }
  git(['config', 'user.name', git(['config', 'user.name'])], tmp);
  git(['config', 'user.email', git(['config', 'user.email'])], tmp);
  git(['config', 'core.autocrlf', 'false'], tmp);
  git(['config', 'core.safecrlf', 'false'], tmp);

  for (const f of readdirSync(tmp)) if (f !== '.git') rmSync(join(tmp, f), { recursive: true, force: true });
  cpSync(join(ROOT, 'dist'), tmp, { recursive: true });
  writeFileSync(join(tmp, '.nojekyll'), ''); // GitHub would otherwise hide the _astro folder
  const host = new URL(cfg.siteUrl).host;
  if (!host.endsWith('.github.io')) writeFileSync(join(tmp, 'CNAME'), host + '\n'); // custom domain

  git(['add', '-A'], tmp);
  if (!git(['status', '--porcelain'], tmp)) console.log('✓ Nothing changed since the last deployment.');
  else if (dryRun) console.log(`✓ Dry run: ${git(['diff', '--cached', '--name-only'], tmp).split('\n').length} file(s) would change. Nothing was published.`);
  else {
    git(['commit', '--quiet', '-m', 'Publish site'], tmp);
    git(['push', '--quiet', '-u', 'origin', 'gh-pages'], tmp);
    console.log(`✓ Published. ${cfg.siteUrl}${cfg.base} updates in about a minute.`);
    if (!hasBranch) console.log('  First time: on GitHub, open the repository → Settings → Pages → Branch: gh-pages, folder / (root) → Save.');
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
