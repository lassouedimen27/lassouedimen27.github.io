// Appearance: fonts, colour presets, and the CSS variables produced from the theme settings.
// Every value is validated (colours must be #rrggbb, fonts come from the list below, numbers are clamped),
// so the dashboard can never produce broken or unsafe CSS.
import type { Palette, Theme, ThemeMode } from './types';

export interface FontDef {
  label: string;
  stack: string;
  kind: 'serif' | 'sans';
}

// All of these are bundled with the site (self-hosted, no Google request). A visitor's browser only
// downloads the ones actually used.
export const FONTS: Record<string, FontDef> = {
  alegreya: { label: 'Alegreya', stack: "'Alegreya Variable', Georgia, serif", kind: 'serif' },
  'source-serif': { label: 'Source Serif 4', stack: "'Source Serif 4 Variable', Georgia, serif", kind: 'serif' },
  'crimson-pro': { label: 'Crimson Pro', stack: "'Crimson Pro Variable', Georgia, serif", kind: 'serif' },
  lora: { label: 'Lora', stack: "'Lora Variable', Georgia, serif", kind: 'serif' },
  'eb-garamond': { label: 'EB Garamond', stack: "'EB Garamond Variable', Garamond, Georgia, serif", kind: 'serif' },
  playfair: { label: 'Playfair Display', stack: "'Playfair Display Variable', Georgia, serif", kind: 'serif' },
  fraunces: { label: 'Fraunces', stack: "'Fraunces Variable', Georgia, serif", kind: 'serif' },
  'system-serif': { label: 'Georgia (police du système)', stack: "Georgia, 'Times New Roman', serif", kind: 'serif' },
  'alegreya-sans': { label: 'Alegreya Sans', stack: "'Alegreya Sans', 'Segoe UI', system-ui, sans-serif", kind: 'sans' },
  'source-sans': { label: 'Source Sans 3', stack: "'Source Sans 3 Variable', 'Segoe UI', system-ui, sans-serif", kind: 'sans' },
  inter: { label: 'Inter', stack: "'Inter Variable', 'Segoe UI', system-ui, sans-serif", kind: 'sans' },
  'work-sans': { label: 'Work Sans', stack: "'Work Sans Variable', 'Segoe UI', system-ui, sans-serif", kind: 'sans' },
  'ibm-plex-sans': { label: 'IBM Plex Sans', stack: "'IBM Plex Sans Variable', 'Segoe UI', system-ui, sans-serif", kind: 'sans' },
  atkinson: {
    label: 'Atkinson Hyperlegible (très lisible)',
    stack: "'Atkinson Hyperlegible Next Variable', 'Segoe UI', system-ui, sans-serif",
    kind: 'sans',
  },
  'system-sans': { label: 'Police du système', stack: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", kind: 'sans' },
};

export interface Preset {
  id: string;
  label: string;
  light: PresetPalette;
  dark: PresetPalette;
  headingFont: string;
  bodyFont: string;
}
/** Without `field` and `field2`, the two large colour fields are computed from the accent colours. */
type PresetPalette = Omit<Palette, 'field' | 'field2'> & Partial<Pick<Palette, 'field' | 'field2'>>;

export const PRESETS: Preset[] = [
  {
    // The same laboratory greens, deepened: a near-black green "photographic plate" (the header, the contact and the
    // foot of the page always use the dark colours), lime #bbd536 as the light of the plate, logo green #96bf0d, and for
    // the pages darker and lighter shades of the slide greens and greys. No other hue.
    id: 'plaque',
    label: 'Plaque de laboratoire (vert profond)',
    headingFont: 'fraunces',
    bodyFont: 'ibm-plex-sans',
    light: { bg: '#f7f8f3', surface: '#ffffff', ink: '#1f1f1f', muted: '#4c5247', line: '#dde1d6', accent: '#3e6614', accentText: '#ffffff', accent2: '#3d8b33', field: '#bbd536', field2: '#eef1e7' },
    dark: { bg: '#0e140c', surface: '#151d12', ink: '#eef0ea', muted: '#a6ad9f', line: '#2b3427', accent: '#bbd536', accentText: '#111a0d', accent2: '#96bf0d', field: '#1a2a11', field2: '#131b10' },
  },
  {
    // The colours of the LIMTIC laboratory slides: lime #bbd536, logo green #96bf0d, green #3d8b33, text green
    // #4e7a1a, light grey #f1f2f2, near-black #1f1f1f, white. Lime is too pale for text: it only fills large fields.
    id: 'laboratoire',
    label: 'Vert laboratoire',
    headingFont: 'alegreya',
    bodyFont: 'alegreya-sans',
    light: { bg: '#ffffff', surface: '#ffffff', ink: '#1f1f1f', muted: '#4a4a4a', line: '#d6d8d8', accent: '#4e7a1a', accentText: '#ffffff', accent2: '#3d8b33', field: '#bbd536', field2: '#f1f2f2' },
    dark: { bg: '#1f1f1f', surface: '#2b2b2b', ink: '#f1f2f2', muted: '#b9bbbb', line: '#444646', accent: '#bbd536', accentText: '#1f1f1f', accent2: '#96bf0d', field: '#374d1d', field2: '#2b2b2b' },
  },
  {
    // The colours of her portrait: the straw-yellow scarf, the lilac light, a deep aubergine.
    id: 'aubergine',
    label: 'Aubergine et paille',
    headingFont: 'alegreya',
    bodyFont: 'alegreya-sans',
    light: { bg: '#fbf9f4', surface: '#ffffff', ink: '#271f2b', muted: '#5f5566', line: '#ddd6cb', accent: '#5b2c55', accentText: '#ffffff', accent2: '#8c7410' },
    dark: { bg: '#18131b', surface: '#221b26', ink: '#f2ecee', muted: '#b9acbd', line: '#3a3040', accent: '#dfb0d8', accentText: '#18131b', accent2: '#d9bd5c' },
  },
  {
    id: 'petrole',
    label: 'Pétrole et laiton',
    headingFont: 'source-serif',
    bodyFont: 'source-sans',
    light: { bg: '#f6f5f1', surface: '#fffefb', ink: '#1a2a30', muted: '#52626a', line: '#e3dfd5', accent: '#1d5c66', accentText: '#ffffff', accent2: '#a87b2f' },
    dark: { bg: '#0f1a1e', surface: '#16242a', ink: '#e8eef0', muted: '#a3b5bc', line: '#29393f', accent: '#7cc4cc', accentText: '#0f1a1e', accent2: '#d9b36a' },
  },
  {
    id: 'bleu',
    label: 'Bleu académique',
    headingFont: 'crimson-pro',
    bodyFont: 'inter',
    light: { bg: '#f7f8fa', surface: '#ffffff', ink: '#15213a', muted: '#4b5872', line: '#dde2ea', accent: '#1f4f8f', accentText: '#ffffff', accent2: '#c2703d' },
    dark: { bg: '#0e1422', surface: '#151e30', ink: '#e7ecf5', muted: '#a2afc6', line: '#27324a', accent: '#8db7f2', accentText: '#0e1422', accent2: '#eaa373' },
  },
  {
    id: 'bordeaux',
    label: 'Bordeaux classique',
    headingFont: 'eb-garamond',
    bodyFont: 'source-sans',
    light: { bg: '#faf7f4', surface: '#ffffff', ink: '#2a1d1f', muted: '#66575a', line: '#eadfda', accent: '#7c2340', accentText: '#ffffff', accent2: '#9c7a3c' },
    dark: { bg: '#1a1214', surface: '#23181b', ink: '#f1e8e9', muted: '#bba9ac', line: '#3a2a2e', accent: '#e397ad', accentText: '#1a1214', accent2: '#d6b16e' },
  },
  {
    id: 'foret',
    label: 'Vert forêt',
    headingFont: 'lora',
    bodyFont: 'work-sans',
    light: { bg: '#f5f7f3', surface: '#fdfefc', ink: '#1b2a22', muted: '#506257', line: '#dfe5dc', accent: '#2d6047', accentText: '#ffffff', accent2: '#9a6b2f' },
    dark: { bg: '#101813', surface: '#17221b', ink: '#e6efe9', muted: '#a5b8ab', line: '#2a3a30', accent: '#8fd1ad', accentText: '#101813', accent2: '#ddb37a' },
  },
  {
    id: 'sobre',
    label: 'Sobre (noir et blanc)',
    headingFont: 'ibm-plex-sans',
    bodyFont: 'ibm-plex-sans',
    light: { bg: '#ffffff', surface: '#f7f7f7', ink: '#141414', muted: '#555555', line: '#e4e4e4', accent: '#141414', accentText: '#ffffff', accent2: '#8a8a8a' },
    dark: { bg: '#111111', surface: '#1a1a1a', ink: '#f2f2f2', muted: '#b0b0b0', line: '#2e2e2e', accent: '#f2f2f2', accentText: '#111111', accent2: '#8f8f8f' },
  },
];

export const PALETTE_KEYS: (keyof Palette)[] = ['bg', 'surface', 'field', 'field2', 'ink', 'muted', 'line', 'accent', 'accentText', 'accent2'];

export const MODES: ThemeMode[] = ['light', 'dark', 'auto', 'toggle'];

const HEX = /^#[0-9a-f]{6}$/i;
export const hex = (v: unknown, fallback: string) => (typeof v === 'string' && HEX.test(v.trim()) ? v.trim().toLowerCase() : fallback);

export const DEFAULT_THEME: Theme = {
  preset: PRESETS[0].id,
  mode: 'toggle',
  light: fullPalette(PRESETS[0].light),
  dark: fullPalette(PRESETS[0].dark),
  headingFont: PRESETS[0].headingFont,
  bodyFont: PRESETS[0].bodyFont,
  baseSize: 18,
  radius: 4,
  width: 1180,
  headingWeight: 400,
};

const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};

export function normalizeTheme(raw: any): Theme {
  const t = raw && typeof raw === 'object' ? raw : {};
  const pal = (p: any, d: Palette): Palette => {
    if (!p || typeof p !== 'object') return { ...d };
    const out = Object.fromEntries(PALETTE_KEYS.map((k) => [k, hex(p[k], d[k])])) as unknown as Palette;
    // Settings saved without field colours (or with a wrong value): computed from this palette.
    const auto = autoFields(out);
    return { ...out, field: hex(p.field, auto.field), field2: hex(p.field2, auto.field2) };
  };
  return {
    preset: typeof t.preset === 'string' ? t.preset : DEFAULT_THEME.preset,
    mode: MODES.includes(t.mode) ? t.mode : DEFAULT_THEME.mode,
    light: pal(t.light, DEFAULT_THEME.light),
    dark: pal(t.dark, DEFAULT_THEME.dark),
    headingFont: FONTS[t.headingFont] ? t.headingFont : DEFAULT_THEME.headingFont,
    bodyFont: FONTS[t.bodyFont] ? t.bodyFont : DEFAULT_THEME.bodyFont,
    baseSize: num(t.baseSize, 15, 20, DEFAULT_THEME.baseSize),
    radius: num(t.radius, 0, 24, DEFAULT_THEME.radius),
    width: num(t.width, 880, 1320, DEFAULT_THEME.width),
    headingWeight: num(t.headingWeight, 400, 800, DEFAULT_THEME.headingWeight),
  };
}

/** A pale (light theme) or deep (dark theme) flat colour with the same hue: the large colour fields of the page.
 *  Computed in OKLCH, where "same lightness" is true to the eye, so text stays readable whatever the hue. */
function fieldColor(color: string, dark: boolean, strength: number): string {
  const lin = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const [r, g, b] = lin as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const chroma = Math.hypot(A, B);
  const hue = Math.atan2(B, A);
  const L = dark ? 0.275 : 0.94;
  const C = Math.min(chroma, dark ? strength * 0.5 : strength);
  const [a2, b2] = [C * Math.cos(hue), C * Math.sin(hue)];
  const l2 = (L + 0.3963377774 * a2 + 0.2158037573 * b2) ** 3;
  const m2 = (L - 0.1055613458 * a2 - 0.0638541728 * b2) ** 3;
  const s2 = (L - 0.0894841775 * a2 - 1.291485548 * b2) ** 3;
  const out = [
    4.0767416621 * l2 - 3.3077115913 * m2 + 0.2309699292 * s2,
    -1.2684380046 * l2 + 2.6097574011 * m2 - 0.3413193965 * s2,
    -0.0041960863 * l2 - 0.7034186147 * m2 + 1.707614701 * s2,
  ].map((c) => Math.min(1, Math.max(0, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));
  return '#' + out.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
}

/** The two field colours that go with a palette when none were chosen. */
export function autoFields(p: Pick<Palette, 'bg' | 'accent' | 'accent2'>): Pick<Palette, 'field' | 'field2'> {
  const dark = luminance(p.bg) < 0.18;
  return { field: fieldColor(p.accent2, dark, 0.055), field2: fieldColor(p.accent, dark, 0.026) };
}
export function fullPalette(p: PresetPalette): Palette {
  return { ...autoFields(p), ...p };
}

const vars = (p: Palette) => {
  return (
    `--bg:${p.bg};--surface:${p.surface};--ink:${p.ink};--muted:${p.muted};--line:${p.line};` +
    `--accent:${p.accent};--accent-text:${p.accentText};--accent-2:${p.accent2};` +
    `--tint:${p.field};--tint-2:${p.field2};`
  );
};

/** The dark colours again, under other names: the "plate" (header, contact, foot of the page) uses them in both themes. */
const plateVars = (p: Palette) =>
  `--plate-bg:${p.bg};--plate-surface:${p.surface};--plate-ink:${p.ink};--plate-muted:${p.muted};--plate-line:${p.line};` +
  `--plate-accent:${p.accent};--plate-accent-text:${p.accentText};--plate-accent-2:${p.accent2};--plate-tint:${p.field};--plate-tint-2:${p.field2};`;

/** The CSS that applies a theme (goes in <style id="theme-css">).
 *  "html:root" and not ":root": it must win over the defaults of site.css, which the browser loads after it. */
export function themeCss(raw: Theme): string {
  const t = normalizeTheme(raw);
  const base =
    `--font-head:${FONTS[t.headingFont].stack};--font-body:${FONTS[t.bodyFont].stack};` +
    `--base:${t.baseSize}px;--radius:${t.radius}px;--width:${t.width}px;--head-weight:${t.headingWeight};` +
    plateVars(t.dark);
  const light = `${vars(t.light)}color-scheme:light;`;
  const dark = `${vars(t.dark)}color-scheme:dark;`;
  switch (t.mode) {
    case 'light':
      return `html:root{${base}${light}}`;
    case 'dark':
      return `html:root{${base}${dark}}`;
    case 'auto':
      return `html:root{${base}${light}}@media (prefers-color-scheme:dark){html:root{${dark}}}`;
    default: // 'toggle': follows the device, and the visitor can switch with the button
      return (
        `html:root{${base}${light}}html:root[data-theme=dark]{${dark}}` +
        `@media (prefers-color-scheme:dark){html:root:not([data-theme=light]){${dark}}}`
      );
  }
}

// ─── Contrast (WCAG 2) ───────────────────────────────────────────────────────
function luminance(h: string): number {
  const v = hex(h, '#000000');
  const ch = [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** The colour pairs that must stay readable, with the minimum ratio (4.5 normal text, 3 large text / UI). */
export const CONTRAST_CHECKS: { label: string; fg: keyof Palette; bg: keyof Palette; min: number }[] = [
  { label: 'Texte principal sur le fond', fg: 'ink', bg: 'bg', min: 4.5 },
  { label: 'Texte principal sur les cartes', fg: 'ink', bg: 'surface', min: 4.5 },
  { label: 'Texte secondaire sur le fond', fg: 'muted', bg: 'bg', min: 4.5 },
  { label: 'Texte secondaire sur les cartes', fg: 'muted', bg: 'surface', min: 4.5 },
  { label: 'Texte principal sur la grande zone 1', fg: 'ink', bg: 'field', min: 4.5 },
  { label: 'Texte secondaire sur la grande zone 1', fg: 'muted', bg: 'field', min: 4.5 },
  { label: 'Texte principal sur la grande zone 2', fg: 'ink', bg: 'field2', min: 4.5 },
  { label: "Liens et titres d'accent sur le fond", fg: 'accent', bg: 'bg', min: 4.5 },
  { label: "Liens et titres d'accent sur la grande zone 2", fg: 'accent', bg: 'field2', min: 4.5 },
  { label: 'Boutons sur la grande zone 1', fg: 'accent', bg: 'field', min: 3 },
  { label: "Texte des boutons sur la couleur d'accent", fg: 'accentText', bg: 'accent', min: 4.5 },
  { label: 'Couleur secondaire sur le fond (petits détails)', fg: 'accent2', bg: 'bg', min: 3 },
];
