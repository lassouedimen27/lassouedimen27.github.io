// Generic editors driven by schema.ts: a form for one object, a list of items (add, reorder, hide,
// duplicate, delete), and the image / PDF field (upload, replace, choose from the library, remove).
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { mediaUrl } from '../lib/render';
import { drawPhoto, veiledSize } from '../lib/veil';
import { config, listMedia, type MediaFile } from './api';
import { formatSize, uploadImage, uploadPdf } from './media';
import { ICON_OPTIONS, ITEM_SCHEMAS, type FieldDef, type ListDef } from './schema';
import { ListEditor as SharedList } from '../shared/admin-list';
import { Btn, Checks, Field, Icon, RichText, Select, Tags, TextInput, Toggle, useApp } from '../shared/admin-ui';

export const mediaPreviewUrl = (v: string) => mediaUrl(v, { mediaBase: config.mediaBase, assetBase: config.base });

/** Thumbnail of a picture. A protected photo is stored as a mosaic (lib/veil.ts): its tiles are put back in order. */
export function Thumb({ url, lazy }: { url: string; lazy?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const veiled = !!veiledSize(url);
  useEffect(() => {
    if (veiled && ref.current) drawPhoto(ref.current, url).catch(() => {});
  }, [url]);
  return veiled ? <canvas ref={ref} aria-hidden="true" /> : <img src={url} alt="" loading={lazy ? 'lazy' : undefined} />;
}

// ─── Image / PDF ─────────────────────────────────────────────────────────────
export function MediaField({ label, value, onChange, kind, maxSide, hint, veil }: { label: string; value: string; onChange: (v: string) => void; kind: 'image' | 'pdf'; maxSide?: number; hint?: string; veil?: boolean }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const { toast } = useApp();
  const url = mediaPreviewUrl(value);

  const onFile = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      const ref = kind === 'image' ? await uploadImage(file, maxSide, veil) : await uploadPdf(file);
      onChange(ref);
      toast(kind === 'image' ? 'Image envoyée.' : 'PDF envoyé.');
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <Field label={label} id={id} full hint={hint ?? (kind === 'image' ? 'JPG, PNG ou WebP. L’image est réduite et optimisée automatiquement.' : 'Fichier PDF, 10 Mo au maximum.')}>
      <div
        class={`media${busy ? ' is-busy' : ''}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          onFile(e.dataTransfer?.files?.[0]);
        }}
      >
        <div class="media-preview">
          {url ? (
            kind === 'image' ? (
              <Thumb url={url} />
            ) : (
              <a href={url} target="_blank" rel="noopener" class="media-pdf">
                <Icon name="file" size={28} />
                <span>{decodeURIComponent(url.split('/').pop() ?? 'PDF')}</span>
              </a>
            )
          ) : (
            <span class="media-empty">
              <Icon name={kind === 'image' ? 'image' : 'file'} size={26} />
              {kind === 'image' ? 'Aucune image' : 'Aucun fichier'}
            </span>
          )}
        </div>
        <div class="media-actions">
          <input id={id} ref={input} type="file" class="sr-only" accept={kind === 'image' ? 'image/jpeg,image/png,image/webp,image/gif' : 'application/pdf'} onChange={(e) => onFile((e.target as HTMLInputElement).files?.[0])} />
          <Btn icon="upload" variant="primary" small onClick={() => input.current?.click()} disabled={busy}>
            {busy ? 'Envoi…' : value ? 'Remplacer' : kind === 'image' ? 'Envoyer une image' : 'Envoyer un PDF'}
          </Btn>
          <Btn icon="image" small onClick={() => setPicking(true)} disabled={busy}>
            Choisir dans la bibliothèque
          </Btn>
          {value && (
            <Btn icon="trash" small variant="quiet" onClick={() => onChange('')}>
              Retirer
            </Btn>
          )}
          <span class="media-drop">ou glissez un fichier ici</span>
        </div>
      </div>
      {picking && (
        <MediaPicker
          kind={kind}
          onClose={() => setPicking(false)}
          onPick={(path) => {
            onChange(`media:${path}`);
            setPicking(false);
          }}
        />
      )}
    </Field>
  );
}

function MediaPicker({ kind, onPick, onClose }: { kind: 'image' | 'pdf'; onPick: (path: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [files, setFiles] = useState<MediaFile[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    ref.current?.showModal();
    listMedia()
      .then((all) => setFiles(all.filter((f) => (kind === 'image' ? f.path.startsWith('images/') : f.path.startsWith('files/')))))
      .catch((e) => setError(e.message));
  }, []);
  return (
    <dialog ref={ref} class="dlg dlg-wide" onCancel={onClose} aria-label="Bibliothèque">
      <h2>{kind === 'image' ? 'Choisir une image' : 'Choisir un PDF'}</h2>
      {error && <p class="err">{error}</p>}
      {!files && !error && <p class="muted">Chargement…</p>}
      {files && !files.length && <p class="muted">La bibliothèque est vide : envoyez d’abord un fichier.</p>}
      <div class="picker">
        {files?.map((f) => (
          <button type="button" class="pick" onClick={() => onPick(f.path)} title={f.name}>
            {kind === 'image' ? <Thumb url={mediaPreviewUrl(`media:${f.path}`)} lazy /> : <Icon name="file" size={30} />}
            <span>{f.name}</span>
            <small>{formatSize(f.size)}</small>
          </button>
        ))}
      </div>
      <div class="dlg-actions">
        <Btn onClick={onClose}>Fermer</Btn>
      </div>
    </dialog>
  );
}

// ─── One object, field by field ──────────────────────────────────────────────
export function FieldEditor({ def, value, onChange, categories }: { def: FieldDef; value: any; onChange: (v: any) => void; categories?: string[] }) {
  const listId = useId();
  switch (def.kind) {
    case 'md':
      return <RichText label={def.label} value={value ?? ''} onChange={onChange} hint={def.hint} />;
    case 'toggle':
      return <Toggle label={def.label} checked={!!value} onChange={onChange} hint={def.hint} />;
    case 'select':
      return <Select label={def.label} value={value} options={def.options!} onChange={onChange} hint={def.hint} full={def.full} />;
    case 'icon':
      return <Select label={def.label} value={value} options={ICON_OPTIONS} onChange={onChange} />;
    case 'tags':
      return <Tags label={def.label} value={value ?? []} onChange={onChange} hint={def.hint} />;
    case 'formats':
      return <Checks label={def.label} options={['Cours', 'TD', 'TP']} value={value ?? []} onChange={onChange} />;
    case 'image':
    case 'pdf':
      return <MediaField label={def.label} value={value ?? ''} onChange={onChange} kind={def.kind} hint={def.hint} />;
    case 'category':
      return (
        <>
          <TextInput label={def.label} value={value ?? ''} onChange={onChange} hint={def.hint} list={listId} full={def.full} />
          <datalist id={listId}>
            {(categories ?? []).map((c) => (
              <option value={c} />
            ))}
          </datalist>
        </>
      );
    default:
      return (
        <TextInput
          label={def.label}
          value={value ?? ''}
          onChange={onChange}
          hint={def.hint}
          placeholder={def.placeholder}
          full={def.full}
          type={def.kind === 'email' ? 'email' : def.kind === 'url' ? 'url' : 'text'}
        />
      );
  }
}

export function ObjectForm({ fields, value, onChange, categories }: { fields: FieldDef[]; value: any; onChange: (v: any) => void; categories?: string[] }) {
  return (
    <div class="form-grid">
      {fields.map((def) => (
        <FieldEditor def={def} value={value[def.key]} categories={categories} onChange={(v) => onChange({ ...value, [def.key]: v })} />
      ))}
    </div>
  );
}

// ─── A list of items ─────────────────────────────────────────────────────────
export function ListEditor({ def, items, onChange, categories }: { def: ListDef; items: any[]; onChange: (items: any[]) => void; categories?: string[] }) {
  const schema = ITEM_SCHEMAS[def.itemType];
  const copy = (item: any) => {
    const out = schema.make(JSON.parse(JSON.stringify({ ...item, _id: undefined })));
    for (const n of schema.nested ?? []) out[n.key] = out[n.key].map((x: any) => ITEM_SCHEMAS[n.itemType].make({ ...x, _id: undefined }));
    return out;
  };
  return (
    <SharedList title={def.title} add={def.add} schema={{ ...schema, copy }} items={items} onChange={onChange}>
      {(item, change) => (
        <>
          <ObjectForm fields={schema.fields} value={item} categories={categories} onChange={change} />
          {schema.nested?.map((n) => (
            <div class="nested">
              <ListEditor def={n} items={item[n.key]} onChange={(sub) => change({ ...item, [n.key]: sub })} />
            </div>
          ))}
        </>
      )}
    </SharedList>
  );
}
