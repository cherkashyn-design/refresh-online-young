/**
 * Small "3D made of lines" illustrations (Как работают пептиды): wireframe shapes projected with perspective,
 * slowly rotating; far lines fade (depth cue). <canvas data-lines3d="helix|ring|sphere|mind">. «mind» (a lattice sphere) is the AI
 * assistant's card (Online.astro, user 2026-12-08).
 * Static frame with prefers-reduced-motion; animates only while visible.
 */
type V = [number, number, number];
type Line = { pts: V[]; accent?: boolean };

const TAU = Math.PI * 2;

function helix(t: number): { lines: Line[]; dots: V[] } {
  const lines: Line[] = [], dots: V[] = [];
  const N = 90, turns = 2.2, R = 0.42;
  for (const ph of [0, Math.PI]) {
    const pts: V[] = [];
    for (let i = 0; i <= N; i++) { const a = (i / N) * turns * TAU + ph; pts.push([Math.cos(a) * R, (i / N) * 2 - 1, Math.sin(a) * R]); }
    lines.push({ pts });
  }
  for (let i = 0; i <= 16; i++) {
    const u = i / 16, a = u * turns * TAU, y = u * 2 - 1;
    const p: V = [Math.cos(a) * R, y, Math.sin(a) * R], q: V = [Math.cos(a + Math.PI) * R, y, Math.sin(a + Math.PI) * R];
    lines.push({ pts: [p, q] });
  }
  // three beads travel up the strand: the animated (burgundy) accents
  for (let k = 0; k < 3; k++) { const u = (t * 0.12 + k / 3) % 1, a = u * turns * TAU; dots.push([Math.cos(a) * R, u * 2 - 1, Math.sin(a) * R]); }
  return { lines, dots };
}

function ring(t: number): { lines: Line[]; dots: V[] } {
  const lines: Line[] = [];
  const R = 0.62, r = 0.2;
  for (let i = 0; i < 20; i++) { // meridians of a torus (the receptor)
    const a = (i / 20) * TAU, pts: V[] = [];
    for (let j = 0; j <= 24; j++) { const b = (j / 24) * TAU; pts.push([(R + r * Math.cos(b)) * Math.cos(a), r * Math.sin(b) - 0.25, (R + r * Math.cos(b)) * Math.sin(a)]); }
    lines.push({ pts });
  }
  for (const b of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const pts: V[] = [];
    for (let i = 0; i <= 60; i++) { const a = (i / 60) * TAU; pts.push([(R + r * Math.cos(b)) * Math.cos(a), r * Math.sin(b) - 0.25, (R + r * Math.cos(b)) * Math.sin(a)]); }
    lines.push({ pts });
  }
  // the peptide "key": a small wire sphere that drops into the ring and rises again
  const k = (Math.sin(t * 0.9) + 1) / 2, y = 0.55 - k * 0.8, s = 0.16;
  for (let i = 0; i < 3; i++) {
    const pts: V[] = [];
    for (let j = 0; j <= 30; j++) { const a = (j / 30) * TAU, o = (i / 3) * Math.PI; pts.push([Math.cos(a) * s * Math.cos(o), y + Math.sin(a) * s, Math.cos(a) * s * Math.sin(o)]); }
    lines.push({ pts, accent: true });
  }
  return { lines, dots: [[0, y, 0]] };
}

function sphere(t: number): { lines: Line[]; dots: V[] } {
  const lines: Line[] = [], R = 0.5;
  for (let i = 1; i < 8; i++) { const ph = (i / 8) * Math.PI - Math.PI / 2, pts: V[] = []; for (let j = 0; j <= 48; j++) { const a = (j / 48) * TAU; pts.push([Math.cos(ph) * Math.cos(a) * R, Math.sin(ph) * R, Math.cos(ph) * Math.sin(a) * R]); } lines.push({ pts }); }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI, pts: V[] = []; for (let j = 0; j <= 40; j++) { const ph = (j / 40) * TAU; pts.push([Math.cos(ph) * Math.cos(a) * R, Math.sin(ph) * R, Math.cos(ph) * Math.sin(a) * R]); } lines.push({ pts }); }
  // expanding rings: the effect spreading from the source
  for (let k = 0; k < 2; k++) {
    const p = ((t * 0.35 + k * 0.5) % 1), rr = R + 0.1 + p * 0.55, pts: V[] = [];
    for (let j = 0; j <= 64; j++) { const a = (j / 64) * TAU; pts.push([Math.cos(a) * rr, 0, Math.sin(a) * rr]); }
    lines.push({ pts, accent: true, ...( { fade: 1 - p } as object) });
  }
  return { lines, dots: [] }; // static core omitted: only animated accents are burgundy
}

// «mind» (the AI assistant): a plain lattice sphere — parallels and meridians, no orbit, not low-poly (user,
// 2026-12-08); burgundy signals run along the meridians, each trailing a short lit arc.
const MR = 0.62, PAR = 9, MER = 14;
const onMeridian = (m: number, ph: number): V => {
  const a = (m / MER) * Math.PI;   // meridians are full great circles, so MER of them cover the sphere twice over
  return [Math.cos(ph) * Math.cos(a) * MR, Math.sin(ph) * MR, Math.cos(ph) * Math.sin(a) * MR];
};
function mind(t: number): { lines: Line[]; dots: V[] } {
  const lines: Line[] = [];
  for (let i = 1; i < PAR; i++) {
    const ph = (i / PAR) * Math.PI - Math.PI / 2, pts: V[] = [];
    for (let j = 0; j <= 64; j++) { const a = (j / 64) * TAU; pts.push([Math.cos(ph) * Math.cos(a) * MR, Math.sin(ph) * MR, Math.cos(ph) * Math.sin(a) * MR]); }
    lines.push({ pts });
  }
  for (let m = 0; m < MER; m++) { const pts: V[] = []; for (let j = 0; j <= 64; j++) pts.push(onMeridian(m, (j / 64) * TAU)); lines.push({ pts }); }
  const dots: V[] = [];
  for (let k = 0; k < 4; k++) {
    const u = t * 0.12 + k * 0.25, m = (Math.floor(u) * 5 + k * 3) % MER, f = u % 1, ph = f * TAU;
    dots.push(onMeridian(m, ph));
    const arc: V[] = [];
    for (let j = 0; j <= 12; j++) arc.push(onMeridian(m, ph - (j / 12) * 0.7));
    lines.push({ pts: arc, accent: true, ...({ fade: Math.sin(f * Math.PI) } as object) });
  }
  return { lines, dots };
}

const SHAPES = { helix, ring, sphere, mind } as const;

function draw(cv: HTMLCanvasElement, kind: keyof typeof SHAPES, t: number, tilt: number[] = [0, 0]) {
  const ctx = cv.getContext('2d')!;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const cs = getComputedStyle(cv);
  const ink = cs.color || '#121112';
  // the accent strokes: the canvas's own --lines-accent (the gradients look tints each card's drawing), else burgundy
  const accent = cs.getPropertyValue('--lines-accent').trim() || getComputedStyle(document.documentElement).getPropertyValue('--palette-burgundy').trim() || '#582933';
  const rotY = t * 0.35 + (kind === 'helix' ? 0.4 : 0) + tilt[0] * 0.9, rotX = (kind === 'helix' ? 0.25 : 0.42) + tilt[1] * 0.5;
  const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
  const scale = Math.min(w, h) * (kind === 'helix' ? 0.38 : 0.5); // leaves room for rotation + pointer tilt
  const proj = ([x, y, z]: V) => {
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const y2 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
    const f = 3 / (3 + z2);
    return [w / 2 + x1 * f * scale, h / 2 - y2 * f * scale, z2] as const;
  };
  const { lines, dots } = SHAPES[kind](t);
  ctx.lineWidth = 1;
  ctx.lineCap = 'round';
  for (const l of lines) {
    for (let i = 1; i < l.pts.length; i++) {
      const a = proj(l.pts[i - 1]), b = proj(l.pts[i]);
      const depth = (a[2] + b[2]) / 2; // -1 (near) … 1 (far)
      const fade = (l as Line & { fade?: number }).fade ?? 1;
      ctx.globalAlpha = Math.max(0.05, Math.min(1, 0.62 - depth * 0.95)) * fade; // far lines fade out strongly
      ctx.strokeStyle = l.accent ? accent : ink;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  for (const d of dots) { const p = proj(d); ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, TAU); ctx.fill(); }
}

export function initLines3d() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll<HTMLCanvasElement>('canvas[data-lines3d]').forEach((cv) => {
    const kind = cv.dataset.lines3d as keyof typeof SHAPES;
    if (!SHAPES[kind]) return;
    let visible = false, raf = 0;
    const t0 = performance.now() - Math.random() * 4000;
    // tilt follows the pointer (relative to this canvas), eased
    const tilt = [0, 0], target = [0, 0];
    addEventListener('pointermove', (e) => {
      const r = cv.getBoundingClientRect();
      target[0] = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2)));
      target[1] = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2)));
    }, { passive: true });
    const loop = (now: number) => {
      tilt[0] += (target[0] - tilt[0]) * 0.06; tilt[1] += (target[1] - tilt[1]) * 0.06;
      draw(cv, kind, (now - t0) / 1000, tilt);
      raf = visible ? requestAnimationFrame(loop) : 0;
    };
    draw(cv, kind, 1.2);
    if (reduce) return;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(loop); }).observe(cv);
    addEventListener('resize', () => draw(cv, kind, (performance.now() - t0) / 1000));
  });
}
