// Protected photos.
//
// A protected photo is stored as a mosaic: cut into 8 × 8 tiles, shuffled, every other tile turned upside down, each
// tile with a margin of its own surroundings (so that the compression of the file never mixes two tiles). The file on
// its own only shows a jumble. The page puts the tiles back in order on a <canvas>, under a transparent layer: no
// <img> to save, drag or open in a new tab, no "Download image" on a long press, nothing for image search engines.
// (A screenshot stays possible: nothing on a web page can prevent that.)
//
// The file name says that the file is a mosaic, and the size of the real picture: …-veil-800x1000.webp.
// The shuffle is computed from that size, the same way everywhere (build script, browser, dashboard).
// No DOM at the top level: the layout functions also run in Node (scripts/veil-photo.mjs).

export const VEIL = { cols: 8, rows: 8, gutter: 10 };
const VEILED = /-veil-(\d{2,5})x(\d{2,5})\.webp(?:$|[?#])/;

export interface VeilLayout {
  w: number;
  h: number;
  /** Size of a tile in the picture. */
  tw: number;
  th: number;
  /** Size of a tile with its margins, in the mosaic. */
  slotW: number;
  slotH: number;
  /** Size of the mosaic. */
  W: number;
  H: number;
  /** order[i] = place in the mosaic of the tile i of the picture (tiles counted row by row). */
  order: number[];
}

/** [width, height] of the real picture if `url` is a mosaic, otherwise null. */
export function veiledSize(url: string): [number, number] | null {
  const m = String(url ?? '').match(VEILED);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

export function veilLayout(w: number, h: number): VeilLayout {
  const { cols, rows, gutter: g } = VEIL;
  const tw = Math.ceil(w / cols);
  const th = Math.ceil(h / rows);
  const n = cols * rows;
  let seed = (Math.imul(w, 73856093) ^ Math.imul(h, 19349663) ^ 0x5bd1e995) | 0;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return { w, h, tw, th, slotW: tw + 2 * g, slotH: th + 2 * g, W: cols * (tw + 2 * g), H: rows * (th + 2 * g), order };
}

/** Is the tile i turned upside down in the mosaic? */
export const veilFlipped = (L: VeilLayout, i: number) => (i + L.order[i]!) % 2 === 1;

/** Where the tile i is: in the picture (x, y) and its place in the mosaic (sx, sy, top left corner of the margins). */
export function veilTile(L: VeilLayout, i: number) {
  const { cols } = VEIL;
  const s = L.order[i]!;
  return { x: (i % cols) * L.tw, y: Math.floor(i / cols) * L.th, sx: (s % cols) * L.slotW, sy: Math.floor(s / cols) * L.slotH };
}

// ─── Browser only ──────────────────────────────────────────────────────────────

/** Mosaic of a picture (dashboard, before the upload). */
export function veilCanvas(src: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const L = veilLayout(w, h);
  const g = VEIL.gutter;
  // The picture with its edges repeated all around: the margins of the tiles at the border.
  const pad = document.createElement('canvas');
  pad.width = L.tw * VEIL.cols + 2 * g;
  pad.height = L.th * VEIL.rows + 2 * g;
  const p = pad.getContext('2d')!;
  p.imageSmoothingEnabled = false;
  const right = pad.width - g - w;
  const bottom = pad.height - g - h;
  p.drawImage(src, 0, 0, 1, h, 0, g, g, h);
  p.drawImage(src, w - 1, 0, 1, h, g + w, g, right, h);
  p.drawImage(src, 0, 0, w, 1, g, 0, w, g);
  p.drawImage(src, 0, h - 1, w, 1, g, g + h, w, bottom);
  p.drawImage(src, 0, 0, 1, 1, 0, 0, g, g);
  p.drawImage(src, w - 1, 0, 1, 1, g + w, 0, right, g);
  p.drawImage(src, 0, h - 1, 1, 1, 0, g + h, g, bottom);
  p.drawImage(src, w - 1, h - 1, 1, 1, g + w, g + h, right, bottom);
  p.drawImage(src, g, g, w, h);

  const out = document.createElement('canvas');
  out.width = L.W;
  out.height = L.H;
  const o = out.getContext('2d')!;
  o.imageSmoothingEnabled = false;
  for (let i = 0; i < L.order.length; i++) {
    const t = veilTile(L, i);
    o.save();
    if (veilFlipped(L, i)) {
      o.translate(t.sx + L.slotW, t.sy + L.slotH);
      o.rotate(Math.PI);
      o.drawImage(pad, t.x, t.y, L.slotW, L.slotH, 0, 0, L.slotW, L.slotH);
    } else {
      o.drawImage(pad, t.x, t.y, L.slotW, L.slotH, t.sx, t.sy, L.slotW, L.slotH);
    }
    o.restore();
  }
  return out;
}

/** Draws the picture at `url` on the canvas, putting the tiles back in order if it is a mosaic. */
export function drawPhoto(canvas: HTMLCanvasElement, url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onerror = () => reject(new Error('photo'));
    img.onload = () => {
      const size = veiledSize(url);
      const L = size ? veilLayout(size[0], size[1]) : null;
      const mosaic = L && img.naturalWidth === L.W && img.naturalHeight === L.H;
      const w = mosaic ? L.w : img.naturalWidth;
      const h = mosaic ? L.h : img.naturalHeight;
      canvas.width = w;
      canvas.height = h;
      const c = canvas.getContext('2d');
      if (!c) return reject(new Error('canvas'));
      if (!mosaic) {
        c.drawImage(img, 0, 0, w, h);
        return resolve();
      }
      c.imageSmoothingEnabled = false;
      const g = VEIL.gutter;
      for (let i = 0; i < L.order.length; i++) {
        const t = veilTile(L, i);
        if (veilFlipped(L, i)) {
          c.save();
          c.translate(t.x + L.tw, t.y + L.th);
          c.rotate(Math.PI);
          c.drawImage(img, t.sx + g, t.sy + g, L.tw, L.th, 0, 0, L.tw, L.th);
          c.restore();
        } else {
          c.drawImage(img, t.sx + g, t.sy + g, L.tw, L.th, t.x, t.y, L.tw, L.th);
        }
      }
      resolve();
    };
    img.src = url;
  });
}

/** The address is kept out of plain sight in the page (it is not a secret: only a small extra step). */
export const hideUrl = (url: string) => btoa(String.fromCharCode(...new TextEncoder().encode(url)));
export const showUrl = (s: string) => {
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0)));
  } catch {
    return '';
  }
};
