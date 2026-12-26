// The content baked into the build: src/content/snapshot.json (written by scripts/fetch-content.mjs),
// or the initial content when no snapshot exists yet.
import seed from '../content/seed.json';

export interface Snapshot {
  source: 'supabase' | 'seed';
  revision: number;
  updatedAt: string | null;
  data: unknown;
}

const found = import.meta.glob<Snapshot>('../content/snapshot.json', { eager: true, import: 'default' });

export function loadSnapshot(): Snapshot {
  const snap = Object.values(found)[0];
  return snap && snap.data ? snap : { source: 'seed', revision: 0, updatedAt: null, data: seed };
}

export const SEED = seed;
