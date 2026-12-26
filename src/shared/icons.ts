// Small inline icons (no extra download).
// Astro sites use <Icon name="…" /> (Icon.astro); browser-rendered pages use iconSvg("…").

type IconDef =
  | { kind: 'stroke'; d: string }
  | { kind: 'fill'; d: string }
  | { kind: 'raw'; fill: string; body: string };

export const ICONS: Record<string, IconDef> = {
  download: { kind: 'stroke', d: 'M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M4 20h16' },
  arrow: { kind: 'stroke', d: 'M5 12h14m0 0l-6-6m6 6l-6 6' },
  mail: { kind: 'stroke', d: 'M4 6h16v12H4zM4 7l8 6 8-6' },
  flask: { kind: 'stroke', d: 'M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.4 2h11.2A1.5 1.5 0 0 0 19 19l-5-10V3M7.5 15h9' },
  code: { kind: 'stroke', d: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16' },
  external: { kind: 'stroke', d: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5' },
  book: { kind: 'stroke', d: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5' },
  close: { kind: 'stroke', d: 'M6 6l12 12M18 6L6 18' },
  chevron: { kind: 'stroke', d: 'M6 9l6 6 6-6' },
  search: { kind: 'stroke', d: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13M15.2 15.2L20 20' },
  // Added for the academic portfolio
  cap: { kind: 'stroke', d: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6' },
  users: { kind: 'stroke', d: 'M16 20v-1.5A3.5 3.5 0 0 0 12.5 15h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.15a3.5 3.5 0 0 1 0 6.7' },
  file: { kind: 'stroke', d: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6' },
  pin: { kind: 'stroke', d: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z' },
  calendar: { kind: 'stroke', d: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4' },
  globe: { kind: 'stroke', d: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z' },
  link: { kind: 'stroke', d: 'M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1' },
  github: {
    kind: 'fill',
    d: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  },
  linkedin: {
    kind: 'fill',
    d: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  },
  orcid: {
    kind: 'raw',
    fill: 'none',
    body:
      '<circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.8"></circle>' +
      '<path d="M8.2 7.5v9M8.2 7.5h0M11 7.5h2.6a4.5 4.5 0 0 1 0 9H11z" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path>',
  },
  scholar: { kind: 'stroke', d: 'M12 3L2 9l10 6 10-6zM6 11.5V16c3.5 3 8.5 3 12 0v-4.5' },
  researchgate: { kind: 'stroke', d: 'M4 4h16v16H4zM9 16V8h2.5a2 2 0 0 1 0 4H9m2.5 0L14 16M14.5 9.5h2.5v2.5' },
};

export const ICON_NAMES = Object.keys(ICONS);

/** The SVG markup of an icon, as a string (empty string for an unknown name). Decorative: hidden from screen readers. */
export function iconSvg(name: string, size = 20): string {
  const icon = ICONS[name];
  if (!icon) return '';
  const head = `<svg viewBox="0 0 24 24" width="${size}" height="${size}"`;
  const tail = ' aria-hidden="true" focusable="false">';
  if (icon.kind === 'stroke')
    return `${head} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"${tail}<path d="${icon.d}"></path></svg>`;
  if (icon.kind === 'fill') return `${head} fill="currentColor"${tail}<path d="${icon.d}"></path></svg>`;
  return `${head} fill="${icon.fill}"${tail}${icon.body}</svg>`;
}
