"""Catalogue product shots (Refresh 3D brief, Figma «3d required», 2026-12-07): one PNG per product for the v2
product cards — vials standing upright, no tilt; pens at a slight lean. The look is lookdev.py's (empty amber glass,
soft top + front-left key, grazing side rims, no light behind the glass). The glass is matted against the card's own
tile colour (--palette-tile #f4f3f1), so each PNG has a true alpha (for animating the product later) and looks exactly
right on that tile. A soft contact shadow under the standing vials.

  blender -b --factory-startup -P tool/mocks/catalog.py -- [--preview] [--only vial-tirz,tirz-pen] [--dry]

Writes 16-bit RGBA PNGs to tool/mocks/out-catalog/; then `node tool/mocks/catalog-ship.mjs` → public/img/products-3d/.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocklib as M  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PREVIEW = '--preview' in argv
DRY = '--dry' in argv
ONLY = argv[argv.index('--only') + 1].split(',') if '--only' in argv else None
OUT = os.path.join(M.HERE, 'out-catalog' + ('-preview' if PREVIEW else ''))
os.makedirs(OUT, exist_ok=True)

W, H = 800, 1000                       # as the old products-2d shots (4:5), shown at ~300 px → 2x and more
TILE = (0xf4 / 255, 0xf3 / 255, 0xf1 / 255)
M.PAGE_DISPLAY = np.array(TILE, np.float32)   # the matte solves the glass against the card tile
AMBER, DENSITY = (0.80, 0.52, 0.22), 30.0
EXPO = M.EXPOSURE + 0.9

# name (= the site's image name), kind, slug, rotation (x, y, z degrees), share of the canvas height it fills
PRODUCTS = [
    ('vial-tirz', 'vial', 'tirz', (0, 0, 0), 0.62),
    ('vial-cagri', 'vial', 'cagri', (0, 0, 0), 0.62),
    ('vial-retata', 'vial', 'retata', (0, 0, 0), 0.62),
    ('vial-mots-c', 'vial', 'mots-c', (0, 0, 0), 0.62),
    ('igf-1-lr3', 'vial', 'igf-1-lr3', (0, 0, 0), 0.62),
    ('aod-9604', 'vial', 'aod-9604', (0, 0, 0), 0.62),
    ('bacterostatic-water', 'water', 'water', (0, 0, 0), 0.62),
    ('tirz-pen', 'pen', 'tirz', (0, 14, 6), 0.84),
    ('retata-pen', 'pen', 'retata', (0, 14, 6), 0.84),
    ('mots-c-pen', 'pen', 'mots-c', (0, 14, 6), 0.84),
    ('5-amino-1mq-pen', 'pen', '5-amino-1mq', (0, 14, 6), 0.84),
    ('cagri-pen', 'pen', 'cagri', (0, 14, 6), 0.84),
]


def rig(sc, t, k=1.0, pen=False):
    t = Vector(t)
    e = k * k

    def L(name, off, sx, sy, en, col=(1, 1, 1), shadow=True):
        o = M.area(sc, name, t + Vector(off) * k, sx * k, sy * k, en * e, t, col)
        o.data.use_shadow = shadow
        return o
    L('top', (0.0, 2.5, 9.0), 7.0, 6.0, 1500, (1.0, 0.98, 0.95))
    if pen:
        # the white pen faces a big soft key almost from the camera (slightly left), so we look at its lit side;
        # the far right side falls off into a soft shade (user, 2026-12-07: «тёмный бок, но смотрим на освещённую»)
        L('key', (-2.5, -9.0, 2.5), 7.0, 9.0, 4600, (1.0, 0.97, 0.93), shadow=False)
        L('rimL', (-8.0, 1.5, 1.5), 0.6, 9.0, 2000, (1.0, 0.96, 0.90), shadow=False)
        L('rimR', (8.0, 1.0, 1.0), 0.6, 9.0, 500, (1.0, 0.97, 0.93), shadow=False)
        L('fill', (-1.0, -9.0, -1.0), 7.0, 5.0, 1100, (1.0, 0.97, 0.93), shadow=False)
    else:
        L('key', (-6.0, -7.0, 4.5), 6.0, 7.0, 1700, (1.0, 0.97, 0.92), shadow=False)   # its shadow ran off the canvas
        L('rimL', (-8.0, 1.5, 1.5), 0.6, 9.0, 2600, (1.0, 0.96, 0.90), shadow=False)
        L('rimR', (8.0, 1.0, 1.0), 0.6, 9.0, 3000, (1.0, 0.97, 0.93), shadow=False)
        L('fill', (-2.0, -9.0, 1.5), 7.0, 5.0, 520, (1.0, 0.97, 0.93), shadow=False)
    w = M.world(sc, 'interior', 0.45, rot_deg=200, sat=0.2, backdrop=True)
    # the room HDRI lights the products' reflections, not the floor: its window cast a long shadow off the canvas
    for vis in (getattr(w, 'cycles_visibility', None), getattr(w, 'visibility', None)):
        if vis is not None and hasattr(vis, 'diffuse'):
            vis.diffuse = False


def fit(sc, cam, obj, share):
    """Move the camera along its view line until the product fills `share` of the frame height, then centre it
    with the lens shift (so every product of a kind sits at the same size and place)."""
    for _ in range(4):
        x0, y0, x1, y1 = M.screen_bbox(sc, obj)
        k = (y1 - y0) / (share * H)
        tgt = Vector(obj.location)
        cam.location = tgt + (cam.location - tgt) * k
    x0, y0, x1, y1 = M.screen_bbox(sc, obj)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    cam.data.shift_x += (cx - W / 2) / max(W, H)
    cam.data.shift_y -= (cy - H / 2) / max(W, H)
    return M.screen_bbox(sc, obj)


for name, kind, slug, rot, share in PRODUCTS:
    if ONLY and name not in ONLY:
        continue
    w, h = (int(W * 0.4), int(H * 0.4)) if PREVIEW else (W, H)
    sc = M.reset(w, h, 64 if PREVIEW else 512, True, EXPO)
    if kind == 'pen':
        obj, size = M.build_pen(slug), M.PEN_L
    elif kind == 'water':
        obj, size = M.build_vial(slug, kind='clear'), M.VIAL_H        # the water keeps its liquid: it IS the product
    else:
        mats = {'glass': M.mat_glass('amber', absorb=AMBER, density=DENSITY)}
        obj, size = M.build_vial(slug, contents=False, mats=mats), M.VIAL_H
    cz = size * 0.5 if kind != 'pen' else size * 0.5 + 1.2
    M.place(obj, (0, 0, cz), rot)
    rig(sc, (0, 0, cz), k=1.0 if kind != 'pen' else 1.3, pen=kind == 'pen')
    if kind != 'pen':          # a soft contact shadow (from the top box) under the standing vials; the pens float
        M.shadow_floor(sc, 0.0)
    cam = M.camera(sc, (0, -16.0, cz + 2.2), (0, 0, cz), lens=85, sensor=36 * w / h if h > w else 36)
    W_, H_ = W, H
    W, H = w, h
    box = fit(sc, cam, obj, share)
    W, H = W_, H_
    print('BBOX', name, box, 'canvas', w, h)
    if DRY:
        continue
    M.render_png(sc, os.path.join(OUT, name + '.png'), 0.002)
print('done ->', OUT)
