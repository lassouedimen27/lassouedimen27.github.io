// Turns the content document into the page's HTML. Pure functions, no DOM: the same code runs at build
// time (Astro) and in the browser (when newer content is published, and in the dashboard preview).
// Everything typed in the dashboard goes through esc()/md()/safeUrl(), so it is always displayed as text.
import { iconSvg } from '../shared/icons';
import { esc, extAttrs, inline, md, plain, safeUrl } from './markdown';
import { hideUrl, veiledSize } from './veil';
import type {
  AboutSection,
  Content,
  ContactSection,
  EntriesSection,
  LanguagesSection,
  Publication,
  PublicationsSection,
  ResearchSection,
  Section,
  SkillsSection,
  TeachingSection,
  TextSection,
} from './types';

export interface RenderContext {
  /** Public address of the storage bucket, e.g. https://xyz.supabase.co/storage/v1/object/public/media */
  mediaBase: string;
  /** Address of the site's own files, e.g. /imen-lassoued/ (pictures delivered with the site: "asset:images/…"). */
  assetBase: string;
  /** ISO date of the published version (footer "last updated"). */
  updatedAt?: string;
  /** True inside the dashboard preview. */
  preview?: boolean;
}

/** "media:images/photo.webp" → public URL in the bucket; "asset:images/photo.webp" → file delivered with the site;
 *  https://… kept; anything else → ''. */
export function mediaUrl(value: string, ctx: RenderContext): string {
  const v = String(value ?? '').trim();
  if (!v) return '';
  if (v.startsWith('media:')) {
    const path = v
      .slice(6)
      .split('/')
      .filter((p) => p && p !== '..' && p !== '.')
      .map(encodeURIComponent)
      .join('/');
    return ctx.mediaBase && path ? `${ctx.mediaBase.replace(/\/$/, '')}/${path}` : '';
  }
  if (v.startsWith('asset:')) {
    const path = v.slice(6);
    return /^[\w-]+(\/[\w-]+)*\.(webp|jpe?g|png|pdf)$/.test(path) ? `${ctx.assetBase.replace(/\/?$/, '/')}${path}` : '';
  }
  const u = safeUrl(v);
  return /^https?:/i.test(u) ? u : '';
}

/** <img> tag. Uploaded files carry their size in their name (…-800x1000.webp): the browser then keeps the right
 *  space while the picture loads, and the page does not jump. The picture is never stretched nor cropped. */
function img(value: string, alt: string, ctx: RenderContext, attrs = 'loading="lazy"'): string {
  const url = mediaUrl(value, ctx);
  if (!url) return '';
  const size = url.match(/-(\d{2,5})x(\d{2,5})\.\w+$/);
  return `<img src="${esc(url)}" alt="${esc(alt)}"${size ? ` width="${size[1]}" height="${size[2]}"` : ''} ${attrs} decoding="async">`;
}

const visible = <T extends { hidden?: boolean }>(items: T[]) => items.filter((i) => !i.hidden);
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '·';

function formatDate(iso: string | undefined, lang: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return d.toLocaleDateString(lang || 'fr', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

const SUN =
  '<svg class="i-sun" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path></svg>';
const MOON =
  '<svg class="i-moon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"></path></svg>';
const BURGER =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path class="b1" d="M4 7h16"></path><path class="b2" d="M4 12h16"></path><path class="b3" d="M4 17h16"></path></svg>';

// ─── Page ────────────────────────────────────────────────────────────────────

/** Everything inside <div id="app">: header, main content, footer. */
export function renderApp(c: Content, ctx: RenderContext): string {
  const sections = c.sections.filter((s) => s.visible);
  return header(c, sections) + `<main id="main" tabindex="-1">${hero(c, ctx)}${sections.map((s) => section(s, c, ctx)).join('')}</main>` + footer(c, ctx);
}

/** What goes in <head> and depends on the content. */
export function headInfo(c: Content, ctx: RenderContext) {
  const title = c.settings.siteTitle || [c.profile.name, c.profile.title].filter(Boolean).join(' - ');
  const description = plain(c.settings.description || c.hero.intro).slice(0, 300);
  return {
    title,
    description,
    robots: c.settings.allowIndexing ? 'index, follow, noimageindex' : 'noindex, nofollow, noimageindex', // pictures never in image search
    favicon: mediaUrl(c.settings.favicon, ctx),
    socialImage: mediaUrl(c.settings.socialImage, ctx), // never the photo: it is protected
    lang: c.settings.lang || 'fr',
  };
}

function header(c: Content, sections: Section[]): string {
  const L = c.labels;
  const nav = sections.filter((s) => s.inNav && (s.navLabel || s.title));
  const toggle =
    c.theme.mode === 'toggle'
      ? `<button class="icon-btn theme-toggle" type="button" data-theme-toggle aria-label="${esc(L.themeToggle)}" title="${esc(L.themeToggle)}">${SUN}${MOON}</button>`
      : '';
  const menu = nav.length
    ? `<button class="icon-btn menu-btn" type="button" data-menu aria-expanded="false" aria-controls="site-nav" aria-label="${esc(L.menu)}" data-label-open="${esc(L.menu)}" data-label-close="${esc(L.closeMenu)}">${BURGER}</button>`
    : '';
  return (
    `<a class="skip-link" href="#main">${esc(L.skip)}</a>` +
    `<header class="site-header"><div class="wrap header-in">` +
    `<a class="brand" href="#top">${esc(c.profile.name)}</a>` +
    (nav.length
      ? `<nav id="site-nav" class="site-nav" aria-label="${esc(L.navLabel)}"><ul>${nav
          .map((s) => `<li><a href="#${esc(s.id)}">${esc(s.navLabel || s.title)}</a></li>`)
          .join('')}</ul></nav>`
      : '') +
    `<div class="header-actions">${toggle}${menu}</div>` +
    `</div><div class="scroll-progress" aria-hidden="true"></div></header>`
  );
}

function hero(c: Content, ctx: RenderContext): string {
  const { profile: p, hero: h, labels: L } = c;
  const photoUrl = mediaUrl(p.photo, ctx);
  const cv = mediaUrl(p.cv, ctx);
  const contact = c.sections.find((s) => s.type === 'contact' && s.visible);

  const affText = p.affiliation
    ? safeUrl(p.affiliationUrl)
      ? `<a href="${esc(safeUrl(p.affiliationUrl))}"${extAttrs(safeUrl(p.affiliationUrl))}>${esc(p.affiliation)}</a>`
      : esc(p.affiliation)
    : '';
  const aff = h.showAffiliation && (affText || p.location)
    ? `<p class="hero-aff">${iconSvg('pin', 18)}<span>${[affText, esc(p.location)].filter(Boolean).join(', ')}</span></p>`
    : '';

  const actions = [
    h.showCv && cv ? `<a class="btn btn-primary" href="${esc(cv)}" target="_blank" rel="noopener">${iconSvg('download', 18)}<span>${esc(L.downloadCv)}</span></a>` : '',
    h.showContact && contact ? `<a class="btn ${h.showCv && cv ? 'btn-ghost' : 'btn-primary'}" href="#${esc(contact.id)}">${iconSvg('mail', 18)}<span>${esc(L.contactMe)}</span></a>` : '',
  ].join('');

  const links = h.showLinks ? linkList(c) : '';

  // The photo is protected (veil.ts): drawn on a canvas by the page, under a transparent layer, never as an <img>.
  const size = veiledSize(photoUrl) ?? photoUrl.match(/-(\d{2,5})x(\d{2,5})\.\w+$/)?.slice(1).map(Number);
  const portrait = h.showPhoto
    ? photoUrl
      ? `<figure class="hero-portrait" data-protected><canvas role="img" aria-label="${esc(p.photoAlt || p.name)}"${size ? ` width="${size[0]}" height="${size[1]}"` : ''} data-photo="${esc(hideUrl(photoUrl))}"></canvas><span class="portrait-shield" aria-hidden="true"></span></figure>`
      : `<figure class="hero-portrait hero-monogram" role="img" aria-label="${esc(L.photoFallback)} ${esc(initials(p.name))}"><span aria-hidden="true">${esc(initials(p.name))}</span></figure>`
    : '';

  // Each word of the name in its own box, so that it can rise into view (and the last one can be set apart).
  const words = String(p.name ?? '').trim().split(/\s+/).filter(Boolean);
  const name = words
    .map((w, i) => `<span class="w${i === words.length - 1 && words.length > 1 ? ' w-last' : ''}" style="--w:${i}"><span>${esc(w)}</span></span>`)
    .join(' ');

  return (
    `<section class="hero${portrait ? '' : ' hero-no-photo'}${ctx.preview ? '' : ' hero-animate'}" id="top" aria-labelledby="hero-title"><div class="wrap hero-grid">` +
    `<div class="hero-head">` +
    (h.eyebrow ? `<p class="eyebrow">${esc(h.eyebrow)}</p>` : '') +
    `<h1 id="hero-title">${name}</h1></div>` +
    portrait +
    `<div class="hero-body">` +
    (p.title ? `<p class="hero-role">${esc(p.title)}</p>` : '') +
    aff +
    (h.intro ? `<div class="hero-intro prose">${md(h.intro)}</div>` : '') +
    (actions ? `<div class="hero-actions">${actions}</div>` : '') +
    links +
    `</div></div>` +
    (h.showMotif ? vision(c, ctx) : '') +
    `</section>`
  );
}

const PAUSE =
  '<svg class="i-pause" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true" focusable="false"><rect x="6" y="5" width="4" height="14" rx="1"></rect><rect x="14" y="5" width="4" height="14" rx="1"></rect></svg>';
const PLAY =
  '<svg class="i-play" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true" focusable="false"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"></path></svg>';

/** The animation under the presentation (drawn by scripts/vision.ts): a person followed frame by frame, as a
 *  pose-estimation model sees them, and their action recognised as it changes. In the dashboard preview the page is
 *  redrawn at each change: one still frame there, and no button. */
function vision(c: Content, ctx: RenderContext): string {
  const L = c.labels;
  const text = (k: string) => esc(L[k] ?? '');
  const caption = c.hero.motifCaption;
  return (
    `<div class="wrap"><figure class="vision" data-vision${ctx.preview ? '' : ' data-animate'} data-l-live="${text('visionLive')}" data-l-action="${text('visionAction')}" data-l-wait="${text('visionWait')}" data-l-walk="${text('actionWalk')}" data-l-wave="${text('actionWave')}" data-l-run="${text('actionRun')}" data-l-frame="${text('visionFrame')}">` +
    `<div class="vision-screen"><canvas aria-hidden="true"></canvas>` +
    (ctx.preview
      ? ''
      : `<button class="vision-toggle" type="button" data-vision-toggle aria-label="${text('motionPause')}" data-label-pause="${text('motionPause')}" data-label-play="${text('motionPlay')}">${PAUSE}${PLAY}</button>`) +
    `</div>` +
    (caption ? `<figcaption>${esc(caption)}</figcaption>` : '') +
    `</figure></div>`
  );
}

function linkList(c: Content, cls = 'link-list'): string {
  const links = visible(c.profile.links)
    .map((l) => ({ ...l, href: safeUrl(l.url) }))
    .filter((l) => l.href && l.label);
  if (!links.length) return '';
  return `<ul class="${cls}">${links
    .map((l) => `<li><a href="${esc(l.href)}"${extAttrs(l.href)}>${iconSvg(l.icon, 18) || iconSvg('link', 18)}<span>${esc(l.label)}</span></a></li>`)
    .join('')}</ul>`;
}

function sectionHead(s: Section): string {
  return (
    `<header class="section-head" data-reveal>` +
    (s.eyebrow ? `<p class="eyebrow">${esc(s.eyebrow)}</p>` : '') +
    `<h2 id="${esc(s.id)}-title">${esc(s.title)}</h2>` +
    (s.intro ? `<div class="section-intro prose">${md(s.intro)}</div>` : '') +
    `</header>`
  );
}

function section(s: Section, c: Content, ctx: RenderContext): string {
  let body = '';
  switch (s.type) {
    case 'about':
      body = about(s, ctx);
      break;
    case 'entries':
      body = entries(s, c);
      break;
    case 'teaching':
      body = teaching(s, c);
      break;
    case 'publications':
      body = publications(s, c, ctx);
      break;
    case 'research':
      body = research(s, c, ctx);
      break;
    case 'skills':
      body = skills(s);
      break;
    case 'languages':
      body = languages(s);
      break;
    case 'contact':
      body = contact(s, c);
      break;
    case 'text':
      body = text(s, ctx);
      break;
  }
  return `<section class="section section-${s.type}" id="${esc(s.id)}" aria-labelledby="${esc(s.id)}-title"><div class="wrap">${sectionHead(s)}<div class="section-body">${body}</div></div></section>`;
}

// ─── Section bodies ──────────────────────────────────────────────────────────

function about(s: AboutSection, ctx: RenderContext): string {
  const facts = visible(s.facts).filter((f) => f.value || f.label);
  return (
    `<div class="about-body prose">${md(s.body)}</div>` +
    img(s.image, s.imageAlt, ctx, 'class="about-img" loading="lazy"') +
    (facts.length
      ? `<dl class="facts">${facts.map((f) => `<div class="fact" data-reveal><dt>${esc(f.value)}</dt><dd>${esc(f.label)}</dd></div>`).join('')}</dl>`
      : '')
  );
}

function entryMeta(e: { org: string; place: string }): string {
  const parts = [e.org, e.place].filter(Boolean).map(esc);
  return parts.length ? `<p class="entry-org">${parts.join(', ')}</p>` : '';
}

function entries(s: EntriesSection, c: Content): string {
  const items = visible(s.items);
  if (!items.length) return '';
  const more = (url: string) => {
    const href = safeUrl(url);
    return href ? `<a class="more-link" href="${esc(href)}"${extAttrs(href)}>${esc(c.labels.moreInfo)}${iconSvg('arrow', 16)}</a>` : '';
  };
  if (s.layout === 'cards') {
    return `<ul class="entry-cards">${items
      .map(
        (e) =>
          `<li class="entry-card" data-reveal>` +
          (e.period ? `<p class="entry-period">${esc(e.period)}</p>` : '') +
          `<h3>${esc(e.title)}</h3>${entryMeta(e)}` +
          (e.details ? `<div class="prose small">${md(e.details)}</div>` : '') +
          more(e.url) +
          `</li>`,
      )
      .join('')}</ul>`;
  }
  if (s.layout === 'list') {
    return `<ul class="entry-list">${items
      .map(
        (e) =>
          `<li class="entry-row" data-reveal><div class="entry-row-main"><h3>${esc(e.title)}</h3>${entryMeta(e)}` +
          (e.details ? `<div class="prose small">${md(e.details)}</div>` : '') +
          more(e.url) +
          `</div>` +
          (e.period ? `<p class="entry-period">${esc(e.period)}</p>` : '') +
          `</li>`,
      )
      .join('')}</ul>`;
  }
  return `<ol class="timeline">${items
    .map(
      (e) =>
        `<li class="tl-item" data-reveal><p class="tl-period">${esc(e.period)}</p><div class="tl-body"><h3>${esc(e.title)}</h3>${entryMeta(e)}` +
        (e.details ? `<div class="prose small">${md(e.details)}</div>` : '') +
        more(e.url) +
        `</div></li>`,
    )
    .join('')}</ol>`;
}

function teaching(s: TeachingSection, c: Content): string {
  const L = c.labels;
  const groups = visible(s.groups).filter((g) => g.institution || g.courses.length);
  return `<div class="teach-groups">${groups
    .map((g) => {
      const href = safeUrl(g.url);
      const name = href ? `<a href="${esc(href)}"${extAttrs(href)}>${esc(g.institution)}</a>` : esc(g.institution);
      const courses = visible(g.courses);
      return (
        `<article class="teach-group" data-reveal><header class="teach-head"><h3>${name}</h3>` +
        (g.period ? `<p class="teach-period">${esc(g.period)}</p>` : '') +
        `</header>` +
        (courses.length
          ? `<table class="teach-table"><thead><tr><th scope="col">${esc(L.colCourse)}</th><th scope="col">${esc(L.colYears)}</th><th scope="col">${esc(L.colFormat)}</th><th scope="col">${esc(L.colLevel)}</th></tr></thead><tbody>${courses
              .map(
                (k) =>
                  `<tr><th scope="row" data-label="${esc(L.colCourse)}">${esc(k.name)}</th>` +
                  `<td data-label="${esc(L.colYears)}">${esc(k.years)}</td>` +
                  `<td data-label="${esc(L.colFormat)}">${k.formats.map((f) => `<span class="fmt">${esc(f)}</span>`).join('')}</td>` +
                  `<td data-label="${esc(L.colLevel)}">${esc(k.level)}</td></tr>`,
              )
              .join('')}</tbody></table>`
          : '') +
        `</article>`
      );
    })
    .join('')}</div>`;
}

function highlightAuthor(authors: string, name: string): string {
  const html = esc(authors);
  const n = name.trim();
  if (!n) return html;
  const pattern = esc(n)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\\\.\s*/g, '\\.\\s*')
    .replace(/\s+/g, '\\s+');
  try {
    return html.replace(new RegExp(pattern, 'gi'), (m) => `<strong class="me">${m}</strong>`);
  } catch {
    return html;
  }
}

const yearNum = (p: Publication) => parseInt(String(p.year).match(/\d{4}/)?.[0] ?? '0', 10);

function publications(s: PublicationsSection, c: Content, ctx: RenderContext): string {
  const L = c.labels;
  let items = visible(s.items);
  if (s.sort === 'year-desc') items = [...items].sort((a, b) => yearNum(b) - yearNum(a));
  if (s.sort === 'year-asc') items = [...items].sort((a, b) => yearNum(a) - yearNum(b));
  if (!items.length) return '';

  // Categories in the order chosen in the dashboard, then any category only found on items.
  const cats = [...s.categories];
  for (const p of items) if (p.category && !cats.includes(p.category)) cats.push(p.category);
  const uncategorised = items.filter((p) => !p.category);
  const groups = cats
    .map((cat) => ({ cat, list: items.filter((p) => p.category === cat) }))
    .filter((g) => g.list.length);
  if (uncategorised.length) groups.push({ cat: '', list: uncategorised });

  const count = (n: number) => `${n} ${esc(n > 1 ? L.pubCountMany : L.pubCountOne)}`;
  const tools =
    (s.showFilter && groups.length > 1) || s.showSearch
      ? `<div class="pub-tools" data-reveal>` +
        (s.showFilter && groups.length > 1
          ? `<div class="chips" role="group" aria-label="${esc(L.filterLabel)}">` +
            `<button type="button" class="chip" data-pub-filter="" aria-pressed="true">${esc(L.filterAll)} <span class="chip-n">${items.length}</span></button>` +
            groups
              .filter((g) => g.cat)
              .map((g) => `<button type="button" class="chip" data-pub-filter="${esc(g.cat)}" aria-pressed="false">${esc(g.cat)} <span class="chip-n">${g.list.length}</span></button>`)
              .join('') +
            `</div>`
          : '') +
        (s.showSearch
          ? `<label class="pub-search"><span class="sr-only">${esc(L.search)}</span>${iconSvg('search', 18)}<input type="search" data-pub-search placeholder="${esc(L.search)}" autocomplete="off"></label>`
          : '') +
        `<p class="pub-count" data-pub-count aria-live="polite" data-one="${esc(L.pubCountOne)}" data-many="${esc(L.pubCountMany)}">${count(items.length)}</p>` +
        `</div>`
      : '';

  let n = 0;
  const pub = (p: Publication) => {
    n++;
    const href = safeUrl(p.url);
    const pdf = mediaUrl(p.pdf, ctx);
    const searchText = [p.title, p.authors, p.venue, p.details, p.year, p.note, p.category].join(' ').toLowerCase();
    const venue = [p.venue ? `<em>${esc(p.venue)}</em>` : '', esc(p.details)].filter(Boolean).join(', ');
    return (
      `<li class="pub" data-cat="${esc(p.category)}" data-search="${esc(searchText)}">` +
      `<p class="pub-year">${s.numbered ? `<span class="pub-n">[${n}]</span>` : ''}${esc(p.year)}</p>` +
      `<div class="pub-body"><p class="pub-title">${inline(p.title)}</p>` +
      (p.authors ? `<p class="pub-authors">${highlightAuthor(p.authors, s.highlight)}</p>` : '') +
      (venue ? `<p class="pub-venue">${venue}${p.note ? `, <span class="pub-note">${esc(p.note)}</span>` : ''}</p>` : p.note ? `<p class="pub-venue"><span class="pub-note">${esc(p.note)}</span></p>` : '') +
      (href || pdf
        ? `<p class="pub-links">` +
          (href ? `<a href="${esc(href)}"${extAttrs(href)}>${iconSvg('external', 16)}${esc(L.linkLabel)}</a>` : '') +
          (pdf ? `<a href="${esc(pdf)}" target="_blank" rel="noopener">${iconSvg('file', 16)}${esc(L.pdfLabel)}</a>` : '') +
          `</p>`
        : '') +
      `</div></li>`
    );
  };

  return (
    `<div class="pubs" data-pubs>${tools}` +
    groups
      .map(
        (g) =>
          `<div class="pub-group" data-pub-group="${esc(g.cat)}">` +
          (g.cat && groups.length > 1 ? `<h3 class="pub-cat">${esc(g.cat)}</h3>` : '') +
          `<ol class="pub-list">${g.list.map(pub).join('')}</ol></div>`,
      )
      .join('') +
    `<p class="pub-empty" data-pub-empty hidden>${esc(L.noResult)}</p></div>`
  );
}

function research(s: ResearchSection, c: Content, ctx: RenderContext): string {
  const L = c.labels;
  const interests = s.interests.length
    ? `<div class="interests" data-reveal>${s.interestsTitle ? `<h3 class="sub-title">${esc(s.interestsTitle)}</h3>` : ''}<ul class="tags">${s.interests
        .map((t) => `<li>${esc(t)}</li>`)
        .join('')}</ul></div>`
    : '';
  const items = visible(s.items);
  const cards = items
    .map((p) => {
      const href = safeUrl(p.url);
      const paras = String(p.summary ?? '').trim().split(/\n\s*\n/).filter(Boolean);
      const summary =
        paras.length > 1
          ? `<div class="prose small">${md(paras[0])}</div><details class="more"><summary>${esc(L.readMore)}</summary><div class="prose small">${md(paras.slice(1).join('\n\n'))}</div></details>`
          : paras.length
            ? `<div class="prose small">${md(paras[0])}</div>`
            : '';
      const meta = [
        p.period ? `<span>${iconSvg('calendar', 16)}${esc(p.period)}</span>` : '',
        p.place ? `<span>${iconSvg('pin', 16)}${esc(p.place)}</span>` : '',
        p.supervisor ? `<span>${iconSvg('users', 16)}${esc(L.supervisor)} : ${esc(p.supervisor)}</span>` : '',
      ].join('');
      return (
        `<article class="project" data-reveal>` +
        img(p.image, p.imageAlt, ctx, 'class="project-img" loading="lazy"') +
        `<div class="project-body">` +
        (p.kind ? `<p class="badge">${esc(p.kind)}</p>` : '') +
        `<h3>${inline(p.title)}</h3>` +
        (meta ? `<p class="project-meta">${meta}</p>` : '') +
        summary +
        (p.keywords.length
          ? `<p class="keywords"><span class="sr-only">${esc(L.keywords)} : </span>${p.keywords.map((k) => `<span class="kw">${esc(k)}</span>`).join('')}</p>`
          : '') +
        (href ? `<a class="more-link" href="${esc(href)}"${extAttrs(href)}>${esc(L.moreInfo)}${iconSvg('arrow', 16)}</a>` : '') +
        `</div></article>`
      );
    })
    .join('');
  return interests + (cards ? `<div class="projects">${cards}</div>` : '');
}

function skills(s: SkillsSection): string {
  const groups = visible(s.groups).filter((g) => g.title || g.items.length);
  return `<div class="skill-groups">${groups
    .map(
      (g) =>
        `<article class="skill-group" data-reveal>${g.title ? `<h3>${esc(g.title)}</h3>` : ''}<ul class="tags">${g.items
          .map((i) => `<li>${esc(i)}</li>`)
          .join('')}</ul></article>`,
    )
    .join('')}</div>`;
}

function languages(s: LanguagesSection): string {
  const items = visible(s.items).filter((l) => l.name);
  return `<ul class="langs">${items
    .map((l) => `<li class="lang" data-reveal><span class="lang-name">${esc(l.name)}</span><span class="lang-level">${esc(l.level)}</span></li>`)
    .join('')}</ul>`;
}

function contact(s: ContactSection, c: Content): string {
  const L = c.labels;
  const email = c.profile.email;
  const validEmail = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email);
  const formReady = s.showForm && /^[\w-]{20,64}$/.test(c.settings.formKey);
  const subject = String(L.formSubject ?? '').trim(); // the sender's name is added after it

  const card =
    (s.showEmail && validEmail
      ? `<div class="contact-email"><p class="contact-label">${iconSvg('mail', 18)}${esc(L.emailLabel)}</p>` +
        `<p class="contact-address"><a href="mailto:${esc(email)}">${esc(email)}</a></p>` +
        `<button type="button" class="btn btn-small btn-ghost" data-copy="${esc(email)}" data-copied="${esc(L.copied)}">${esc(L.copyEmail)}</button>` +
        `<span class="copy-status" aria-live="polite"></span></div>`
      : '') + (s.showLinks ? linkList(c, 'link-list link-list-stacked') : '');

  const form = formReady
    ? `<form class="contact-form" data-form action="https://api.web3forms.com/submit" method="POST" data-ready="yes"` +
      ` data-subject="${esc(subject)}" data-email="${esc(validEmail ? email : '')}" data-sending="${esc(L.formSending)}" data-send="${esc(L.formSend)}"` +
      ` data-sent="${esc(L.formSent)}" data-error="${esc(L.formError)}" data-mailto="${esc(L.formMailto)}">` +
      `<input type="hidden" name="access_key" value="${esc(c.settings.formKey)}">` +
      `<input type="checkbox" name="botcheck" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">` +
      `<label class="field"><span>${esc(L.formName)}</span><input name="name" required autocomplete="name"></label>` +
      `<label class="field"><span>${esc(L.formEmail)}</span><input name="email" type="email" required autocomplete="email"></label>` +
      `<label class="field"><span>${esc(L.formMessage)}</span><textarea name="message" rows="5" required></textarea></label>` +
      `<div class="form-foot"><button class="btn btn-primary" type="submit">${esc(L.formSend)}</button><p class="form-status" role="status"></p></div></form>`
    : validEmail
      ? `<div class="contact-cta"><a class="btn btn-primary" href="mailto:${esc(email)}?subject=${encodeURIComponent(subject)}">${iconSvg('mail', 18)}${esc(L.writeEmail)}</a></div>`
      : '';

  return (
    `<div class="contact-grid">` +
    `<div class="contact-info" data-reveal>${s.body ? `<div class="prose">${md(s.body)}</div>` : ''}${card}</div>` +
    (form ? `<div class="contact-side" data-reveal>${form}</div>` : '') +
    `</div>`
  );
}

function text(s: TextSection, ctx: RenderContext): string {
  const picture = img(s.image, s.imageAlt, ctx);
  return (
    `<div class="text-block${picture ? ` has-img img-${s.imagePosition}` : ''}" data-reveal>` +
    picture +
    `<div class="prose">${md(s.body)}</div></div>`
  );
}

function footer(c: Content, ctx: RenderContext): string {
  const L = c.labels;
  const date = c.settings.showUpdated ? formatDate(ctx.updatedAt, c.settings.lang) : '';
  const year = (ctx.updatedAt ? new Date(ctx.updatedAt) : new Date()).getFullYear();
  return (
    `<footer class="site-footer"><div class="wrap footer-in">` +
    `<div class="footer-main"><p class="footer-name">© ${Number.isFinite(year) ? year : ''} ${esc(c.profile.name)}. ${esc(L.rights)}</p>` +
    (c.settings.footerText ? `<div class="footer-text prose small">${md(c.settings.footerText)}</div>` : '') +
    (date ? `<p class="footer-updated">${esc(L.updated)} : <time datetime="${esc(ctx.updatedAt)}">${esc(date)}</time></p>` : '') +
    `</div><a class="to-top" href="#top">${esc(L.backToTop)} <span aria-hidden="true">↑</span></a>` +
    `</div></footer>`
  );
}
