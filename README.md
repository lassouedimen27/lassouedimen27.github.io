# Imen Lassoued — academic portfolio

A public page and a dashboard (`/admin/`) where its texts, images, colours, fonts and sections are edited.

- **Putting it online, step by step: [DEPLOY_GUIDE.md](DEPLOY_GUIDE.md)** (in French: [GUIDE-HEBERGEMENT-FR.md](GUIDE-HEBERGEMENT-FR.md))
- Using the dashboard, in French: [GUIDE-ADMIN-FR.md](GUIDE-ADMIN-FR.md)

## Commands

Needs [Node.js](https://nodejs.org) 22 or newer. Run `npm install` once, then from this folder:

| Command | What it does |
|---|---|
| `npm run dev` | Opens the site on http://localhost:4322/imen-lassoued/ (dashboard: add `admin/`) |
| `npm run build` | Builds the real site into `dist/` |
| `npm run deploy` | Publishes from this computer instead of GitHub Actions; needs a `.env` file (`-- --dry-run` to only check) |
| `npm run db:start` / `db:stop` | Starts / stops a test database on this computer (needs Docker Desktop) |
| `npm run local:setup` | Creates the test accounts |
| `npm run test:security`, `npm run test:dashboard` | Automatic tests (test database only) |

Settings come from environment variables or a `.env` file: [`.env.example`](.env.example) lists all of them.

## Try the dashboard on your computer

1. Start **Docker Desktop**.
2. `npm run db:start` (a few minutes the first time), then `npm run local:setup`.
3. `npm run dev`, then open http://localhost:4322/imen-lassoued/admin/.
4. Sign in with `LOCAL_TEST_ADMIN_EMAIL` and `LOCAL_TEST_ADMIN_PASSWORD` from the file `.env.development.local`.

This is a test copy: nothing you do there appears on the Internet. E-mails are not sent; they arrive in http://127.0.0.1:54324.
`npm run db:reset`, then `npm run local:setup`, erases everything and starts again.

## How it works

| Where | What |
|---|---|
| `src/content/seed.json` | first content of the site, taken from the CV |
| `src/lib/render.ts` | turns the content into the page; used for the built page, the live page and the preview, so they are always identical |
| `src/lib/theme.ts`, `src/styles/site.css` | colour themes and fonts; layout of the page |
| `src/scripts/vision.ts` | the animation under the header: a person followed frame by frame, whose action is recognised live |
| `src/lib/veil.ts`, `scripts/veil-photo.mjs` | the protected photo: stored as a shuffled mosaic, put back in order on a canvas by the page (no image to save). To change the photo delivered with the site: `node scripts/veil-photo.mjs <photo>`, and keep the original out of `public/` |
| `src/pages/index.astro`, `src/scripts/site.ts` | the public page, and the script that shows the latest publication |
| `src/admin/` | the dashboard |
| `supabase/migrations/` | database tables and security rules |
| `.github/workflows/deploy.yml` | builds and publishes the site on GitHub |

The whole content is one document, stored twice in Supabase: a private `draft`, saved automatically by the dashboard, and the `published` version, replaced when
**Publier** is clicked. Visitors get the version built into the page at once, then the latest publication: changes appear without rebuilding the site, and the
page stays online if the database does not answer.

What each person may read or change is decided in the database (row-level security), not in the page. `npm run test:security` checks it.
