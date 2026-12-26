// The editor: loads the draft, keeps it in memory, autosaves it, and offers undo, preview and publish.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { normalize } from '../lib/defaults';
import type { Content } from '../lib/types';
import seed from '../content/seed.json';
import * as api from './api';
import { EditorCtx, type EditorState, type SaveStatus } from './store';
import { Preview } from './Preview';
import { Btn, Icon, formatDateTime, useApp } from '../shared/admin-ui';
import { HomePanel, HelpPanel } from './panels/home';
import { ProfilePanel, SectionsPanel, SectionPanel } from './panels/content';
import { ThemePanel, LabelsPanel } from './panels/design';
import { SettingsPanel, MediaPanel, HistoryPanel, BackupPanel, AccountPanel } from './panels/site';
import { SECTION_TYPES } from '../lib/defaults';

const NAV: { group: string; items: { view: string; label: string; icon: string }[] }[] = [
  {
    group: 'Contenu',
    items: [
      { view: 'accueil', label: 'Accueil', icon: 'home' },
      { view: 'profil', label: 'Profil et en-tête', icon: 'user' },
      { view: 'sections', label: 'Sections de la page', icon: 'list' },
    ],
  },
  {
    group: 'Apparence',
    items: [
      { view: 'apparence', label: 'Couleurs et polices', icon: 'palette' },
      { view: 'textes', label: 'Textes de l’interface', icon: 'type' },
    ],
  },
  {
    group: 'Site',
    items: [
      { view: 'reglages', label: 'Réglages du site', icon: 'settings' },
      { view: 'medias', label: 'Images et fichiers', icon: 'image' },
      { view: 'historique', label: 'Historique', icon: 'history' },
      { view: 'sauvegarde', label: 'Sauvegarde', icon: 'archive' },
    ],
  },
  {
    group: 'Compte',
    items: [
      { view: 'compte', label: 'Mon compte', icon: 'user' },
      { view: 'aide', label: 'Aide', icon: 'help' },
    ],
  },
];

const readView = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')) || 'accueil';
const json = (c: unknown) => JSON.stringify(c);

export function Editor({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const { toast, confirm, prompt } = useApp();
  const [loaded, setLoaded] = useState<'loading' | 'ready' | string>('loading');
  const [content, setContent] = useState<Content>(() => normalize(seed));
  const [published, setPublished] = useState<{ content: Content | null; at: string | null }>({ content: null, at: null });
  const [save, setSave] = useState<{ status: SaveStatus; error?: string }>({ status: 'saved' });
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [view, setView] = useState(readView);
  const [showPreview, setShowPreview] = useState(() => innerWidth >= 1200);
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const contentRef = useRef(content);
  const revision = useRef(0);
  const dirty = useRef(false);
  const conflict = useRef(false); // autosave pauses until the conflict is resolved
  const chain = useRef<Promise<boolean>>(Promise.resolve(true));
  const replacing = useRef<{ kind: 'import' | 'restore' | 'reset'; note: string } | null>(null); // kept until that save succeeds
  const timer = useRef<number>();
  const undoStack = useRef<{ past: Content[]; future: Content[]; last: number }>({ past: [], future: [], last: 0 });
  const [, bump] = useState(0);

  // ── Load ──
  async function load() {
    setLoaded('loading');
    try {
      const { draft, published: pub } = await api.loadRows();
      revision.current = draft.revision;
      const pubContent = pub.data && Object.keys(pub.data).length ? normalize(pub.data) : null;
      setPublished({ content: pubContent, at: pubContent ? pub.updated_at : null });
      let start: Content;
      if (draft.data && Object.keys(draft.data).length) {
        start = normalize(draft.data);
        setSavedAt(draft.updated_at);
      } else {
        // First connection: start from the published version, or from the content prepared from the CV.
        start = pubContent ?? normalize(seed);
        contentRef.current = start;
        dirty.current = true;
      }
      contentRef.current = start;
      setContent(start);
      undoStack.current = { past: [], future: [], last: 0 };
      setSave({ status: 'saved' });
      setLoaded('ready');
      if (dirty.current) await flush();
    } catch (e: any) {
      setLoaded(e.message || 'Erreur de chargement');
    }
  }
  useEffect(() => {
    load();
  }, []);

  // ── Save ──
  function flush(): Promise<boolean> {
    clearTimeout(timer.current);
    chain.current = chain.current.then(async () => {
      if (!dirty.current) return true;
      const snapshot = contentRef.current;
      const rep = replacing.current;
      dirty.current = false;
      setSave({ status: 'saving' });
      try {
        const r = await api.saveDraft(snapshot, revision.current, rep?.kind, rep?.note);
        if (replacing.current === rep) replacing.current = null;
        revision.current = r.revision;
        setSavedAt(r.updated_at);
        setSave({ status: dirty.current ? 'pending' : 'saved' });
        if (dirty.current) schedule();
        return true;
      } catch (e: any) {
        dirty.current = true;
        if (e instanceof api.ConflictError) {
          conflict.current = true;
          setSave({ status: 'conflict' });
        } else {
          setSave({ status: 'error', error: e.message });
          timer.current = window.setTimeout(() => flush(), 8000);
        }
        return false;
      }
    });
    return chain.current;
  }
  function schedule() {
    setSave((s) => (s.status === 'conflict' ? s : { status: 'pending' }));
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (!conflict.current) flush();
    }, 900);
  }

  function setDraft(next: Content, undoable = true) {
    const u = undoStack.current;
    if (undoable) {
      const now = Date.now();
      if (now - u.last > 800) {
        u.past.push(contentRef.current);
        if (u.past.length > 100) u.past.shift();
      }
      u.last = now;
      u.future = [];
    }
    contentRef.current = next;
    dirty.current = true;
    setContent(next);
    schedule();
  }

  const edit = (fn: (d: Content) => void) => {
    const next = structuredClone(contentRef.current);
    fn(next);
    setDraft(next);
  };

  const undo = () => {
    const u = undoStack.current;
    const prev = u.past.pop();
    if (!prev) return;
    u.future.push(contentRef.current);
    u.last = 0;
    setDraft(prev, false);
    bump((n) => n + 1);
  };
  const redo = () => {
    const u = undoStack.current;
    const next = u.future.pop();
    if (!next) return;
    u.past.push(contentRef.current);
    u.last = 0;
    setDraft(next, false);
    bump((n) => n + 1);
  };

  async function replaceDraft(next: Content, kind: 'import' | 'restore' | 'reset', note: string) {
    undoStack.current.past.push(contentRef.current);
    contentRef.current = next;
    setContent(next);
    dirty.current = true;
    replacing.current = { kind, note };
    return flush();
  }

  async function resolveConflict(keepMine: boolean) {
    conflict.current = false;
    if (!keepMine) {
      dirty.current = false;
      replacing.current = null;
      return load();
    }
    const { draft } = await api.loadRows();
    revision.current = draft.revision;
    dirty.current = true;
    setSave({ status: 'pending' });
    flush();
  }

  // ── Publish / discard ──
  const hasUnpublished = useMemo(() => !published.content || json(content) !== json(published.content), [content, published]);

  async function publishNow() {
    const note = await prompt({
      title: 'Publier les modifications',
      message: <p>La nouvelle version sera visible par tous les visiteurs dans quelques secondes. Vous pourrez revenir en arrière depuis l’historique.</p>,
      label: 'Note pour l’historique (facultatif)',
      confirmLabel: 'Publier',
    });
    if (note === null) return;
    setBusy(true);
    try {
      if (!(await flush())) throw new Error('Le brouillon n’a pas pu être enregistré : réessayez dans un instant.');
      const r = await api.publish(revision.current, note.trim());
      setPublished({ content: contentRef.current, at: r.updated_at });
      toast('Publié ! Le site est à jour.');
    } catch (e: any) {
      toast(e instanceof api.ConflictError ? 'Le brouillon a été modifié ailleurs : rechargez la page avant de publier.' : e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function discardChanges() {
    if (!published.content) return;
    const ok = await confirm({
      title: 'Annuler toutes les modifications non publiées ?',
      message: <p>Le brouillon redeviendra identique au site publié. Une copie du brouillon actuel est gardée dans l’historique.</p>,
      confirmLabel: 'Revenir à la version publiée',
      danger: true,
    });
    if (!ok) return;
    if (await replaceDraft(published.content, 'reset', 'Brouillon avant « Annuler les modifications »')) toast('Le brouillon est revenu à la version publiée.');
  }

  // ── Navigation, keyboard, leaving the page ──
  useEffect(() => {
    const onHash = () => {
      setView(readView());
      setMenuOpen(false);
      document.querySelector('.adm-panel')?.scrollTo(0, 0);
    };
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable]');
      if (!(e.ctrlKey || e.metaKey) || typing) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
        e.preventDefault();
        redo();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty.current && !conflict.current) {
        flush();
        e.preventDefault();
        e.returnValue = '';
      }
    };
    addEventListener('hashchange', onHash);
    addEventListener('keydown', onKey);
    addEventListener('beforeunload', onLeave);
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('keydown', onKey);
      removeEventListener('beforeunload', onLeave);
    };
  }, []);

  const go = (v: string) => {
    location.hash = `/${v}`;
  };

  const state: EditorState = {
    content,
    edit,
    published: published.content,
    publishedAt: published.at,
    draftSavedAt: savedAt,
    hasUnpublished,
    save,
    flush: () => flush(),
    replaceDraft,
    publishNow,
    discardChanges,
    view,
    go,
    email,
    signOut: async () => {
      if (!(await flush())) {
        const ok = await confirm({
          title: 'Se déconnecter sans enregistrer ?',
          message: <p>Vos dernières modifications n’ont pas pu être enregistrées. Elles seront perdues si vous vous déconnectez maintenant.</p>,
          confirmLabel: 'Se déconnecter quand même',
          danger: true,
        });
        if (!ok) return;
        dirty.current = false;
      }
      onSignOut();
    },
  };

  if (loaded !== 'ready') {
    return (
      <div class="center-screen">
        {loaded === 'loading' ? (
          <p class="muted">Chargement du site…</p>
        ) : (
          <div class="card narrow">
            <h1>Le contenu n’a pas pu être chargé</h1>
            <p class="err">{loaded}</p>
            <p class="muted">Vérifiez la connexion Internet. Si le message parle d’un projet en pause, ouvrez supabase.com, choisissez le projet et cliquez sur « Restore ».</p>
            <Btn variant="primary" onClick={load}>
              Réessayer
            </Btn>
          </div>
        )}
      </div>
    );
  }

  // Which panel?
  const [base, arg] = view.split('/');
  const sectionIndex = base === 'section' ? Number(arg) : -1;
  const section = content.sections[sectionIndex];
  let panel;
  let title = '';
  switch (base) {
    case 'profil':
      panel = <ProfilePanel />;
      title = 'Profil et en-tête';
      break;
    case 'sections':
      panel = <SectionsPanel />;
      title = 'Sections de la page';
      break;
    case 'section':
      panel = section ? <SectionPanel key={sectionIndex} index={sectionIndex} /> : <SectionsPanel />;
      title = section ? section.title || SECTION_TYPES[section.type].label : 'Sections de la page';
      break;
    case 'apparence':
      panel = <ThemePanel />;
      title = 'Couleurs et polices';
      break;
    case 'textes':
      panel = <LabelsPanel />;
      title = 'Textes de l’interface';
      break;
    case 'reglages':
      panel = <SettingsPanel />;
      title = 'Réglages du site';
      break;
    case 'medias':
      panel = <MediaPanel />;
      title = 'Images et fichiers';
      break;
    case 'historique':
      panel = <HistoryPanel />;
      title = 'Historique';
      break;
    case 'sauvegarde':
      panel = <BackupPanel />;
      title = 'Sauvegarde';
      break;
    case 'compte':
      panel = <AccountPanel />;
      title = 'Mon compte';
      break;
    case 'aide':
      panel = <HelpPanel />;
      title = 'Aide';
      break;
    default:
      panel = <HomePanel />;
      title = 'Accueil';
  }

  const saveLabel: Record<SaveStatus, string> = {
    saved: 'Brouillon enregistré',
    pending: 'Modifications en cours…',
    saving: 'Enregistrement…',
    error: 'Enregistrement impossible — nouvel essai automatique',
    conflict: 'Conflit',
  };
  const siteUrl = new URL(api.config.base, location.origin).href;

  return (
    <EditorCtx.Provider value={state}>
      <div class={`adm${showPreview ? ' with-preview' : ''}${menuOpen ? ' menu-open' : ''}`}>
        <aside class="adm-side" aria-label="Navigation du tableau de bord">
          <div class="adm-brand">
            <span class="adm-mark" aria-hidden="true">
              {content.profile.name
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0])
                .join('')}
            </span>
            <span>
              <strong>Tableau de bord</strong>
              <small>{content.profile.name}</small>
            </span>
            <Btn small variant="quiet" icon="close" label="Fermer le menu" class="adm-menu-close" onClick={() => setMenuOpen(false)} />
          </div>
          <nav>
            {NAV.map((g) => (
              <div class="nav-group">
                <p class="nav-title">{g.group}</p>
                {g.items.map((it) => (
                  <>
                    <a href={`#/${it.view}`} class="nav-link" aria-current={base === it.view || (it.view === 'sections' && base === 'section') ? 'page' : undefined}>
                      <Icon name={it.icon} />
                      {it.label}
                    </a>
                    {it.view === 'sections' && (
                      <div class="nav-sub">
                        {content.sections.map((s, i) => (
                          <a href={`#/section/${i}`} class={`nav-sublink${s.visible ? '' : ' is-off'}`} aria-current={sectionIndex === i ? 'page' : undefined}>
                            {s.title || SECTION_TYPES[s.type].label}
                            {!s.visible && <span class="sr-only"> (masquée)</span>}
                          </a>
                        ))}
                      </div>
                    )}
                  </>
                ))}
              </div>
            ))}
          </nav>
          <div class="adm-side-foot">
            <a class="nav-link" href={siteUrl} target="_blank" rel="noopener">
              <Icon name="external" />
              Voir le site publié
            </a>
            <button type="button" class="nav-link" onClick={state.signOut}>
              <Icon name="logout" />
              Se déconnecter
            </button>
          </div>
        </aside>
        <div class="adm-scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />

        <div class="adm-main">
          <header class="adm-top">
            <Btn variant="quiet" icon="menu" label="Menu" class="adm-menu-btn" onClick={() => setMenuOpen(true)} />
            <h1 class="adm-title">{title}</h1>
            <p class={`save save-${save.status}`} role="status" title={savedAt ? `Dernier enregistrement : ${formatDateTime(savedAt)}` : undefined}>
              <span class="save-dot" aria-hidden="true" />
              {saveLabel[save.status]}
            </p>
            <div class="adm-actions">
              <Btn variant="quiet" icon="undo" label="Annuler la dernière modification (Ctrl+Z)" onClick={undo} disabled={!undoStack.current.past.length} />
              <Btn variant="quiet" icon="redo" label="Rétablir (Ctrl+Y)" onClick={redo} disabled={!undoStack.current.future.length} />
              <Btn icon="eye" pressed={showPreview} onClick={() => setShowPreview(!showPreview)} class="hide-sm">
                Aperçu
              </Btn>
              <Btn icon="eye" label="Aperçu" pressed={showPreview} onClick={() => setShowPreview(!showPreview)} class="show-sm" />
              <Btn variant="primary" icon="send" onClick={publishNow} disabled={busy || !hasUnpublished || save.status === 'conflict'} title={hasUnpublished ? 'Mettre en ligne le brouillon' : 'Rien à publier : le site est à jour'}>
                Publier
              </Btn>
            </div>
          </header>

          {save.status === 'conflict' && (
            <div class="banner banner-warn" role="alert">
              <Icon name="alert" />
              <p>
                Le brouillon a été modifié ailleurs (dans un autre onglet ou sur un autre appareil). Vos dernières modifications ici ne sont pas enregistrées.
              </p>
              <Btn small onClick={() => resolveConflict(false)}>
                Recharger le brouillon enregistré
              </Btn>
              <Btn small variant="primary" onClick={() => resolveConflict(true)}>
                Garder ma version
              </Btn>
            </div>
          )}
          {save.status === 'error' && (
            <div class="banner banner-warn" role="alert">
              <Icon name="alert" />
              <p>{save.error}. Vos modifications sont gardées dans cette page et seront enregistrées dès que possible.</p>
              <Btn small onClick={() => flush()}>
                Réessayer maintenant
              </Btn>
            </div>
          )}
          {hasUnpublished && save.status !== 'conflict' && (
            <div class="banner banner-info">
              <Icon name="eye" />
              <p>
                {published.content
                  ? 'Vous avez des modifications non publiées : les visiteurs voient encore la version précédente.'
                  : 'Le site n’a encore jamais été publié depuis le tableau de bord : les visiteurs voient le contenu initial.'}
              </p>
              {published.content && (
                <Btn small variant="quiet" onClick={discardChanges}>
                  Annuler les modifications
                </Btn>
              )}
            </div>
          )}

          <div class="adm-body">
            <main class="adm-panel" id="panel">
              {panel}
            </main>
            {showPreview && (
              <section class="adm-preview" aria-label="Aperçu">
                <Preview content={content} section={section?.id} onClose={() => setShowPreview(false)} />
              </section>
            )}
          </div>
        </div>
      </div>
    </EditorCtx.Provider>
  );
}

