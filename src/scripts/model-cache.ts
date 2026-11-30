/**
 * The live products' assets (the three models, the two studio environments, the labels, the view LUT) kept
 * in Cache Storage. Every page that shows a product (the home sections, each product page) reads them from
 * there instead of the network, and they are pre-cached one by one while the browser is idle, so the next
 * page's models are local before the visitor gets there. File names carry a content hash, so an entry never
 * goes stale; entries from older builds are dropped. Where Cache Storage is unavailable (private modes,
 * sandboxed frames) everything falls back to plain network loads. Tiny and three-free.
 */
const NAME = 'refresh-3d';
// only the files the live products load (a wider glob pulled the folder's JSON in as base64 data: URIs)
const all = import.meta.glob<string>('../assets/models/{*.glb,*.hdr.png,view-lut.png,labels/*.webp}', { query: '?url', import: 'default', eager: true });
/** Built asset URLs come out site-root-absolute (/_astro/…); resolve them next to this module (any base path). */
const near = (u: string) => (u.includes('/_astro/') ? new URL(u.replace(/^.*\/_astro\//, './'), import.meta.url).href : new URL(u, location.href).href);
/** What the live products load: not the posters' environments (dev pages only) nor the old studio. */
const ASSETS = Object.entries(all)
  .filter(([k]) => /\/(vial-amber|vial-clear|pen)\.glb$|\/env-rig-[\w-]+\.hdr\.png$|\/view-lut\.png$|\/labels\//.test(k))
  .map(([, u]) => near(u));

let store: Promise<Cache | null> | null = null;
function open() {
  return (store ??= (async () => {
    try {
      const c = await caches.open(NAME);
      const keep = new Set(ASSETS);
      for (const r of await c.keys()) if (!keep.has(r.url)) c.delete(r).catch(() => {});
      return c;
    } catch {
      return null;
    }
  })());
}

/** The file at `url`, from the cache (stored on a miss). */
async function get(url: string) {
  const abs = new URL(url, location.href).href;
  const c = await open();
  const hit = c && (await c.match(abs).catch(() => undefined));
  if (hit) return hit;
  const r = await fetch(abs);
  if (c && r.ok) await c.put(abs, r.clone()).catch(() => {});
  return r;
}

/** Loads `url` through the cache with a loader that takes URLs (three's loaders): it gets an object URL of
 *  the cached file, revoked once loaded. Any cache failure falls back to the network URL. */
export async function viaCache<T>(url: string, load: (src: string) => Promise<T>): Promise<T> {
  let src = url;
  try {
    const r = await get(url);
    if (r.ok) src = URL.createObjectURL(url.endsWith('.bin.png') ? await unpack(await r.blob()) : await r.blob());
  } catch { /* network URL */ }
  try {
    return await load(src);
  } finally {
    if (src !== url) URL.revokeObjectURL(src);
  }
}

/** The bytes of the file at `url`, through the cache; a PNG-packed file (`*.bin.png`, the environments'
 *  `*.hdr.png`) comes back unpacked. */
export async function cachedBytes(url: string): Promise<ArrayBuffer> {
  let r: Response;
  try { r = await get(url); } catch { r = await fetch(url); }
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const blob = await r.blob();
  return (/\.(bin|hdr)(\.[\w-]+)?\.png$/.test(url) ? await unpack(blob) : blob).arrayBuffer();
}

/** A file packed into a lossless PNG (`*.bin.png`) for hosts that take only images as binaries (the claude.ai
 *  artifact: tool/publish/prep_artifact.py): 3 bytes per pixel, row by row, the first 4 bytes = the length. */
async function unpack(png: Blob) {
  const bmp = await createImageBitmap(png, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const cv = document.createElement('canvas');
  cv.width = bmp.width; cv.height = bmp.height;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0);
  const px = g.getImageData(0, 0, bmp.width, bmp.height).data;
  const out = new Uint8Array((px.length / 4) * 3);
  for (let i = 0, j = 0; i < px.length; i += 4, j += 3) { out[j] = px[i]; out[j + 1] = px[i + 1]; out[j + 2] = px[i + 2]; }
  const len = out[0] | (out[1] << 8) | (out[2] << 16) | (out[3] << 24);
  return new Blob([out.subarray(4, 4 + len)]);
}

let warmed = false;
/** Fetches the live products' assets into the cache ahead of use: one at a time, while the browser is idle,
 *  never on a data-saving or 2G connection. */
export function precacheModels() {
  if (warmed) return;
  warmed = true;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (conn?.saveData || /2g/.test(conn?.effectiveType ?? '')) return;
  const run = async () => {
    const c = await open();
    if (!c) return;
    for (const u of ASSETS) {
      try { if (!(await c.match(u))) await get(u); } catch { /* next time */ }
    }
  };
  const idle = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (idle) idle(() => void run(), { timeout: 5000 });
  else setTimeout(() => void run(), 2500);
}
