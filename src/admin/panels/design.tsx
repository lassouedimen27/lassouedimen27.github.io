// Appearance panels: colours, fonts, sizes (theme) and every interface text (labels).
import { useState } from 'preact/hooks';
import { DEFAULT_LABELS, LABEL_DEFS } from '../../lib/defaults';
import { autoFields, CONTRAST_CHECKS, contrast, FONTS, fullPalette, PALETTE_KEYS, PRESETS } from '../../lib/theme';
import type { Palette, Theme, ThemeMode } from '../../lib/types';
import { useEditor } from '../store';
import { Btn, Card, ColorInput, Icon, Range, Select, TextInput } from '../../shared/admin-ui';

const COLOR_LABELS: Record<keyof Palette, string> = {
  bg: 'Fond de la page',
  surface: 'Fond des cartes',
  field: 'Grande zone 1 (fond derrière la photo, trait sous le nom, surlignage des mots en gras)',
  field2: 'Grande zone 2 (section Recherche)',
  ink: 'Texte principal',
  muted: 'Texte secondaire',
  line: 'Traits et bordures',
  accent: 'Couleur d’accent (liens, boutons)',
  accentText: 'Texte sur les boutons',
  accent2: 'Couleur secondaire (détails)',
};

const MODE_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'toggle', label: 'Au choix du visiteur (bouton soleil / lune), selon son appareil au départ' },
  { value: 'auto', label: 'Automatique, selon le réglage de l’appareil du visiteur' },
  { value: 'light', label: 'Toujours clair' },
  { value: 'dark', label: 'Toujours sombre' },
];

const fontOptions = (kind?: 'serif' | 'sans') =>
  Object.entries(FONTS)
    .filter(([, f]) => !kind || f.kind === kind)
    .map(([value, f]) => ({ value, label: `${f.label} — ${f.kind === 'serif' ? 'avec empattements' : 'sans empattements'}` }));

function Swatches({ p }: { p: Palette }) {
  return (
    <span class="swatches" aria-hidden="true">
      {(['field', 'field2', 'accent', 'ink'] as const).map((k) => (
        <span style={{ background: p[k] }} />
      ))}
    </span>
  );
}

function ContrastReport({ p, label }: { p: Palette; label: string }) {
  const rows = CONTRAST_CHECKS.map((c) => ({ ...c, ratio: contrast(p[c.fg], p[c.bg]) }));
  const bad = rows.filter((r) => r.ratio < r.min);
  return (
    <div class={`contrast${bad.length ? ' has-issues' : ''}`}>
      <p class="contrast-title">
        <Icon name={bad.length ? 'alert' : 'check'} />
        {bad.length ? `Lisibilité (${label}) : ${bad.length} association${bad.length > 1 ? 's' : ''} trop peu contrastée${bad.length > 1 ? 's' : ''}` : `Lisibilité (${label}) : tout est bien lisible`}
      </p>
      <ul>
        {rows.map((r) => (
          <li class={r.ratio < r.min ? 'bad' : 'ok'}>
            <span class="contrast-sample" style={{ color: p[r.fg], background: p[r.bg] }}>
              Aa
            </span>
            {r.label}
            <span class="contrast-ratio">
              {r.ratio.toFixed(1).replace('.', ',')} : 1 {r.ratio < r.min ? `— minimum ${r.min.toString().replace('.', ',')}` : '✓'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ThemePanel() {
  const { content, edit } = useEditor();
  const t = content.theme;
  const set = (patch: Partial<Theme>) => edit((c) => void Object.assign(c.theme, patch));
  const setColor = (which: 'light' | 'dark', k: keyof Palette, v: string) =>
    edit((c) => {
      const p = c.theme[which];
      const before = autoFields(p);
      p[k] = v;
      // The large zones follow the accent colours, as long as they were not chosen by hand.
      const after = autoFields(p);
      for (const f of ['field', 'field2'] as const) if (f !== k && p[f] === before[f]) p[f] = after[f];
      c.theme.preset = 'custom';
    });
  // The dark colours are always used: the top of the page, the contact section and the foot of the page are drawn with
  // them, even in the light theme.
  const usesLight = t.mode !== 'dark';

  return (
    <div class="stack">
      <Card title="Thèmes prêts à l’emploi" intro="Un clic applique un ensemble de couleurs et de polices. Vous pouvez ensuite ajuster chaque couleur ci-dessous.">
        <div class="presets">
          {PRESETS.map((p) => (
            <button
              type="button"
              class="preset"
              aria-pressed={t.preset === p.id}
              onClick={() => set({ preset: p.id, light: fullPalette(p.light), dark: fullPalette(p.dark), headingFont: p.headingFont, bodyFont: p.bodyFont })}
            >
              <span class="preset-demo" style={{ background: p.light.bg, color: p.light.ink, fontFamily: FONTS[p.headingFont].stack }}>
                <span>Aa</span>
                <Swatches p={fullPalette(p.light)} />
              </span>
              <span class="preset-name">{p.label}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card title="Clair ou sombre">
        <Select label="Mode d’affichage" value={t.mode} options={MODE_OPTIONS} onChange={(v) => set({ mode: v })} full />
      </Card>

      {usesLight && (
        <Card title="Couleurs du thème clair">
          <div class="colors">
            {PALETTE_KEYS.map((k) => (
              <ColorInput label={COLOR_LABELS[k]} value={t.light[k]} onChange={(v) => setColor('light', k, v)} />
            ))}
          </div>
          <ContrastReport p={t.light} label="thème clair" />
        </Card>
      )}
      <Card title="Couleurs du thème sombre" intro={t.mode === 'light' ? 'Le site reste clair, mais ces couleurs servent à la section Contact et au bas de la page.' : 'Elles servent aussi, dans le thème clair, à la section Contact et au bas de la page.'}>
        <div class="colors">
          {PALETTE_KEYS.map((k) => (
            <ColorInput label={COLOR_LABELS[k]} value={t.dark[k]} onChange={(v) => setColor('dark', k, v)} />
          ))}
        </div>
        <ContrastReport p={t.dark} label="thème sombre" />
      </Card>

      <Card title="Polices">
        <div class="form-grid">
          <Select label="Police des titres" value={t.headingFont} options={fontOptions()} onChange={(v) => set({ headingFont: v })} />
          <Select label="Police du texte" value={t.bodyFont} options={fontOptions()} onChange={(v) => set({ bodyFont: v })} />
        </div>
        <div class="font-sample">
          <p style={{ fontFamily: FONTS[t.headingFont].stack, fontWeight: t.headingWeight, fontSize: '1.6rem', lineHeight: 1.2 }}>Identification et reconnaissance des actions humaines</p>
          <p style={{ fontFamily: FONTS[t.bodyFont].stack, fontSize: `${t.baseSize}px` }}>
            Maître assistante en informatique. Publications, enseignement et travaux de recherche — 0123456789.
          </p>
        </div>
        <div class="form-grid">
          <Range label="Taille du texte" value={t.baseSize} min={15} max={20} unit=" px" onChange={(v) => set({ baseSize: v })} />
          <Range label="Graisse des titres" value={t.headingWeight} min={400} max={800} step={100} onChange={(v) => set({ headingWeight: v })} hint="400 = normal, 700 = gras" />
        </div>
      </Card>

      <Card title="Formes et mise en page">
        <div class="form-grid">
          <Range label="Arrondi des angles" value={t.radius} min={0} max={24} unit=" px" onChange={(v) => set({ radius: v })} hint="0 = angles droits" />
          <Range label="Largeur maximale de la page" value={t.width} min={880} max={1320} step={20} unit=" px" onChange={(v) => set({ width: v })} />
        </div>
      </Card>
    </div>
  );
}

export function LabelsPanel() {
  const { content, edit } = useEditor();
  const [q, setQ] = useState('');
  const groups = [...new Set(LABEL_DEFS.map((l) => l.group))];
  const match = (l: (typeof LABEL_DEFS)[number]) => !q || `${l.hint} ${content.labels[l.key]} ${l.value}`.toLowerCase().includes(q.toLowerCase());
  return (
    <div class="stack">
      <Card intro="Tous les petits textes de la page qui ne sont pas du contenu : boutons, menus, messages du formulaire… Les titres et textes des sections se modifient dans « Sections de la page ».">
        <input class="in" type="search" placeholder="Rechercher un texte…" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} aria-label="Rechercher un texte de l’interface" />
      </Card>
      {groups.map((g) => {
        const defs = LABEL_DEFS.filter((l) => l.group === g && match(l));
        if (!defs.length) return null;
        return (
          <Card title={g}>
            <div class="form-grid">
              {defs.map((l) => (
                <div class="label-row">
                  <TextInput label={l.hint} value={content.labels[l.key] ?? ''} onChange={(v) => edit((c) => void (c.labels[l.key] = v))} />
                  {content.labels[l.key] !== DEFAULT_LABELS[l.key] && (
                    <Btn small variant="quiet" onClick={() => edit((c) => void (c.labels[l.key] = DEFAULT_LABELS[l.key]))} title={`Texte d’origine : ${DEFAULT_LABELS[l.key]}`}>
                      Rétablir
                    </Btn>
                  )}
                </div>
              ))}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
