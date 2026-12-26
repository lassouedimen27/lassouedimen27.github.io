// The animation under the presentation: her research at work. A person is followed frame by frame, the way a
// pose-estimation model sees them (joints and bones), and their action is recognised as it changes: they walk in,
// wave hello, then run off. The paths of the hands, the feet and the head trail behind them, as in the
// trajectory-based methods of action recognition, and the last poses stay faintly behind, as on a chronophotograph.
// Beside it (below on phones), the score of each action.
//
// Opening: a scan line sweeps the screen, the joints light up one by one, the bones join them, the detection box
// locks on, and the action is recognised when the person starts to walk.
// A click (or a tap) on it while the person walks: they stop and wave.
// Drawn on a <canvas> with the colours and fonts of the theme. With "reduce motion" and in the dashboard preview: one
// still frame. Paused when out of sight, and the button stops it (rule: moving content can be paused).

type Pt = [number, number];
type Two = [number, number]; // [near side, far side]
type ActionId = 'stand' | 'walk' | 'wave' | 'run';
interface Pose {
  lean: number;
  hip: Two;
  knee: Two;
  ankle: Two;
  sh: Two;
  el: Two;
  lift: number;
}
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const TAU = Math.PI * 2;
const rad = (d: number) => (d * Math.PI) / 180;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const easeOut = (v: number) => 1 - (1 - clamp01(v)) ** 3;
const easeInOut = (v: number) => {
  const x = clamp01(v);
  return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
};
const easeBack = (v: number) => {
  const x = clamp01(v) - 1;
  return 1 + 2.70158 * x ** 3 + 1.70158 * x ** 2;
};
/** A smooth bump around `at` in a cycle that repeats every 1. */
const bump = (t: number, at: number, w: number) => {
  const d = Math.abs(((((t - at) % 1) + 1.5) % 1) - 0.5);
  return Math.exp(-((d / w) ** 2));
};

// ─── The body ───────────────────────────────────────────────────────────────────
// Angles in degrees from the vertical, forward +. Lengths in body units (a person is about 165 units tall).
const THIGH = 37;
const SHANK = 37;
const FOOT = 14;
const TRUNK = 46;
const UPPER = 26;
const FORE = 24;
const NECK = 11;
const HEAD = 9;
const TALL = THIGH + SHANK + TRUNK + NECK + 2 * HEAD + 8;

const walkLeg = (t: number) => [
  9 + 21 * Math.cos(TAU * t),
  4 + 13 * bump(t, 0.14, 0.08) + 56 * bump(t, 0.72, 0.12),
  -6 * bump(t, 0.06, 0.05) + 9 * bump(t, 0.42, 0.12) - 20 * bump(t, 0.63, 0.07),
];
const runLeg = (t: number) => [
  14 + 34 * Math.cos(TAU * t),
  18 + 92 * bump(t, 0.66, 0.15) + 22 * bump(t, 0.12, 0.07),
  8 * bump(t, 0.4, 0.1) - 18 * bump(t, 0.62, 0.08),
];
const legs = (leg: (t: number) => number[], t: number) => {
  const a = leg(t);
  const b = leg(t + 0.5);
  return { hip: [a[0]!, b[0]!] as Two, knee: [a[1]!, b[1]!] as Two, ankle: [a[2]!, b[2]!] as Two };
};

/** period: seconds per cycle; stride: distance covered per cycle (body units). */
const ACTIONS: Record<ActionId, { period: number; stride: number; pose: (t: number) => Pose }> = {
  stand: {
    period: 2.6,
    stride: 0,
    pose: (t) => ({ lean: 1 + 0.8 * Math.sin(TAU * t), hip: [3, -3], knee: [5, 3], ankle: [0, 0], sh: [-5, 7], el: [12, 14], lift: 0 }),
  },
  walk: {
    period: 1.05,
    stride: 138,
    pose: (t) => {
      const arm = (u: number) => -19 * Math.cos(TAU * u) - 2;
      return { lean: 3, ...legs(walkLeg, t), sh: [arm(t), arm(t + 0.5)], el: [24, 24], lift: 0 };
    },
  },
  wave: {
    period: 0.8,
    stride: 0,
    pose: (t) => ({ lean: 1, hip: [3, -3], knee: [5, 3], ankle: [0, 0], sh: [128, -4], el: [50 + 26 * Math.sin(TAU * t), 12], lift: 0 }),
  },
  run: {
    period: 0.68,
    stride: 250,
    pose: (t) => {
      const arm = (u: number) => -34 * Math.cos(TAU * u) + 6;
      return { lean: 12, ...legs(runLeg, t), sh: [arm(t), arm(t + 0.5)], el: [86, 86], lift: 8 * Math.max(0, Math.sin(TAU * 2 * (t - 0.18))) };
    },
  },
};
const mixTwo = (a: Two, b: Two, k: number): Two => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
const mixPose = (a: Pose, b: Pose, k: number): Pose => ({
  lean: mix(a.lean, b.lean, k),
  hip: mixTwo(a.hip, b.hip, k),
  knee: mixTwo(a.knee, b.knee, k),
  ankle: mixTwo(a.ankle, b.ankle, k),
  sh: mixTwo(a.sh, b.sh, k),
  el: mixTwo(a.el, b.el, k),
  lift: mix(a.lift, b.lift, k),
});

// Joints: 0 head, 1 neck, 2 hip, 3 elbow, 4 wrist, 5 far elbow, 6 far wrist, 7 knee, 8 ankle, 9 toe,
// 10 far knee, 11 far ankle, 12 far toe.
const FAR_BONES: Pt[] = [[2, 10], [10, 11], [11, 12], [1, 5], [5, 6]];
const NEAR_BONES: Pt[] = [[2, 1], [2, 7], [7, 8], [8, 9], [1, 3], [3, 4]];
const FAR_JOINTS = new Set([5, 6, 10, 11, 12]);
const POP_ORDER = [1, 2, 0, 3, 5, 7, 10, 4, 6, 8, 11, 9, 12]; // the joints light up from the trunk outwards
const TRAILS = [4, 6, 9, 12, 0]; // hands, feet, head
const TRAIL_LEN = 26;
const GHOSTS = 7; // earlier poses kept on screen
const GHOST_EVERY = 0.11; // seconds between two of them

/** Joints in pixels: hip at x, the lower foot on the ground. */
function joints(p: Pose, x: number, ground: number, s: number): Pt[] {
  const at = (o: Pt, len: number, deg: number): Pt => [o[0] + len * Math.sin(rad(deg)), o[1] + len * Math.cos(rad(deg))];
  const hip: Pt = [0, 0];
  const neck: Pt = [TRUNK * Math.sin(rad(p.lean)), -TRUNK * Math.cos(rad(p.lean))];
  const head: Pt = [neck[0] + (NECK + HEAD) * Math.sin(rad(p.lean + 3)), neck[1] - (NECK + HEAD) * Math.cos(rad(p.lean + 3))];
  const leg = (i: 0 | 1) => {
    const knee = at(hip, THIGH, p.hip[i]);
    const ankle = at(knee, SHANK, p.hip[i] - p.knee[i]);
    return [knee, ankle, at(ankle, FOOT, p.hip[i] - p.knee[i] + 90 + p.ankle[i])];
  };
  const arm = (i: 0 | 1) => {
    const elbow = at(neck, UPPER, p.sh[i]);
    return [elbow, at(elbow, FORE, p.sh[i] + p.el[i])];
  };
  const [k0, a0, t0] = leg(0);
  const [k1, a1, t1] = leg(1);
  const [e0, w0] = arm(0);
  const [e1, w1] = arm(1);
  const all: Pt[] = [head, neck, hip, e0!, w0!, e1!, w1!, k0!, a0!, t0!, k1!, a1!, t1!];
  const low = Math.max(a0![1], a1![1], t0![1], t1![1]);
  const dy = -low - p.lift;
  return all.map(([u, v]) => [x + u * s, ground + (v + dy) * s]);
}

// ─── Colours and words, read from the page ──────────────────────────────────────
interface Look {
  ink: string;
  muted: string;
  line: string;
  accent: string;
  accent2: string;
  tint: string;
  surface: string;
  accentText: string;
  head: string;
  body: string;
}
function readLook(el: HTMLElement): Look {
  const cs = getComputedStyle(el);
  const v = (n: string, d: string) => cs.getPropertyValue(n).trim() || d;
  return {
    ink: v('--ink', '#1f1f1f'),
    muted: v('--muted', '#555'),
    line: v('--line', '#ddd'),
    accent: v('--accent', '#3e6614'),
    accent2: v('--accent-2', '#3d8b33'),
    tint: v('--tint', '#bbd536'),
    surface: v('--surface', '#fff'),
    accentText: v('--accent-text', '#fff'),
    head: v('--font-head', 'Georgia, serif'),
    body: v('--font-body', 'system-ui, sans-serif'),
  };
}

const CLASSES: ActionId[] = ['walk', 'wave', 'run'];

// ─── One animation ──────────────────────────────────────────────────────────────
function start(fig: HTMLElement): () => void {
  const canvas = fig.querySelector('canvas');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return () => {};
  const btn = fig.querySelector<HTMLButtonElement>('[data-vision-toggle]');
  const word = (k: string) => fig.getAttribute(`data-l-${k}`) || '';
  const names: Record<string, string> = { walk: word('walk'), wave: word('wave'), run: word('run') };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const animate = fig.hasAttribute('data-animate') && !reduce.matches;

  let W = 0;
  let H = 0;
  let dpr = 1;
  let stage: Rect = { x: 0, y: 0, w: 0, h: 0 };
  let read: Rect = { x: 0, y: 0, w: 0, h: 0 };
  let side = true;
  let look = readLook(fig);

  // The scene.
  const sim = {
    clock: 0, // seconds of animation (stops with the pause)
    x: 0,
    action: 'stand' as ActionId,
    prev: 'stand' as ActionId,
    k: 1,
    blend: 0.5,
    timer: 0,
    loop: 0,
    phase: { stand: 0, walk: 0.15, wave: 0, run: 0 } as Record<ActionId, number>,
    probs: [1 / 3, 1 / 3, 1 / 3],
    trails: TRAILS.map(() => [] as Pt[]),
    ghosts: [] as Pt[][],
    ghostAt: 0,
    box: null as null | [number, number, number, number],
    opened: !animate, // the still frame shows everything at once
    placed: false,
  };
  const scale = () => (stage.h * 0.58) / TALL;
  const ground = () => stage.y + stage.h * 0.83;
  const go = (a: ActionId, blend: number) => {
    sim.prev = sim.action;
    sim.action = a;
    sim.k = 0;
    sim.blend = blend;
    sim.timer = 0;
  };
  const pose = () => mixPose(ACTIONS[sim.prev].pose(sim.phase[sim.prev]), ACTIONS[sim.action].pose(sim.phase[sim.action]), easeInOut(sim.k));

  function update(dt: number) {
    const s = scale();
    if (!sim.placed) {
      sim.x = stage.x + stage.w * (animate ? 0.2 : 0.14);
      sim.placed = true;
    }
    sim.clock += dt;
    sim.timer += dt;
    for (const a of Object.keys(ACTIONS) as ActionId[]) sim.phase[a] = (sim.phase[a] + dt / ACTIONS[a].period) % 1;
    sim.k = Math.min(1, sim.k + dt / sim.blend);
    const speed = (a: ActionId) => (ACTIONS[a].stride / ACTIONS[a].period) * s;
    sim.x += mix(speed(sim.prev), speed(sim.action), easeInOut(sim.k)) * dt;

    // The story: stand still (opening) → walk → stop and wave → run off → come back walking. (The still frame: walking.)
    if (!animate) {
      // no change of action
    } else if (sim.action === 'stand' && sim.clock > 1.75) go('walk', 0.7);
    else if (sim.action === 'walk' && sim.k >= 1 && sim.x >= stage.x + stage.w * (sim.loop % 2 ? 0.36 : 0.52)) go('wave', 0.45);
    else if (sim.action === 'wave' && sim.timer >= 2.9) go('run', 0.4);
    if (sim.x > stage.x + stage.w + 80 * s) {
      sim.x = stage.x - 80 * s;
      sim.action = sim.prev = 'walk';
      sim.k = 1;
      sim.loop++;
      sim.box = null;
      sim.trails.forEach((t) => (t.length = 0));
      sim.ghosts.length = 0;
    }

    // Scores of the three actions: hesitant at first, then sure of the action being done.
    const w = easeInOut(sim.k);
    const target = CLASSES.map((c, i) => {
      const jitter = 0.012 * Math.sin(sim.clock * (5.3 + i) + i * 2.1);
      if (sim.action === 'stand' && sim.prev === 'stand') return 1 / 3 + 0.05 * Math.sin(sim.clock * (6 + i * 1.7) + i * 2);
      return Math.max(0.004, 0.012 + 0.95 * ((c === sim.action ? w : 0) + (c === sim.prev ? 1 - w : 0)) + jitter);
    });
    const sum = target.reduce((a, b) => a + b, 0);
    const follow = 1 - Math.exp(-dt * 4.5);
    sim.probs = sim.probs.map((p, i) => p + (target[i]! / sum - p) * follow);

    const pts = joints(pose(), sim.x, ground(), s);
    if (sim.clock - sim.ghostAt >= GHOST_EVERY) {
      sim.ghostAt = sim.clock;
      sim.ghosts.push(pts);
      if (sim.ghosts.length > GHOSTS) sim.ghosts.shift();
    }
    TRAILS.forEach((j, i) => {
      const t = sim.trails[i]!;
      t.push(pts[j]!);
      if (t.length > TRAIL_LEN) t.shift();
    });
    const pad = HEAD * s + 10;
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const box: [number, number, number, number] = [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + 6];
    const f = 1 - Math.exp(-dt * 14);
    sim.box = sim.box ? (sim.box.map((v, i) => v + (box[i]! - v) * f) as typeof box) : box;
  }

  // ─── Drawing ───
  const font = (size: number, weight = 600, family = look.body, italic = false) => `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`;
  const spaced = (em: number) => {
    if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${em}em`;
  };

  function draw() {
    const c = ctx!;
    const s = scale();
    const t = sim.opened ? 99 : sim.clock; // time since the opening began
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);

    // Stage: calibration dots, ground with a ruler, scan line.
    const sweep = sim.opened ? -1 : easeInOut(t / 1.15);
    const scanX = stage.x + stage.w * sweep;
    c.save();
    c.beginPath();
    c.rect(stage.x, stage.y, stage.w, stage.h);
    c.clip();
    c.fillStyle = look.ink;
    c.globalAlpha = 0.13;
    const step = 24;
    const gy = ground();
    for (let y = stage.y + step / 2; y < gy - 4; y += step)
      for (let x = stage.x + step / 2; x < stage.x + stage.w; x += step) if (sweep < 0 || sweep >= 1 || x < scanX) c.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
    c.globalAlpha = 0.5;
    c.fillStyle = look.line;
    c.fillRect(stage.x, gy, sweep >= 0 && sweep < 1 ? scanX - stage.x : stage.w, 1);
    c.globalAlpha = 0.35;
    for (let x = stage.x + 12; x < (sweep >= 0 && sweep < 1 ? scanX : stage.x + stage.w); x += 32) c.fillRect(x, gy + 1, 1, x % 160 < 32 ? 7 : 4);

    // The scan line: during the opening, then every few seconds.
    const every = 6.5;
    const sx = sweep >= 0 && sweep < 1 ? scanX : sim.clock % every < 1.5 && sim.clock > 3 ? stage.x + stage.w * easeInOut((sim.clock % every) / 1.5) : -1;
    if (sx >= 0) {
      const band = c.createLinearGradient(sx - 90, 0, sx, 0);
      band.addColorStop(0, 'rgba(0,0,0,0)');
      band.addColorStop(1, look.tint);
      c.globalAlpha = 0.28;
      c.fillStyle = band;
      c.fillRect(sx - 90, stage.y, 90, stage.h);
      c.globalAlpha = 0.8;
      c.fillStyle = look.accent;
      c.fillRect(sx - 1, stage.y, 1.5, stage.h);
    }

    // Earlier poses, fainter and fainter, then the trails of the hands, the feet and the head.
    const reveal = easeOut((t - 1.3) / 0.8);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = look.accent2;
    c.lineWidth = Math.max(1.2, 1.7 * s);
    sim.ghosts.forEach((g, i) => {
      c.globalAlpha = reveal * (0.05 + 0.2 * ((i + 1) / sim.ghosts.length) ** 2);
      c.beginPath();
      for (const [a, b] of [...FAR_BONES, ...NEAR_BONES]) {
        c.moveTo(g[a]![0], g[a]![1]);
        c.lineTo(g[b]![0], g[b]![1]);
      }
      c.stroke();
      c.beginPath();
      c.arc(g[0]![0], g[0]![1], HEAD * s * 0.8, 0, TAU);
      c.stroke();
    });
    c.lineWidth = Math.max(1.5, 2 * s);
    for (const trail of sim.trails) {
      for (let i = 1; i < trail.length; i++) {
        c.globalAlpha = reveal * 0.75 * (i / trail.length) ** 1.5;
        c.beginPath();
        c.moveTo(trail[i - 1]![0], trail[i - 1]![1]);
        c.lineTo(trail[i]![0], trail[i]![1]);
        c.stroke();
      }
    }

    // The person: far side, trunk and near side, joints.
    const pts = joints(pose(), sim.x, gy, s);
    const popAt = (j: number) => easeBack((t - 0.35 - POP_ORDER.indexOf(j) * 0.05) / 0.32);
    const bones = easeOut((t - 0.9) / 0.5);
    const line = (bonesList: Pt[], alpha: number, width: number) => {
      c.globalAlpha = alpha;
      c.lineWidth = width;
      c.strokeStyle = look.accent;
      for (const [a, b] of bonesList) {
        const p = pts[a]!;
        const q = pts[b]!;
        c.beginPath();
        c.moveTo(p[0], p[1]);
        c.lineTo(mix(p[0], q[0], bones), mix(p[1], q[1], bones));
        c.stroke();
      }
    };
    // Shadow on the ground.
    c.globalAlpha = 0.1 * bones;
    c.fillStyle = look.ink;
    c.beginPath();
    c.ellipse(sim.x + 6 * s, gy + 1, 34 * s, 4 * s, 0, 0, TAU);
    c.fill();
    if (bones > 0) {
      line(FAR_BONES, 0.38, 4 * s);
      line(NEAR_BONES, 1, 4.6 * s);
      // neck to head
      const n = pts[1]!;
      const h = pts[0]!;
      const d = Math.hypot(h[0] - n[0], h[1] - n[1]);
      const k = (d - HEAD * s) / d;
      c.globalAlpha = 1;
      c.beginPath();
      c.moveTo(n[0], n[1]);
      c.lineTo(mix(n[0], n[0] + (h[0] - n[0]) * k, bones), mix(n[1], n[1] + (h[1] - n[1]) * k, bones));
      c.stroke();
    }
    pts.forEach((p, j) => {
      const pop = popAt(j);
      if (pop <= 0) return;
      const far = FAR_JOINTS.has(j);
      const r = (j === 0 ? HEAD : far ? 2.6 : 3.4) * s * pop;
      c.globalAlpha = far ? 0.55 : 1;
      c.fillStyle = j === 0 ? look.surface : look.tint;
      c.strokeStyle = look.accent;
      c.lineWidth = j === 0 ? 2.4 * s : 1.6 * s;
      c.beginPath();
      c.arc(p[0], p[1], Math.max(0.1, r), 0, TAU);
      c.fill();
      c.stroke();
    });

    // Detection box, closing in on the person, and its label.
    const lock = easeOut((t - 1.2) / 0.55);
    if (sim.box && lock > 0) {
      const grow = (1 - lock) * 46;
      const [x0, y0, x1, y1] = [sim.box[0] - grow, sim.box[1] - grow, sim.box[2] + grow, sim.box[3] + grow * 0.4];
      c.globalAlpha = 0.05 * lock;
      c.fillStyle = look.accent;
      c.fillRect(x0, y0, x1 - x0, y1 - y0);
      c.globalAlpha = lock;
      c.strokeStyle = look.accent;
      c.lineWidth = 2;
      const m = Math.min(16, (x1 - x0) / 4, (y1 - y0) / 4);
      c.beginPath();
      for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]] as const) {
        c.moveTo(cx + dx * m, cy);
        c.lineTo(cx, cy);
        c.lineTo(cx, cy + dy * m);
      }
      c.stroke();
      c.globalAlpha = 0.35 * lock;
      c.lineWidth = 1;
      c.setLineDash([3, 4]);
      c.strokeRect(x0, y0, x1 - x0, y1 - y0);
      c.setLineDash([]);

      const top = topClass();
      const label = top ? `${names[top.id]!.toUpperCase()}  ${Math.round(top.p * 100)} %` : word('wait').toUpperCase();
      c.font = font(10.5, 600);
      spaced(0.08);
      const tw = c.measureText(label).width;
      const ly = y0 - 24 < stage.y + 6 ? y0 + 4 : y0 - 24;
      c.globalAlpha = easeOut((t - 1.55) / 0.3);
      c.fillStyle = top ? look.accent : look.muted;
      c.fillRect(x0, ly, tw + 14, 20);
      c.fillStyle = top ? look.accentText : look.surface;
      c.textBaseline = 'middle';
      c.fillText(label, x0 + 7, ly + 10.5);
      spaced(0);
    }
    c.restore();

    // Live indicator, top left of the stage (after the pause button).
    const intro = easeOut((t - 0.1) / 0.6);
    c.globalAlpha = intro;
    c.textBaseline = 'middle';
    const lx = stage.x + (btn && animate ? 54 : 18);
    const pulse = animate ? 0.55 + 0.45 * Math.sin(sim.clock * 5) : 1;
    c.fillStyle = look.accent2;
    c.globalAlpha = intro * pulse;
    c.beginPath();
    c.arc(lx + 4, stage.y + 28, 4, 0, TAU);
    c.fill();
    c.globalAlpha = intro;
    c.fillStyle = look.muted;
    c.font = font(10.5, 600);
    spaced(0.14);
    c.fillText(word('live').toUpperCase(), lx + 16, stage.y + 28.5);
    spaced(0);

    drawReadout(intro);
    c.globalAlpha = 1;
  }

  function topClass() {
    let best = 0;
    sim.probs.forEach((p, i) => p > sim.probs[best]! && (best = i));
    return sim.probs[best]! > 0.5 ? { id: CLASSES[best]!, p: sim.probs[best]! } : null;
  }

  function drawReadout(alpha: number) {
    const c = ctx!;
    const r = read;
    const px = side ? 24 : 18;
    const top = topClass();
    c.globalAlpha = alpha;
    c.fillStyle = look.line;
    if (side) c.fillRect(r.x, r.y + 18, 1, r.h - 36);
    else c.fillRect(r.x + px, r.y, r.w - 2 * px, 1);
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';

    // Title, then the action recognised and its score.
    c.fillStyle = look.muted;
    c.font = font(10.5, 600);
    spaced(0.14);
    const titleY = r.y + (side ? 34 : 26);
    c.fillText(word('action').toUpperCase(), r.x + px, titleY);
    spaced(0.04);
    const frame = `${word('frame')} ${String(Math.floor(sim.clock * 25) + 1).padStart(6, '0')}`;
    c.font = font(10.5, 500);
    if (side) c.fillText(frame, r.x + px, r.y + r.h - 22);
    else {
      c.textAlign = 'right';
      c.fillText(frame, r.x + r.w - px, titleY);
      c.textAlign = 'left';
    }
    spaced(0);

    const nameY = r.y + (side ? 76 : 58);
    const name = top ? names[top.id]! : word('wait');
    // A long name (or one changed in the dashboard) gets smaller rather than overflow.
    let size = side ? 30 : 24;
    const room = r.w - 2 * px - (top ? (side ? 56 : 50) : 0);
    c.font = font(size, 400, look.head, true);
    while (size > 14 && c.measureText(name).width > room) c.font = font(--size, 400, look.head, true);
    c.fillStyle = top ? look.accent : look.muted;
    c.fillText(name, r.x + px, nameY);
    if (top) {
      const nw = c.measureText(name).width;
      c.font = font(side ? 15 : 14, 600);
      c.fillStyle = look.ink;
      const pct = `${Math.round(top.p * 100)} %`;
      if (side) {
        c.textAlign = 'right';
        c.fillText(pct, r.x + r.w - px, nameY);
        c.textAlign = 'left';
      } else {
        c.font = font(14, 600);
        c.fillText(pct, r.x + px + nw + 10, nameY);
      }
    }

    // The three scores.
    const rows = CLASSES.map((id, i) => ({ id, p: sim.probs[i]!, on: top?.id === id }));
    rows.forEach((row, i) => {
      const box: Rect = side
        ? { x: r.x + px, y: r.y + 104 + i * 36, w: r.w - 2 * px, h: 30 }
        : { x: r.x + px + i * ((r.w - 2 * px + 14) / 3), y: r.y + 80, w: (r.w - 2 * px + 14) / 3 - 14, h: 26 };
      c.font = font(side ? 13 : 11.5, row.on ? 600 : 500);
      c.fillStyle = row.on ? look.ink : look.muted;
      c.fillText(names[row.id]!, box.x, box.y + 11);
      c.textAlign = 'right';
      c.font = font(side ? 12 : 11, 500);
      c.fillStyle = look.muted;
      c.fillText(`${Math.round(row.p * 100)} %`, box.x + box.w, box.y + 11);
      c.textAlign = 'left';
      const by = box.y + (side ? 19 : 17);
      c.globalAlpha = alpha * 0.6;
      c.fillStyle = look.line;
      c.fillRect(box.x, by, box.w, side ? 5 : 4);
      c.globalAlpha = alpha * (row.on ? 1 : 0.55);
      c.fillStyle = row.on ? look.accent : look.accent2;
      c.fillRect(box.x, by, Math.max(2, box.w * row.p), side ? 5 : 4);
      c.globalAlpha = alpha;
    });
  }

  // ─── Size, loop, pause ───
  function resize() {
    const cw = canvas!.clientWidth;
    side = cw >= 560;
    fig.dataset.layout = side ? 'side' : 'stack';
    const ch = canvas!.clientHeight;
    if (!cw || !ch) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    W = cw;
    H = ch;
    canvas!.width = Math.round(cw * dpr);
    canvas!.height = Math.round(ch * dpr);
    if (side) {
      const rw = Math.round(Math.min(260, Math.max(210, cw * 0.25)));
      stage = { x: 0, y: 0, w: cw - rw, h: ch };
      read = { x: cw - rw, y: 0, w: rw, h: ch };
    } else {
      const rh = 112;
      stage = { x: 0, y: 0, w: cw, h: ch - rh };
      read = { x: 0, y: ch - rh, w: cw, h: rh };
    }
    look = readLook(fig);
    if (!animate) still();
    else if (paused || !raf) draw();
  }

  /** One frame that shows everything: the person walking, recognised, with trails behind them. */
  function still() {
    if (!W) return;
    sim.placed = false;
    sim.clock = 0;
    sim.action = sim.prev = 'walk';
    sim.k = 1;
    sim.phase.walk = 0.15;
    sim.box = null;
    sim.trails.forEach((t) => (t.length = 0));
    sim.ghosts.length = 0;
    sim.ghostAt = 0;
    sim.probs = [1 / 3, 1 / 3, 1 / 3];
    for (let i = 0; i < 80; i++) update(1 / 60);
    draw();
  }

  let raf = 0;
  let last = 0;
  let visible = true;
  let paused = false;
  const root = document.documentElement;
  const frame = (now: number) => {
    raf = 0;
    if (root.classList.contains('is-pending')) {
      raf = requestAnimationFrame(frame); // the page is not shown yet: the opening waits for it
      return;
    }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (W) {
      update(dt);
      draw();
    }
    schedule();
  };
  const schedule = () => {
    if (!raf && animate && visible && !paused) raf = requestAnimationFrame(frame);
  };
  const halt = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => {
    visible = !!e?.isIntersecting;
    if (visible) schedule();
    else halt();
  });
  io.observe(fig);
  // The theme can change (switch, or the system's dark mode): colours read again.
  const recolor = () => {
    look = readLook(fig);
    if (!animate || paused) animate ? draw() : still();
  };
  const mo = new MutationObserver(recolor);
  mo.observe(root, { attributes: true, attributeFilter: ['data-theme', 'style', 'class'] });
  const dark = matchMedia('(prefers-color-scheme: dark)');
  dark.addEventListener('change', recolor);
  document.fonts?.ready.then(() => (animate && !paused ? undefined : recolor()));

  const onClick = () => {
    paused = !paused;
    btn!.dataset.state = paused ? 'paused' : 'playing';
    btn!.setAttribute('aria-label', (paused ? btn!.dataset.labelPlay : btn!.dataset.labelPause) || '');
    if (paused) halt();
    else schedule();
  };
  if (btn) {
    btn.dataset.state = 'playing';
    btn.addEventListener('click', onClick);
  }
  // A click on the screen while the person walks: they stop and say hello.
  const greet = () => {
    if (animate && !paused && sim.action === 'walk' && sim.k >= 1) go('wave', 0.35);
  };
  if (animate) canvas.addEventListener('pointerdown', greet);
  resize();
  schedule();

  return () => {
    halt();
    ro.disconnect();
    io.disconnect();
    mo.disconnect();
    dark.removeEventListener('change', recolor);
    btn?.removeEventListener('click', onClick);
    canvas.removeEventListener('pointerdown', greet);
  };
}

/** Starts every animation of the page; returns a function that stops them (before the page is drawn again). */
export function initVision(root: ParentNode = document): () => void {
  const stops = [...root.querySelectorAll<HTMLElement>('[data-vision]')].map(start);
  return () => stops.forEach((stop) => stop());
}
