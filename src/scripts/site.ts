// Browser side of the public page:
//  • shows the latest PUBLISHED content from Supabase if it is newer than the one built into the page
//    (so changes made in the dashboard appear without rebuilding the site);
//  • in the dashboard preview (?preview=1), shows the draft sent by the dashboard instead;
//  • menu, light/dark switch, publication filter and search, copy e-mail, contact form.
import { initUi } from '../shared/ui-core';
import { initForms } from '../shared/forms-core';
import { normalize } from '../lib/defaults';
import { headInfo, renderApp } from '../lib/render';
import { themeCss } from '../lib/theme';
import { drawPhoto, showUrl } from '../lib/veil';
import { initVision } from './vision';

interface Config {
  supabaseUrl: string;
  anonKey: string;
  mediaBase: string;
  assetBase: string;
  revision: number;
  updatedAt: string | null;
}
interface Published {
  data: unknown;
  revision: number;
  updated_at: string;
}

const cfg: Config = JSON.parse(document.getElementById('site-config')?.textContent || '{}');
const root = document.documentElement;
const app = document.getElementById('app') as HTMLElement;
const isPreview = new URLSearchParams(location.search).has('preview');
const CACHE_KEY = 'il-published'; // namespaced: another site may share this web address
let stopUi: (() => void) | null = null;
let stopVision: (() => void) | null = null;

// ─── Rendering ───────────────────────────────────────────────────────────────
function setMeta(selector: string, attr: string, value: string) {
  const el = document.head.querySelector<HTMLElement>(selector);
  if (el) el.setAttribute(attr, value);
}

function apply(data: unknown, updatedAt: string | null) {
  const content = normalize(data);
  const ctx = { mediaBase: cfg.mediaBase, assetBase: cfg.assetBase, updatedAt: updatedAt ?? undefined, preview: isPreview };
  const head = headInfo(content, ctx);
  document.title = head.title;
  root.lang = head.lang;
  root.dataset.themeMode = content.theme.mode;
  setMeta('meta[name=description]', 'content', head.description);
  setMeta('meta[name=robots]', 'content', head.robots);
  setMeta('meta[property="og:title"]', 'content', head.title);
  setMeta('meta[property="og:description"]', 'content', head.description);
  const icon = document.head.querySelector<HTMLLinkElement>('link[data-favicon]');
  if (icon) icon.href = head.favicon || new URL('favicon.svg', document.baseURI.replace(/[?#].*$/, '')).href;
  const style = document.getElementById('theme-css');
  if (style) style.textContent = themeCss(content.theme);
  app.innerHTML = renderApp(content, ctx);
  afterRender();
}

/** Links in a row if they fit on one line, menu button otherwise (phones, many sections, large text). */
let headerWidth = -1;
function fitHeader() {
  const header = document.querySelector<HTMLElement>('.site-header');
  const row = header?.querySelector<HTMLElement>('.header-in');
  if (!header || !row) return;
  // Measured without the menu's fade, so that the closed menu never shows for a moment.
  header.setAttribute('data-measuring', '');
  header.removeAttribute('data-compact');
  const compact = innerWidth <= 700 || row.scrollWidth > row.clientWidth;
  header.toggleAttribute('data-compact', compact);
  void header.offsetWidth;
  header.removeAttribute('data-measuring');
  headerWidth = innerWidth;
  if (!compact) setMenu(false);
}
// On phones the height changes when the address bar hides: only a change of width can change the header.
addEventListener('resize', () => innerWidth !== headerWidth && fitHeader());
document.fonts?.addEventListener('loadingdone', fitHeader);

function afterRender() {
  fitHeader();
  stopUi?.();
  stopUi = initUi({ reveal: !isPreview });
  stopVision?.();
  stopVision = initVision(app);
  drawPortraits();
  syncThemeButton();
}

// ─── Protected photo (lib/veil.ts) ────────────────────────────────────────────
function drawPortraits() {
  app.querySelectorAll<HTMLCanvasElement>('canvas[data-photo]').forEach((canvas) => {
    const figure = canvas.closest('figure');
    drawPhoto(canvas, showUrl(canvas.dataset.photo ?? ''))
      .then(() => figure?.classList.add('is-drawn'))
      .catch(() => figure?.classList.add('is-missing'));
  });
}
// No menu "Save image", no dragging, no selection over the photo (long press on phones: CSS).
for (const type of ['contextmenu', 'dragstart', 'selectstart'] as const) {
  document.addEventListener(type, (e) => {
    if ((e.target as Element | null)?.closest?.('[data-protected]')) e.preventDefault();
  });
}

const reveal = () => root.classList.remove('is-pending');

// ─── Light / dark switch (only shown when the theme mode is "visitor's choice") ─
function effectiveTheme(): 'light' | 'dark' {
  const forced = root.getAttribute('data-theme');
  if (forced === 'light' || forced === 'dark') return forced;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function syncThemeButton() {
  const btn = document.querySelector<HTMLButtonElement>('[data-theme-toggle]');
  btn?.setAttribute('aria-pressed', String(effectiveTheme() === 'dark'));
}

// ─── Menu (phones) ───────────────────────────────────────────────────────────
function setMenu(open: boolean) {
  const header = document.querySelector<HTMLElement>('.site-header');
  const btn = document.querySelector<HTMLButtonElement>('[data-menu]');
  if (!header || !btn) return;
  header.toggleAttribute('data-menu-open', open);
  btn.setAttribute('aria-expanded', String(open));
  btn.setAttribute('aria-label', (open ? btn.dataset.labelClose : btn.dataset.labelOpen) || '');
}

// ─── Publications: filter + search ───────────────────────────────────────────
function filterPublications(box: HTMLElement) {
  const active = box.querySelector<HTMLElement>('[data-pub-filter][aria-pressed="true"]')?.dataset.pubFilter ?? '';
  const words = (box.querySelector<HTMLInputElement>('[data-pub-search]')?.value ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  box.querySelectorAll<HTMLElement>('.pub').forEach((li) => {
    const ok = (!active || li.dataset.cat === active) && words.every((w) => (li.dataset.search ?? '').includes(w));
    li.hidden = !ok;
    if (ok) shown++;
  });
  box.querySelectorAll<HTMLElement>('[data-pub-group]').forEach((g) => {
    g.hidden = !g.querySelector('.pub:not([hidden])');
  });
  const count = box.querySelector<HTMLElement>('[data-pub-count]');
  if (count) count.textContent = `${shown} ${shown > 1 ? count.dataset.many : count.dataset.one}`;
  const empty = box.querySelector<HTMLElement>('[data-pub-empty]');
  if (empty) empty.hidden = shown > 0;
}

// ─── Events (delegated: they keep working after the content is re-rendered) ──
document.addEventListener('click', (e) => {
  const target = e.target as Element;

  const menuBtn = target.closest('[data-menu]');
  if (menuBtn) return setMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
  if (target.closest('#site-nav a')) setMenu(false);

  if (target.closest('[data-theme-toggle]')) {
    const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try {
      localStorage.setItem('il-theme', next);
    } catch {
      /* private mode */
    }
    return syncThemeButton();
  }

  const chip = target.closest<HTMLElement>('[data-pub-filter]');
  if (chip) {
    const box = chip.closest<HTMLElement>('[data-pubs]')!;
    box.querySelectorAll('[data-pub-filter]').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    return filterPublications(box);
  }

  const copy = target.closest<HTMLElement>('[data-copy]');
  if (copy) {
    const status = copy.parentElement?.querySelector('.copy-status');
    navigator.clipboard?.writeText(copy.dataset.copy || '').then(
      () => {
        if (status) status.textContent = copy.dataset.copied || '';
        setTimeout(() => status && (status.textContent = ''), 2500);
      },
      () => {},
    );
  }
});

document.addEventListener('input', (e) => {
  const input = (e.target as Element).closest?.('[data-pub-search]');
  if (input) filterPublications(input.closest<HTMLElement>('[data-pubs]')!);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.querySelector('.site-header[data-menu-open]')) {
    setMenu(false);
    document.querySelector<HTMLElement>('[data-menu]')?.focus();
  }
});

matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', syncThemeButton);

// ─── Start ───────────────────────────────────────────────────────────────────
async function fetchPublished(): Promise<Published | null> {
  if (!cfg.supabaseUrl || !cfg.anonKey) return null;
  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/site_content?id=eq.published&select=data,revision,updated_at`, {
    headers: { apikey: cfg.anonKey },
    cache: 'no-store',
    signal: AbortSignal.timeout?.(5000),
  });
  if (!res.ok) return null;
  const [row] = (await res.json()) as Published[];
  return row && row.data && typeof row.data === 'object' && Object.keys(row.data).length ? row : null;
}

function scrollToHash() {
  if (!location.hash) return;
  const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  el?.scrollIntoView();
}

initForms();

if (isPreview) {
  // Section being edited in the dashboard: shown again when the preview changes size (device buttons).
  let focusSection = '';
  let pendingScroll = false; // the section does not exist yet (just added): scroll when it arrives
  const scrollToSection = (smooth: boolean) => {
    const el = focusSection && document.getElementById(focusSection);
    const header = document.querySelector<HTMLElement>('.site-header')?.offsetHeight ?? 0;
    pendingScroll = !el;
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - header - 8, behavior: smooth ? 'smooth' : 'auto' });
  };
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => scrollToSection(false), 150);
  });
  // Dashboard preview: only accept messages from the dashboard page (same site, parent window).
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== window.parent) return;
    const msg = e.data as { type?: string; content?: unknown; updatedAt?: string; section?: string; smooth?: boolean };
    if (msg?.type === 'il-preview' && msg.content) {
      const y = window.scrollY;
      apply(msg.content, msg.updatedAt ?? new Date().toISOString());
      window.scrollTo(0, y);
      reveal();
      if (pendingScroll) scrollToSection(true);
    } else if (msg?.type === 'il-scroll' && msg.section) {
      // Scroll only this frame (scrollIntoView would also scroll the dashboard around it), and only once
      // the page has loaded: the browser's own scroll restoration would otherwise cancel it.
      focusSection = msg.section;
      if (document.readyState === 'complete') scrollToSection(!!msg.smooth);
      else window.addEventListener('load', () => setTimeout(() => scrollToSection(false), 50), { once: true });
    }
  });
  history.scrollRestoration = 'manual';
  // Forms do nothing in the preview.
  document.addEventListener('submit', (e) => e.preventDefault(), true);
  afterRender();
  window.parent?.postMessage({ type: 'il-preview-ready' }, location.origin);
} else {
  let shown = cfg.revision;
  // 1. A newer version seen on a previous visit: show it at once.
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null') as Published | null;
    if (cached?.data && cached.revision !== shown && (cfg.revision === 0 || cached.revision > cfg.revision)) {
      apply(cached.data, cached.updated_at);
      shown = cached.revision;
      scrollToHash();
      reveal();
    }
  } catch {
    /* ignore a damaged cache */
  }
  if (!stopUi) afterRender();
  // 2. Ask the database for the current publication.
  fetchPublished()
    .then((row) => {
      if (!row) return;
      if (row.revision !== shown) {
        apply(row.data, row.updated_at);
        scrollToHash();
      }
      try {
        if (row.revision !== cfg.revision) localStorage.setItem(CACHE_KEY, JSON.stringify(row));
        else localStorage.removeItem(CACHE_KEY);
      } catch {
        /* storage full or disabled */
      }
    })
    .catch(() => {
      /* offline or database paused: the built-in version stays */
    })
    .finally(reveal);
}
