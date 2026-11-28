/**
 * "Liquid glass" edge refraction (after Apple's Liquid Glass, as rebuilt on the web with SVG filters):
 * for each glass plate we draw a displacement map of its rounded rectangle. Near the rim the map pushes
 * backdrop pixels along the edge normal with a lens-shaped profile (strong at the very edge, zero inside the
 * bezel), so the background bends like a thick glass edge; the centre stays flat. Optional chromatic dispersion
 * displaces R, G and B by slightly different amounts.
 * The map is used through `backdrop-filter: blur() url(#filter) saturate()`, which only Chromium renders;
 * other browsers keep the plain frosted glass from base.css.
 */
export const LIQUID_DEFAULTS = { refraction: 40, bezel: 16, dispersion: 0.3 };
export type LiquidParams = typeof LIQUID_DEFAULTS;
export const liquidParams: LiquidParams = { ...LIQUID_DEFAULTS };
try { Object.assign(liquidParams, JSON.parse(localStorage.getItem('liquid-params') || '{}')); } catch { /* defaults */ }

const SELECTOR = '.hdr__panel, .hdr__menu, .dir__ic, .prod__play, .bottom-nav, .btn--glass, .glass, .hero__badge, .hero__stat, .btn--glass-dark, .glass-dark';
const NS = 'http://www.w3.org/2000/svg';
let defs: SVGDefsElement | null = null;
let uid = 0;
const tracked = new Map<HTMLElement, { id: string; key: string }>();

function supported() {
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands ?? [];
  return brands.some((b) => /Chromium|Google Chrome|Microsoft Edge/.test(b.brand)) && CSS.supports('backdrop-filter', 'url(#x)');
}

/** Displacement map for a w×h rounded rect: R/G = 128 ± normal × lens profile. */
function makeMap(w: number, h: number, radius: number, bezel: number): string {
  const s = 0.5; // half resolution is plenty (the map is smooth)
  const W = Math.max(2, Math.round(w * s)), H = Math.max(2, Math.round(h * s));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const r = Math.min(radius, w / 2, h / 2), b = Math.max(1, Math.min(bezel, w / 2, h / 2));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = (x + 0.5) / s, py = (y + 0.5) / s;
      // signed distance to the rounded-rect edge (positive inside) and the outward normal
      const qx = Math.abs(px - w / 2) - (w / 2 - r), qy = Math.abs(py - h / 2) - (h / 2 - r);
      let d: number, nx: number, ny: number;
      if (qx > 0 && qy > 0) { const L = Math.hypot(qx, qy) || 1; d = r - L; nx = qx / L; ny = qy / L; }
      else if (qx > qy) { d = (w / 2) - Math.abs(px - w / 2); nx = 1; ny = 0; }
      else { d = (h / 2) - Math.abs(py - h / 2); nx = 0; ny = 1; }
      nx *= Math.sign(px - w / 2) || 1; ny *= Math.sign(py - h / 2) || 1;
      let k = 0;
      if (d < b) { const t = 1 - Math.max(0, d) / b; k = 1 - Math.sqrt(1 - t * t); } // circular lens profile
      // sample from further inside near the rim → content looks pulled toward the edge (convex lens)
      const i = (y * W + x) * 4;
      img.data[i] = 128 - nx * k * 127;
      img.data[i + 1] = 128 - ny * k * 127;
      img.data[i + 2] = 255 * Math.min(1, Math.max(0, d) / b) ** 2; // B = frost mask: sharp lens at the rim, frosted inside
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

function buildFilter(id: string, w: number, h: number, map: string) {
  const { refraction: S, dispersion: D } = liquidParams;
  const f = document.createElementNS(NS, 'filter');
  f.setAttribute('id', id);
  f.setAttribute('x', '0'); f.setAttribute('y', '0'); f.setAttribute('width', String(w)); f.setAttribute('height', String(h));
  f.setAttribute('filterUnits', 'userSpaceOnUse'); f.setAttribute('color-interpolation-filters', 'sRGB');
  const channel = (scale: number, keep: 'R' | 'G' | 'B', n: number) => {
    const m = { R: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', G: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', B: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' }[keep];
    return `<feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="d${n}"/><feColorMatrix in="d${n}" type="matrix" values="${m}" result="c${n}"/>`;
  };
  f.innerHTML = `<feImage href="${map}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>`
    + (D > 0.001
      ? channel(S, 'R', 1) + channel(S * (1 - D * 0.18), 'G', 2) + channel(S * (1 - D * 0.36), 'B', 3)
        + `<feComposite in="c1" in2="c2" operator="arithmetic" k2="1" k3="1" result="rg"/><feComposite in="rg" in2="c3" operator="arithmetic" k2="1" k3="1" result="bent"/>`
      : `<feDisplacementMap in="SourceGraphic" in2="map" scale="${S}" xChannelSelector="R" yChannelSelector="G" result="bent"/>`)
;
  return f;
}

function apply(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const w = Math.round(r.width), h = Math.round(r.height);
  if (w < 8 || h < 8) return;
  const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  const { refraction, bezel, dispersion } = liquidParams;
  const blurVar = getComputedStyle(document.documentElement).getPropertyValue('--glass-blur');
  const key = [w, h, radius, refraction, bezel, dispersion, blurVar].join('|');
  const prev = tracked.get(el);
  if (prev?.key === key) return;
  const id = prev?.id ?? `lg-${++uid}`;
  defs!.querySelector(`#${id}`)?.remove();
  defs!.appendChild(buildFilter(id, w, h, makeMap(w, h, radius, bezel)));
  tracked.set(el, { id, key });
  // Same chain as shuding/liquid-glass: refract first, then the CSS blur frosts the whole plate, rim included.
  const chain = `url(#${id}) blur(var(--glass-blur)) saturate(var(--glass-saturate))`;
  el.style.setProperty('backdrop-filter', chain, 'important');
  el.style.setProperty('-webkit-backdrop-filter', chain, 'important');
}

export function refreshLiquidGlass() { tracked.forEach((v) => (v.key = '')); tracked.forEach((_, el) => apply(el)); }

export function initLiquidGlass() {
  if (!supported()) return;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
  defs = document.createElementNS(NS, 'defs') as SVGDefsElement;
  svg.appendChild(defs);
  document.body.appendChild(svg);
  const ro = new ResizeObserver((entries) => entries.forEach((e) => apply(e.target as HTMLElement)));
  document.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => { apply(el); ro.observe(el); });
}
