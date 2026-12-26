// Shared state of the editor, available to every panel through useEditor().
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Content } from '../lib/types';

export type SaveStatus = 'saved' | 'pending' | 'saving' | 'error' | 'conflict';

export interface EditorState {
  content: Content;
  /** Change the draft: the function receives a copy it may modify. Autosaved, undoable. */
  edit: (fn: (draft: Content) => void) => void;
  published: Content | null;
  publishedAt: string | null;
  draftSavedAt: string | null;
  hasUnpublished: boolean;
  save: { status: SaveStatus; error?: string };
  flush: () => Promise<boolean>;
  /** Replace the whole draft (import, restore, reset): saved at once and kept in the history. */
  replaceDraft: (content: Content, kind: 'import' | 'restore' | 'reset', note: string) => Promise<boolean>;
  publishNow: () => Promise<void>;
  discardChanges: () => Promise<void>;
  view: string;
  go: (view: string) => void;
  email: string;
  signOut: () => void;
}

export const EditorCtx = createContext<EditorState>(null as any);
export const useEditor = () => useContext(EditorCtx);
