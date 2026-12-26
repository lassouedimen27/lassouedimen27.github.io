// Safe text formatting for everything typed in the dashboard.
// Every character is escaped first; only these few marks become HTML:
//   **bold**   *italic*   [link text](https://…)   blank line = new paragraph   "- " at line start = bullet list
// So nothing typed in the dashboard can inject HTML or scripts into the public site.

const ENT: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ENT[c]);
}

function unesc(s: string): string {
  return s.replace(/&(amp|lt|gt|quot|#39);/g, (m) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" })[m] ?? m);
}

/** A link target that is safe to put in href: http(s), mailto, tel, or an in-page #anchor. Anything else → ''. */
export function safeUrl(raw: unknown): string {
  const url = String(raw ?? '').trim();
  if (!url) return '';
  if (/^#[\w-]*$/.test(url)) return url;
  if (/^mailto:[^\s<>"]+$/i.test(url)) return url;
  if (/^tel:[+\d\s().-]+$/i.test(url)) return url;
  try {
    const u = new URL(url);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch {
    /* not a URL */
  }
  // "www.example.com" or "doi.org/…" typed without https://
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(url)) return safeUrl('https://' + url);
  return '';
}

export const isExternal = (href: string) => /^https?:/i.test(href);
export const extAttrs = (href: string) => (isExternal(href) ? ' target="_blank" rel="noopener noreferrer"' : '');

/** One line of text with **bold**, *italic* and [links](…). */
export function inline(text: unknown): string {
  let s = esc(text);
  s = s.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (_m, label: string, url: string) => {
    const href = safeUrl(unesc(url));
    return href ? `<a href="${esc(href)}"${extAttrs(href)}>${label}</a>` : label;
  });
  s = s.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*\w])\*([^*\n]+?)\*(?![*\w])/g, '$1<em>$2</em>');
  return s;
}

/** Several paragraphs and bullet lists. */
export function md(text: unknown): string {
  const src = String(text ?? '').replace(/\r\n?/g, '\n').trim();
  if (!src) return '';
  return src
    .split(/\n\s*\n/)
    .map((block) => {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length && lines.every((l) => /^[-•*]\s+/.test(l))) {
        return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^[-•*]\s+/, ''))}</li>`).join('')}</ul>`;
      }
      return `<p>${lines.map(inline).join('<br>')}</p>`;
    })
    .join('');
}

/** Plain text (no marks), e.g. for meta descriptions. */
export function plain(text: unknown): string {
  return String(text ?? '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*?([^*]+)\*\*?/g, '$1')
    .replace(/^[-•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}
