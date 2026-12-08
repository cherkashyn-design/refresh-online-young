// Ship the catalogue renders (tool/mocks/out-catalog/*.png, 16-bit RGBA from catalog.py) to the site as 8-bit
// RGBA PNGs: public/img/products-3d/<name>.png. PNG on purpose (user, 2026-12-07): a true alpha for later animations.
//   node tool/mocks/catalog-ship.mjs
import sharp from 'sharp';
import { readdirSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
// `node tool/mocks/catalog-ship.mjs hero` ships the hero renders (tool/mocks/hero.py) instead
const hero = process.argv[2] === 'hero';
const src = hero ? 'tool/mocks/out-hero' : 'tool/mocks/out-catalog', dst = hero ? 'public/img/v2/ro/renders' : 'public/img/products-3d';
mkdirSync(dst, { recursive: true });
// only the finished shots, not the matte's .black/.white passes
for (const f of readdirSync(src).filter((f) => /^[^.]+\.png$/.test(f))) {
  const out = join(dst, f);
  // hero renders: scaled to twice their size on the page, then a 256-colour palette with alpha (pngquant-like)
  const max = { 'catalog-float.png': 900, 'catalog-float-3.png': 760, 'catalog-float-m.png': 900, 'catalog-row.png': 760, 'catalog-row-3.png': 520, 'float-vial.png': 640}[f] ?? (f.startsWith('course-') ? 1500 : f.startsWith('franchise-fan') ? 1000 : 820);   // the course groups show ~2.5× larger since 2026-12-08
  let img = sharp(join(src, f)).toColorspace('srgb');
  // the renders' outermost pixels carry a faint alpha (it showed as a hairline where a card cuts a render): clear a
  // 2 px border (user, 2026-12-08)
  if (hero) {
    const { width: w, height: h } = await img.metadata();
    img = sharp(await img.extract({ left: 2, top: 2, width: w - 4, height: h - 4 }).extend({ top: 2, bottom: 2, left: 2, right: 2, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer());
  }
  await (hero ? img.resize({ height: max, withoutEnlargement: true }).png({ palette: true, quality: 92, effort: 10, dither: 0.6 }) : img.png({ compressionLevel: 9, effort: 10, palette: false })).toFile(out);
  console.log(out, Math.round(statSync(out).size / 1024) + ' KB');
}
