// Turns a photo into a protected mosaic for the site (see src/lib/veil.ts).
//   node scripts/veil-photo.mjs <photo> [folder]
// Writes <folder>/<name>-veil-<width>x<height>.webp (folder: public/images). Keep the original photo out of public/:
// everything in public/ is published as it is.
// (Photos sent from the dashboard are turned into a mosaic in the browser, with the same layout.)
import { mkdirSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';
import sharp from 'sharp';
import { VEIL, veilFlipped, veilLayout, veilTile } from '../src/lib/veil.ts';

const [input, folder = 'public/images'] = process.argv.slice(2);
if (!input) {
  console.error('Usage: node scripts/veil-photo.mjs <photo> [folder]');
  process.exit(1);
}

const source = sharp(input).rotate(); // turned the right way up, as the camera recorded it
const { info } = await source.clone().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const L = veilLayout(w, h);
const g = VEIL.gutter;

// The picture with its edges repeated all around (the margins of the tiles at the border).
const pad = await source
  .clone()
  .ensureAlpha()
  .extend({ top: g, left: g, right: L.tw * VEIL.cols + g - w, bottom: L.th * VEIL.rows + g - h, extendWith: 'copy' })
  .raw()
  .toBuffer({ resolveWithObject: true });
const raw = { width: pad.info.width, height: pad.info.height, channels: pad.info.channels };

const tiles = [];
for (let i = 0; i < L.order.length; i++) {
  const t = veilTile(L, i);
  const piece = await sharp(pad.data, { raw }).extract({ left: t.x, top: t.y, width: L.slotW, height: L.slotH }).raw().toBuffer();
  const turned = veilFlipped(L, i)
    ? await sharp(piece, { raw: { width: L.slotW, height: L.slotH, channels: raw.channels } }).rotate(180).raw().toBuffer()
    : piece;
  tiles.push({ input: turned, raw: { width: L.slotW, height: L.slotH, channels: raw.channels }, left: t.sx, top: t.sy });
}

const name = basename(input, extname(input)).replace(/-\d{2,5}x\d{2,5}$/, '').replace(/-veil$/, '');
mkdirSync(folder, { recursive: true });
const out = resolve(join(folder, `${name}-veil-${w}x${h}.webp`));
await sharp({ create: { width: L.W, height: L.H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } } })
  .composite(tiles)
  .removeAlpha()
  .webp({ quality: 92, smartSubsample: true })
  .toFile(out);
console.log(`${out}  (photo ${w}×${h}, mosaic ${L.W}×${L.H})`);
