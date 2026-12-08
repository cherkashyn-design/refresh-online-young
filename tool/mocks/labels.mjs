// Draws the label / print textures for the Blender mocks in headless Chromium (canvas),
// so the real woff2 fonts and the original Young 4EVER mark are used directly.
// Usage: node tool/mocks/labels.mjs
//   -> tool/mocks/tex/*.png              (render textures, 2048 px wide)
//   -> public/models/labels/*.webp       (three.js label swaps, 1024 px wide, sRGB)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const out = resolve(here, 'tex');
const webOut = resolve(root, process.env.LABELS_OUT || 'public/models/labels');   // LABELS_OUT=src/assets/models/labels
mkdirSync(out, { recursive: true });
mkdirSync(webOut, { recursive: true });

let playwright;
try { playwright = (await import('playwright')).default; } catch {
  playwright = createRequire('/Users/daniilpetrov/Desktop/projects/grayscaled-ui/package.json')('playwright');
}

const b64 = (p) => readFileSync(resolve(root, p)).toString('base64');
const font = b64('public/fonts/cormorant-garamond-latin-500-normal.woff2');
const mark = b64('public/products/young4ever-mark.webp');

// names as printed on the product photos in public/products/
const VIALS = {
  tirz: 'TIRZ', retata: 'RETATA', cagri: 'CAGRI', 'mots-c': 'MOTS-C', 'aod-9604': 'AOD-9604', 'igf-1-lr3': 'IGF-1 LR3',
  water: ['BACTERIOSTATIC', 'WATER'],     // clear vial: white label, deep red ink
};
const PENS = { tirz: 'Tirz', retata: 'RETATA', 'mots-c': 'MOTS-c', '5-amino-1mq': '5-Amino-1MQ', cagri: 'Cagri' };

const html = `<!doctype html><html><body><script>
const FONT = 'data:font/woff2;base64,${font}';
const MARK = 'data:image/webp;base64,${mark}';
async function setup() {
  const f = new FontFace('CG', 'url(' + FONT + ')', { weight: '500' });
  await f.load(); document.fonts.add(f);
  const img = new Image(); img.src = MARK; await img.decode();
  window.MARKIMG = img;
}
function tinted(color) {
  const c = document.createElement('canvas');
  c.width = MARKIMG.width; c.height = MARKIMG.height;
  const g = c.getContext('2d');
  g.drawImage(MARKIMG, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}
function noise(g, w, h, amt, seed) {
  const d = g.getImageData(0, 0, w, h); let s = seed;
  for (let i = 0; i < d.data.length; i += 4) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const n = ((s >>> 8) / 16777216 - 0.5) * amt;
    d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n;
  }
  g.putImageData(d, 0, 0);
}
// Vial wrap label: arc 150deg of r=1.006 (2.634 u) x 1.88 u tall.
window.vialLabel = (name, W) => {
  const H = Math.round(W * 1.88 / 2.634);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const water = Array.isArray(name);
  const ink = water ? '#8e1f26' : '#f3d6c9';
  const gr = g.createLinearGradient(0, 0, 0, H);
  if (water) { gr.addColorStop(0, '#f6f5f2'); gr.addColorStop(1, '#efeeea'); }
  else { gr.addColorStop(0, '#6d2124'); gr.addColorStop(1, '#661c21'); }
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  noise(g, W, H, water ? 4 : 7, 7);
  const m = tinted(ink);
  const mw = W * (water ? 0.40 : 0.52), mh = mw * m.height / m.width;
  const top = H * (water ? 0.13 : 0.115);
  g.drawImage(m, (W - mw) / 2 - W * 0.008, top, mw, mh);
  g.fillStyle = ink;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  if ('letterSpacing' in g) g.letterSpacing = Math.round(H * 0.008) + 'px';
  const lines = water ? name : [name];
  const size0 = H * (water ? 0.155 : 0.225), maxw = W * (water ? 0.60 : 0.42);
  let size = size0;
  for (const t of lines) { g.font = '500 ' + Math.round(size0) + 'px CG'; size = Math.min(size, size0 * Math.min(1, maxw / g.measureText(t).width)); }
  g.font = '500 ' + Math.round(size) + 'px CG';
  if (water) { g.fillText(lines[0], W / 2, H * 0.70); g.fillText(lines[1], W / 2, H * 0.70 + size * 1.08); }
  else g.fillText(name, W / 2, H * 0.81);
  return c.toDataURL('image/png');
};
// Pen print: u around (front = centre column), v along the axis, cap end at the top.
// 7.4 u long, circumference 2*pi*0.36 = 2.262 u.
window.penTex = (name) => {
  const W = 1024, H = 3360, S = H / 7.4;
  const fs = Math.round(0.36 * S);
  const Y = (z) => (7.4 - z) * S;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const k = document.createElement('canvas'); k.width = W; k.height = H; // metal mask
  const km = k.getContext('2d'); km.fillStyle = '#000'; km.fillRect(0, 0, W, H);
  g.fillStyle = '#efe7d9'; g.fillRect(0, 0, W, H);
  noise(g, W, H, 3, 3);
  // beige band with the name, bottom -> top; the band grows with the name (as on the product photos)
  g.font = '500 ' + fs + 'px CG';
  const tw = g.measureText(name).width / S;            // in model units
  const maxLen = 1.36, scale = Math.min(1, maxLen / tw);
  const zb0 = 1.76, zb1 = Math.min(3.16, Math.max(2.82, zb0 + Math.min(tw, maxLen) + 0.30));
  g.fillStyle = '#ecd9bc'; g.fillRect(0, Y(zb1), W, Y(zb0) - Y(zb1));
  g.save(); g.translate(W / 2, (Y(zb0) + Y(zb1)) / 2); g.rotate(-Math.PI / 2);
  g.fillStyle = '#4b2c22'; g.font = '500 ' + Math.round(fs * scale) + 'px CG';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 0, 0.02 * S); g.restore();
  // logo on the cap, bottom -> top, brown
  const m = tinted('#7a5a3a');
  const lw = 0.98 * S, lh = lw * m.height / m.width;
  g.save(); g.translate(W / 2 - 0.02 * S, Y(5.62)); g.rotate(-Math.PI / 2);
  g.drawImage(m, -lw / 2, -lh / 2, lw, lh); g.restore();
  // dose marks: two rows of small rectangles (gold at the front, grey at +-45deg)
  for (const z of [3.66, 3.30]) {
    const rh = 0.075 * S;
    const gold = (x, w, col, metal) => {
      g.fillStyle = col; g.fillRect(x - w / 2, Y(z) - rh / 2, w, rh);
      if (metal) { km.fillStyle = '#fff'; km.fillRect(x - w / 2, Y(z) - rh / 2, w, rh); }
    };
    gold(W / 2, 0.15 * S, '#b48d5c', true);
    gold(W / 2 + W * 0.125, 0.10 * S, '#8e8a86', false);
    gold(W / 2 - W * 0.125, 0.10 * S, '#8e8a86', false);
  }
  // dose window: gold frame + white inner pane with a slanted top
  const wx = W / 2 + 0.03 * S, wy0 = Y(1.08), wy1 = Y(0.55), ww = 0.34 * S;
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  g.fillStyle = '#b8925f'; rr(g, wx - ww / 2, wy0, ww, wy1 - wy0, 0.04 * S);
  km.fillStyle = '#fff'; rr(km, wx - ww / 2, wy0, ww, wy1 - wy0, 0.04 * S);
  const ix0 = wx - ww / 2 + 0.06 * S, ix1 = wx + ww / 2 - 0.05 * S;
  const iy0 = wy0 + 0.13 * S, iy1 = wy1 - 0.08 * S;
  g.fillStyle = '#fbfaf7'; km.fillStyle = '#000';
  for (const ctx of [g, km]) {
    ctx.beginPath(); ctx.moveTo(ix0, iy0 + 0.07 * S); ctx.lineTo(ix1, iy0); ctx.lineTo(ix1, iy1); ctx.lineTo(ix0, iy1); ctx.closePath(); ctx.fill();
  }
  g.fillStyle = '#c9c6c0'; g.fillRect(ix0 + 0.03 * S, iy0 + 0.12 * S, 0.012 * S, iy1 - iy0 - 0.16 * S);
  return [c.toDataURL('image/png'), k.toDataURL('image/png')];
};
</script></body></html>`;

const browser = await playwright.chromium.launch();
const page = await browser.newPage();
await page.setContent(html);
await page.evaluate('setup()');
const save = (file, url) => writeFileSync(resolve(out, file), Buffer.from(url.split(',')[1], 'base64'));
const saveWeb = async (file, url, w) => {
  // downscale + webp in the page (canvas webp encoder), 1024 px wide
  const webp = await page.evaluate(async ([u, w]) => {
    const img = new Image(); img.src = u; await img.decode();
    const c = document.createElement('canvas'); c.width = w; c.height = Math.round(img.height * w / img.width);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', 0.9);
  }, [url, w]);
  writeFileSync(resolve(webOut, file), Buffer.from(webp.split(',')[1], 'base64'));
};
for (const [slug, name] of Object.entries(VIALS)) {
  const url = await page.evaluate(([n]) => window.vialLabel(n, 2048), [name]);
  save(`vial-label-${slug}.png`, url);
  await saveWeb(`vial-${slug}.webp`, url, 1024);
}
for (const [slug, name] of Object.entries(PENS)) {
  const [col, metal] = await page.evaluate((n) => window.penTex(n), name);
  save(`pen-${slug}.png`, col);
  save(`pen-${slug}-metal.png`, metal);
  await saveWeb(`pen-${slug}.webp`, col, 1024);
}
await browser.close();
console.log('textures ->', out);
