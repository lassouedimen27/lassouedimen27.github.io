// What the dashboard shows for each kind of item and section: field labels, help texts, and how a
// collapsed item is summarised. Adding a field here (and in types.ts / defaults.ts) is all it takes.
import { make } from '../lib/defaults';
import type { SectionType } from '../lib/types';
import { ICON_NAMES } from '../shared/icons';

export type FieldKind = 'text' | 'md' | 'url' | 'email' | 'image' | 'pdf' | 'tags' | 'formats' | 'select' | 'toggle' | 'icon' | 'category';

export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  hint?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  full?: boolean;
}

export interface ListDef {
  key: string;
  itemType: ItemType;
  title: string;
  add: string;
}

export type ItemType = 'link' | 'fact' | 'entry' | 'course' | 'teachingGroup' | 'publication' | 'project' | 'skillGroup' | 'language';

export interface ItemSchema {
  noun: string; // "une publication"
  fields: FieldDef[];
  summary: (item: any) => string;
  sub?: (item: any) => string;
  make: (v?: any) => any;
  nested?: ListDef[];
}

const ICON_LABELS: Record<string, string> = {
  link: 'Lien',
  globe: 'Site web',
  mail: 'E-mail',
  orcid: 'ORCID',
  scholar: 'Google Scholar',
  researchgate: 'ResearchGate',
  linkedin: 'LinkedIn',
  github: 'GitHub',
  book: 'Livre / publication',
  file: 'Document',
  cap: 'Université',
  flask: 'Laboratoire',
  users: 'Équipe',
  code: 'Code',
  download: 'Téléchargement',
  external: 'Lien externe',
  calendar: 'Calendrier',
  pin: 'Lieu',
};
export const ICON_OPTIONS = ICON_NAMES.filter((n) => ICON_LABELS[n]).map((n) => ({ value: n, label: ICON_LABELS[n] }));

export const ITEM_SCHEMAS: Record<ItemType, ItemSchema> = {
  link: {
    noun: 'un lien',
    make: make.link,
    summary: (i) => i.label || i.url || 'Nouveau lien',
    sub: (i) => i.url,
    fields: [
      { key: 'label', label: 'Texte affiché', kind: 'text', placeholder: 'ORCID, Google Scholar…' },
      { key: 'url', label: 'Adresse (https://…)', kind: 'url' },
      { key: 'icon', label: 'Icône', kind: 'icon' },
    ],
  },
  fact: {
    noun: 'un chiffre clé',
    make: make.fact,
    summary: (i) => [i.value, i.label].filter(Boolean).join(' — ') || 'Nouveau chiffre',
    fields: [
      { key: 'value', label: 'Chiffre ou mot court', kind: 'text', placeholder: '2017' },
      { key: 'label', label: 'Explication', kind: 'text', placeholder: 'Doctorat en informatique' },
    ],
  },
  entry: {
    noun: 'un élément',
    make: make.entry,
    summary: (i) => i.title || 'Nouvel élément',
    sub: (i) => [i.period, i.org].filter(Boolean).join(' · '),
    fields: [
      { key: 'period', label: 'Date ou période', kind: 'text', placeholder: '2019 – 2022' },
      { key: 'title', label: 'Titre', kind: 'text' },
      { key: 'org', label: 'Établissement / organisme', kind: 'text' },
      { key: 'place', label: 'Lieu', kind: 'text' },
      { key: 'details', label: 'Détails', kind: 'md', full: true },
      { key: 'url', label: 'Lien « En savoir plus » (facultatif)', kind: 'url' },
    ],
  },
  course: {
    noun: 'une matière',
    make: make.course,
    summary: (i) => i.name || 'Nouvelle matière',
    sub: (i) => [i.years, i.formats.join('/'), i.level].filter(Boolean).join(' · '),
    fields: [
      { key: 'name', label: 'Matière', kind: 'text' },
      { key: 'years', label: 'Années universitaires', kind: 'text', placeholder: '2019-2021' },
      { key: 'formats', label: 'Format', kind: 'formats' },
      { key: 'level', label: 'Niveau', kind: 'text', placeholder: 'L1, Mastère…' },
    ],
  },
  teachingGroup: {
    noun: 'un établissement',
    make: make.teachingGroup,
    summary: (i) => i.institution || 'Nouvel établissement',
    sub: (i) => `${i.courses.length} matière${i.courses.length > 1 ? 's' : ''}`,
    fields: [
      { key: 'institution', label: 'Établissement', kind: 'text', full: true },
      { key: 'period', label: 'Période (facultatif)', kind: 'text' },
      { key: 'url', label: 'Site de l’établissement (facultatif)', kind: 'url' },
    ],
    nested: [{ key: 'courses', itemType: 'course', title: 'Matières enseignées', add: 'Ajouter une matière' }],
  },
  publication: {
    noun: 'une publication',
    make: make.publication,
    summary: (i) => i.title || 'Nouvelle publication',
    sub: (i) => [i.year, i.category, i.venue].filter(Boolean).join(' · '),
    fields: [
      { key: 'title', label: 'Titre', kind: 'text', full: true },
      { key: 'authors', label: 'Auteurs', kind: 'text', full: true, placeholder: 'I. Lassoued, E. Zagrouba' },
      { key: 'category', label: 'Catégorie', kind: 'category', hint: 'Choisissez une catégorie existante ou tapez-en une nouvelle.' },
      { key: 'year', label: 'Année', kind: 'text', placeholder: '2017' },
      { key: 'venue', label: 'Revue ou conférence', kind: 'text', full: true },
      { key: 'details', label: 'Détails (volume, pages, lieu, date)', kind: 'text', full: true },
      { key: 'note', label: 'Mention (facultatif)', kind: 'text', placeholder: 'Classe C, présentation orale…' },
      { key: 'url', label: 'Lien ou DOI', kind: 'url', placeholder: 'https://doi.org/…' },
      { key: 'pdf', label: 'PDF de l’article (facultatif)', kind: 'pdf', full: true },
    ],
  },
  project: {
    noun: 'un projet',
    make: make.project,
    summary: (i) => i.title || 'Nouveau projet',
    sub: (i) => [i.kind, i.period].filter(Boolean).join(' · '),
    fields: [
      { key: 'kind', label: 'Type', kind: 'text', placeholder: 'Thèse de doctorat, projet…' },
      { key: 'period', label: 'Date ou période', kind: 'text' },
      { key: 'title', label: 'Titre', kind: 'text', full: true },
      { key: 'place', label: 'Établissement / laboratoire', kind: 'text' },
      { key: 'supervisor', label: 'Encadrement', kind: 'text' },
      { key: 'summary', label: 'Résumé', kind: 'md', full: true, hint: 'Le premier paragraphe est toujours visible ; les suivants s’affichent avec « Lire la suite ».' },
      { key: 'keywords', label: 'Mots-clés', kind: 'tags' },
      { key: 'image', label: 'Image (facultatif)', kind: 'image', full: true },
      { key: 'imageAlt', label: 'Description de l’image (pour les personnes malvoyantes)', kind: 'text', full: true },
      { key: 'url', label: 'Lien (facultatif)', kind: 'url' },
    ],
  },
  skillGroup: {
    noun: 'un groupe',
    make: make.skillGroup,
    summary: (i) => i.title || 'Nouveau groupe',
    sub: (i) => i.items.slice(0, 4).join(', '),
    fields: [
      { key: 'title', label: 'Titre du groupe', kind: 'text' },
      { key: 'items', label: 'Compétences', kind: 'tags' },
    ],
  },
  language: {
    noun: 'une langue',
    make: make.language,
    summary: (i) => i.name || 'Nouvelle langue',
    sub: (i) => i.level,
    fields: [
      { key: 'name', label: 'Langue', kind: 'text' },
      { key: 'level', label: 'Niveau', kind: 'text' },
    ],
  },
};

const yesNo = (label: string, key: string, hint?: string): FieldDef => ({ key, label, kind: 'toggle', hint });

export const SECTION_FIELDS: Record<SectionType, FieldDef[]> = {
  about: [
    { key: 'body', label: 'Texte de présentation', kind: 'md', full: true },
    { key: 'image', label: 'Image (facultatif)', kind: 'image', full: true },
    { key: 'imageAlt', label: 'Description de l’image', kind: 'text', full: true },
  ],
  entries: [
    {
      key: 'layout',
      label: 'Présentation',
      kind: 'select',
      options: [
        { value: 'timeline', label: 'Frise chronologique' },
        { value: 'list', label: 'Liste compacte' },
        { value: 'cards', label: 'Cartes' },
      ],
    },
  ],
  teaching: [],
  publications: [
    { key: 'categories', label: 'Catégories (dans l’ordre d’affichage)', kind: 'tags', hint: 'Par exemple : Revues internationales, Conférences internationales. Glissez pour changer l’ordre.' },
    { key: 'highlight', label: 'Nom à mettre en gras dans les auteurs', kind: 'text', placeholder: 'I. Lassoued' },
    {
      key: 'sort',
      label: 'Ordre des publications',
      kind: 'select',
      options: [
        { value: 'year-desc', label: 'Par année, les plus récentes d’abord' },
        { value: 'year-asc', label: 'Par année, les plus anciennes d’abord' },
        { value: 'manual', label: 'Dans l’ordre de la liste ci-dessous' },
      ],
    },
    yesNo('Afficher les filtres par catégorie', 'showFilter'),
    yesNo('Afficher la recherche', 'showSearch'),
    yesNo('Numéroter les publications [1], [2]…', 'numbered'),
  ],
  research: [
    { key: 'interestsTitle', label: 'Titre de la liste des axes', kind: 'text' },
    { key: 'interests', label: 'Axes de recherche', kind: 'tags' },
  ],
  skills: [],
  languages: [],
  contact: [
    { key: 'body', label: 'Texte', kind: 'md', full: true },
    yesNo('Afficher l’adresse e-mail', 'showEmail', 'L’adresse se modifie dans « Profil et en-tête ».'),
    yesNo('Afficher le formulaire de contact', 'showForm', 'Le formulaire n’apparaît que si une clé Web3Forms est enregistrée dans « Réglages du site ». Sinon, un bouton « Écrire un e-mail » est affiché.'),
    yesNo('Afficher les liens du profil', 'showLinks'),
  ],
  text: [
    { key: 'body', label: 'Texte', kind: 'md', full: true },
    { key: 'image', label: 'Image (facultatif)', kind: 'image', full: true },
    { key: 'imageAlt', label: 'Description de l’image', kind: 'text', full: true },
    {
      key: 'imagePosition',
      label: 'Position de l’image',
      kind: 'select',
      options: [
        { value: 'right', label: 'À droite du texte' },
        { value: 'left', label: 'À gauche du texte' },
        { value: 'top', label: 'Au-dessus du texte' },
      ],
    },
  ],
};

export const SECTION_LISTS: Record<SectionType, ListDef[]> = {
  about: [{ key: 'facts', itemType: 'fact', title: 'Chiffres clés (à côté du texte)', add: 'Ajouter un chiffre clé' }],
  entries: [{ key: 'items', itemType: 'entry', title: 'Éléments', add: 'Ajouter un élément' }],
  teaching: [{ key: 'groups', itemType: 'teachingGroup', title: 'Établissements', add: 'Ajouter un établissement' }],
  publications: [{ key: 'items', itemType: 'publication', title: 'Publications', add: 'Ajouter une publication' }],
  research: [{ key: 'items', itemType: 'project', title: 'Projets et travaux', add: 'Ajouter un projet' }],
  skills: [{ key: 'groups', itemType: 'skillGroup', title: 'Groupes de compétences', add: 'Ajouter un groupe' }],
  languages: [{ key: 'items', itemType: 'language', title: 'Langues', add: 'Ajouter une langue' }],
  contact: [],
  text: [],
};
