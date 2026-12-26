// Automated test of the dashboard, as a person would use it: it opens Chrome (or Edge), signs in, clicks,
// types, uploads, publishes, and checks the result in the preview, in the database and on the public page.
//
//   npm run db:start && npm run local:setup     (once)
//   npm run dev                                 (leave it running)
//   npm run test:dashboard                      (add  -- --show  to watch it work)
//
// Only runs on the LOCAL test database, and puts its content back at the end.
import { mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { chromium } from 'playwright-core';
import { API, deleteFiles, env, history, listFiles, resetPassword, restoreState, row, saveState, setRow } from './local-db.mjs';
import { VEIL, veilFlipped, veilLayout, veilTile } from '../src/lib/veil.ts';

const sharp = createRequire(import.meta.url)('sharp');

const SITE = process.env.SITE || 'http://localhost:4322/imen-lassoued/';
const ADMIN = SITE + 'admin/';
const MAILBOX = 'http://127.0.0.1:54324/api/v1'; // local mailbox: no real e-mail is ever sent
const show = process.argv.includes('--show');
const shots = join(tmpdir(), 'imen-dashboard-test');
mkdirSync(shots, { recursive: true });
if (!(await fetch(ADMIN).catch(() => null))?.ok) throw new Error(`The site is not running at ${ADMIN} — start it first: npm run dev`);

const SEED = JSON.parse(readFileSync(new URL('../src/content/seed.json', import.meta.url), 'utf8'));
const email = env.LOCAL_TEST_ADMIN_EMAIL;
const password = env.LOCAL_TEST_ADMIN_PASSWORD;

let browser;
for (const channel of ['chrome', 'msedge']) browser ??= await chromium.launch({ channel, headless: !show, slowMo: show ? 250 : 0 }).catch(() => undefined);
if (!browser) throw new Error('Chrome or Edge is needed for this test.');
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR', acceptDownloads: true });
const visitorCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'fr-FR', permissions: ['clipboard-read', 'clipboard-write'] });
const page = await ctx.newPage();
const visitor = await visitorCtx.newPage();
for (const p of [page, visitor]) p.setDefaultTimeout(6000);
const problems = [];
for (const [who, p] of [
  ['dashboard', page],
  ['public page', visitor],
]) {
  p.on('pageerror', (e) => problems.push(`${who}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && problems.push(`${who}: ${m.text()}`));
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
let passed = 0;
const failures = [];
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failures.push(name);
    const file = join(shots, `${failures.length}.png`);
    await page.screenshot({ path: file }).catch(() => {});
    console.log(`  ✗ ${name}\n      ${String(e.message).split('\n').slice(0, 4).join('\n      ')}\n      screenshot: ${file}`);
    await page.keyboard.press('Escape').catch(() => {});
  }
}
const assert = (ok, msg) => {
  if (!ok) throw new Error(msg);
};
async function until(fn, msg, ms = 6000) {
  const end = Date.now() + ms;
  let last;
  for (;;) {
    try {
      last = await fn();
      if (last) return last;
    } catch (e) {
      last = e.message;
    }
    if (Date.now() > end) throw new Error(`${msg} (last: ${JSON.stringify(last)?.slice(0, 200)})`);
    await new Promise((r) => setTimeout(r, 120));
  }
}
const draft = async () => (await row('draft')).data;
const published = async () => (await row('published')).data;
const sec = (c, type) => c.sections.find((s) => s.type === type);
const saved = (fn, msg) => until(async () => fn(await draft()), `not saved: ${msg}`);
const panel = page.locator('#panel');
const pv = page.frameLocator('.pv-box iframe');
const dialog = page.locator('dialog[open]');
const btn = (name, root = page) => root.getByRole('button', { name, exact: true });
const go = async (view) => {
  await page.evaluate((v) => void (location.hash = `/${v}`), view);
  await page.waitForTimeout(80);
};
const goSection = async (type) => go(`section/${(await draft()).sections.findIndex((s) => s.type === type)}`);
const toggle = (label) => panel.locator('.tg', { hasText: label }).click();
const field = (label) => panel.locator('.f', { has: page.locator('.f-label', { hasText: label }) }).first();
const item = (text) => panel.locator('.item', { hasText: text }).first();
const toast = (text) => page.locator('.toast', { hasText: text }).last().waitFor();
async function publish(note = '') {
  await btn('Publier', page.locator('.adm-actions')).click();
  if (note) await dialog.locator('input').fill(note);
  await btn('Publier', dialog).click();
  await page.locator('.banner-info').waitFor({ state: 'detached' });
}
async function signIn(mail, pass) {
  await page.getByLabel('Adresse e-mail').fill(mail);
  await page.getByLabel('Mot de passe', { exact: true }).fill(pass);
  await btn('Se connecter').click();
}
/** Test picture: one colour, or (color = 'gradient') red growing from left to right and green from top to bottom. */
async function image(name, color, w = 1200, h = 800) {
  const b64 = await page.evaluate(
    ([c, w, h]) => {
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const x = cv.getContext('2d');
      if (c === 'gradient') {
        const d = x.createImageData(w, h);
        for (let y = 0; y < h; y++)
          for (let i = 0; i < w; i++) d.data.set([Math.round((i / (w - 1)) * 255), Math.round((y / (h - 1)) * 255), 90, 255], (y * w + i) * 4);
        x.putImageData(d, 0, 0);
      } else {
        x.fillStyle = c;
        x.fillRect(0, 0, w, h);
      }
      return cv.toDataURL('image/png').split(',')[1];
    },
    [color, w, h],
  );
  return { name, mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') };
}
/** A protected photo (mosaic, lib/veil.ts) put back in order here, independently of the page: raw RGB pixels. */
async function unveil(bytes, w, h) {
  const L = veilLayout(w, h);
  const m = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (m.info.width !== L.W || m.info.height !== L.H) throw new Error(`not a mosaic: ${m.info.width}×${m.info.height}`);
  const tiles = [];
  for (let i = 0; i < L.order.length; i++) {
    const t = veilTile(L, i);
    const raw = { width: L.tw, height: L.th, channels: 3 };
    let piece = await sharp(m.data, { raw: m.info }).extract({ left: t.sx + VEIL.gutter, top: t.sy + VEIL.gutter, width: L.tw, height: L.th }).raw().toBuffer();
    if (veilFlipped(L, i)) piece = await sharp(piece, { raw }).rotate(180).raw().toBuffer();
    const cw = Math.min(L.tw, w - t.x);
    const ch = Math.min(L.th, h - t.y);
    piece = await sharp(piece, { raw }).extract({ left: 0, top: 0, width: cw, height: ch }).raw().toBuffer();
    tiles.push({ input: piece, raw: { width: cw, height: ch, channels: 3 }, left: t.x, top: t.y });
  }
  return sharp({ create: { width: w, height: h, channels: 3, background: '#000' } }).composite(tiles).removeAlpha().raw().toBuffer();
}
const pdf = (name) => ({ name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 0/Kids[]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF') });

// ─── Tests ───────────────────────────────────────────────────────────────────
const state = await saveState();
const t0 = Date.now();
try {
  // Start like a brand-new installation.
  await setRow('draft', {});
  await setRow('published', {});

  console.log('\nSign-in');
  await page.goto(ADMIN);
  await page.getByLabel('Adresse e-mail').waitFor({ timeout: 30000 }); // the first display is slow on the development server
  await test('a wrong password is refused with a clear message', async () => {
    await signIn(email, 'mauvais-mot-de-passe');
    await page.getByText('Adresse e-mail ou mot de passe incorrect.').waitFor();
  });
  await test('an account that is not an administrator gets no access', async () => {
    await signIn(env.LOCAL_TEST_USER_EMAIL, env.LOCAL_TEST_USER_PASSWORD);
    await page.getByRole('heading', { name: 'Accès refusé' }).waitFor();
    await btn('Se déconnecter').click();
    await page.getByRole('heading', { name: 'Connexion' }).waitFor();
  });
  await test('the administrator gets in; the empty site is filled from the CV', async () => {
    await signIn(email, password);
    await page.locator('.adm').waitFor();
    await saved((c) => c.sections?.length === SEED.sections.length, 'initial content');
  });
  await test('reloading the page keeps the session', async () => {
    await page.reload();
    await page.locator('.adm').waitFor();
    await pv.locator('#app h1').waitFor();
  });

  console.log('\nProfile and header');
  await go('profil');
  await test('every profile text can be changed, and shows in the preview', async () => {
    for (const [label, value] of [
      ['Nom affiché', 'Imen Test Lassoued'],
      ['Fonction', 'Professeure <b>test</b>'],
      ['Établissement', 'Institut Test'],
      ['Ville / pays (facultatif)', 'Tunis'],
      ['Adresse e-mail de contact', 'contact@example.com'],
      ['Petit titre au-dessus du nom', 'Surtitre test'],
    ])
      await panel.getByLabel(label, { exact: true }).fill(value);
    await panel.getByLabel('Présentation courte', { exact: true }).fill('Texte **important** du test.');
    await saved((c) => c.profile.name === 'Imen Test Lassoued' && c.profile.email === 'contact@example.com' && c.hero.eyebrow === 'Surtitre test' && c.hero.intro.includes('important'), 'profile');
    await pv.locator('h1', { hasText: 'Imen Test Lassoued' }).waitFor();
    await pv.locator('.hero-role', { hasText: 'Professeure <b>test</b>' }).waitFor(); // typed code is shown as text, never executed
    await pv.locator('.hero-intro strong', { hasText: 'important' }).waitFor();
  });
  await test('undo and redo', async () => {
    await page.waitForTimeout(900);
    await panel.getByLabel('Petit titre au-dessus du nom').fill('À annuler');
    await saved((c) => c.hero.eyebrow === 'À annuler', 'edit');
    await page.getByRole('button', { name: /^Annuler la dernière/ }).click();
    await saved((c) => c.hero.eyebrow === 'Surtitre test', 'undo');
    await page.getByRole('button', { name: /^Rétablir \(/ }).click();
    await saved((c) => c.hero.eyebrow === 'À annuler', 'redo');
  });
  // The photo is protected (lib/veil.ts): drawn on a canvas from a shuffled mosaic, never as an <img>.
  // (Pixels can only be read when the file comes from the site itself, not from the storage, another address.)
  const portrait = () =>
    pv.locator('.hero-portrait.is-drawn canvas').evaluate((c) => {
      let pixels = null;
      try {
        pixels = [...c.getContext('2d').getImageData(0, 0, c.width, c.height).data].filter((_, i) => i % 4 !== 3);
      } catch {}
      const src = new TextDecoder().decode(Uint8Array.from(atob(c.dataset.photo), (x) => x.charCodeAt(0)));
      return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight, pixels, src, imgs: document.querySelectorAll('.hero-portrait img').length };
    });
  await test('photo: the one delivered with the site is displayed, protected', async () => {
    await pv.locator('.hero-portrait.is-drawn').waitFor();
    const i = await portrait();
    assert(i.w === 400 && i.h === 400 && i.pixels && i.imgs === 0, `not displayed: ${JSON.stringify({ ...i, pixels: !!i.pixels })}`);
    assert(SEED.profile.photo.endsWith(i.src.split('/').pop()) && i.src.includes('-veil-'), `wrong file: ${i.src}`);
    // The file itself is a mosaic; the page puts it back in order exactly as it should.
    const expected = await unveil(Buffer.from(await (await fetch(new URL(i.src, SITE))).arrayBuffer()), 400, 400);
    let worst = 0;
    for (let k = 0; k < expected.length; k += 7) worst = Math.max(worst, Math.abs(expected[k] - i.pixels[k]));
    assert(worst <= 6, `photo not put back in order (difference ${worst})`);
    // The right click and dragging are refused.
    const refused = await pv.locator('.hero-portrait').evaluate((f) =>
      ['contextmenu', 'dragstart'].map((type) => !f.querySelector('.portrait-shield').dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }))),
    );
    assert(refused.every(Boolean), `right click or dragging allowed: ${refused}`);
  });
  await test('photo: upload, then replace; resized, never cropped nor stretched', async () => {
    const photo = field(/^Photo$/);
    await photo.locator('input[type=file]').setInputFiles(await image('Ma photo.png', 'gradient', 2400, 3000));
    const first = await until(async () => ((p) => p.startsWith('media:') && p)((await draft()).profile.photo), 'photo not saved');
    assert(/-veil-800x1000\.webp$/.test(first), `not stored as a protected mosaic: ${first}`);
    await until(async () => (await portrait().catch(() => ({}))).src?.includes('/media/images/'), 'uploaded photo not drawn');
    await until(async () => (await portrait()).w === 800, 'uploaded photo not drawn at its size');
    const i = await portrait();
    assert(i.w === 800 && i.h === 1000, `not resized: ${JSON.stringify({ ...i, pixels: !!i.pixels })}`);
    assert(Math.abs(i.cw / i.ch - 0.8) < 0.01, `wrong proportions: ${i.cw}×${i.ch}`);
    // The stored file is a shuffled mosaic, which goes back to the original picture (a gradient).
    const stored = Buffer.from(await (await fetch(i.src)).arrayBuffer());
    const raw = await sharp(stored).raw().toBuffer({ resolveWithObject: true });
    assert(raw.info.width > 800 && raw.info.height > 1000, `the stored file is not a mosaic: ${raw.info.width}×${raw.info.height}`);
    const back = await unveil(stored, 800, 1000);
    let worst = 0;
    for (let y = 2; y < 1000; y += 37)
      for (let x = 2; x < 800; x += 29) {
        const k = (y * 800 + x) * 3;
        worst = Math.max(worst, Math.abs(back[k] - (x / 799) * 255), Math.abs(back[k + 1] - (y / 999) * 255));
      }
    assert(worst <= 12, `mosaic does not go back to the photo (difference ${Math.round(worst)})`);
    await photo.locator('input[type=file]').setInputFiles(await image('autre.png', '#a87b2f', 900, 1200));
    await saved((c) => c.profile.photo && c.profile.photo !== first, 'replaced photo');
  });
  await test('CV in PDF: the download button appears', async () => {
    await field('CV (PDF)').locator('input[type=file]').setInputFiles(pdf('Mon CV.pdf'));
    const link = pv.locator('.hero-actions a', { hasText: 'Télécharger le CV' });
    await link.waitFor();
    assert((await fetch(await link.getAttribute('href'))).headers.get('content-type') === 'application/pdf', 'PDF not served');
  });
  await test('links: add, choose an icon, dangerous addresses ignored', async () => {
    await btn('Ajouter un lien', panel).click();
    await panel.getByLabel('Texte affiché').fill('ORCID');
    await panel.getByLabel('Adresse (https://…)').fill('javascript:alert(1)');
    await panel.getByLabel('Icône').selectOption('orcid');
    await saved((c) => c.profile.links[0]?.icon === 'orcid', 'link');
    await page.waitForTimeout(350);
    assert((await pv.locator('.hero .link-list a').count()) === 0, 'a javascript: link was displayed');
    await panel.getByLabel('Adresse (https://…)').fill('orcid.org/0000-0000');
    await pv.locator('.hero .link-list a[href="https://orcid.org/0000-0000"]').waitFor();
  });
  await test('header options: hide the photo and the contact button', async () => {
    await toggle('Afficher la photo');
    await toggle('Bouton « Me contacter »');
    await pv.locator('.hero-no-photo').waitFor();
    await saved((c) => !c.hero.showPhoto && !c.hero.showContact, 'toggles');
    await toggle('Afficher la photo');
    await toggle('Bouton « Me contacter »');
    await pv.locator('.hero-portrait').waitFor();
  });

  await test('header animation: change its caption, hide it, show it again', async () => {
    await panel.getByLabel('Légende de l’animation').fill('Légende <i>test</i>');
    await pv.locator('.vision figcaption', { hasText: 'Légende <i>test</i>' }).waitFor();
    await toggle('Animation : une action reconnue en direct');
    await pv.locator('.vision').waitFor({ state: 'detached' });
    await saved((c) => !c.hero.showMotif && c.hero.motifCaption === 'Légende <i>test</i>', 'animation');
    await toggle('Animation : une action reconnue en direct');
    await pv.locator('.vision canvas').waitFor();
    // In the preview: one still frame (drawn), and no pause button.
    await until(async () => (await pv.locator('.vision canvas').evaluate((c) => c.width > 0 && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v > 0))), 'still frame not drawn');
    assert((await pv.locator('.vision-toggle').count()) === 0, 'pause button in the preview');
  });

  console.log('\nSections');
  await go('sections');
  const titles = () => panel.locator('.sec-main strong').allTextContents();
  await test('reorder with the arrows', async () => {
    await btn('Monter « Recherche »').click();
    await saved((c) => c.sections[0].type === 'research', 'moved up');
    await btn('Descendre « Recherche »').click();
    await saved((c) => c.sections[1].type === 'research', 'moved down');
  });
  await test('reorder by dragging', async () => {
    await panel.locator('.sec-row').nth(3).locator('.grip').dragTo(panel.locator('.sec-row').nth(0));
    await saved((c) => c.sections[0].type === 'teaching', 'dragged to the top');
    assert((await titles())[0] === 'Enseignement', 'list not updated');
  });
  await test('hide a section, and remove one from the menu', async () => {
    await btn('Masquer « Langues »').click();
    await btn('Retirer « Contact » du menu').click();
    await until(async () => (await pv.locator('#langues').count()) === 0, 'still visible');
    await until(async () => !(await pv.locator('#site-nav a').allTextContents()).includes('Contact'), 'still in the menu');
    await btn('Afficher « Langues »').click();
    await pv.locator('#langues').waitFor();
  });
  await test('duplicate, cancel a deletion, then delete', async () => {
    await btn('Dupliquer « Formation »').click();
    await saved((c) => c.sections.some((s) => s.id === 'formation-copie'), 'copy');
    await btn('Supprimer « Formation (copie) »').click();
    await btn('Annuler', dialog).click();
    assert((await titles()).includes('Formation (copie)'), 'deleted although cancelled');
    await btn('Supprimer « Formation (copie) »').click();
    await btn('Supprimer la section', dialog).click();
    await saved((c) => !c.sections.some((s) => s.id === 'formation-copie'), 'deleted');
  });
  await test('add one section of each of the 9 types', async () => {
    const n = (await draft()).sections.length;
    for (let i = 0; i < 9; i++) {
      await go('sections');
      await btn('Ajouter une section').click();
      await dialog.locator('.type-card').nth(i).click();
      await page.waitForFunction((k) => location.hash === `#/section/${k}`, n + i);
      await panel.getByLabel('Titre de la section').waitFor();
    }
    const all = await saved((c) => c.sections.length === n + 9 && c.sections, 'all types');
    assert(new Set(all.map((s) => s.id)).size === all.length, 'two sections share the same address');
  });
  await test('text section: title, text, image and its position, address', async () => {
    await panel.getByLabel('Titre de la section').fill('Actualités');
    assert((await panel.getByLabel('Nom dans le menu').inputValue()) === 'Actualités', 'the menu name did not follow the title');
    await panel.getByLabel('Texte', { exact: true }).fill('Bonjour.\n\n- un\n- deux');
    await panel.locator('input[type=file]').first().setInputFiles(await image('actu.png', '#336699'));
    await pv.locator('.section-text img').first().waitFor();
    await panel.getByLabel('Position de l’image').selectOption('left');
    await pv.locator('.text-block.img-left').waitFor();
    await panel.getByText('Réglage avancé').click();
    await panel.getByLabel('Ancre', { exact: false }).fill('Mes actualités');
    await btn('Appliquer l’ancre', panel).click();
    await saved((c) => c.sections.at(-1).id === 'mes-actualites' && c.sections.at(-1).imagePosition === 'left', 'text section');
    await pv.locator('#mes-actualites li', { hasText: 'deux' }).waitFor();
  });
  await test('formatting buttons: bold, italic, link', async () => {
    const ta = panel.getByRole('textbox', { name: 'Introduction (facultatif)', exact: true });
    const bar = panel.getByRole('toolbar', { name: 'Mise en forme : Introduction (facultatif)' });
    const selectLast = () => ta.evaluate((t) => t.setSelectionRange(t.value.length - 4, t.value.length));
    await ta.fill('gras');
    await selectLast();
    await bar.getByTitle('Gras', { exact: false }).click();
    await ta.fill('**gras** ital');
    await selectLast();
    await bar.getByTitle('Italique').click();
    await ta.fill('**gras** *ital* lien');
    await selectLast();
    await bar.getByTitle('Lien').click();
    await dialog.locator('input').fill('https://example.org');
    await btn('OK', dialog).click();
    await until(async () => (await ta.inputValue()) === '**gras** *ital* [lien](https://example.org)', 'formatting');
    const intro = pv.locator('#mes-actualites .section-intro');
    await intro.locator('strong', { hasText: 'gras' }).waitFor();
    await intro.locator('em', { hasText: 'ital' }).waitFor();
    await intro.locator('a[href^="https://example.org"]', { hasText: 'lien' }).waitFor();
  });

  console.log('\nLists of items');
  await goSection('publications');
  const PUB = 'Article <i>de</i> test';
  await test('publication: add, fill in every field, new category, PDF', async () => {
    await btn('Ajouter une publication', panel).click();
    const it = panel.locator('.item.is-open').last();
    for (const [label, value] of [
      ['Titre', PUB],
      ['Auteurs', 'A. Autre, I. Lassoued'],
      ['Catégorie', 'Chapitres de livre'],
      ['Année', '2026'],
      ['Revue ou conférence', 'Revue Test'],
      ['Détails (volume, pages, lieu, date)', 'vol. 1'],
      ['Mention (facultatif)', 'Classe A'],
      ['Lien ou DOI', 'https://doi.org/10.1/test'],
    ])
      await it.getByLabel(label, { exact: true }).fill(value);
    await it.locator('input[type=file]').setInputFiles(pdf('article.pdf'));
    await saved((c) => sec(c, 'publications').items.at(-1).pdf && sec(c, 'publications').items.at(-1).note === 'Classe A', 'publication');
    const p = pv.locator('.pub', { hasText: PUB });
    await p.locator('strong.me', { hasText: 'I. Lassoued' }).waitFor();
    await p.locator('.pub-links a', { hasText: 'PDF' }).waitFor();
    await pv.locator('.pub-cat', { hasText: 'Chapitres de livre' }).waitFor();
  });
  await test('search in a long list', async () => {
    await panel.locator('.list-filter').fill('Krawtchouk');
    await until(async () => (await panel.locator('.item').count()) === 1, 'search');
    await panel.locator('.list-filter').fill('');
  });
  await test('hide, duplicate, move, delete an item', async () => {
    await btn('Masquer sur le site (sans supprimer)', item(PUB)).click();
    await until(async () => (await pv.locator('.pub', { hasText: PUB }).count()) === 0, 'still displayed');
    await btn('Afficher sur le site', item(PUB)).click();
    await btn('Dupliquer', item(PUB)).click();
    const list = await saved((c) => sec(c, 'publications').items.length === 11 && sec(c, 'publications').items, 'copy');
    assert(list.at(-1)._id !== list.at(-2)._id, 'the copy has the same id');
    await btn('Monter', panel.locator('.item').last()).click();
    await saved((c) => sec(c, 'publications').items.at(-2)._id === list.at(-1)._id, 'moved');
    await btn('Supprimer', panel.locator('.item').last()).click();
    await btn('Supprimer', dialog).click();
    await saved((c) => sec(c, 'publications').items.length === 10, 'deleted');
  });
  await test('drag an item to another place', async () => {
    const before = sec(await draft(), 'publications').items.map((i) => i._id);
    await panel.locator('.item').nth(2).locator('.grip').dragTo(panel.locator('.item').nth(0).locator('.item-bar'));
    await saved((c) => sec(c, 'publications').items[0]._id === before[2], 'dragged');
  });
  await test('publication options: order, numbers, filters, search', async () => {
    await panel.getByLabel('Ordre des publications').selectOption('manual');
    await toggle('Numéroter');
    await toggle('Afficher les filtres');
    await toggle('Afficher la recherche');
    await pv.locator('.pub-n', { hasText: '[1]' }).waitFor();
    await until(async () => (await pv.locator('.pub-tools').count()) === 0, 'tools still there');
    await toggle('Afficher les filtres');
    await toggle('Afficher la recherche');
    await pv.locator('.pub-tools .chips').waitFor();
  });
  await test('tags: add, reorder by dragging, remove', async () => {
    const box = field('Catégories');
    await box.locator('.tags-field').fill('Posters');
    await box.locator('.tags-field').press('Enter');
    await saved((c) => sec(c, 'publications').categories.at(-1) === 'Posters', 'tag added');
    await box.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await box.locator('.tag').last().dragTo(box.locator('.tag').first(), { sourcePosition: { x: 12, y: 8 } });
    await saved((c) => sec(c, 'publications').categories[0] === 'Posters', 'tag dragged');
    await btn('Retirer « Posters »', box).click();
    await saved((c) => !sec(c, 'publications').categories.includes('Posters'), 'tag removed');
  });
  await test('teaching: institution, then a course inside it with its format', async () => {
    await goSection('teaching');
    await btn('Ajouter un établissement', panel).click();
    const group = panel.locator('#panel .items, .items').first().locator(':scope > .item').last();
    await group.getByLabel('Établissement', { exact: true }).fill('Université Test');
    await btn('Ajouter une matière', group).click();
    await group.getByLabel('Matière', { exact: true }).fill('Vision');
    await group.getByLabel('Années universitaires').fill('2026-2027');
    await group.getByLabel('TD', { exact: true }).check();
    await group.getByLabel('Cours', { exact: true }).check();
    await saved((c) => JSON.stringify(sec(c, 'teaching').groups.at(-1).courses[0]?.formats) === '["Cours","TD"]', 'course');
    await pv.locator('.teach-group', { hasText: 'Université Test' }).locator('tr', { hasText: 'Vision' }).locator('.fmt', { hasText: 'TD' }).waitFor();
  });
  await test('research: interests; a project with summary, keywords and image', async () => {
    await goSection('research');
    const interests = field('Axes de recherche').locator('.tags-field');
    await panel.getByLabel('Axes de recherche', { exact: true }).fill('Robotique').catch(() => interests.fill('Robotique'));
    await panel.getByLabel('Axes de recherche', { exact: true }).press('Enter');
    await btn('Ajouter un projet', panel).click();
    const it = panel.locator('.item.is-open').last();
    await it.getByLabel('Titre', { exact: true }).fill('Projet Test');
    await it.getByLabel('Résumé').last().fill('Début.\n\nSuite cachée.');
    await it.locator('.tags-field').fill('mot1; mot2');
    await it.locator('.tags-field').press('Enter');
    await it.locator('input[type=file]').setInputFiles(await image('projet.png', '#553322'));
    const card = pv.locator('.project', { hasText: 'Projet Test' });
    await card.locator('img').waitFor();
    await card.locator('.kw', { hasText: 'mot2' }).waitFor();
    await card.locator('summary', { hasText: 'Lire la suite' }).waitFor();
    await pv.locator('.interests li', { hasText: 'Robotique' }).waitFor();
  });
  await test('timeline, cards and list layouts; a dated item', async () => {
    await goSection('entries');
    await btn('Ajouter un élément', panel).click();
    const it = panel.locator('.item.is-open').last();
    await it.getByLabel('Titre', { exact: true }).fill('Poste Test');
    await it.getByLabel('Date ou période').fill('2026');
    const id = sec(await draft(), 'entries').id;
    for (const [v, cls] of [
      ['cards', '.entry-cards'],
      ['list', '.entry-list'],
      ['timeline', '.timeline'],
    ]) {
      await panel.getByLabel('Présentation', { exact: true }).selectOption(v);
      await pv.locator(`#${id} ${cls}`, { hasText: 'Poste Test' }).waitFor();
    }
  });
  await test('key figures, skills and languages', async () => {
    const last = panel.locator('.item.is-open').last();
    await goSection('about');
    await btn('Ajouter un chiffre clé', panel).click();
    await last.getByLabel('Chiffre ou mot court').fill('42');
    await pv.locator('.fact dt', { hasText: '42' }).waitFor();
    await goSection('skills');
    await btn('Ajouter un groupe', panel).click();
    await last.getByLabel('Titre du groupe').fill('Groupe Test');
    await pv.locator('.skill-group', { hasText: 'Groupe Test' }).waitFor();
    await goSection('languages');
    await btn('Ajouter une langue', panel).click();
    await last.getByLabel('Langue', { exact: true }).fill('Italien');
    await last.getByLabel('Niveau', { exact: true }).fill('A2');
    await pv.locator('.lang', { hasText: 'Italien' }).getByText('A2').waitFor();
  });

  console.log('\nAppearance and texts');
  await go('apparence');
  const bodyStyle = (prop) => pv.locator('body').evaluate((b, p) => getComputedStyle(b)[p], prop);
  await test('ready-made theme', async () => {
    await panel.locator('.preset', { hasText: 'Bordeaux' }).click();
    const t = await saved((c) => c.theme.preset === 'bordeaux' && c.theme, 'preset');
    await until(async () => (await pv.locator('#theme-css').evaluate((s) => s.textContent)).includes(t.light.accent), 'accent colour');
  });
  await test('any colour by code or picker; unreadable colours are flagged', async () => {
    await panel.getByLabel('Couleur d’accent (liens, boutons) (code couleur)').first().fill('#0b5394');
    await saved((c) => c.theme.light.accent === '#0b5394' && c.theme.preset === 'custom', 'colour');
    await panel.locator('.f-color', { hasText: 'Couleur secondaire' }).first().locator('input[type=color]').fill('#aa3300');
    await saved((c) => c.theme.light.accent2 === '#aa3300', 'colour picker');
    await panel.getByLabel('Texte principal (code couleur)').first().fill('#eeeeee');
    await panel.locator('.contrast.has-issues').first().waitFor();
    await panel.getByLabel('Texte principal (code couleur)').first().fill('#222222');
  });
  await test('large zones: follow the accent colours, or take the exact colour chosen', async () => {
    const before = (await draft()).theme.light.field;
    await panel.locator('.f-color', { hasText: 'Couleur secondaire' }).first().locator('input[type=color]').fill('#0033aa');
    await saved((c) => c.theme.light.field !== before, 'the zone did not follow');
    await panel.getByLabel('Grande zone 1 (fond derrière la photo, trait sous le nom, surlignage des mots en gras) (code couleur)').first().fill('#bbd536');
    await saved((c) => c.theme.light.field === '#bbd536', 'exact zone colour');
    await panel.locator('.f-color', { hasText: 'Couleur secondaire' }).first().locator('input[type=color]').fill('#aa3300');
    await saved((c) => c.theme.light.accent2 === '#aa3300' && c.theme.light.field === '#bbd536', 'the chosen zone colour was lost');
    await until(async () => (await pv.locator('#theme-css').evaluate((s) => s.textContent)).includes('--tint:#bbd536'), 'zone in the page');
  });
  await test('fonts, text size, corners and page width', async () => {
    const fonts = await panel.getByLabel('Police des titres').locator('option').evaluateAll((o) => o.map((x) => [x.value, x.textContent]));
    const id = (n) => fonts.find(([, t]) => t.startsWith(n))[0];
    await panel.getByLabel('Police des titres').selectOption(id('Playfair'));
    await panel.getByLabel('Police du texte').selectOption(id('Inter'));
    await panel.getByLabel(/^Taille du texte/).fill('19');
    await panel.getByLabel(/^Arrondi des angles/).fill('0');
    await panel.getByLabel(/^Largeur maximale/).fill('1000');
    await until(async () => (await bodyStyle('fontFamily')).includes('Inter') && (await pv.locator('h1').evaluate((h) => getComputedStyle(h).fontFamily)).includes('Playfair'), 'fonts');
    await saved((c) => c.theme.baseSize === 19 && c.theme.radius === 0 && c.theme.width === 1000, 'sizes');
  });
  await test('always dark, then back to the visitor’s choice', async () => {
    await panel.getByLabel('Mode d’affichage').selectOption('dark');
    const c = await saved((c) => c.theme.mode === 'dark' && c, 'mode');
    const rgb = `rgb(${c.theme.dark.bg.match(/\w\w/g).map((x) => parseInt(x, 16)).join(', ')})`;
    await until(async () => (await bodyStyle('backgroundColor')) === rgb, 'dark background');
    assert((await pv.locator('[data-theme-toggle]').count()) === 0, 'switch still displayed');
    await panel.getByLabel('Mode d’affichage').selectOption('toggle');
    await pv.locator('[data-theme-toggle]').waitFor();
  });
  await test('interface texts: search, change, restore the original', async () => {
    await go('textes');
    await panel.getByLabel('Rechercher un texte de l’interface').fill('Bouton vers la section Contact');
    await panel.getByLabel('Bouton vers la section Contact', { exact: true }).fill('Écrivez-moi');
    await pv.locator('.hero-actions a', { hasText: 'Écrivez-moi' }).waitFor();
    await btn('Rétablir', panel).click();
    await pv.locator('.hero-actions a', { hasText: 'Me contacter' }).waitFor();
  });

  console.log('\nPublish');
  await test('visitors see nothing before publishing', async () => assert(Object.keys(await published()).length === 0, 'published too early'));
  await test('publish with a note: the public page changes without rebuilding', async () => {
    await publish('Première version');
    const h = (await history())[0];
    assert(h.kind === 'publish' && h.note === 'Première version', JSON.stringify(h));
    await visitor.goto(SITE);
    await visitor.locator('h1', { hasText: 'Imen Test Lassoued' }).waitFor();
    await visitor.locator('#mes-actualites').waitFor({ state: 'attached' });
  });
  await test('an unpublished change stays invisible to visitors', async () => {
    await go('profil');
    await panel.getByLabel('Nom affiché').fill('Nom Secret');
    await saved((c) => c.profile.name === 'Nom Secret', 'edit');
    await page.locator('.banner-info').waitFor();
    await visitor.reload();
    await visitor.waitForLoadState('networkidle');
    assert((await visitor.locator('#app h1').textContent()) === 'Imen Test Lassoued', 'the draft is visible');
  });
  await test('“Annuler les modifications” goes back to the published version', async () => {
    await btn('Annuler les modifications').click();
    await btn('Revenir à la version publiée', dialog).click();
    await saved((c) => c.profile.name === 'Imen Test Lassoued', 'discard');
    await page.locator('.banner-info').waitFor({ state: 'detached' });
  });

  console.log('\nPublic page');
  await test('publication filter and search', async () => {
    const box = visitor.locator('[data-pubs]').first();
    const count = () => box.locator('.pub:visible').count();
    await box.locator('.chip', { hasText: 'Chapitres de livre' }).click();
    assert((await count()) === 1, 'filter');
    await box.locator('.chip').first().click();
    await box.locator('[data-pub-search]').fill('krawtchouk');
    assert((await count()) === 1, 'search');
    await box.locator('[data-pub-search]').fill('zzzz');
    await box.locator('[data-pub-empty]').waitFor();
    await box.locator('[data-pub-search]').fill('');
  });
  await test('light / dark switch, remembered after reloading', async () => {
    await visitor.locator('[data-theme-toggle]').click();
    const t = await visitor.locator('html').getAttribute('data-theme');
    await visitor.reload();
    assert(t && (await visitor.locator('html').getAttribute('data-theme')) === t, 'not remembered');
  });
  await test('copy the e-mail address', async () => {
    await visitor.waitForLoadState('networkidle');
    await visitor.locator('[data-copy]').first().click();
    await visitor.getByText('Adresse copiée').first().waitFor();
    assert((await visitor.evaluate(() => navigator.clipboard.readText())) === 'contact@example.com', 'clipboard');
  });
  await test('phone: no sideways scrolling, the menu opens and closes', async () => {
    await visitor.setViewportSize({ width: 375, height: 800 });
    const w = await visitor.evaluate(() => document.documentElement.scrollWidth);
    assert(w <= 375, `page is ${w}px wide`);
    await visitor.locator('[data-menu]').click();
    await visitor.locator('#site-nav a').first().waitFor();
    await visitor.keyboard.press('Escape');
    await until(async () => !(await visitor.locator('#site-nav a').first().isVisible()), 'menu still open');
    await visitor.setViewportSize({ width: 1280, height: 900 });
    await visitor.locator('#site-nav a').first().waitFor();
  });
  await test('too many menu entries for the screen: menu button instead of a broken header', async () => {
    await visitor.setViewportSize({ width: 820, height: 900 });
    await visitor.locator('[data-menu]').waitFor();
    const h = await visitor.locator('.header-in').evaluate((e) => e.offsetHeight);
    assert(h < 90, `header is ${h}px high`);
    await visitor.setViewportSize({ width: 1280, height: 900 });
  });

  console.log('\nSettings');
  await go('reglages');
  await test('title, description, footer, language, search engines, tab icon', async () => {
    await panel.getByLabel('Titre du site', { exact: false }).fill('Titre Test');
    await panel.getByRole('textbox', { name: /^Description \(résultats/ }).fill('Description test');
    await panel.getByRole('textbox', { name: /^Texte du bas de page/ }).fill('Pied **test**');
    await panel.getByLabel('Langue de la page').selectOption('en');
    await toggle('Autoriser Google');
    await field('Icône de l’onglet').locator('input[type=file]').setInputFiles(await image('icone.png', '#ff0000', 300, 300));
    await saved((c) => c.settings.favicon && c.settings.allowIndexing && c.settings.lang === 'en', 'settings');
    await publish();
    await visitor.reload();
    await until(async () => (await visitor.title()) === 'Titre Test', 'title');
    const head = await visitor.evaluate(() => ({
      robots: [...document.querySelectorAll('meta[name=robots]')].map((m) => m.content).join(),
      desc: document.querySelector('meta[name=description]').content,
      lang: document.documentElement.lang,
      icon: document.querySelector('link[data-favicon]').href,
    }));
    assert(head.robots === 'index, follow, noimageindex' && head.desc === 'Description test' && head.lang === 'en' && head.icon.includes('/media/images/'), JSON.stringify(head));
    await visitor.locator('.footer-text strong', { hasText: 'test' }).waitFor({ state: 'attached' });
  });
  await test('contact form: appears with a key, and sends the message', async () => {
    await panel.getByLabel('Clé d’accès Web3Forms').fill('00000000-0000-0000-0000-000000000000');
    await saved((c) => c.settings.formKey, 'key');
    await publish();
    let sent = '';
    // Answered by the test itself: no real message leaves the computer.
    await visitor.route('https://api.web3forms.com/**', (r) => {
      sent = r.request().postData() ?? '';
      return r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' });
    });
    await visitor.reload();
    const form = visitor.locator('form[data-form]').first();
    await form.locator('[name=name]').fill('Visiteur');
    await form.locator('[name=email]').fill('v@example.com');
    await form.locator('[name=message]').fill('Bonjour');
    await form.locator('button[type=submit]').click();
    await visitor.getByText('Merci, votre message a bien été envoyé.').first().waitFor();
    assert(sent.includes('Bonjour') && sent.includes('00000000-0000'), `unexpected message: ${sent.slice(0, 150)}`);
  });

  console.log('\nImages and files');
  await go('medias');
  const lib = (name) => panel.locator('.lib-item', { hasText: name }).first();
  await test('upload several files; used files are marked', async () => {
    await until(async () => (await panel.locator('.lib-item').count()) > 0, 'library');
    const n = await panel.locator('.lib-item').count();
    await panel.getByLabel('Envoyer des images').setInputFiles([await image('biblio-a.png', '#111111'), await image('biblio-b.png', '#222222')]);
    await until(async () => (await panel.locator('.lib-item').count()) === n + 2, 'upload');
    await lib('article').getByText('utilisé', { exact: true }).waitFor();
    await lib('biblio-a').getByText('non utilisé').waitFor();
  });
  await test('delete an unused file; deleting a used file gives a warning', async () => {
    await lib('biblio-a').getByRole('button').click();
    await btn('Supprimer définitivement', dialog).click();
    await until(async () => !(await listFiles()).some((f) => f.includes('biblio-a')), 'file still there');
    await lib('article').getByRole('button').click();
    await dialog.getByText('ce fichier est utilisé').waitFor();
    await btn('Annuler', dialog).click();
  });
  await test('choose an image from the library; remove it', async () => {
    await goSection('about');
    await btn('Choisir dans la bibliothèque', panel).click();
    await dialog.locator('.pick', { hasText: 'biblio-b' }).click();
    await pv.locator('.about-img').waitFor();
    await btn('Retirer', panel).click();
    await until(async () => (await pv.locator('.about-img').count()) === 0, 'image still displayed');
  });
  await test('wrong file types are refused with an explanation', async () => {
    await panel.locator('input[type=file]').first().setInputFiles({ name: 'x.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
    await toast('Format non pris en charge');
  });

  console.log('\nHistory and backup');
  let zip;
  await test('full backup: one zip with the content and every file', async () => {
    await go('sauvegarde');
    const [dl] = await Promise.all([page.waitForEvent('download'), btn('Télécharger la sauvegarde', panel).click()]);
    zip = readFileSync(await dl.path());
    const z = unzipSync(zip);
    const site = JSON.parse(strFromU8(z['site.json']));
    const files = await listFiles();
    assert(site.draft.profile.name === 'Imen Test Lassoued' && site.published, 'content missing');
    assert(files.length > 5 && files.every((f) => z[`media/${f}`]?.length), 'a file is missing from the backup');
  });
  await test('restore an earlier version from the history', async () => {
    await go('historique');
    await btn('Reprendre', panel.locator('.hist-item', { hasText: 'Première version' })).click();
    await btn('Reprendre dans le brouillon', dialog).click();
    await saved((c) => c.settings.formKey === '' && c.profile.name === 'Imen Test Lassoued', 'restored');
    assert((await published()).settings.formKey, 'the published site changed by itself');
    assert((await history())[0].kind === 'restore', 'previous draft not kept');
  });
  await test('import the backup on an emptied site: content and files come back', async () => {
    const files = await listFiles();
    await deleteFiles(files);
    assert((await listFiles()).length === 0, 'files not removed');
    await go('sauvegarde');
    await panel.getByLabel('Choisir une sauvegarde').setInputFiles({ name: 'sauvegarde.zip', mimeType: 'application/zip', buffer: zip });
    await btn('Importer', dialog).click();
    const c = await saved((c) => c.settings.formKey && c, 'content');
    assert((await listFiles()).length === files.length, 'files not restored');
    assert((await fetch(`${API}/storage/v1/object/public/media/${c.profile.photo.slice(6)}?check`)).ok, 'photo not restored');
  });
  await test('a file that is not a backup is refused', async () => {
    await panel.getByLabel('Choisir une sauvegarde').setInputFiles({ name: 'x.zip', mimeType: 'application/zip', buffer: Buffer.from('pas un zip') });
    await btn('Importer', dialog).click();
    await toast('n’est pas une sauvegarde du site');
    assert((await draft()).sections.length > 5, 'draft damaged');
  });
  await test('back to the initial content (CV)', async () => {
    await btn('Remplacer le brouillon par le contenu initial', panel).click();
    await btn('Remplacer le brouillon', dialog).click();
    await saved((c) => c.profile.name === SEED.profile.name && c.sections.length === SEED.sections.length, 'seed');
  });

  console.log('\nSafety');
  await test('the same site open twice: nothing is overwritten silently', async () => {
    const other = await ctx.newPage();
    const title = other.locator('#panel').getByLabel('Fonction', { exact: true });
    await other.goto(ADMIN + '#/profil');
    await title.fill('Version A');
    await saved((c) => c.profile.title === 'Version A', 'other tab');
    await go('profil');
    await panel.getByLabel('Fonction', { exact: true }).fill('Version B');
    await page.locator('.banner-warn', { hasText: 'modifié ailleurs' }).waitFor();
    assert((await draft()).profile.title === 'Version A', 'overwritten');
    await btn('Garder ma version').click();
    await saved((c) => c.profile.title === 'Version B', 'keep mine');
    await title.fill('Version C');
    await other.locator('.banner-warn').waitFor();
    await other.getByRole('button', { name: 'Recharger le brouillon enregistré' }).click();
    await until(async () => (await title.inputValue()) === 'Version B', 'reload');
    await other.close();
  });
  await test('Internet cut: the change is kept, then saved when it returns', async () => {
    await ctx.setOffline(true);
    await panel.getByLabel('Fonction', { exact: true }).fill('Hors ligne');
    await page.locator('.banner-warn', { hasText: 'gardées dans cette page' }).waitFor();
    await ctx.setOffline(false);
    await btn('Réessayer maintenant').click();
    await saved((c) => c.profile.title === 'Hors ligne', 'after reconnection');
    await page.locator('.banner-warn').waitFor({ state: 'detached' });
  });

  console.log('\nOn a phone');
  await test('every screen of the dashboard fits a phone', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    const close = btn('Fermer l’aperçu');
    if (await close.isVisible()) await close.click();
    const bad = [];
    for (const v of ['accueil', 'profil', 'sections', 'section/0', 'section/1', 'section/2', 'section/3', 'apparence', 'textes', 'reglages', 'medias', 'historique', 'sauvegarde', 'compte', 'aide']) {
      await go(v);
      await page.waitForTimeout(120);
      const r = await page.evaluate(() => {
        const p = document.querySelector('.adm-panel');
        return { doc: document.documentElement.scrollWidth, panel: p.scrollWidth - p.clientWidth };
      });
      if (r.doc > 390 || r.panel > 1) bad.push(`${v} (page ${r.doc}px, panel +${r.panel}px)`);
    }
    assert(!bad.length, `too wide: ${bad.join(', ')}`);
    await btn('Menu').click();
    await page.locator('.adm-side').getByRole('link', { name: 'Profil et en-tête' }).click();
    await page.waitForFunction(() => location.hash === '#/profil' && !document.querySelector('.menu-open'));
    await page.locator('.adm-actions .show-sm').click();
    await pv.locator('h1').waitFor();
    await close.click();
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  console.log('\nAccount');
  await test('change the password (the current one is required)', async () => {
    await go('compte');
    const change = async (cur, next) => {
      await panel.getByLabel('Mot de passe actuel').fill(cur);
      await panel.getByLabel('Nouveau mot de passe', { exact: true }).fill(next);
      await panel.getByLabel('Nouveau mot de passe (à nouveau)').fill(next);
      await btn('Changer le mot de passe', panel).click();
    };
    await change('faux-mot-de-passe', 'Nouveau-mot-123');
    await toast('Le mot de passe actuel est incorrect.');
    await change(password, 'Nouveau-mot-123');
    await toast('Mot de passe modifié.');
    await btn('Se déconnecter', panel).click();
    await page.getByRole('heading', { name: 'Connexion' }).waitFor();
    await signIn(email, password);
    await page.getByText('mot de passe incorrect').waitFor();
    await signIn(email, 'Nouveau-mot-123');
    await page.locator('.adm').waitFor();
  });
  await test('forgotten password: link by e-mail, new password, sign-in', async () => {
    await page.locator('.adm-side').getByRole('button', { name: 'Se déconnecter' }).click();
    await btn('Mot de passe oublié ?').click();
    await page.getByLabel('Adresse e-mail').fill(email);
    const since = Date.now() - 2000;
    await btn('Envoyer le lien').click();
    await toast('un lien de réinitialisation');
    const get = async (p) => (await fetch(`${MAILBOX}/${p}`)).json();
    const mail = await until(async () => (await get('messages')).messages.find((m) => m.To[0].Address === email && Date.parse(m.Created) > since), 'no e-mail received');
    await page.goto((await get(`message/${mail.ID}`)).HTML.match(/href="([^"]+)"/)[1].replace(/&amp;/g, '&'));
    await page.getByRole('heading', { name: 'Choisir un nouveau mot de passe' }).waitFor();
    await page.getByLabel('Nouveau mot de passe', { exact: true }).fill('Encore-un-autre-1');
    await page.getByLabel('Nouveau mot de passe (à nouveau)').fill('Encore-un-autre-1');
    await btn('Enregistrer').click();
    await page.locator('.adm').waitFor();
  });
  await test('no code error in the browser during the whole test', async () => assert(!problems.length, [...new Set(problems)].slice(0, 5).join(' | ')));
} finally {
  await browser.close();
  await restoreState(state);
  await resetPassword(email, password);
}
console.log(`\n${failures.length ? '✗' : '✓'} ${passed} passed, ${failures.length} failed (${Math.round((Date.now() - t0) / 1000)} s)`);
process.exit(failures.length ? 1 : 0);
