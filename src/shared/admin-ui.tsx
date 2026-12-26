// Small building blocks of the dashboard: icons, fields, toggles, dialogs, notifications.
import { createContext, type ComponentChildren } from 'preact';
import { useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';

// ─── Icons ───────────────────────────────────────────────────────────────────
const PATHS: Record<string, string> = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  palette: 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.6 0-.5-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4-4-7.6-9-7.6zM7.5 12.5h.01M9.5 8h.01M14.5 8h.01',
  type: 'M4 7V5h16v2M9 19h6M12 5v14',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 3',
  archive: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M3 3l18 18M10.6 10.6a3 3 0 0 0 4.2 4.2M9.9 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6',
  trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-13M9 7V4h6v3',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  up: 'M12 19V5M5 12l7-7 7 7',
  down: 'M12 5v14M19 12l-7 7-7-7',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  plus: 'M12 5v14M5 12h14',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  check: 'M5 12l5 5L20 7',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  chevron: 'M9 6l6 6-6 6',
  chevronDown: 'M6 9l6 6 6-6',
  monitor: 'M3 4h18v12H3zM8 20h8M12 16v4',
  tablet: 'M6 3h12v18H6zM11 18h2',
  phone: 'M8 3h8v18H8zM11 18h2',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6L6 18',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5',
  link: 'M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  menuOff: 'M4 6h10M4 12h16M4 18h7',
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name] ?? ''} />
    </svg>
  );
}

// ─── Buttons ─────────────────────────────────────────────────────────────────
type BtnProps = {
  children?: ComponentChildren;
  onClick?: (e: MouseEvent) => void;
  variant?: 'primary' | 'ghost' | 'danger' | 'quiet';
  icon?: string;
  title?: string;
  disabled?: boolean;
  small?: boolean;
  type?: 'button' | 'submit';
  label?: string; // accessible name for icon-only buttons
  pressed?: boolean;
  class?: string;
};
export function Btn({ children, onClick, variant = 'ghost', icon, title, disabled, small, type = 'button', label, pressed, class: cls }: BtnProps) {
  return (
    <button
      type={type}
      class={`b b-${variant}${small ? ' b-small' : ''}${children ? '' : ' b-icon'}${cls ? ' ' + cls : ''}`}
      onClick={onClick as any}
      title={title ?? label}
      aria-label={children ? undefined : label ?? title}
      aria-pressed={pressed === undefined ? undefined : pressed}
      disabled={disabled}
    >
      {icon && <Icon name={icon} size={small ? 16 : 18} />}
      {children && <span>{children}</span>}
    </button>
  );
}

// ─── Fields ──────────────────────────────────────────────────────────────────
export function Field({ label, hint, children, full, id }: { label: string; hint?: ComponentChildren; children: ComponentChildren; full?: boolean; id: string }) {
  return (
    <div class={`f${full ? ' f-full' : ''}`}>
      <label class="f-label" for={id}>
        {label}
      </label>
      {children}
      {hint && (
        <p class="f-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextInput(props: { label: string; value: string; onChange: (v: string) => void; hint?: ComponentChildren; placeholder?: string; type?: string; full?: boolean; list?: string; autoComplete?: string; required?: boolean }) {
  const id = useId();
  return (
    <Field label={props.label} hint={props.hint} full={props.full} id={id}>
      <input
        id={id}
        class="in"
        type={props.type ?? 'text'}
        value={props.value}
        placeholder={props.placeholder}
        list={props.list}
        autoComplete={props.autoComplete ?? 'off'}
        required={props.required}
        aria-describedby={props.hint ? `${id}-hint` : undefined}
        onInput={(e) => props.onChange((e.target as HTMLInputElement).value)}
      />
    </Field>
  );
}

/** Multi-line text with the small formatting toolbar (bold, italic, link, list). */
export function RichText(props: { label: string; value: string; onChange: (v: string) => void; hint?: ComponentChildren; rows?: number; full?: boolean; plain?: boolean }) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const { prompt } = useApp();

  // Selects the formatted text as soon as the new value is displayed.
  const select = useRef<[number, number] | null>(null);
  useLayoutEffect(() => {
    if (!select.current || !ref.current) return;
    ref.current.focus();
    ref.current.setSelectionRange(...select.current);
    select.current = null;
  }, [props.value]);

  const wrap = async (kind: 'bold' | 'italic' | 'link' | 'list') => {
    const ta = ref.current!;
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const sel = value.slice(s, e);
    let out = sel;
    if (kind === 'bold') out = `**${sel || 'texte en gras'}**`;
    if (kind === 'italic') out = `*${sel || 'texte en italique'}*`;
    if (kind === 'list') out = (sel || 'premier point\ndeuxième point').split('\n').map((l) => (l.startsWith('- ') ? l : `- ${l}`)).join('\n');
    if (kind === 'link') {
      const url = await prompt({ title: 'Ajouter un lien', label: 'Adresse du lien (https://…)', value: 'https://' });
      if (!url) return;
      out = `[${sel || 'texte du lien'}](${url.trim()})`;
    }
    const before = value.slice(0, s);
    const needsBreak = kind === 'list' && before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '';
    const next = before + needsBreak + out + value.slice(e);
    select.current = [s + needsBreak.length, s + needsBreak.length + out.length];
    props.onChange(next);
  };

  return (
    <Field
      label={props.label}
      full={props.full ?? true}
      id={id}
      hint={
        <>
          {props.hint}
          {props.hint && ' '}
          {!props.plain && <span class="muted">Une ligne vide = nouveau paragraphe.</span>}
        </>
      }
    >
      {!props.plain && (
        <div class="rt-tools" role="toolbar" aria-label={`Mise en forme : ${props.label}`}>
          <button type="button" class="rt-b" onClick={() => wrap('bold')} title="Gras (sélectionnez un mot d'abord)">
            <b>G</b>
          </button>
          <button type="button" class="rt-b" onClick={() => wrap('italic')} title="Italique">
            <i>I</i>
          </button>
          <button type="button" class="rt-b" onClick={() => wrap('link')} title="Lien">
            <Icon name="link" size={15} />
          </button>
          <button type="button" class="rt-b" onClick={() => wrap('list')} title="Liste à puces">
            <Icon name="list" size={15} />
          </button>
        </div>
      )}
      <textarea
        id={id}
        ref={ref}
        class="in ta"
        rows={props.rows ?? 4}
        value={props.value}
        aria-describedby={`${id}-hint`}
        onInput={(e) => props.onChange((e.target as HTMLTextAreaElement).value)}
      />
    </Field>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: ComponentChildren }) {
  const id = useId();
  return (
    <div class="f f-toggle">
      <label class="tg" for={id}>
        <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} aria-describedby={hint ? `${id}-hint` : undefined} />
        <span class="tg-track" aria-hidden="true">
          <span class="tg-dot" />
        </span>
        <span class="tg-label">{label}</span>
      </label>
      {hint && (
        <p class="f-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

export function Select<T extends string>(props: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; hint?: ComponentChildren; full?: boolean }) {
  const id = useId();
  return (
    <Field label={props.label} hint={props.hint} full={props.full} id={id}>
      <select id={id} class="in" value={props.value} onChange={(e) => props.onChange((e.target as HTMLSelectElement).value as T)}>
        {props.options.map((o) => (
          <option value={o.value}>{o.label}</option>
        ))}
      </select>
    </Field>
  );
}

export function Range(props: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void; hint?: string }) {
  const id = useId();
  return (
    <Field label={`${props.label} : ${props.value}${props.unit ?? ''}`} hint={props.hint} id={id}>
      <input id={id} class="range" type="range" min={props.min} max={props.max} step={props.step ?? 1} value={props.value} onInput={(e) => props.onChange(Number((e.target as HTMLInputElement).value))} />
    </Field>
  );
}

export function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <div class="f f-color">
      <label class="f-label" for={id}>
        {label}
      </label>
      <div class="color-row">
        <input id={id} type="color" value={value} onInput={(e) => onChange((e.target as HTMLInputElement).value)} />
        <input
          class="in in-hex"
          value={text}
          aria-label={`${label} (code couleur)`}
          maxLength={7}
          onInput={(e) => {
            const v = (e.target as HTMLInputElement).value.trim();
            setText(v);
            if (/^#[0-9a-f]{6}$/i.test(v)) onChange(v.toLowerCase());
          }}
        />
      </div>
    </div>
  );
}

/** A list of short words (interests, keywords, categories…), shown as removable, draggable chips. */
export function Tags({ label, value, onChange, hint, placeholder }: { label: string; value: string[]; onChange: (v: string[]) => void; hint?: ComponentChildren; placeholder?: string }) {
  const id = useId();
  const [draft, setDraft] = useState('');
  const drag = useRef<number | null>(null);
  const add = () => {
    const parts = draft.split(/[;\n]/).map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    onChange([...value, ...parts.filter((p) => !value.includes(p))]);
    setDraft('');
  };
  return (
    <Field label={label} id={id} full hint={hint ?? 'Tapez puis Entrée pour ajouter. Glissez une étiquette pour changer l’ordre.'}>
      <div class="tags-in">
        {value.map((t, i) => (
          <span
            class="tag"
            draggable
            onDragStart={(e) => {
              drag.current = i;
              e.dataTransfer?.setData('text/plain', t); // Firefox only starts a drag that carries data
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const from = drag.current;
              if (from === null || from === i) return;
              const next = [...value];
              const [m] = next.splice(from, 1);
              next.splice(i, 0, m);
              onChange(next);
              drag.current = null;
            }}
          >
            {t}
            <button type="button" aria-label={`Retirer « ${t} »`} title="Retirer" onClick={() => onChange(value.filter((_, j) => j !== i))}>
              ×
            </button>
          </span>
        ))}
        <input
          id={id}
          class="tags-field"
          value={draft}
          placeholder={placeholder ?? 'Ajouter…'}
          onInput={(e) => setDraft((e.target as HTMLInputElement).value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={add}
        />
      </div>
    </Field>
  );
}

export function Checks({ label, options, value, onChange }: { label: string; options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  const all = [...options, ...value.filter((v) => !options.includes(v))];
  return (
    <fieldset class="f checks">
      <legend class="f-label">{label}</legend>
      <div class="checks-row">
        {all.map((o) => (
          <label class="check">
            <input
              type="checkbox"
              checked={value.includes(o)}
              onChange={(e) => {
                const on = (e.target as HTMLInputElement).checked;
                onChange(on ? all.filter((x) => x === o || value.includes(x)) : value.filter((x) => x !== o));
              }}
            />
            {o}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// ─── App-wide services: notifications and dialogs ────────────────────────────
interface Toast {
  id: number;
  text: string;
  kind: 'ok' | 'error' | 'info';
}
interface DialogReq {
  kind: 'confirm' | 'prompt';
  title: string;
  message?: ComponentChildren;
  label?: string;
  value?: string;
  confirmLabel?: string;
  danger?: boolean;
  multiline?: boolean;
  resolve: (v: any) => void;
}
interface AppServices {
  toast: (text: string, kind?: Toast['kind']) => void;
  confirm: (o: { title: string; message?: ComponentChildren; confirmLabel?: string; danger?: boolean }) => Promise<boolean>;
  prompt: (o: { title: string; label: string; value?: string; message?: ComponentChildren; confirmLabel?: string; multiline?: boolean }) => Promise<string | null>;
}
const AppCtx = createContext<AppServices>(null as any);
export const useApp = () => useContext(AppCtx);

export function AppProvider({ children }: { children: ComponentChildren }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialog, setDialog] = useState<DialogReq | null>(null);
  const services = useRef<AppServices>({
    toast: (text, kind = 'ok') => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t, { id, text, kind }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 9000 : 4500);
    },
    confirm: (o) => new Promise((resolve) => setDialog({ kind: 'confirm', ...o, resolve })),
    prompt: (o) => new Promise((resolve) => setDialog({ kind: 'prompt', ...o, resolve })),
  });
  return (
    <AppCtx.Provider value={services.current}>
      {children}
      <div class="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div class={`toast toast-${t.kind}`} key={t.id}>
            <Icon name={t.kind === 'error' ? 'alert' : 'check'} />
            <span>{t.text}</span>
            <button type="button" aria-label="Fermer" onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}>
              ×
            </button>
          </div>
        ))}
      </div>
      {dialog && <Dialog req={dialog} close={() => setDialog(null)} />}
    </AppCtx.Provider>
  );
}

function Dialog({ req, close }: { req: DialogReq; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(req.value ?? '');
  const id = useId();
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const done = (ok: boolean) => {
    req.resolve(req.kind === 'confirm' ? ok : ok ? value : null);
    ref.current?.close();
    close();
  };
  return (
    <dialog
      ref={ref}
      class="dlg"
      aria-labelledby={`${id}-t`}
      onCancel={(e) => {
        e.preventDefault();
        done(false);
      }}
    >
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault();
          done(true);
        }}
      >
        <h2 id={`${id}-t`}>{req.title}</h2>
        {req.message && <div class="dlg-msg">{req.message}</div>}
        {req.kind === 'prompt' && (
          <div class="f">
            <label class="f-label" for={id}>
              {req.label}
            </label>
            {req.multiline ? (
              <textarea id={id} class="in ta" rows={3} value={value} onInput={(e) => setValue((e.target as HTMLTextAreaElement).value)} autoFocus />
            ) : (
              <input id={id} class="in" value={value} onInput={(e) => setValue((e.target as HTMLInputElement).value)} autoFocus />
            )}
          </div>
        )}
        <div class="dlg-actions">
          <Btn onClick={() => done(false)}>Annuler</Btn>
          <Btn type="submit" variant={req.danger ? 'danger' : 'primary'}>
            {req.confirmLabel ?? 'OK'}
          </Btn>
        </div>
      </form>
    </dialog>
  );
}

export function Card({ title, children, actions, intro }: { title?: ComponentChildren; children: ComponentChildren; actions?: ComponentChildren; intro?: ComponentChildren }) {
  return (
    <section class="card">
      {(title || actions) && (
        <header class="card-head">
          {title && <h2>{title}</h2>}
          {actions && <div class="card-actions">{actions}</div>}
        </header>
      )}
      {intro && <p class="card-intro">{intro}</p>}
      {children}
    </section>
  );
}

export const formatDateTime = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
