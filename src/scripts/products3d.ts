/**
 * Live 3D products (three.js): the Young 4EVER vial (amber glass, gold crimp cap, burgundy wrap label;
 * the bacteriostatic water is clear glass with a silver cap and a white label) and the ivory injector pen.
 * Labels are drawn on a canvas with the product's own name (Cormorant Garamond, as on the real packs),
 * so every product in the catalogue gets its own model without photos.
 *
 * Motion, after the Suppy app: a calm side-to-side turn (±22°, ~9 s) with a slow float; the pointer adds a
 * gentle lean on cards; the product page lets you spin it by dragging, then it eases back into the sway.
 * prefers-reduced-motion: one still frame facing front (dragging still works on the product page).
 *
 * The page has ONE WebGL renderer (browsers cap live contexts) and ONE prepared model per kind (amber vial,
 * water vial, pen; real3d.ts sharedScene): every card, the product view and the product page stage is a light
 * instance (RealView: label, framing, motion) drawn with that model in turn and copied into its own 2D canvas.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRealView, EXPOSURE, RealView } from './real3d';

export type ProductKind = 'vial' | 'pen';
export interface ProductSpec { kind: ProductKind; name: string; clear?: boolean; slug?: string }

// Label assets are bundled (module-relative URLs), so they load under any base path.
const labelAssets = import.meta.glob<string>('../assets/labels/*', { query: '?url', import: 'default', eager: true });
/** Built asset URLs come out site-root-absolute (/_astro/…); resolve them next to this module instead, so the
 *  site works under any base path (e.g. a sub-folder). Dev URLs (/src/…) are left as they are. */
const near = (u: string | undefined) => (u && u.includes('/_astro/') ? new URL(u.replace(/^.*\/_astro\//, './'), import.meta.url).href : u ?? '');
const asset = (name: string) => near(labelAssets[`../assets/labels/${name}`]);

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;

// ------------------------------------------------------------------------------------------- labels

// Cormorant Garamond is only used on the labels, so it is registered here (not in the page CSS).
const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212';
const CYR = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116';
const LABEL_FACES: [string, string, string, string][] = [
  ['400', 'normal', 'latin-400-normal', LATIN], ['500', 'normal', 'latin-500-normal', LATIN],
  ['400', 'normal', 'cyrillic-400-normal', CYR], ['500', 'normal', 'cyrillic-500-normal', CYR],
];

/** The original "Young 4EVER" mark (white on transparent, traced from the pack photos), tinted per label. */
let mark: HTMLImageElement | null = null;
const MARK_ASPECT = 425 / 839;

let fontsReady: Promise<unknown> | null = null;
function loadLabelFonts() {
  return (fontsReady ??= Promise.all([
    ...LABEL_FACES.map(([weight, style, file, unicodeRange]) => {
      const f = new FontFace('Cormorant Garamond', `url(${asset(`cormorant-garamond-${file}.woff2`)}) format("woff2")`, { weight, style, unicodeRange });
      document.fonts.add(f);
      return f.load().catch(() => null);
    }),
    new Promise<void>((res) => {
      const img = new Image();
      img.onload = () => { mark = img; res(); };
      img.onerror = () => res();
      img.src = asset('young4ever-mark.webp');
    }),
  ]).catch(() => null));
}

/** Text fitted to a width: returns the font size that makes `text` at most `maxW` wide. */
function fit(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, start: number, maxW: number, spacing = 0) {
  let px = start;
  for (let i = 0; i < 20; i++) {
    ctx.font = font(px);
    const w = ctx.measureText(text).width + spacing * px * Math.max(0, text.length - 1);
    if (w <= maxW) break;
    px *= maxW / w;
  }
  return px;
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number) {
  // canvas letterSpacing where supported, manual fallback elsewhere
  const c = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ('letterSpacing' in c) {
    c.letterSpacing = `${tracking}px`;
    ctx.fillText(text, x + tracking / 2, y);
    c.letterSpacing = '0px';
    return;
  }
  const total = ctx.measureText(text).width + tracking * (text.length - 1);
  let cx = x - total / 2;
  const align = ctx.textAlign;
  ctx.textAlign = 'left';
  for (const ch of text) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + tracking; }
  ctx.textAlign = align;
}

const tinted = new Map<string, HTMLCanvasElement>();
/** The "Young 4EVER" mark, `width` wide, centred at (x, y), in `color`. */
function logo(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, color: string) {
  const h = width * MARK_ASPECT;
  if (!mark) {
    // fallback while / if the mark image is unavailable: the wordmark set in type
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `500 ${h * 0.42}px "Cormorant Garamond", Georgia, serif`;
    spaced(ctx, 'YOUNG', x, y - h * 0.12, h * 0.02);
    ctx.font = `500 ${h * 0.2}px "Cormorant Garamond", Georgia, serif`;
    spaced(ctx, '4EVER', x + width * 0.2, y + h * 0.3, h * 0.02);
    return;
  }
  let t = tinted.get(color);
  if (!t) {
    t = document.createElement('canvas');
    t.width = mark.naturalWidth; t.height = mark.naturalHeight;
    const c = t.getContext('2d')!;
    c.drawImage(mark, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, t.width, t.height);
    tinted.set(color, t);
  }
  ctx.drawImage(t, x - width / 2, y - h / 2, width, h);
}

/** Vial wrap label: the front ~60 % carries the art, the rest is plain stock with thin rules. */
function vialLabel(name: string, clear: boolean, w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  // colours sampled from the pack photos (label #6d2124, ink #f6d9ce)
  const bg = clear ? '#f3f1ec' : '#661c21';
  const ink = clear ? '#6d2124' : '#f3d6c9';
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, clear ? '#f7f5f1' : '#702227');
  g.addColorStop(1, bg);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // paper grain
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = `rgba(${clear ? '0,0,0' : '255,240,220'},${Math.random() * 0.035})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  }
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = h * 0.006;
  for (const y of [h * 0.06, h * 0.94]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.globalAlpha = 1;
  const cx = w / 2;
  logo(ctx, cx, h * 0.32, w * 0.52, ink); // proportions measured on the photo: mark ≈ 64 % of the visible label width
  const label = clear ? name.toUpperCase().replace(' ', '\n') : name.toUpperCase();
  const lines = label.split('\n');
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  // name: caps ≈ 16 % of the label height, baseline at ~81 % (as on the photo); long names shrink to fit
  const maxW = w * (lines.length > 1 ? 0.46 : 0.38);
  const px = Math.min(...lines.map((l) => fit(ctx, l, (p) => `500 ${p}px "Cormorant Garamond", Georgia, serif`, h * (lines.length > 1 ? 0.17 : 0.25), maxW, 0.04)));
  ctx.font = `500 ${px}px "Cormorant Garamond", Georgia, serif`;
  lines.forEach((l, i) => spaced(ctx, l, cx, h * (lines.length > 1 ? 0.68 : 0.81) + i * px * 1.0, px * 0.04));
  return cv;
}

/** Pen label strip: ivory with a soft beige band carrying the name, read bottom → top. */
function penLabel(name: string, w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#efe7d9';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#e6d3b6';
  ctx.fillRect(w * 0.26, h * 0.34, w * 0.48, h * 0.5);
  ctx.save();
  ctx.translate(w / 2, h * 0.59);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#5c4129';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const px = fit(ctx, name, (p) => `500 ${p}px "Cormorant Garamond", Georgia, serif`, w * 0.36, h * 0.44, 0.02);
  ctx.font = `500 ${px}px "Cormorant Garamond", Georgia, serif`;
  spaced(ctx, name, 0, 0, px * 0.02);
  ctx.restore();
  // gold dose marks under the band
  ctx.fillStyle = '#b48a52';
  for (let i = 0; i < 3; i++) ctx.fillRect(w * 0.47, h * (0.88 + i * 0.025), w * 0.06, h * 0.008);
  return cv;
}

function penCapLabel(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#efe7d9';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 2);
  logo(ctx, 0, 0, h * 0.62, '#7a5a3a');
  ctx.restore();
  return cv;
}

function texture(cv: HTMLCanvasElement, renderer: THREE.WebGLRenderer) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

// ------------------------------------------------------------------------------------------ models
//
// Budget (counted with three's own geometries): amber vial ≈ 3.2k tris / 7 draws (was 10.0k), clear vial
// ≈ 2.6k / 6 (was 8.4k), pen ≈ 1.8k / 7 draws (was 6.1k / 14). Segment counts are set by what the silhouette
// needs at the product-page size (≤ 0.5 px chord error at ~700 px tall); parts that share a material are
// merged into one mesh, so the pen's seven ivory pieces and three gold rings are two draws.

const gold = () => new THREE.MeshPhysicalMaterial({ color: 0xc9995a, metalness: 1, roughness: 0.38, clearcoat: 0.15, clearcoatRoughness: 0.4 });
const silver = () => new THREE.MeshPhysicalMaterial({ color: 0xdadde1, metalness: 1, roughness: 0.24 });

/** Bakes each part's placement into its geometry and merges them into one mesh (one draw call). */
function merged(parts: { geo: THREE.BufferGeometry; x?: number; y?: number; z?: number; sy?: number }[], mat: THREE.Material) {
  // cylinder, sphere and box geometries are all indexed with the same attributes, so they merge as is
  const geos = parts.map(({ geo, x = 0, y = 0, z = 0, sy = 1 }) => geo.applyMatrix4(new THREE.Matrix4().makeScale(1, sy, 1).setPosition(x, y, z)));
  return new THREE.Mesh(mergeGeometries(geos, false)!, mat);
}

/** Crimp cap: smooth matte metal as on the pack photos (no ribs), slightly wider than the neck. */
function crimpCap(r: number, y0: number, y1: number, mat: THREE.Material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, 64), mat);
  m.position.y = (y0 + y1) / 2;
  return m;
}

function vial(spec: ProductSpec, renderer: THREE.WebGLRenderer) {
  const g = new THREE.Group();
  const clear = !!spec.clear;
  const prof: THREE.Vector2[] = [
    [0, 0], [0.86, 0], [0.96, 0.03], [1, 0.12], [1, 3.05], [0.98, 3.22], [0.88, 3.38], [0.7, 3.5], [0.6, 3.58], [0.6, 3.75],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const glass = new THREE.MeshPhysicalMaterial(
    clear
      ? { color: 0xffffff, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.8 }
      : { color: 0x5a2a0c, roughness: 0.03, metalness: 0.05, transparent: true, opacity: 0.92, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2, specularIntensity: 1, ior: 1.5 },
  );
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 56), glass);
  body.renderOrder = 2;
  g.add(body);
  if (!clear) {
    // the dark interior seen through thick amber glass
    const inner = new THREE.Mesh(new THREE.LatheGeometry(prof.map((v) => new THREE.Vector2(Math.max(0, v.x - 0.05), v.y)), 40), new THREE.MeshBasicMaterial({ color: 0x2c1305, side: THREE.BackSide }));
    g.add(inner);
  }
  if (clear) {
    // water inside, up to the shoulder
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 2.7, 48),
      new THREE.MeshPhysicalMaterial({ color: 0xd4e2e8, roughness: 0.05, transparent: true, opacity: 0.1, depthWrite: false }),
    );
    water.position.y = 0.08 + 1.35;
    water.renderOrder = 1;
    g.add(water);
  } else {
    // a pale lyophilised cake at the bottom, glowing faintly through the amber
    const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.93, 0.93, 0.32, 40), new THREE.MeshStandardMaterial({ color: 0xf2e6d4, roughness: 0.9 }));
    cake.position.y = 0.26;
    g.add(cake);
  }
  const capMat = clear ? silver() : gold();
  g.add(crimpCap(0.74, 3.5, 4.12, capMat));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 6, 64), capMat);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 4.12;
  g.add(lip);
  const flip = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.64, 0.1, 64), clear ? silver() : new THREE.MeshPhysicalMaterial({ color: 0xb98a4d, metalness: 1, roughness: 0.42 }));
  flip.position.y = 4.18;
  g.add(flip);
  // wrap label: 150° around the front
  const arc = 2.62, lr = 1.012, lh = 2.1;
  const lab = vialLabel(spec.name, clear, 1400, Math.round((1400 * lh) / (lr * arc)));
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(lr, lr, lh, 40, 1, true, -arc / 2, arc),
    new THREE.MeshPhysicalMaterial({ map: texture(lab, renderer), roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.45 }),
  );
  label.position.y = 1.62;
  label.renderOrder = 3;
  g.add(label);
  return { group: g, height: 4.25, radius: 1 };
}

function pen(spec: ProductSpec, renderer: THREE.WebGLRenderer) {
  const g = new THREE.Group();
  const ivory = new THREE.MeshPhysicalMaterial({ color: 0xefe7d9, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.22, sheen: 0.2, sheenRoughness: 0.6 });
  const R = 0.36;
  const S = 40; // around the pen: R is a third of the vial's, so 40 segments still give a round silhouette
  const cyl = (r0: number, r1: number, y0: number, y1: number) => ({ geo: new THREE.CylinderGeometry(r1, r0, y1 - y0, S), y: (y0 + y1) / 2 });
  const ring = (y: number, h = 0.07, r = R + 0.006) => cyl(r, r, y - h / 2, y + h / 2);
  // dose knob (own, brighter plastic)
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, S), new THREE.MeshPhysicalMaterial({ color: 0xf6f3ee, roughness: 0.4, clearcoat: 0.3 }));
  knob.position.y = 0.06;
  g.add(knob);
  // ivory shell: neck, body, cap, domed top, clip — one mesh
  g.add(merged([
    cyl(0.29, 0.3, 0.12, 0.62),
    cyl(R, R, 0.68, 4.3),
    cyl(R + 0.012, R + 0.012, 4.36, 7.25),
    { geo: new THREE.SphereGeometry(R + 0.012, S, 8, 0, TAU, 0, Math.PI / 2), y: 7.25, sy: 0.45 },
    { geo: new THREE.BoxGeometry(0.11, 2.1, 0.16), x: R + 0.07, y: 6.05 },
    { geo: new THREE.BoxGeometry(0.14, 0.16, 0.18), x: R + 0.05, y: 7.08 },
  ], ivory));
  // gold rings — one mesh
  g.add(merged([ring(0.64, 0.08, 0.31), ring(4.32), ring(4.75, 0.04, R + 0.016)], gold()));
  // dose window
  const win = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 0.003, R + 0.003, 0.34, 12, 1, true, -0.32, 0.64),
    new THREE.MeshPhysicalMaterial({ color: 0x8a7a66, roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.85 }),
  );
  win.position.y = 1.05;
  g.add(win);
  const winMark = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 0.004, R + 0.004, 0.18, 6, 1, true, -0.14, 0.28),
    new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.4 }),
  );
  winMark.position.y = 1.05;
  g.add(winMark);
  // body label + logo on the cap
  const arc = 1.7;
  const lh = 2.9;
  const lab = penLabel(spec.name, 360, Math.round((360 * lh) / ((R + 0.004) * arc)));
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 0.004, R + 0.004, lh, 14, 1, true, -arc / 2, arc),
    new THREE.MeshPhysicalMaterial({ map: texture(lab, renderer), roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.25 }),
  );
  label.position.y = 1.35 + lh / 2;
  g.add(label);
  const capArc = 1.4, ch = 1.1;
  const capLab = new THREE.Mesh(
    new THREE.CylinderGeometry(R + 0.016, R + 0.016, ch, 12, 1, true, -capArc / 2 - 0.25, capArc),
    new THREE.MeshPhysicalMaterial({ map: texture(penCapLabel(200, Math.round((200 * ch) / ((R + 0.016) * capArc))), renderer), roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.25 }),
  );
  capLab.position.y = 6.2;
  g.add(capLab);
  return { group: g, height: 7.42, radius: R };
}

// --------------------------------------------------------------------------------------- the stage

function shadowTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const ctx = cv.getContext('2d')!;
  const gr = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(40,24,20,0.42)');
  gr.addColorStop(0.45, 'rgba(40,24,20,0.16)');
  gr.addColorStop(1, 'rgba(40,24,20,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(cv);
}

/**
 * Studio light, one rig per product kind. Each rig is a dark room with HDR softboxes, baked into an
 * environment map (PMREM) — that is what draws the long highlights on glass, metal and clearcoat — plus
 * a key and a rim light for the diffuse modelling of labels and the ivory shell.
 *
 * vial (glass): a tall key strip front-left and a rim strip back-right give the two classic vertical
 *   highlights that read as a round bottle; a thin kicker front-right, a top box for the cap, a weak fill.
 * pen (satin plastic): a big soft key front-left for a broad gradient across the barrel, a rim strip for
 *   the edge line on the right, a top box for the dome and a low fill.
 */
type Box = [w: number, h: number, x: number, y: number, z: number, intensity: number, warm?: boolean];
const RIGS: Record<ProductKind, { boxes: Box[]; key: [number, number, number, number]; rim: [number, number, number, number] }> = {
  vial: {
    boxes: [
      [1.6, 9, -6, 1, 5, 7, true], // key strip
      [1.2, 9, 6.5, 1, -3, 6], // rim strip
      [0.5, 7, 5, 0.5, 6, 2.5], // kicker
      [6, 6, 0, 9, 0, 3], // top
      [8, 3, 0, -1.5, 9, 0.5, true], // fill card
    ],
    key: [-4, 6, 6, 1.0],
    rim: [5, 3, -5, 1.1],
  },
  pen: {
    boxes: [
      [6, 6, -6, 4, 6, 4.5, true], // big soft key
      [1.2, 10, 6, 2, -4, 5], // rim strip
      [5, 5, 0, 9, 1, 2], // top
      [4, 4, 5, -1, 7, 0.7, true], // fill
    ],
    key: [-5, 6, 5, 1.3],
    rim: [5, 2, -5, 1.2],
  },
};

const envCache = new WeakMap<THREE.WebGLRenderer, Partial<Record<ProductKind, THREE.Texture>>>();
function studio(renderer: THREE.WebGLRenderer, kind: ProductKind) {
  const cache = envCache.get(renderer) ?? {};
  envCache.set(renderer, cache);
  if (cache[kind]) return cache[kind]!;
  const room = new THREE.Scene();
  const walls = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
  walls.color.setScalar(0.035);
  room.add(new THREE.Mesh(new THREE.BoxGeometry(22, 16, 22), walls));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.11, 0.1, 0.09) }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -6;
  room.add(floor);
  for (const [w, h, x, y, z, k, warm] of RIGS[kind].boxes) {
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    m.color.setRGB(k, k * (warm ? 0.97 : 0.99), k * (warm ? 0.92 : 1)); // HDR: values above 1 are kept
    const box = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    box.position.set(x, y, z);
    box.lookAt(0, y > 6 ? 0 : y, 0);
    room.add(box);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(room, 0.02).texture;
  pm.dispose();
  room.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
  cache[kind] = env;
  return env;
}

export function makeRenderer(canvas?: HTMLCanvasElement) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !canvas, powerPreference: 'low-power' });
  r.debug.checkShaderErrors = false;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.VSMShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.CustomToneMapping;   // Blender's own AgX + look as a 3D LUT (real3d.ts blenderView)
  r.toneMappingExposure = EXPOSURE;
  r.setClearColor(0x000000, 0);
  return r;
}


/** One product in its own scene, framed like a pack shot. */
export class ProductScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(20, 4 / 5, 0.1, 100);
  private pivot = new THREE.Group();
  private model: THREE.Group;
  private height: number;
  private tilt: number;
  private phase: number;
  yaw = 0; // user / pointer offset (radians)
  pitch = 0;

  constructor(readonly spec: ProductSpec, renderer: THREE.WebGLRenderer, seed = 0) {
    // the procedural stand-in, used only when the real model's assets fail to load (real3d.ts is the site's model)
    this.scene.environment = studio(renderer, spec.kind);
    const built = spec.kind === 'pen' ? pen(spec, renderer) : vial(spec, renderer);
    this.model = built.group;
    this.height = built.height;
    this.phase = (seed % 97) / 97;
    // pens lean a little so the slim body reads as an object, not a line
    this.tilt = spec.kind === 'pen' ? -0.2 : 0;
    this.model.position.y = -built.height / 2;
    this.pivot.add(this.model);
    this.pivot.rotation.z = this.tilt;
    this.scene.add(this.pivot);

    const rig = RIGS[spec.kind];
    const key = new THREE.DirectionalLight(0xfff2e4, rig.key[3]);
    key.position.set(rig.key[0], rig.key[1], rig.key[2]);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xe6efff, rig.rim[3]);
    rim.position.set(rig.rim[0], rig.rim[1], rig.rim[2]);
    this.scene.add(rim);

    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2;
    const foot = spec.kind === 'pen' ? 1.9 : 3.2;
    sh.scale.set(foot, foot * (spec.kind === 'pen' ? 0.5 : 0.62), 1);
    sh.position.y = -built.height / 2 * Math.cos(this.tilt) - 0.02;
    sh.position.x = spec.kind === 'pen' ? built.height / 2 * Math.sin(-this.tilt) * 0.95 : 0;
    this.scene.add(sh);
    this.frame(4 / 5);
  }

  /** Fit the product in a viewport of the given aspect with pack-shot margins; `zoom` > 1 fills more of it. */
  frame(aspect: number, zoom = 1) {
    const c = this.camera;
    c.aspect = aspect;
    const h = this.height * (this.spec.kind === 'pen' ? 1.45 : 1.72) / zoom;
    const dist = h / 2 / Math.tan(THREE.MathUtils.degToRad(c.fov / 2)) / Math.min(1, aspect / 0.8);
    const el = THREE.MathUtils.degToRad(7);
    c.position.set(0, Math.sin(el) * dist, Math.cos(el) * dist);
    c.lookAt(0, -this.height * 0.02, 0);
    c.updateProjectionMatrix();
  }

  /** Share of the viewport height the product takes with `frame(aspect, zoom)` (used to line up flights). */
  fill(aspect: number, zoom = 1) {
    return (zoom / (this.spec.kind === 'pen' ? 1.45 : 1.72)) * Math.min(1, aspect / 0.8);
  }

  /** Pose at time t (s): calm sway + float, plus the user / pointer offsets. */
  pose(t: number, calm = 1) {
    const a = (t / 9 + this.phase) * TAU;
    const sway = THREE.MathUtils.degToRad(22) * Math.sin(a) * calm;
    const bob = Math.sin((t / 4.5 + this.phase) * TAU) * this.height * 0.012 * calm;
    this.model.rotation.y = sway + this.yaw;
    this.pivot.rotation.x = this.pitch;
    this.pivot.position.y = bob;
  }

  render(renderer: THREE.WebGLRenderer) { renderer.render(this.scene, this.camera); }
}

// ---------------------------------------------------------------------------------- catalog cards
//
// "4D" cards: the tile stays a flat 2D plate, the live 3D product stands in front of it and rises over
// its top edge (the canvas is taller than the tile). The plate tilts a few degrees while the product
// leans and slides further, so it reads as an object in front of a card:
//   · pointer devices: the hovered card follows the pointer, the others settle to rest;
//   · touch: the tilt follows where the card sits on screen (scrolling the rail or the page turns it).
// Tapping a card goes to the product page; its tile morphs into the page's stage (View Transitions).

/** Zoom of the product on a card. The live models fill the card canvas like the turntables did (78 %); the
 *  procedural fallback frames itself with wider margins. A canvas can set its own (`data-zoom`), e.g. to
 *  keep a vial and a pen side by side at their relative sizes. */
const CARD_ZOOM: Record<ProductKind, number> = { vial: 1.24, pen: 1.16 };
const cardZoom = (ps: Scene, cv: HTMLCanvasElement) => Number(cv.dataset.zoom) || (ps instanceof RealView ? 1 : CARD_ZOOM[ps.spec.kind]);

type Scene = ProductScene | RealView;
type Card = {
  cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D; ps: Scene; tile: HTMLElement; link: HTMLAnchorElement | null;
  visible: boolean; hover: boolean; mx: number; my: number; tx: number; ty: number; drawn: boolean; phase: number; seed: number;
  /** The floor shadow as its own layer behind the product (live models only): it parallaxes with the plate. */
  shade: HTMLElement | null; shown: number;
  /** Catalogue cards on pointer devices (`data-follow`): 'turn' — the vial turns its label toward the pointer;
   *  'lean' — the pen tilts and slides toward it (the photos' old effect). No idle sway: still until the pointer moves. */
  follow: 'turn' | 'lean' | null; fw: number; fh: number;
};

/** How far a vial turns toward the pointer at the edge of its reach (radians, ~52°). */
const TURN = 0.9;
/** The catalogue pens' slow turn about their own axis: share of the calm sway (±22° over 9 s → ±15°). */
const PEN_SWAY = 0.7;
/** Where the pointer is (viewport px); `at` = when it last moved. */
const ptr = { x: 0, y: 0, at: -1e9, seen: false };
let ptrBound = false;

let shared: { renderer: THREE.WebGLRenderer; cards: Card[]; calm: number } | null = null;
let cardLoop = false;
let nextSeed = 7;

/** Sizes a card's canvas to its box (device pixels) and frames its product; false while it has no size. */
function sizeCard(c: Card) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = Math.round(c.cv.clientWidth * dpr), h = Math.round(c.cv.clientHeight * dpr);
  if (!w || !h) return false;
  if (c.cv.width !== w || c.cv.height !== h) { c.cv.width = w; c.cv.height = h; c.ps.frame(w / h, cardZoom(c.ps, c.cv)); placeShade(c); }
  return true;
}

/** Puts the card's shadow layer exactly where its 3D floor shadow falls in the canvas. */
function placeShade(c: Card) {
  if (!c.shade || !(c.ps instanceof RealView)) return;
  const b = c.ps.shadowBox(), W = c.cv.clientWidth, H = c.cv.clientHeight;
  Object.assign(c.shade.style, {
    left: `${c.cv.offsetLeft + (b.x - b.w) * W}px`, top: `${c.cv.offsetTop + (b.y - b.h) * H}px`,
    width: `${2 * b.w * W}px`, height: `${2 * b.h * H}px`,
  });
}

/** The motion seed of the live product inside link `a` (the product page's stage starts in the same pose);
 *  else of a live card linking to the same page. */
export function cardSeed(a: HTMLAnchorElement) {
  const cards = shared?.cards ?? [];
  return (cards.find((c) => a.contains(c.cv)) ?? cards.find((c) => c.link?.href === a.href))?.seed;
}

/** Draws the live cards inside `root` right now, at the current time (before a page transition snapshots them). */
export function redrawCards(root: ParentNode) {
  if (!shared) return;
  const t = performance.now() / 1000;
  for (const c of shared.cards) {
    if (!root.contains(c.cv) || !sizeCard(c)) continue;
    placeShade(c);
    c.ps.pose(t, shared.calm);
    drawInto(c.ps, c.ctx, c.cv.width, c.cv.height);
  }
}

/** Forgets the cards inside `root` (a page the product router dropped). */
export function releaseCards(root: Node) {
  if (shared) shared.cards = shared.cards.filter((c) => !root.contains(c.cv));
}

/** The page's one renderer (throws without WebGL). */
function getShared() {
  return (shared ??= { renderer: makeRenderer(), cards: [], calm: reduced() ? 0 : 1 });
}

/** A live product for `spec`: the real model's instance, or the procedural one if its assets fail to load. */
async function sceneFor(spec: ProductSpec, renderer: THREE.WebGLRenderer, seed: number, opaque: boolean): Promise<Scene> {
  try { return await createRealView(spec, renderer, seed, opaque); } catch { await loadLabelFonts(); return new ProductScene(spec, renderer, seed); }
}

/** Renders `ps` through the shared renderer into a w × h 2D canvas (grow-only drawing buffer, its corner). */
function drawInto(ps: Scene, ctx: CanvasRenderingContext2D, w: number, h: number) {
  const { renderer } = shared!;
  const el = renderer.domElement;
  if (el.width < w || el.height < h) renderer.setSize(Math.max(el.width, w), Math.max(el.height, h), false);
  renderer.setScissorTest(true);
  renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h);
  ps.render(renderer);
  renderer.setScissorTest(false);
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(el, 0, el.height - h, w, h, 0, 0, w, h);
}

/** Every `canvas[data-product]` inside a card tile becomes a live product. */
export async function initProductCards(root: ParentNode = document) {
  const canvases = [...root.querySelectorAll<HTMLCanvasElement>('canvas[data-product]:not([data-live])')];
  if (!canvases.length) return;
  let sh: NonNullable<typeof shared>;
  try {
    sh = getShared();
  } catch {
    return; // no WebGL: the photos stay
  }
  const { renderer, calm } = sh;
  const fine = matchMedia('(pointer: fine)').matches;
  canvases.forEach((cv) => (cv.dataset.live = ''));
  // all cards of a kind share one model: the first instance loads and prepares it, the rest only add a label
  const fresh: Card[] = await Promise.all(canvases.map(async (cv, i) => {
    const spec = JSON.parse(cv.dataset.product!) as ProductSpec;
    const seed = (nextSeed += 31);
    const ps = await sceneFor(spec, renderer, seed, false);
    const tile = cv.closest<HTMLElement>('.prd__img') ?? cv.parentElement!;
    let shade: HTMLElement | null = null;
    if (ps instanceof RealView) {
      shade = document.createElement('span');
      shade.className = 'prd__shadow';
      shade.setAttribute('aria-hidden', 'true');
      cv.before(shade);
    }
    const f = cv.dataset.follow;
    const follow = fine && calm && (f === 'turn' || f === 'lean') ? f : null;
    return { cv, ctx: cv.getContext('2d')!, ps, tile, link: cv.closest('a'), visible: false, hover: false, mx: 0, my: 0, tx: 0, ty: 0, drawn: false, phase: ((i * 37) % 97) / 97, seed, shade, shown: 0, follow, fw: 0, fh: 0 };
  }));
  sh.cards.push(...fresh);
  const all = () => shared!.cards;
  if (fine && !ptrBound) {
    ptrBound = true;
    addEventListener('pointermove', (e) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.at = performance.now(); ptr.seen = true; }, { passive: true });
  }

  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const c = all().find((x) => x.cv === e.target);
    if (c) c.visible = e.isIntersecting;
  }), { rootMargin: '120px' });
  fresh.forEach((c) => io.observe(c.cv));

  for (const c of fresh) {
    const a = c.link;
    if (!a || c.follow) continue;
    if (fine && calm) {
      a.addEventListener('pointermove', (e) => {
        const r = c.tile.getBoundingClientRect();
        c.hover = true;
        c.tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
        c.ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      }, { passive: true });
      a.addEventListener('pointerleave', () => { c.hover = false; c.tx = 0; c.ty = 0; });
    }
  }
  if (cardLoop) return;
  cardLoop = true;

  let last = 0;
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    if (document.hidden) return;
    // the calm turn needs no more than 30 fps; a hovered card follows the pointer at the display's rate
    const cards = all();
    const active = cards.some((c) => c.hover) || now - ptr.at < 1500;
    if (now - last < (active ? 0 : 1000 / 30 - 4)) return;
    last = now;
    const t = now / 1000;
    const vw = innerWidth, vh = innerHeight;
    const live = cards.filter((c) => c.visible && !(calm === 0 && c.drawn) && !c.tile.closest('[data-state="off"]') && sizeCard(c));
    for (const c of live) {
      if (c.follow) {
        // each product reacts to the pointer relative to its own tile (reach: half the viewport), eased
        if (ptr.seen) {
          const r = c.tile.getBoundingClientRect();
          c.tx = Math.max(-1, Math.min(1, (ptr.x - (r.left + r.width / 2)) / (vw / 2)));
          c.ty = Math.max(-1, Math.min(1, (ptr.y - (r.top + r.height / 2)) / (vh / 2)));
        }
        // the pen's lean toward the pointer is plain CSS on its canvas (Catalog.astro drives --mx/--my); in 3D it
        // only turns slowly about its own axis (a gentle sway), so it redraws every frame. A vial is still until
        // the pointer moves.
        const lean = c.follow === 'lean';
        const still = !lean && Math.abs(c.tx - c.mx) + Math.abs(c.ty - c.my) < 0.002;
        if (still && c.drawn && c.fw === c.cv.width && c.fh === c.cv.height) continue;
        c.mx += (c.tx - c.mx) * 0.08; c.my += (c.ty - c.my) * 0.08;
        c.ps.yaw = lean ? 0 : c.mx * TURN;
        c.ps.pitch = 0;
        c.ps.pose(t, lean ? PEN_SWAY : 0);
        drawInto(c.ps, c.ctx, c.cv.width, c.cv.height);
        c.fw = c.cv.width; c.fh = c.cv.height;
        if (!c.drawn) { c.drawn = true; c.shown = t; c.tile.classList.add('is-3d'); placeShade(c); if (c.shade) c.shade.style.opacity = '1'; }
        continue;
      }
      if (!fine && calm) {
        const r = c.tile.getBoundingClientRect();
        c.tx = Math.max(-1, Math.min(1, (r.left + r.width / 2 - vw / 2) / (vw / 2)));
        c.ty = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / (vh / 2))) * 0.6;
      }
      const k = c.hover ? 0.14 : 0.07;
      c.mx += (c.tx - c.mx) * k; c.my += (c.ty - c.my) * k;
      c.ps.yaw = c.mx * 0.5;
      c.ps.pitch = c.my * 0.1;
      c.tile.style.setProperty('--rx', `${(-c.my * 6).toFixed(2)}deg`);
      c.tile.style.setProperty('--ry', `${(c.mx * 8).toFixed(2)}deg`);
      // a slow float, as on the turntables (the procedural model floats by itself)
      const amp = c.cv.clientHeight * 0.012;
      const bob = c.ps instanceof RealView ? Math.sin((t / 4.5 + c.phase) * TAU) * amp * calm : 0;
      const lift = c.hover ? 6 : 0;
      c.tile.style.setProperty('--px', `${(c.mx * 12).toFixed(1)}px`);
      c.tile.style.setProperty('--py', `${(bob + c.my * 8 - lift).toFixed(1)}px`);
      c.ps.pose(t, calm);
      drawInto(c.ps, c.ctx, c.cv.width, c.cv.height);
      if (!c.drawn) { c.drawn = true; c.shown = t; c.tile.classList.add('is-3d'); placeShade(c); }
      if (c.shade) {
        // the shadow lies on the floor, behind the product: it slides 40 % as far, and as the product rises
        // (float up, hover) it stays put, a little smaller and lighter
        const up = (lift - bob) / (amp + 6 || 1);   // -1 … 1: lowest … highest
        const fade = Math.min(1, (t - c.shown) / 0.7);
        c.shade.style.transform = `translate3d(${(c.mx * 12 * 0.4).toFixed(1)}px, ${(c.my * 8 * 0.4).toFixed(1)}px, 0) scale(${(1 - up * 0.07).toFixed(3)})`;
        c.shade.style.opacity = Math.min(1, fade * (1 - up * 0.22)).toFixed(3);
      }
    }
  };
  requestAnimationFrame(loop);
}

/** The plate colour the matched models sit on (the Cycles renders' page colour). */
export const PLATE = 0xf4f3f1;

// ------------------------------------------------------------------------------- product page stage

/** The big product on its page: drag to spin (inertia), then it eases back into the calm sway. It draws
 *  through the page's shared renderer with the same prepared model as the cards below it. */
export async function initProductStage(canvas: HTMLCanvasElement, seed = 11) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = getShared().renderer;
  } catch {
    return;
  }
  const spec = JSON.parse(canvas.dataset.product!) as ProductSpec;
  const ps = await sceneFor(spec, renderer, seed, true);   // opaque: the stage keeps the renders' page-colour plate
  const ctx = canvas.getContext('2d')!;
  const calm = reduced() ? 0 : 1;
  let yaw = 0, vel = 0, dragging = false, lastX = 0, lastT = 0, swayAmp = calm;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastT = performance.now(); vel = 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add('is-dragging'); });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const now = performance.now();
    const dx = e.clientX - lastX;
    yaw += dx * 0.012;
    vel = (dx * 0.012) / Math.max(1, now - lastT) * 1000;
    lastX = e.clientX; lastT = now;
    swayAmp = Math.max(0, swayAmp - 0.05);
  });
  const up = () => { dragging = false; canvas.classList.remove('is-dragging'); };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  const resize = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ps.frame(w / h);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  // the first frame now, not on the next animation frame: a page transition snapshots the stage right after this
  ps.pose(performance.now() / 1000, swayAmp);
  if (canvas.width && canvas.height) drawInto(ps, ctx, canvas.width, canvas.height);
  let prev = performance.now(), onScreen = true, raf = 0;
  const wake = () => { if (onScreen && !document.hidden && !raf) { prev = performance.now(); raf = requestAnimationFrame(loop); } };
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  const loop = (now: number) => {
    raf = 0;
    if (!onScreen || document.hidden) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!dragging) {
      vel *= Math.pow(0.05, dt);
      yaw += vel * dt;
      if (Math.abs(vel) < 0.6) yaw += (Math.round(yaw / TAU) * TAU - yaw) * (1 - Math.pow(0.15, dt));
      swayAmp = Math.min(calm, swayAmp + dt * 0.4);
    }
    ps.yaw = yaw;
    ps.pose(now / 1000, swayAmp);
    if (!canvas.width || !canvas.height) return;
    drawInto(ps, ctx, canvas.width, canvas.height);
    if (!canvas.classList.contains('is-live')) canvas.classList.add('is-live');
  };
  raf = requestAnimationFrame(loop);
}

/** Card / page spec from the catalogue entry. */
export function specFor(p: { name: string; image: string }): ProductSpec {
  return { kind: p.image.includes('pen') ? 'pen' : 'vial', name: p.name, clear: p.image.includes('bacterostatic') };
}
