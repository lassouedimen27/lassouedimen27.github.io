// The whole website is ONE json document of this shape. It is stored in Supabase (table site_content),
// edited by the dashboard (/admin) and turned into HTML by render.ts — at build time and in the browser.
// Text fields marked "md" accept a tiny, safe formatting subset (see markdown.ts).
// Media fields hold either "media:<path in the storage bucket>" or a full https:// address.

export interface Content {
  schema: 1;
  settings: Settings;
  profile: Profile;
  hero: Hero;
  theme: Theme;
  labels: Labels;
  sections: Section[];
}

export interface Settings {
  lang: string; // html lang attribute, e.g. "fr"
  siteTitle: string; // browser tab / search result title
  description: string; // search result / link preview description
  allowIndexing: boolean; // false = ask search engines not to list the site
  favicon: string; // media (png / jpg)
  socialImage: string; // media, shown when the link is shared
  footerText: string; // md
  showUpdated: boolean; // "Last updated: …" in the footer
  formKey: string; // Web3Forms access key (empty = the contact button opens the visitor's e-mail app)
}

export interface Profile {
  name: string;
  title: string;
  affiliation: string;
  affiliationUrl: string;
  location: string;
  photo: string; // media
  photoAlt: string;
  email: string;
  cv: string; // media (PDF)
  links: LinkItem[];
}

export interface LinkItem {
  _id: string;
  hidden?: boolean;
  label: string;
  url: string;
  icon: string; // one of ICON_NAMES in ../shared/icons
}

export interface Hero {
  eyebrow: string; // small line above the name
  intro: string; // md
  showPhoto: boolean;
  showCv: boolean;
  showContact: boolean;
  showLinks: boolean;
  showAffiliation: boolean;
  showMotif: boolean; // the walk drawn frame by frame under the header (motif.ts)
  motifCaption: string; // small line under the drawing
}

export type ThemeMode = 'light' | 'dark' | 'auto' | 'toggle';

export interface Palette {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  accentText: string; // text on accent-coloured buttons
  accent2: string; // secondary, decorative colour
  field: string; // large colour field 1: top of the page, contact
  field2: string; // large colour field 2: bottom of the header, research
}

export interface Theme {
  preset: string;
  mode: ThemeMode;
  light: Palette;
  dark: Palette;
  headingFont: string; // font id (theme.ts FONTS)
  bodyFont: string;
  baseSize: number; // px, 15–20
  radius: number; // px, 0–24
  width: number; // px, page max width, 880–1320
  headingWeight: number; // 400–800
}

export type Labels = Record<string, string>;

// ─── Sections ────────────────────────────────────────────────────────────────

export interface SectionBase {
  id: string; // anchor in the address (#publications); letters, digits and dashes
  type: SectionType;
  visible: boolean;
  inNav: boolean;
  navLabel: string;
  eyebrow: string;
  title: string;
  intro: string; // md
}

export type SectionType =
  | 'about'
  | 'entries'
  | 'teaching'
  | 'publications'
  | 'research'
  | 'skills'
  | 'languages'
  | 'contact'
  | 'text';

export interface Fact {
  _id: string;
  hidden?: boolean;
  value: string;
  label: string;
}
export interface AboutSection extends SectionBase {
  type: 'about';
  body: string; // md
  facts: Fact[];
  image: string;
  imageAlt: string;
}

export interface Entry {
  _id: string;
  hidden?: boolean;
  period: string;
  title: string;
  org: string;
  place: string;
  details: string; // md
  url: string;
}
export interface EntriesSection extends SectionBase {
  type: 'entries';
  layout: 'timeline' | 'cards' | 'list';
  items: Entry[];
}

export interface Course {
  _id: string;
  hidden?: boolean;
  name: string;
  years: string;
  formats: string[]; // e.g. ["Cours", "TD", "TP"]
  level: string;
}
export interface TeachingGroup {
  _id: string;
  hidden?: boolean;
  institution: string;
  period: string;
  url: string;
  courses: Course[];
}
export interface TeachingSection extends SectionBase {
  type: 'teaching';
  groups: TeachingGroup[];
}

export interface Publication {
  _id: string;
  hidden?: boolean;
  category: string;
  year: string;
  authors: string;
  title: string;
  venue: string;
  details: string;
  note: string;
  url: string;
  pdf: string; // media
}
export interface PublicationsSection extends SectionBase {
  type: 'publications';
  categories: string[];
  highlight: string; // author name shown in bold, e.g. "I. Lassoued"
  showFilter: boolean;
  showSearch: boolean;
  numbered: boolean;
  sort: 'manual' | 'year-desc' | 'year-asc';
  items: Publication[];
}

export interface Project {
  _id: string;
  hidden?: boolean;
  kind: string;
  title: string;
  period: string;
  supervisor: string;
  place: string;
  summary: string; // md
  keywords: string[];
  image: string;
  imageAlt: string;
  url: string;
}
export interface ResearchSection extends SectionBase {
  type: 'research';
  interestsTitle: string;
  interests: string[];
  items: Project[];
}

export interface SkillGroup {
  _id: string;
  hidden?: boolean;
  title: string;
  items: string[];
}
export interface SkillsSection extends SectionBase {
  type: 'skills';
  groups: SkillGroup[];
}

export interface Language {
  _id: string;
  hidden?: boolean;
  name: string;
  level: string;
}
export interface LanguagesSection extends SectionBase {
  type: 'languages';
  items: Language[];
}

export interface ContactSection extends SectionBase {
  type: 'contact';
  body: string; // md
  showEmail: boolean;
  showForm: boolean;
  showLinks: boolean;
}

export interface TextSection extends SectionBase {
  type: 'text';
  body: string; // md
  image: string;
  imageAlt: string;
  imagePosition: 'left' | 'right' | 'top';
}

export type Section =
  | AboutSection
  | EntriesSection
  | TeachingSection
  | PublicationsSection
  | ResearchSection
  | SkillsSection
  | LanguagesSection
  | ContactSection
  | TextSection;
