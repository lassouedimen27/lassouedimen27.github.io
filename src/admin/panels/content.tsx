// Content panels: profile & header, the list of sections, and the editor of one section.
import { useRef, useState } from 'preact/hooks';
import { makeSection, SECTION_TYPE_LIST, SECTION_TYPES, slugify } from '../../lib/defaults';
import type { Section, SectionType } from '../../lib/types';
import { FieldEditor, ListEditor, MediaField } from '../forms';
import { SECTION_FIELDS, SECTION_LISTS } from '../schema';
import { useEditor } from '../store';
import { Btn, Card, Icon, RichText, TextInput, Toggle, useApp } from '../../shared/admin-ui';

// Section anchors (#publications…) must be unique and must not clash with the page's own ids.
const RESERVED = ['top', 'main', 'app', 'site-nav'];
function uniqueAnchor(wanted: string, sections: Section[]): string {
  const base = slugify(wanted);
  const taken = new Set([...RESERVED, ...sections.map((s) => s.id)]);
  let a = base;
  for (let n = 2; taken.has(a); n++) a = `${base}-${n}`;
  return a;
}

// ─── Profile and header ──────────────────────────────────────────────────────
export function ProfilePanel() {
  const { content, edit } = useEditor();
  const p = content.profile;
  const h = content.hero;
  const setP = (k: keyof typeof p, v: any) => edit((c) => void ((c.profile as any)[k] = v));
  const setH = (k: keyof typeof h, v: any) => edit((c) => void ((c.hero as any)[k] = v));
  return (
    <div class="stack">
      <Card title="Identité" intro="Ces informations apparaissent en haut de la page et dans le titre de l’onglet du navigateur.">
        <div class="form-grid">
          <TextInput label="Nom affiché" value={p.name} onChange={(v) => setP('name', v)} />
          <TextInput label="Fonction" value={p.title} onChange={(v) => setP('title', v)} />
          <TextInput label="Établissement" value={p.affiliation} onChange={(v) => setP('affiliation', v)} />
          <TextInput label="Site de l’établissement (facultatif)" type="url" value={p.affiliationUrl} onChange={(v) => setP('affiliationUrl', v)} />
          <TextInput label="Ville / pays (facultatif)" value={p.location} onChange={(v) => setP('location', v)} />
          <TextInput label="Adresse e-mail de contact" type="email" value={p.email} onChange={(v) => setP('email', v)} hint="Affichée dans la section Contact (si l’option est activée)." />
        </div>
      </Card>

      <Card title="Photo et CV">
        <MediaField label="Photo" kind="image" maxSide={1000} veil value={p.photo} onChange={(v) => setP('photo', v)} hint="La photo est affichée entière, sans être recadrée. 800 pixels de large ou plus, si possible. Elle est protégée : le fichier envoyé est mélangé en mosaïque, et seule la page sait le remettre en ordre (pas de clic droit « Enregistrer », pas de téléchargement). Sans photo, un monogramme avec vos initiales est affiché." />
        <div class="form-grid">
          <TextInput label="Description de la photo (pour les personnes malvoyantes)" full value={p.photoAlt} onChange={(v) => setP('photoAlt', v)} />
        </div>
        <MediaField label="CV (PDF)" kind="pdf" value={p.cv} onChange={(v) => setP('cv', v)} hint="Le bouton « Télécharger le CV » n’apparaît que si un PDF est ajouté." />
      </Card>

      <Card title="En-tête de la page">
        <div class="form-grid">
          <TextInput label="Petit titre au-dessus du nom" value={h.eyebrow} onChange={(v) => setH('eyebrow', v)} />
          <TextInput label="Légende de l’animation" value={h.motifCaption} onChange={(v) => setH('motifCaption', v)} hint="Petite ligne sous l’animation ; laissez vide pour ne rien afficher." />
        </div>
        <RichText label="Présentation courte" value={h.intro} onChange={(v) => setH('intro', v)} rows={4} />
        <div class="toggles">
          <Toggle label="Afficher la photo (ou le monogramme)" checked={h.showPhoto} onChange={(v) => setH('showPhoto', v)} />
          <Toggle label="Afficher l’établissement et la ville" checked={h.showAffiliation} onChange={(v) => setH('showAffiliation', v)} />
          <Toggle label="Bouton « Télécharger le CV »" checked={h.showCv} onChange={(v) => setH('showCv', v)} />
          <Toggle label="Bouton « Me contacter »" checked={h.showContact} onChange={(v) => setH('showContact', v)} />
          <Toggle label="Afficher les liens (ORCID, Scholar…)" checked={h.showLinks} onChange={(v) => setH('showLinks', v)} />
          <Toggle label="Animation : une action reconnue en direct" checked={h.showMotif} onChange={(v) => setH('showMotif', v)} hint="Sous la présentation : une silhouette suivie image par image, dont l’action (marcher, saluer, courir) est reconnue, en lien avec la thèse. Les noms affichés se changent dans « Textes de l’interface »." />
        </div>
      </Card>

      <Card title="Liens" intro="Profils en ligne : ORCID, Google Scholar, ResearchGate, LinkedIn, page de l’établissement…">
        <ListEditor def={{ key: 'links', itemType: 'link', title: 'Liens', add: 'Ajouter un lien' }} items={p.links} onChange={(v) => setP('links', v)} />
      </Card>
    </div>
  );
}

// ─── All sections ────────────────────────────────────────────────────────────
export function SectionsPanel() {
  const { content, edit, go } = useEditor();
  const { confirm } = useApp();
  const [adding, setAdding] = useState(false);
  const drag = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const sections = content.sections;

  const move = (from: number, to: number) => {
    if (to < 0 || to >= sections.length || from === to) return;
    edit((c) => {
      const [m] = c.sections.splice(from, 1);
      c.sections.splice(to, 0, m);
    });
  };
  const set = (i: number, patch: Partial<Section>) => edit((c) => void Object.assign(c.sections[i], patch));
  const remove = async (i: number) => {
    const s = sections[i];
    const ok = await confirm({
      title: 'Supprimer cette section ?',
      message: (
        <p>
          La section « {s.title} » et tout son contenu seront retirés du brouillon. Pour la cacher sans la perdre, utilisez plutôt l’œil (masquer). Une suppression peut être annulée (flèche en haut) ou retrouvée dans l’historique.
        </p>
      ),
      confirmLabel: 'Supprimer la section',
      danger: true,
    });
    if (ok) edit((c) => void c.sections.splice(i, 1));
  };
  const duplicate = (i: number) =>
    edit((c) => {
      // Same content, new ids for the section and for every item inside it.
      const strip = (v: any): any => (Array.isArray(v) ? v.map(strip) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== '_id').map(([k, x]) => [k, strip(x)])) : v);
      const src = c.sections[i];
      const copy = makeSection(src.type, { ...strip(src), title: `${src.title} (copie)`, navLabel: `${src.navLabel} (copie)`, id: uniqueAnchor(`${src.id}-copie`, c.sections) });
      c.sections.splice(i + 1, 0, copy);
    });
  const add = (type: SectionType) => {
    edit((c) => void c.sections.push(makeSection(type, { title: SECTION_TYPES[type].title, inNav: false, id: uniqueAnchor(SECTION_TYPES[type].title, c.sections) })));
    setAdding(false);
    go(`section/${sections.length}`);
  };

  return (
    <div class="stack">
      <Card
        title="Ordre et affichage des sections"
        intro="Glissez une section (ou utilisez les flèches) pour changer l’ordre sur la page. L’œil masque une section sans la supprimer ; « Menu » l’ajoute au menu du haut."
        actions={
          <Btn variant="primary" icon="plus" onClick={() => setAdding(true)}>
            Ajouter une section
          </Btn>
        }
      >
        <ol class="sec-list">
          {sections.map((s, i) => (
            <li
              key={`${s.id}-${i}`}
              class={`sec-row${s.visible ? '' : ' is-hidden'}${over === i ? ' is-over' : ''}`}
              onDragOver={(e) => {
                if (drag.current === null) return;
                e.preventDefault();
                setOver(i);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (drag.current !== null) move(drag.current, i);
                drag.current = null;
                setOver(null);
              }}
            >
              <span
                class="grip"
                draggable
                title="Glisser pour déplacer"
                aria-hidden="true"
                onDragStart={(e) => {
                  drag.current = i;
                  const li = (e.target as HTMLElement).closest('li');
                  if (li && e.dataTransfer) e.dataTransfer.setDragImage(li, 20, 20);
                }}
                onDragEnd={() => {
                  drag.current = null;
                  setOver(null);
                }}
              >
                <Icon name="grip" />
              </span>
              <a class="sec-main" href={`#/section/${i}`}>
                <strong>{s.title || '(sans titre)'}</strong>
                <small>
                  {SECTION_TYPES[s.type].label}
                  {!s.visible && ' · masquée'}
                </small>
              </a>
              <div class="sec-tools">
                <Btn small variant="quiet" icon="up" label={`Monter « ${s.title} »`} onClick={() => move(i, i - 1)} disabled={i === 0} />
                <Btn small variant="quiet" icon="down" label={`Descendre « ${s.title} »`} onClick={() => move(i, i + 1)} disabled={i === sections.length - 1} />
                <Btn small variant="quiet" icon={s.visible ? 'eye' : 'eyeOff'} label={s.visible ? `Masquer « ${s.title} »` : `Afficher « ${s.title} »`} pressed={s.visible} onClick={() => set(i, { visible: !s.visible })} />
                <Btn small variant={s.inNav ? 'ghost' : 'quiet'} icon={s.inNav ? 'menu' : 'menuOff'} label={s.inNav ? `Retirer « ${s.title} » du menu` : `Ajouter « ${s.title} » au menu`} pressed={s.inNav} onClick={() => set(i, { inNav: !s.inNav })} />
                <Btn small variant="quiet" icon="copy" label={`Dupliquer « ${s.title} »`} onClick={() => duplicate(i)} />
                <Btn small variant="quiet" icon="trash" label={`Supprimer « ${s.title} »`} onClick={() => remove(i)} />
                <a class="b b-ghost b-small" href={`#/section/${i}`}>
                  Modifier
                </a>
              </div>
            </li>
          ))}
        </ol>
      </Card>
      {adding && <AddSection onPick={add} onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddSection({ onPick, onClose }: { onPick: (t: SectionType) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <dialog
      ref={(el) => {
        ref.current = el;
        if (el && !el.open) el.showModal();
      }}
      class="dlg dlg-wide"
      onCancel={onClose}
      aria-labelledby="add-sec-title"
    >
      <h2 id="add-sec-title">Quel type de section ?</h2>
      <div class="type-grid">
        {SECTION_TYPE_LIST.map((t) => (
          <button type="button" class="type-card" onClick={() => onPick(t)}>
            <strong>{SECTION_TYPES[t].label}</strong>
            <span>{SECTION_TYPES[t].description}</span>
          </button>
        ))}
      </div>
      <div class="dlg-actions">
        <Btn onClick={onClose}>Annuler</Btn>
      </div>
    </dialog>
  );
}

// ─── One section ─────────────────────────────────────────────────────────────
export function SectionPanel({ index }: { index: number }) {
  const { content, edit, go } = useEditor();
  const s = content.sections[index];
  const setS = (patch: Record<string, unknown>) => edit((c) => void Object.assign(c.sections[index], patch));
  const fields = SECTION_FIELDS[s.type];
  const lists = SECTION_LISTS[s.type];
  const categories = s.type === 'publications' ? s.categories : undefined;
  const [anchor, setAnchor] = useState(s.id);

  return (
    <div class="stack">
      <p class="crumbs">
        <a href="#/sections">← Toutes les sections</a> <span class="pill">{SECTION_TYPES[s.type].label}</span>
      </p>
      <Card title="Titre et affichage">
        <div class="form-grid">
          <TextInput label="Titre de la section" value={s.title} onChange={(v) => setS(s.navLabel === s.title ? { title: v, navLabel: v } : { title: v })} />
          <TextInput label="Nom dans le menu" value={s.navLabel} onChange={(v) => setS({ navLabel: v })} hint="Court, un ou deux mots." />
          <TextInput label="Petit titre au-dessus (facultatif)" value={s.eyebrow} onChange={(v) => setS({ eyebrow: v })} />
        </div>
        <RichText label="Introduction (facultatif)" value={s.intro} onChange={(v) => setS({ intro: v })} rows={2} />
        <div class="toggles">
          <Toggle label="Afficher cette section sur le site" checked={s.visible} onChange={(v) => setS({ visible: v })} />
          <Toggle label="Mettre un lien vers cette section dans le menu" checked={s.inNav} onChange={(v) => setS({ inNav: v })} />
        </div>
        <details class="adv">
          <summary>Réglage avancé : adresse de la section</summary>
          <div class="form-grid">
            <TextInput
              label="Ancre (fin de l’adresse, après #)"
              value={anchor}
              onChange={setAnchor}
              hint={`Lettres, chiffres et tirets. Adresse actuelle : …/#${s.id}. Changer l’ancre casse les liens déjà partagés vers cette section.`}
            />
          </div>
          <Btn
            small
            onClick={() => {
              const next = uniqueAnchor(anchor, content.sections.filter((_, j) => j !== index));
              setAnchor(next);
              setS({ id: next });
            }}
            disabled={slugify(anchor) === s.id}
          >
            Appliquer l’ancre
          </Btn>
        </details>
      </Card>

      {fields.length > 0 && (
        <Card title="Contenu de la section">
          <div class="form-grid">
            {fields.map((def) => (
              <FieldEditor def={def} value={(s as any)[def.key]} onChange={(v) => setS({ [def.key]: v })} categories={categories} />
            ))}
          </div>
        </Card>
      )}

      {lists.map((def) => (
        <Card>
          <ListEditor def={def} items={(s as any)[def.key]} onChange={(v) => setS({ [def.key]: v })} categories={categories} />
        </Card>
      ))}

      <p class="crumbs">
        <a href="#/sections" onClick={() => go('sections')}>
          ← Retour à la liste des sections
        </a>
      </p>
    </div>
  );
}
