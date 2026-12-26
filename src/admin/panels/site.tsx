// Site panels: settings, image & file library, version history, backup, account.
import { useEffect, useRef, useState } from 'preact/hooks';
import { normalize } from '../../lib/defaults';
import seed from '../../content/seed.json';
import * as api from '../api';
import { download, exportBackup, importBackup } from '../backup';
import { mediaPreviewUrl, MediaField, Thumb } from '../forms';
import { formatSize, uploadImage, uploadPdf, usedMedia } from '../media';
import { useEditor } from '../store';
import { Btn, Card, Icon, RichText, Select, TextInput, Toggle, formatDateTime, useApp } from '../../shared/admin-ui';

// ─── Settings ────────────────────────────────────────────────────────────────
export function SettingsPanel() {
  const { content, edit } = useEditor();
  const s = content.settings;
  const set = (k: keyof typeof s, v: any) => edit((c) => void ((c.settings as any)[k] = v));
  const keyOk = !s.formKey || /^[\w-]{20,64}$/.test(s.formKey);
  return (
    <div class="stack">
      <Card title="Moteurs de recherche et partage">
        <div class="form-grid">
          <TextInput label="Titre du site (onglet du navigateur, résultats Google)" full value={s.siteTitle} onChange={(v) => set('siteTitle', v)} />
        </div>
        <RichText label="Description (résultats de recherche, aperçu des liens partagés)" plain value={s.description} onChange={(v) => set('description', v)} rows={3} hint="Une ou deux phrases." />
        <Toggle
          label="Autoriser Google et les autres moteurs de recherche à référencer le site"
          checked={s.allowIndexing}
          onChange={(v) => set('allowIndexing', v)}
          hint="Désactivé : le site reste accessible à qui a le lien, mais n’apparaît pas dans les moteurs de recherche. À activer quand le site est prêt."
        />
        <MediaField label="Image d’aperçu quand le lien est partagé (facultatif)" kind="image" maxSide={1200} value={s.socialImage} onChange={(v) => set('socialImage', v)} hint="Sinon, aucune image n’est montrée : la photo de profil reste protégée. Format paysage conseillé (1200 × 630)." />
        <MediaField label="Icône de l’onglet (favicon, facultatif)" kind="image" maxSide={256} value={s.favicon} onChange={(v) => set('favicon', v)} hint="Image carrée. Sans icône, un rond avec les initiales est utilisé." />
      </Card>

      <Card title="Formulaire de contact">
        <p class="card-intro">
          Pour recevoir les messages du formulaire par e-mail, sans afficher votre adresse : créez une clé gratuite sur <b>web3forms.com</b> (il suffit de donner votre adresse e-mail, la clé arrive par e-mail), puis collez-la ici. Sans clé, le
          bouton « Écrire un e-mail » ouvre la messagerie du visiteur.
        </p>
        <div class="form-grid">
          <TextInput label="Clé d’accès Web3Forms" full value={s.formKey} onChange={(v) => set('formKey', v.trim())} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" hint={keyOk ? 'Cette clé est publique par nature : elle permet seulement d’envoyer des messages vers votre adresse.' : 'Cette clé ne semble pas valide (elle ressemble à 8-4-4-4-12 caractères).'} />
        </div>
      </Card>

      <Card title="Bas de page et langue">
        <RichText label="Texte du bas de page (facultatif)" value={s.footerText} onChange={(v) => set('footerText', v)} rows={2} />
        <Toggle label="Afficher la date de dernière mise à jour" checked={s.showUpdated} onChange={(v) => set('showUpdated', v)} />
        <div class="form-grid">
          <Select
            label="Langue de la page"
            value={s.lang}
            options={[
              { value: 'fr', label: 'Français' },
              { value: 'en', label: 'Anglais' },
            ]}
            onChange={(v) => set('lang', v)}
            hint="Indique la langue aux navigateurs et aux lecteurs d’écran. Les textes eux-mêmes se modifient dans chaque section et dans « Textes de l’interface »."
          />
        </div>
      </Card>
    </div>
  );
}

// ─── Images and files ────────────────────────────────────────────────────────
export function MediaPanel() {
  const { content, published } = useEditor();
  const { toast, confirm } = useApp();
  const [files, setFiles] = useState<api.MediaFile[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const imgInput = useRef<HTMLInputElement>(null);
  const pdfInput = useRef<HTMLInputElement>(null);
  const used = new Set([...usedMedia(content), ...usedMedia(published)]);

  const refresh = () =>
    api
      .listMedia()
      .then(setFiles)
      .catch((e) => setError(e.message));
  useEffect(() => {
    refresh();
  }, []);

  const onUpload = async (list: FileList | null, kind: 'image' | 'pdf') => {
    if (!list?.length) return;
    setBusy(true);
    try {
      for (const f of Array.from(list)) await (kind === 'image' ? uploadImage(f) : uploadPdf(f));
      toast(list.length > 1 ? `${list.length} fichiers envoyés.` : 'Fichier envoyé.');
      await refresh();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
      if (imgInput.current) imgInput.current.value = '';
      if (pdfInput.current) pdfInput.current.value = '';
    }
  };
  const remove = async (f: api.MediaFile) => {
    const inUse = used.has(f.path);
    const ok = await confirm({
      title: 'Supprimer définitivement ce fichier ?',
      message: inUse ? (
        <p>
          <b>Attention : ce fichier est utilisé sur le site</b> (dans le brouillon ou la version publiée). Il disparaîtra de la page. Cette suppression est définitive.
        </p>
      ) : (
        <p>« {f.name} » n’est utilisé nulle part. La suppression est définitive.</p>
      ),
      confirmLabel: 'Supprimer définitivement',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.removeMedia([f.path]);
      toast('Fichier supprimé.');
      refresh();
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const total = (files ?? []).reduce((n, f) => n + f.size, 0);
  const unused = (files ?? []).filter((f) => !used.has(f.path));

  return (
    <div class="stack">
      <Card
        title="Bibliothèque"
        intro="Toutes les images et tous les PDF envoyés. Pour placer une image sur la page, utilisez le champ image de la section concernée (bouton « Choisir dans la bibliothèque »)."
        actions={
          <>
            <input ref={imgInput} type="file" class="sr-only" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={(e) => onUpload((e.target as HTMLInputElement).files, 'image')} aria-label="Envoyer des images" />
            <input ref={pdfInput} type="file" class="sr-only" accept="application/pdf" multiple onChange={(e) => onUpload((e.target as HTMLInputElement).files, 'pdf')} aria-label="Envoyer des PDF" />
            <Btn icon="upload" onClick={() => imgInput.current?.click()} disabled={busy}>
              Images
            </Btn>
            <Btn icon="upload" onClick={() => pdfInput.current?.click()} disabled={busy}>
              PDF
            </Btn>
          </>
        }
      >
        {error && <p class="err">{error}</p>}
        {!files && !error && <p class="muted">Chargement…</p>}
        {files && (
          <p class="muted">
            {files.length} fichier{files.length > 1 ? 's' : ''} · {formatSize(total)} utilisés sur 1 Go (offre gratuite)
            {unused.length > 0 && ` · ${unused.length} non utilisé${unused.length > 1 ? 's' : ''}`}
          </p>
        )}
        {files && !files.length && <p class="muted">Aucun fichier pour l’instant.</p>}
        <ul class="lib">
          {files?.map((f) => (
            <li class="lib-item">
              <a href={mediaPreviewUrl(`media:${f.path}`)} target="_blank" rel="noopener" class="lib-thumb">
                {f.path.startsWith('images/') ? <Thumb url={mediaPreviewUrl(`media:${f.path}`)} lazy /> : <Icon name="file" size={30} />}
              </a>
              <div class="lib-info">
                <span class="lib-name" title={f.name}>
                  {f.name}
                </span>
                <small>
                  {formatSize(f.size)} · {used.has(f.path) ? <b class="ok">utilisé</b> : 'non utilisé'}
                </small>
              </div>
              <Btn small variant="quiet" icon="trash" label={`Supprimer ${f.name}`} onClick={() => remove(f)} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

// ─── History ─────────────────────────────────────────────────────────────────
const KIND: Record<api.HistoryItem['kind'], string> = {
  publish: 'Publication',
  import: 'Brouillon remplacé par une importation',
  restore: 'Brouillon remplacé par une restauration',
  reset: 'Brouillon remplacé',
};

export function HistoryPanel() {
  const { replaceDraft } = useEditor();
  const { toast, confirm } = useApp();
  const [items, setItems] = useState<api.HistoryItem[] | null>(null);
  const [error, setError] = useState('');
  const refresh = () =>
    api
      .listHistory()
      .then(setItems)
      .catch((e) => setError(e.message));
  useEffect(() => {
    refresh();
  }, []);

  const restore = async (h: api.HistoryItem) => {
    const ok = await confirm({
      title: 'Reprendre cette version ?',
      message: (
        <p>
          La version du {formatDateTime(h.created_at)} remplacera le brouillon. Le site publié ne change pas tant que vous ne cliquez pas sur <b>Publier</b>. Le brouillon actuel est gardé dans l’historique.
        </p>
      ),
      confirmLabel: 'Reprendre dans le brouillon',
    });
    if (!ok) return;
    try {
      const data = await api.getHistoryData(h.id);
      if (await replaceDraft(normalize(data), 'restore', `Brouillon avant la reprise de la version du ${formatDateTime(h.created_at)}`)) {
        toast('Version reprise dans le brouillon : vérifiez l’aperçu, puis publiez.');
        refresh();
      }
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };
  const save = async (h: api.HistoryItem) => {
    const data = await api.getHistoryData(h.id);
    download(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), `site-version-${h.created_at.slice(0, 10)}-${h.id}.json`);
  };

  return (
    <div class="stack">
      <Card title="Versions précédentes" intro="Chaque publication est gardée ici (les 60 dernières entrées). « Reprendre » place une ancienne version dans le brouillon, sans rien publier.">
        {error && <p class="err">{error}</p>}
        {!items && !error && <p class="muted">Chargement…</p>}
        {items && !items.length && <p class="muted">Aucune version pour l’instant : la première apparaîtra à la première publication.</p>}
        <ol class="hist">
          {items?.map((h) => (
            <li class="hist-item">
              <div>
                <strong>{formatDateTime(h.created_at)}</strong>
                <small>
                  {KIND[h.kind]}
                  {h.note ? ` — ${h.note}` : ''}
                </small>
              </div>
              <div class="hist-tools">
                <Btn small onClick={() => restore(h)}>
                  Reprendre
                </Btn>
                <Btn small variant="quiet" icon="download" label="Télécharger cette version (JSON)" onClick={() => save(h)} />
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

// ─── Backup ──────────────────────────────────────────────────────────────────
export function BackupPanel() {
  const { content, published, replaceDraft } = useEditor();
  const { toast, confirm } = useApp();
  const [progress, setProgress] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const doExport = async () => {
    try {
      setProgress('Préparation…');
      const blob = await exportBackup(content, published, setProgress);
      download(blob, `sauvegarde-site-${new Date().toISOString().slice(0, 10)}.zip`);
      toast(`Sauvegarde téléchargée (${formatSize(blob.size)}).`);
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setProgress('');
    }
  };
  const doImport = async (file?: File | null) => {
    if (!file) return;
    const ok = await confirm({
      title: 'Importer cette sauvegarde ?',
      message: (
        <p>
          Les images et PDF de la sauvegarde seront envoyés, puis son contenu remplacera le <b>brouillon</b>. Le site publié ne change pas avant que vous cliquiez sur <b>Publier</b>. Le brouillon actuel reste dans l’historique.
        </p>
      ),
      confirmLabel: 'Importer',
    });
    if (input.current) input.current.value = '';
    if (!ok) return;
    try {
      setProgress('Lecture…');
      const out = await importBackup(file, setProgress);
      if (!out.draft || typeof out.draft !== 'object') throw new Error('La sauvegarde ne contient pas de contenu.');
      if (await replaceDraft(normalize(out.draft), 'import', `Brouillon avant l’importation de « ${file.name} »`)) toast(`Sauvegarde importée (${out.files} fichier${out.files > 1 ? 's' : ''}). Vérifiez l’aperçu, puis publiez.`);
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setProgress('');
    }
  };
  const loadSeed = async () => {
    const ok = await confirm({
      title: 'Repartir du contenu initial ?',
      message: <p>Le brouillon sera remplacé par le contenu préparé à partir du CV (le brouillon actuel reste dans l’historique). Le site publié ne change pas avant « Publier ».</p>,
      confirmLabel: 'Remplacer le brouillon',
      danger: true,
    });
    if (ok && (await replaceDraft(normalize(seed), 'reset', 'Brouillon avant le retour au contenu initial'))) toast('Contenu initial chargé dans le brouillon.');
  };

  return (
    <div class="stack">
      <Card title="Télécharger une sauvegarde complète" intro="Un seul fichier .zip avec tous les textes, réglages, images et PDF. Conseillé avant de grosses modifications, et de temps en temps (l’offre gratuite de Supabase ne fait pas de sauvegarde automatique).">
        <Btn variant="primary" icon="download" onClick={doExport} disabled={!!progress}>
          Télécharger la sauvegarde
        </Btn>
      </Card>
      <Card title="Importer une sauvegarde" intro="Pour revenir à une sauvegarde, ou pour installer le site sur un nouveau compte (voir le guide de migration).">
        <input ref={input} type="file" class="sr-only" accept=".zip,.json,application/zip,application/json" onChange={(e) => doImport((e.target as HTMLInputElement).files?.[0])} aria-label="Choisir une sauvegarde" />
        <Btn icon="upload" onClick={() => input.current?.click()} disabled={!!progress}>
          Choisir un fichier de sauvegarde…
        </Btn>
      </Card>
      {progress && (
        <p class="progress" role="status">
          {progress}
        </p>
      )}
      <Card title="Contenu initial" intro="Le contenu de départ, préparé à partir du CV.">
        <Btn variant="quiet" onClick={loadSeed} disabled={!!progress}>
          Remplacer le brouillon par le contenu initial
        </Btn>
      </Card>
    </div>
  );
}

// ─── Account ─────────────────────────────────────────────────────────────────
export function AccountPanel() {
  const { email, signOut } = useEditor();
  const { toast } = useApp();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const problem = next && next.length < 10 ? 'Au moins 10 caractères.' : again && next !== again ? 'Les deux mots de passe ne sont pas identiques.' : '';

  const submit = async (e: Event) => {
    e.preventDefault();
    if (problem || !cur || !next) return;
    setBusy(true);
    try {
      await api.changePassword(email, cur, next);
      setCur('');
      setNext('');
      setAgain('');
      toast('Mot de passe modifié.');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="stack">
      <Card title="Connexion">
        <p>
          Connectée avec <b>{email}</b>.
        </p>
        <Btn icon="logout" onClick={signOut}>
          Se déconnecter
        </Btn>
      </Card>
      <Card title="Changer le mot de passe">
        <form class="form-grid" onSubmit={submit}>
          <TextInput label="Mot de passe actuel" type="password" value={cur} onChange={setCur} autoComplete="current-password" required />
          <TextInput label="Nouveau mot de passe" type="password" value={next} onChange={setNext} autoComplete="new-password" hint="Au moins 10 caractères. Une phrase facile à retenir est idéale." required />
          <TextInput label="Nouveau mot de passe (à nouveau)" type="password" value={again} onChange={setAgain} autoComplete="new-password" required />
          {problem && <p class="err f-full">{problem}</p>}
          <div class="f-full">
            <Btn type="submit" variant="primary" disabled={busy || !!problem || !cur || !next || next !== again}>
              Changer le mot de passe
            </Btn>
          </div>
        </form>
      </Card>
    </div>
  );
}
