// Everything the dashboard asks Supabase. The rules that protect the data live in the database
// (supabase/migrations/…_portfolio.sql): even a modified copy of this file cannot bypass them.
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';

export interface AdminConfig {
  supabaseUrl: string;
  anonKey: string;
  mediaBase: string;
  base: string;
  siteUrl: string;
}

export interface Row {
  data: any;
  revision: number;
  updated_at: string;
}

export interface HistoryItem {
  id: number;
  created_at: string;
  kind: 'publish' | 'import' | 'restore' | 'reset';
  note: string | null;
}

export interface MediaFile {
  path: string; // e.g. images/2026-12-photo-ab12cd.webp
  name: string;
  size: number;
  type: string;
  created_at: string;
}

export class ConflictError extends Error {}

let client: SupabaseClient | null = null;
export let config: AdminConfig;

export function init(cfg: AdminConfig): SupabaseClient {
  config = cfg;
  client = createClient(cfg.supabaseUrl, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      // Namespaced: another site may share this web address.
      storageKey: 'il-admin-auth',
    },
  });
  return client;
}
export const sb = () => client!;

const fail = (e: { message: string; code?: string } | null, fallback: string): never => {
  if (e?.code === 'PT409') throw new ConflictError(e.message);
  throw new Error(e?.message || fallback);
};

// ─── Account ─────────────────────────────────────────────────────────────────
export async function signIn(email: string, password: string) {
  const { data, error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(error.message);
  return data.session;
}
export const signOut = () => sb().auth.signOut();
export async function getSession(): Promise<Session | null> {
  const { data } = await sb().auth.getSession();
  return data.session;
}
export async function isAdmin(): Promise<boolean> {
  const { data, error } = await sb().rpc('is_admin');
  if (error) throw new Error(error.message);
  return data === true;
}
export async function changePassword(email: string, current: string, next: string) {
  // Check the current password first, so an unattended open session can't be used to take over the account.
  const check = await sb().auth.signInWithPassword({ email, password: current });
  if (check.error) throw new Error('Le mot de passe actuel est incorrect.');
  const { error } = await sb().auth.updateUser({ password: next });
  if (error) throw new Error(error.message);
}
export async function setNewPassword(next: string) {
  const { error } = await sb().auth.updateUser({ password: next });
  if (error) throw new Error(error.message);
}
export async function sendPasswordReset(email: string) {
  const redirectTo = new URL('admin/', new URL(config.base, location.origin)).href;
  const { error } = await sb().auth.resetPasswordForEmail(email.trim(), { redirectTo });
  if (error) throw new Error(error.message);
}

// ─── Content ─────────────────────────────────────────────────────────────────
export async function loadRows(): Promise<{ draft: Row; published: Row }> {
  const { data, error } = await sb().from('site_content').select('id, data, revision, updated_at');
  if (error) fail(error, 'Lecture impossible');
  const find = (id: string) => (data as any[]).find((r) => r.id === id) as Row | undefined;
  const draft = find('draft');
  const published = find('published');
  if (!draft || !published) throw new Error('Les données du site sont introuvables (installation incomplète de la base ?).');
  return { draft, published };
}

export async function saveDraft(data: unknown, revision: number, kind?: 'import' | 'restore' | 'reset', note?: string) {
  const { data: out, error } = await sb().rpc('save_draft', { p_data: data, p_revision: revision, p_kind: kind ?? null, p_note: note ?? null });
  if (error) fail(error, 'Enregistrement impossible');
  const row = (out as any[])[0];
  return { revision: Number(row.revision), updated_at: String(row.updated_at) };
}

export async function publish(revision: number, note?: string) {
  const { data: out, error } = await sb().rpc('publish_site', { p_revision: revision, p_note: note || null });
  if (error) fail(error, 'Publication impossible');
  const row = (out as any[])[0];
  return { revision: Number(row.revision), updated_at: String(row.updated_at) };
}

export async function listHistory(): Promise<HistoryItem[]> {
  const { data, error } = await sb().from('content_history').select('id, created_at, kind, note').order('id', { ascending: false }).limit(60);
  if (error) fail(error, 'Historique indisponible');
  return data as HistoryItem[];
}
export async function getHistoryData(id: number): Promise<any> {
  const { data, error } = await sb().from('content_history').select('data').eq('id', id).single();
  if (error) fail(error, 'Version introuvable');
  return (data as any).data;
}

// ─── Media (images, PDF) ─────────────────────────────────────────────────────
const BUCKET = 'media';
export const mediaRef = (path: string) => `media:${path}`;
export const mediaPublicUrl = (path: string) => `${config.mediaBase}/${path.split('/').map(encodeURIComponent).join('/')}`;

export async function upload(path: string, body: Blob, contentType: string, upsert = false) {
  const { error } = await sb().storage.from(BUCKET).upload(path, body, { contentType, cacheControl: '31536000', upsert });
  if (error) throw new Error(error.message);
  return mediaRef(path);
}

export async function listMedia(): Promise<MediaFile[]> {
  const out: MediaFile[] = [];
  for (const folder of ['images', 'files']) {
    const { data, error } = await sb().storage.from(BUCKET).list(folder, { limit: 1000, sortBy: { column: 'created_at', order: 'desc' } });
    if (error) throw new Error(error.message);
    for (const f of data ?? []) {
      if (!f.id) continue; // sub-folder
      out.push({
        path: `${folder}/${f.name}`,
        name: f.name,
        size: Number((f.metadata as any)?.size ?? 0),
        type: String((f.metadata as any)?.mimetype ?? ''),
        created_at: f.created_at ?? '',
      });
    }
  }
  return out.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function removeMedia(paths: string[]) {
  const { error } = await sb().storage.from(BUCKET).remove(paths);
  if (error) throw new Error(error.message);
}

export async function downloadMedia(path: string): Promise<Blob> {
  const { data, error } = await sb().storage.from(BUCKET).download(path);
  if (error || !data) throw new Error(error?.message || `Téléchargement impossible : ${path}`);
  return data;
}
