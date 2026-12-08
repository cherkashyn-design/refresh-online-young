# Product mocks: Cycles renders, turntables, web models

Photoreal Young 4EVER product imagery built from one procedural model set (`mocklib.py`):
amber vials, the clear bacteriostatic-water vial and the ivory injector pen.

- `public/mocks/` — transparent RGBA layers (hero / posters / floats) + two opaque group photos
- `public/turntables/` — 36-frame Cycles turntable sprite sheets, one per catalogue product
- `public/models/` — three.js GLBs, per-product label textures, studio environment map

Nothing here is imported by the site build; the site only reads those `public/` folders.

## Re-run everything

All commands from the repo root. `blender` = `/opt/homebrew/bin/blender` (Blender 5.x, Cycles, Metal GPU).

```sh
# 1. label / print textures (headless Chromium canvas: real Cormorant Garamond woff2 + original mark)
node tool/mocks/labels.mjs          # -> tool/mocks/tex/*.png (renders) + public/models/labels/*.webp (web)

# 2. renders -> tool/mocks/out/*.png (+ meta.json)
blender -b --factory-startup -P tool/mocks/render.py -- --scene all     # hero|poster|float|group|all
#   --preview         40 % size, fewer samples, into tool/mocks/out-preview/
#   --only a,b        only these layers (e.g. --only hero-main,poster-vial,group-plinth)
#   --dry             print screen bboxes only (composition tuning)
#   --gexp / --fexp   exposure override for group-plinth / group-flatlay

# 3. encode -> public/mocks/*.webp + manifest.json (review stack: tool/mocks/out/_preview-hero.webp)
python3 tool/mocks/build.py

# 4. turntables -> public/turntables/<slug>.webp + turntables.json
blender -b --factory-startup -P tool/mocks/turntable.py
#   --only vial-tirz,tirz-pen   --preview (4 frames, tool/mocks/out-turntable/)   --samples N
#   --frame 480x600 (render size)   --ship 400x500 (sheet frame size; 480x600 sheets came out > 450 KB)

# 5. web models -> env-studio.exr, then *.glb + models.json (run env first: models.json lists it)
#    The site now loads them from src/assets/models (moved there by the site work); pass that dir:
LABELS_OUT=src/assets/models/labels node tool/mocks/labels.mjs
blender -b --factory-startup -P tool/mocks/env_hdr.py -- --out src/assets/models
blender -b --factory-startup -P tool/mocks/export_glb.py -- --out src/assets/models
#    (default --out is public/models)
```

`tool/mocks/out*/` and `tool/mocks/tex/` are generated and can be deleted.

## Files

| file | what |
|---|---|
| `labels.mjs` | vial wrap labels (burgundy / ink `#f3d6c9`; water: white / deep red) for tirz, retata, cagri, mots-c, aod-9604, igf-1-lr3, water; pen prints (ivory, beige name band that grows with the name, cap logo, dose marks, window + metal mask) for tirz, retata, mots-c, 5-amino-1mq, cagri |
| `mocklib.py` | geometry (lathe vial with real wall thickness, cake or liquid, stopper, crimp cap, 150 deg label; pen shell, gold rings, ribbed knob, swept moulded clip), photographic materials, light rigs, sets (travertine, plaster, linen, gobo window, leaves, pebbles), matte + grain + PNG writer |
| `render.py` | scenes and cameras; one Cycles render per layer with everything else hidden; group shots render whole |
| `build.py` | PNG -> webp (layers q82 with alpha, group photos q90 opaque), edge-fades floor shadows, trims floats, writes the manifest |
| `turntable.py` | per-product 36-frame turntables in the poster studio look, packed 6x6 |
| `export_glb.py` | low-poly GLBs from the same geometry, glTF PBR materials, KHR transmission/ior/volume patch, models.json |
| `env_hdr.py` | analytic softbox studio equirect (three.js convention), EXR half float |

## Look

- Light: Blender's bundled `interior.exr` HDRI (desaturated) for real room/window reflections + softboxes
  (key, top, side strips, warm back rims) + a warm sun key (3.5 deg disc) for crisp-edged contact shadows.
  Group shots: low warm sun (1.3 / 0.9 deg) through a shadow-only window frame and plant leaves.
- Glass: clear Principled transmission, IOR 1.52, closed shell with 0.08 BU walls; colour from volume
  absorption (thick edges darker); faint roughness variation and waviness; shadow rays pass through the
  glass (tinted by the volume) instead of black shadows.
- Cap: spun aluminium — anisotropic, circular brush lines on top, rings on the side (gold / silver).
- Label: matte stock, paper tooth bump, slight waviness, 0.007 BU edge thickness.
- Pen: satin moulded plastic (rough 0.42, light coat, a little subsurface, orange-peel bump), ivory print
  dimmed so it never clips to white; the clip is one swept part with a flared root sunk into the cap top.
- AgX Medium High Contrast; exposure -2.1 (studio), -0.65 / -1.0 (group); gentle luma grain in post.

## Transparency

Cut-out layers with glass are rendered twice: once with rays leaving through the glass seeing a
page-coloured backdrop (`#f4f3f1` after AgX), once seeing black. `mocklib.matte` solves straight RGBA
that reproduces the first render exactly over the page colour, with alpha = 1 - (smallest channel
transmission). The glass is genuinely see-through: over the page it is exact, over other light colours
close; over dark backgrounds the amber reads darker (as real amber glass would; the tint is approximated).

## Output notes

- hero-far/back/main/front (2400x1500): same camera, stack 1:1 (depth 0 / 0.3 / 0.6 / 1), real DOF.
- poster-vial (1400x1800, `anchors` cap/label/glass in file pixels from the top-left), poster-pen (1800x1400).
- float-*: trimmed accents <= 900 px.
- group-plinth (2400x1500) and group-flatlay (2000x2000): opaque photos.
- turntables: 36 frames, 400x500 each (rendered 480x600, Lanczos down), 6x6 row-major sheet 2400x3000;
  frame 0 = label to camera, then 10 deg steps with the label moving to the viewer's LEFT (clockwise
  seen from above). Camera 7 deg up; vials upright, pens lean 12 deg (top right) and spin about their own
  axis. Encoder steps quality down (78/70 -> 72/55 -> 66/45 colour/alpha) until a sheet is <= 450 KB.
- 1 BU = vial body radius; the vial is 4.17 BU tall (0.06 m in the GLBs). Camera f-stops are tiny for this scale.
