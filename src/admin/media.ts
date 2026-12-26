// Preparing files before upload: photos are resized and converted to WebP in the browser
// (fast pages, small storage use, and hidden photo data such as GPS position is removed).
import { slugify } from '../lib/defaults';
import { upload } from './api';
import { veilCanvas } from '../lib/veil';

export const MAX_FILE = 10 * 1024 * 1024; // same limit as the storage bucket
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const stamp = () => {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const rand = () => Math.random().toString(36).slice(2, 8);
const baseName = (name: string) => slugify(name.replace(/\.[^.]+$/, '')).slice(0, 40) || 'fichier';

async function toWebp(file: File, maxSide: number, veil = false): Promise<{ blob: Blob; w: number; h: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  // A protected photo is stored as a mosaic (lib/veil.ts), a little less compressed so that it goes back together cleanly.
  const out = veil ? veilCanvas(canvas, w, h) : canvas;
  const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/webp', veil ? 0.92 : 0.86));
  if (!blob) throw new Error('Conversion de l’image impossible.');
  return { blob, w, h };
}

/** Uploads an image (resized to maxSide pixels) and returns its "media:…" reference. `veil`: protected photo. */
export async function uploadImage(file: File, maxSide = 1600, veil = false): Promise<string> {
  if (!IMAGE_TYPES.includes(file.type)) throw new Error('Format non pris en charge : choisissez une image JPG, PNG, WebP ou GIF.');
  if (file.size > 30 * 1024 * 1024) throw new Error('Image trop lourde (plus de 30 Mo).');
  const name = `images/${stamp()}-${baseName(file.name)}-${rand()}`;
  if (file.type === 'image/gif' && !veil) {
    if (file.size > MAX_FILE) throw new Error('GIF trop lourd (10 Mo au maximum).');
    return upload(`${name}.gif`, file, 'image/gif');
  }
  const { blob, w, h } = await toWebp(file, maxSide, veil);
  if (blob.size > MAX_FILE) throw new Error('Image trop lourde même après réduction.');
  return upload(`${name}${veil ? '-veil' : ''}-${w}x${h}.webp`, blob, 'image/webp'); // the size in the name is read by render.ts
}

/** Uploads a PDF and returns its "media:…" reference. */
export async function uploadPdf(file: File): Promise<string> {
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) throw new Error('Choisissez un fichier PDF.');
  if (file.size > MAX_FILE) throw new Error('PDF trop lourd (10 Mo au maximum).');
  return upload(`files/${baseName(file.name)}-${rand()}.pdf`, file, 'application/pdf');
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`;
}

/** Every "media:…" path used in a content document. */
export function usedMedia(content: unknown): Set<string> {
  const found = new Set<string>();
  JSON.stringify(content).replace(/"media:([^"]+)"/g, (_m, p: string) => {
    found.add(p);
    return '';
  });
  return found;
}
