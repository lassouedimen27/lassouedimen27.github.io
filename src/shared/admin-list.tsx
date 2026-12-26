// A list of items in a dashboard: add, reorder (arrows or drag), hide, duplicate, delete, search.
// New items go at the end, or at the beginning with `first`. What an item contains is drawn by the `children` function; how it is named comes from `schema`.
import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { Btn, Icon, useApp } from './admin-ui';

export interface ListSchema {
  noun: string; // "une publication"
  summary: (item: any) => string;
  sub?: (item: any) => string;
  pill?: (item: any) => string; // a short remark on the closed item
  make: () => any;
  copy: (item: any) => any;
}

export function ListEditor({ title, add: addLabel, schema, items, onChange, first, children }: { title: string; add: string; schema: ListSchema; items: any[]; onChange: (items: any[]) => void; first?: boolean; children: (item: any, change: (item: any) => void) => ComponentChildren }) {
  const { confirm } = useApp();
  const [open, setOpen] = useState<Set<string>>(() => new Set(items.length === 1 ? [items[0]._id] : []));
  const [filter, setFilter] = useState('');
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const listRef = useRef<HTMLOListElement>(null);

  const toggle = (id: string) => setOpen((s) => new Set(s.has(id) ? [...s].filter((x) => x !== id) : [...s, id]));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [m] = next.splice(from, 1);
    next.splice(to, 0, m);
    onChange(next);
  };
  const add = () => {
    const item = schema.make();
    onChange(first ? [item, ...items] : [...items, item]);
    setOpen((s) => new Set([...s, item._id]));
    requestAnimationFrame(() => {
      const el = listRef.current?.querySelector<HTMLElement>(`[data-item="${item._id}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.querySelector<HTMLInputElement>('input, textarea')?.focus({ preventScroll: true });
    });
  };
  const duplicate = (i: number) => {
    const copy = schema.copy(items[i]);
    const next = [...items];
    next.splice(i + 1, 0, copy);
    onChange(next);
    setOpen((s) => new Set([...s, copy._id]));
  };
  const remove = async (i: number) => {
    const ok = await confirm({
      title: `Supprimer ${schema.noun} ?`,
      message: (
        <p>
          « {schema.summary(items[i])} » sera retiré. Vous pourrez annuler avec le bouton <b>Annuler</b> (flèche) en haut, ou restaurer une version précédente depuis l’historique.
        </p>
      ),
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (ok) onChange(items.filter((_, j) => j !== i));
  };

  const q = filter.trim().toLowerCase();
  const shown = items.map((item, i) => ({ item, i })).filter(({ item }) => !q || JSON.stringify(item).toLowerCase().includes(q));

  const addButton = (
    <Btn icon="plus" onClick={add} class="list-add">
      {addLabel}
    </Btn>
  );

  return (
    <div class="list">
      <div class="list-head">
        <h3>
          {title} <span class="count">{items.length}</span>
        </h3>
        {items.length > 6 && (
          <input class="in list-filter" type="search" placeholder="Rechercher dans la liste…" value={filter} onInput={(e) => setFilter((e.target as HTMLInputElement).value)} aria-label={`Rechercher dans : ${title}`} />
        )}
      </div>
      {first && <div class="list-top">{addButton}</div>}
      {!items.length && <p class="muted list-empty">Aucun élément pour l’instant.</p>}
      <ol class="items" ref={listRef}>
        {shown.map(({ item, i }) => {
          const isOpen = open.has(item._id);
          return (
            <li
              key={item._id}
              data-item={item._id}
              class={`item${item.hidden ? ' is-hidden' : ''}${isOpen ? ' is-open' : ''}${over === i && dragging !== null && dragging !== i ? ' is-over' : ''}`}
              onDragOver={(e) => {
                if (dragging === null) return;
                e.preventDefault();
                setOver(i);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragging !== null) move(dragging, i);
                setDragging(null);
                setOver(null);
              }}
            >
              <div class="item-bar">
                <span
                  class="grip"
                  draggable={!q}
                  title="Glisser pour déplacer"
                  aria-hidden="true"
                  onDragStart={(e) => {
                    setDragging(i);
                    e.dataTransfer?.setData('text/plain', String(i));
                    const li = (e.target as HTMLElement).closest('li');
                    if (li && e.dataTransfer) e.dataTransfer.setDragImage(li, 20, 20);
                  }}
                  onDragEnd={() => {
                    setDragging(null);
                    setOver(null);
                  }}
                >
                  <Icon name="grip" />
                </span>
                <button type="button" class="item-title" aria-expanded={isOpen} onClick={() => toggle(item._id)}>
                  <Icon name={isOpen ? 'chevronDown' : 'chevron'} size={16} />
                  <span class="item-text">
                    <span class="item-summary">{schema.summary(item)}</span>
                    {schema.sub?.(item) && <span class="item-sub">{schema.sub(item)}</span>}
                  </span>
                  {schema.pill?.(item) && <span class="pill">{schema.pill(item)}</span>}
                  {item.hidden && <span class="pill">masqué</span>}
                </button>
                <div class="item-tools">
                  <Btn small variant="quiet" icon="up" label="Monter" onClick={() => move(i, i - 1)} disabled={i === 0} />
                  <Btn small variant="quiet" icon="down" label="Descendre" onClick={() => move(i, i + 1)} disabled={i === items.length - 1} />
                  <Btn
                    small
                    variant="quiet"
                    icon={item.hidden ? 'eyeOff' : 'eye'}
                    label={item.hidden ? 'Afficher sur le site' : 'Masquer sur le site (sans supprimer)'}
                    pressed={!item.hidden}
                    onClick={() => onChange(items.map((x, j) => (j === i ? { ...x, hidden: !x.hidden || undefined } : x)))}
                  />
                  <Btn small variant="quiet" icon="copy" label="Dupliquer" onClick={() => duplicate(i)} />
                  <Btn small variant="quiet" icon="trash" label="Supprimer" onClick={() => remove(i)} />
                </div>
              </div>
              {isOpen && (
                <div class="item-body">{children(item, (v) => onChange(items.map((x, j) => (j === i ? v : x))))}</div>
              )}
            </li>
          );
        })}
      </ol>
      {!first && addButton}
    </div>
  );
}
