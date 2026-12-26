// Complete backup in ONE zip file: the draft, the published version and every image/PDF.
// The same file restores the site on this project or on a NEW Supabase project (migration):
// the files are uploaded again under the same names, so every reference keeps working.
import { strFromU8, strToU8, unzip, zip } from 'fflate';
import { downloadMedia, listMedia, upload } from './api';

export interface BackupContents {
  format: 'imen-lassoued-backup';
  version: 1;
  exportedAt: string;
  draft: unknown;
  published: unknown;
}

const zipAsync = (files: Record<string, Uint8Array>) =>
  new Promise<Uint8Array>((res, rej) => zip(files, { level: 6 }, (e, out) => (e ? rej(e) : res(out))));
const unzipAsync = (data: Uint8Array) =>
  new Promise<Record<string, Uint8Array>>((res, rej) => unzip(data, (e, out) => (e ? rej(e) : res(out))));

export async function exportBackup(draft: unknown, published: unknown, onProgress: (msg: string) => void): Promise<Blob> {
  const files: Record<string, Uint8Array> = {};
  const meta: BackupContents = { format: 'imen-lassoued-backup', version: 1, exportedAt: new Date().toISOString(), draft, published };
  files['site.json'] = strToU8(JSON.stringify(meta, null, 1));
  const media = await listMedia();
  let i = 0;
  for (const m of media) {
    onProgress(`Fichiers : ${++i} / ${media.length}`);
    files[`media/${m.path}`] = new Uint8Array(await (await downloadMedia(m.path)).arrayBuffer());
  }
  files['LISEZ-MOI.txt'] = strToU8(
    'Sauvegarde complète du site (textes, réglages, images et PDF).\n' +
      'Pour la restaurer : tableau de bord → Sauvegarde → Importer une sauvegarde, puis choisir ce fichier .zip.\n',
  );
  onProgress('Compression…');
  return new Blob([(await zipAsync(files)) as BlobPart], { type: 'application/zip' });
}

const TYPES: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', pdf: 'application/pdf' };

/** Reads a backup (.zip from exportBackup, or a bare .json of the content) and uploads its files. */
export async function importBackup(file: File, onProgress: (msg: string) => void): Promise<{ draft: unknown; published: unknown; files: number }> {
  const notABackup = () => {
    throw new Error('Ce fichier n’est pas une sauvegarde du site (ou il est abîmé). Choisissez le fichier .zip téléchargé depuis cette page.');
  };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (/\.json$/i.test(file.name) || bytes[0] === 0x7b /* { */) {
    let json;
    try {
      json = JSON.parse(strFromU8(bytes));
    } catch {
      return notABackup();
    }
    if (!Array.isArray((json?.draft ?? json)?.sections)) return notABackup();
    const draft = json?.format === 'imen-lassoued-backup' ? json.draft : json;
    return { draft, published: json?.published ?? null, files: 0 };
  }
  const entries = await unzipAsync(bytes).catch(notABackup);
  if (!entries['site.json']) return notABackup();
  const meta = JSON.parse(strFromU8(entries['site.json'])) as BackupContents;
  if (meta.format !== 'imen-lassoued-backup') throw new Error('Format de sauvegarde inconnu.');
  const media = Object.keys(entries).filter((k) => /^media\/(images|files)\/[^/]+$/.test(k));
  let i = 0;
  for (const key of media) {
    onProgress(`Envoi des fichiers : ${++i} / ${media.length}`);
    const ext = key.split('.').pop()!.toLowerCase();
    const type = TYPES[ext];
    if (!type) continue;
    await upload(key.slice('media/'.length), new Blob([entries[key] as BlobPart], { type }), type, true);
  }
  return { draft: meta.draft, published: meta.published, files: media.length };
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
