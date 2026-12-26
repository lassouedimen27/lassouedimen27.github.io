// Default values, the catalogue of section types, and normalize(): it turns any stored document
// (possibly older, incomplete or damaged) into a complete, valid Content object. The site and the
// dashboard always go through normalize(), so a missing field can never break the page.
import type {
  Content,
  Course,
  Entry,
  Fact,
  Language,
  LinkItem,
  Project,
  Publication,
  Section,
  SectionType,
  SkillGroup,
  TeachingGroup,
} from './types';
import { normalizeTheme, DEFAULT_THEME } from './theme';

// ─── Interface texts (every word of the page that is not content) ────────────
export interface LabelDef {
  key: string;
  value: string;
  hint: string;
  group: string;
}

export const LABEL_DEFS: LabelDef[] = [
  { group: 'Navigation', key: 'skip', value: 'Aller au contenu', hint: 'Lien invisible pour la navigation au clavier' },
  { group: 'Navigation', key: 'navLabel', value: 'Menu principal', hint: 'Nom du menu pour les lecteurs d’écran' },
  { group: 'Navigation', key: 'menu', value: 'Menu', hint: 'Bouton du menu sur téléphone' },
  { group: 'Navigation', key: 'closeMenu', value: 'Fermer le menu', hint: 'Bouton du menu ouvert sur téléphone' },
  { group: 'Navigation', key: 'themeToggle', value: 'Basculer entre thème clair et sombre', hint: 'Bouton soleil / lune' },
  { group: 'Navigation', key: 'backToTop', value: 'Haut de page', hint: 'Lien en bas de page' },
  { group: 'En-tête', key: 'downloadCv', value: 'Télécharger le CV', hint: 'Bouton du CV (si un CV PDF est ajouté)' },
  { group: 'En-tête', key: 'contactMe', value: 'Me contacter', hint: 'Bouton vers la section Contact' },
  { group: 'En-tête', key: 'photoFallback', value: 'Monogramme', hint: 'Description du monogramme affiché sans photo' },
  { group: 'Animation', key: 'visionLive', value: 'Analyse en direct', hint: 'En haut à gauche de l’animation' },
  { group: 'Animation', key: 'visionAction', value: 'Action reconnue', hint: 'Titre de la colonne des résultats' },
  { group: 'Animation', key: 'visionWait', value: 'Détection en cours', hint: 'Avant que l’action soit reconnue' },
  { group: 'Animation', key: 'actionWalk', value: 'Marcher', hint: 'Nom de la 1re action' },
  { group: 'Animation', key: 'actionWave', value: 'Saluer', hint: 'Nom de la 2e action' },
  { group: 'Animation', key: 'actionRun', value: 'Courir', hint: 'Nom de la 3e action' },
  { group: 'Animation', key: 'visionFrame', value: 'Image', hint: 'Devant le numéro de l’image, en bas des résultats' },
  { group: 'Animation', key: 'motionPause', value: "Mettre l'animation en pause", hint: 'Bouton pause (lecteurs d’écran)' },
  { group: 'Animation', key: 'motionPlay', value: "Relancer l'animation", hint: 'Bouton lecture (lecteurs d’écran)' },
  { group: 'Publications', key: 'filterLabel', value: 'Filtrer les publications', hint: 'Nom du groupe de filtres' },
  { group: 'Publications', key: 'filterAll', value: 'Toutes', hint: 'Filtre qui montre toutes les publications' },
  { group: 'Publications', key: 'search', value: 'Rechercher par titre, auteur, revue ou année', hint: 'Champ de recherche' },
  { group: 'Publications', key: 'noResult', value: 'Aucune publication ne correspond à cette recherche.', hint: 'Message sans résultat' },
  { group: 'Publications', key: 'pubCountOne', value: 'publication', hint: 'Après le nombre (1)' },
  { group: 'Publications', key: 'pubCountMany', value: 'publications', hint: 'Après le nombre (2 ou plus)' },
  { group: 'Publications', key: 'linkLabel', value: 'Lien / DOI', hint: 'Lien vers l’article' },
  { group: 'Publications', key: 'pdfLabel', value: 'PDF', hint: 'Lien vers le PDF' },
  { group: 'Recherche', key: 'supervisor', value: 'Encadrement', hint: 'Avant le nom de l’encadrant' },
  { group: 'Recherche', key: 'keywords', value: 'Mots-clés', hint: 'Avant la liste de mots-clés' },
  { group: 'Recherche', key: 'readMore', value: 'Lire la suite', hint: 'Pour déplier un long résumé' },
  { group: 'Recherche', key: 'moreInfo', value: 'En savoir plus', hint: 'Lien d’un projet ou d’une entrée' },
  { group: 'Enseignement', key: 'colCourse', value: 'Matière', hint: 'Titre de colonne' },
  { group: 'Enseignement', key: 'colYears', value: 'Années', hint: 'Titre de colonne' },
  { group: 'Enseignement', key: 'colFormat', value: 'Format', hint: 'Titre de colonne (Cours / TD / TP)' },
  { group: 'Enseignement', key: 'colLevel', value: 'Niveau', hint: 'Titre de colonne' },
  { group: 'Contact', key: 'emailLabel', value: 'E-mail', hint: 'Devant l’adresse e-mail' },
  { group: 'Contact', key: 'copyEmail', value: "Copier l'adresse", hint: 'Bouton pour copier l’e-mail' },
  { group: 'Contact', key: 'copied', value: 'Adresse copiée', hint: 'Confirmation après la copie' },
  { group: 'Contact', key: 'writeEmail', value: 'Écrire un e-mail', hint: 'Bouton quand le formulaire est désactivé' },
  { group: 'Contact', key: 'formName', value: 'Nom', hint: 'Champ du formulaire' },
  { group: 'Contact', key: 'formEmail', value: 'Votre adresse e-mail', hint: 'Champ du formulaire' },
  { group: 'Contact', key: 'formMessage', value: 'Message', hint: 'Champ du formulaire' },
  { group: 'Contact', key: 'formSend', value: 'Envoyer', hint: 'Bouton du formulaire' },
  { group: 'Contact', key: 'formSending', value: 'Envoi en cours', hint: 'Pendant l’envoi' },
  { group: 'Contact', key: 'formSent', value: 'Merci, votre message a bien été envoyé.', hint: 'Après l’envoi' },
  { group: 'Contact', key: 'formError', value: "L'envoi a échoué. Vous pouvez écrire directement à l'adresse ci-dessus.", hint: 'Si l’envoi échoue' },
  { group: 'Contact', key: 'formSubject', value: 'Message envoyé depuis votre site par', hint: 'Début de l’objet de l’e-mail reçu (suivi du nom de la personne)' },
  { group: 'Contact', key: 'formMailto', value: "Votre logiciel de messagerie va s'ouvrir.", hint: 'Sans formulaire en ligne' },
  { group: 'Pied de page', key: 'updated', value: 'Dernière mise à jour', hint: 'Devant la date' },
  { group: 'Pied de page', key: 'rights', value: 'Tous droits réservés.', hint: 'Après le nom' },
];

export const DEFAULT_LABELS: Record<string, string> = Object.fromEntries(LABEL_DEFS.map((l) => [l.key, l.value]));

// ─── Helpers ─────────────────────────────────────────────────────────────────
export function uid(prefix = 'i'): string {
  const r = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${r}`;
}

export function slugify(s: string): string {
  return (
    String(s ?? '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'section'
  );
}

const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : v == null ? d : String(v));
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => str(x).trim()).filter(Boolean) : []);
const list = <T>(v: unknown, fix: (x: any) => T): T[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object').map(fix) : []);
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], d: T): T => (allowed.includes(v as T) ? (v as T) : d);
const id = (v: any, prefix: string) => (typeof v?._id === 'string' && v._id ? v._id : uid(prefix));
const hidden = (v: any) => (v?.hidden === true ? { hidden: true } : {});

// ─── Item factories (used by normalize and by the dashboard's "Add" buttons) ─
export const make = {
  link: (v: any = {}): LinkItem => ({ _id: id(v, 'link'), ...hidden(v), label: str(v.label), url: str(v.url), icon: str(v.icon, 'link') || 'link' }),
  fact: (v: any = {}): Fact => ({ _id: id(v, 'fact'), ...hidden(v), value: str(v.value), label: str(v.label) }),
  entry: (v: any = {}): Entry => ({
    _id: id(v, 'entry'),
    ...hidden(v),
    period: str(v.period),
    title: str(v.title),
    org: str(v.org),
    place: str(v.place),
    details: str(v.details),
    url: str(v.url),
  }),
  course: (v: any = {}): Course => ({
    _id: id(v, 'course'),
    ...hidden(v),
    name: str(v.name),
    years: str(v.years),
    formats: strList(v.formats),
    level: str(v.level),
  }),
  teachingGroup: (v: any = {}): TeachingGroup => ({
    _id: id(v, 'group'),
    ...hidden(v),
    institution: str(v.institution),
    period: str(v.period),
    url: str(v.url),
    courses: list(v.courses, make.course),
  }),
  publication: (v: any = {}): Publication => ({
    _id: id(v, 'pub'),
    ...hidden(v),
    category: str(v.category),
    year: str(v.year),
    authors: str(v.authors),
    title: str(v.title),
    venue: str(v.venue),
    details: str(v.details),
    note: str(v.note),
    url: str(v.url),
    pdf: str(v.pdf),
  }),
  project: (v: any = {}): Project => ({
    _id: id(v, 'proj'),
    ...hidden(v),
    kind: str(v.kind),
    title: str(v.title),
    period: str(v.period),
    supervisor: str(v.supervisor),
    place: str(v.place),
    summary: str(v.summary),
    keywords: strList(v.keywords),
    image: str(v.image),
    imageAlt: str(v.imageAlt),
    url: str(v.url),
  }),
  skillGroup: (v: any = {}): SkillGroup => ({ _id: id(v, 'skills'), ...hidden(v), title: str(v.title), items: strList(v.items) }),
  language: (v: any = {}): Language => ({ _id: id(v, 'lang'), ...hidden(v), name: str(v.name), level: str(v.level) }),
};

// ─── Section types ───────────────────────────────────────────────────────────
export interface SectionTypeDef {
  label: string;
  description: string;
  title: string; // default title of a new section
}

export const SECTION_TYPES: Record<SectionType, SectionTypeDef> = {
  about: { label: 'Présentation', description: 'Texte de présentation, chiffres clés et image facultative.', title: 'À propos' },
  entries: {
    label: 'Liste d’éléments datés',
    description: 'Formation, parcours, responsabilités, conférences, séjours… En frise, en cartes ou en liste.',
    title: 'Nouvelle section',
  },
  teaching: { label: 'Enseignement', description: 'Matières enseignées, regroupées par établissement (Cours / TD / TP, niveau).', title: 'Enseignement' },
  publications: { label: 'Publications', description: 'Articles et communications, avec catégories, filtre et recherche.', title: 'Publications' },
  research: { label: 'Recherche', description: 'Axes de recherche et projets (thèse, mastère, projets) avec résumé.', title: 'Recherche' },
  skills: { label: 'Compétences', description: 'Groupes de compétences présentés en étiquettes.', title: 'Compétences' },
  languages: { label: 'Langues', description: 'Langues et niveau.', title: 'Langues' },
  contact: { label: 'Contact', description: 'Texte, adresse e-mail, formulaire de contact et liens.', title: 'Contact' },
  text: { label: 'Texte libre', description: 'Un texte libre avec une image facultative.', title: 'Nouvelle section' },
};

export const SECTION_TYPE_LIST = Object.keys(SECTION_TYPES) as SectionType[];

export function makeSection(type: SectionType, v: any = {}): Section {
  const def = SECTION_TYPES[type];
  const title = str(v.title, def.title);
  const base = {
    id: slugify(str(v.id) || title),
    type,
    visible: bool(v.visible, true),
    inNav: bool(v.inNav, true),
    navLabel: str(v.navLabel, title),
    eyebrow: str(v.eyebrow),
    title,
    intro: str(v.intro),
  };
  switch (type) {
    case 'about':
      return { ...base, type, body: str(v.body), facts: list(v.facts, make.fact), image: str(v.image), imageAlt: str(v.imageAlt) };
    case 'entries':
      return { ...base, type, layout: oneOf(v.layout, ['timeline', 'cards', 'list'] as const, 'timeline'), items: list(v.items, make.entry) };
    case 'teaching':
      return { ...base, type, groups: list(v.groups, make.teachingGroup) };
    case 'publications':
      return {
        ...base,
        type,
        categories: strList(v.categories),
        highlight: str(v.highlight),
        showFilter: bool(v.showFilter, true),
        showSearch: bool(v.showSearch, true),
        numbered: bool(v.numbered, false),
        sort: oneOf(v.sort, ['manual', 'year-desc', 'year-asc'] as const, 'year-desc'),
        items: list(v.items, make.publication),
      };
    case 'research':
      return {
        ...base,
        type,
        interestsTitle: str(v.interestsTitle, 'Axes de recherche'),
        interests: strList(v.interests),
        items: list(v.items, make.project),
      };
    case 'skills':
      return { ...base, type, groups: list(v.groups, make.skillGroup) };
    case 'languages':
      return { ...base, type, items: list(v.items, make.language) };
    case 'contact':
      return {
        ...base,
        type,
        body: str(v.body),
        showEmail: bool(v.showEmail, true),
        showForm: bool(v.showForm, true),
        showLinks: bool(v.showLinks, true),
      };
    case 'text':
      return {
        ...base,
        type,
        body: str(v.body),
        image: str(v.image),
        imageAlt: str(v.imageAlt),
        imagePosition: oneOf(v.imagePosition, ['left', 'right', 'top'] as const, 'right'),
      };
  }
}

// ─── The whole document ──────────────────────────────────────────────────────
export function emptyContent(): Content {
  return normalize({});
}

export function normalize(raw: any): Content {
  const c = raw && typeof raw === 'object' ? raw : {};
  const s = c.settings ?? {};
  const p = c.profile ?? {};
  const h = c.hero ?? {};

  const sections = list(c.sections, (x: any) => (SECTION_TYPE_LIST.includes(x.type) ? makeSection(x.type, x) : null)).filter(
    (x): x is Section => !!x,
  );
  // Anchors must be unique and not clash with the page's own ids.
  const used = new Set(['top', 'main', 'app', 'site-nav']);
  for (const sec of sections) {
    let anchor = slugify(sec.id);
    for (let n = 2; used.has(anchor); n++) anchor = `${slugify(sec.id)}-${n}`;
    used.add(anchor);
    sec.id = anchor;
  }

  const labels: Record<string, string> = { ...DEFAULT_LABELS };
  if (c.labels && typeof c.labels === 'object') for (const [k, v] of Object.entries(c.labels)) if (typeof v === 'string') labels[k] = v;

  return {
    schema: 1,
    settings: {
      lang: str(s.lang, 'fr').replace(/[^a-zA-Z-]/g, '').slice(0, 12) || 'fr',
      siteTitle: str(s.siteTitle),
      description: str(s.description),
      allowIndexing: bool(s.allowIndexing, false),
      favicon: str(s.favicon),
      socialImage: str(s.socialImage),
      footerText: str(s.footerText),
      showUpdated: bool(s.showUpdated, true),
      formKey: str(s.formKey).trim(),
    },
    profile: {
      name: str(p.name),
      title: str(p.title),
      affiliation: str(p.affiliation),
      affiliationUrl: str(p.affiliationUrl),
      location: str(p.location),
      photo: str(p.photo),
      photoAlt: str(p.photoAlt),
      email: str(p.email).trim(),
      cv: str(p.cv),
      links: list(p.links, make.link),
    },
    hero: {
      eyebrow: str(h.eyebrow),
      intro: str(h.intro),
      showPhoto: bool(h.showPhoto, true),
      showCv: bool(h.showCv, true),
      showContact: bool(h.showContact, true),
      showLinks: bool(h.showLinks, true),
      showAffiliation: bool(h.showAffiliation, true),
      showMotif: bool(h.showMotif, true),
      motifCaption: str(h.motifCaption),
    },
    theme: normalizeTheme(c.theme ?? DEFAULT_THEME),
    labels,
    sections,
  };
}
