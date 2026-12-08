"""Look development for the 2026-12-07 3D brief (Figma «3d required»): products floating in a soft studio
like the Fridays / Harley references — empty amber glass you can see through, bright rim highlights along the
glass edges, a soft key from above-behind, no hard sun, a faint floating shadow far below.

  blender -b --factory-startup -P tool/mocks/lookdev.py -- [--preview] [--only name,...] [--density 10]

Writes RGBA PNGs (glass matted to true alpha) to tool/mocks/out-lookdev/.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocklib as M  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PREVIEW = '--preview' in argv
ONLY = argv[argv.index('--only') + 1].split(',') if '--only' in argv else None
DENSITY = float(argv[argv.index('--density') + 1]) if '--density' in argv else 20.0
EXPO = float(argv[argv.index('--exp') + 1]) if '--exp' in argv else M.EXPOSURE + 0.9
AMBER = tuple(float(v) for v in argv[argv.index('--amber') + 1].split(',')) if '--amber' in argv else (0.80, 0.52, 0.22)
FLOOR = '--floor' in argv          # the floating shadow (off by default: the references have none)
OUT = os.path.join(M.HERE, 'out-lookdev')
os.makedirs(OUT, exist_ok=True)


def rig(sc, t, k=1.0):
    """Fridays-like: one big soft box above and slightly behind (the glow on top and the soft gradient on the
    body), two long strips behind on both sides (the bright rims on the glass edges), a weak front fill so the
    label reads, a backlight through the amber, and the desaturated interior HDRI for the small reflections."""
    t = Vector(t)
    e = k * k

    def L(name, off, sx, sy, en, col=(1, 1, 1), shadow=True):
        o = M.area(sc, name, t + Vector(off) * k, sx * k, sy * k, en * e, t, col)
        o.data.use_shadow = shadow
        return o
    L('top', (0.0, 2.5, 9.0), 7.0, 6.0, 1500, (1.0, 0.98, 0.95))
    L('key', (-6.0, -7.0, 4.5), 6.0, 7.0, 1700, (1.0, 0.97, 0.92))     # big soft box front-left: label + ivory read
    # rims from the sides, grazing (not behind: a light seen THROUGH the amber makes the whole vial glow)
    L('rimL', (-8.0, 1.5, 1.5), 0.6, 9.0, 2600, (1.0, 0.96, 0.90), shadow=False)
    L('rimR', (8.0, 1.0, 1.0), 0.6, 9.0, 3000, (1.0, 0.97, 0.93), shadow=False)
    L('fill', (-2.0, -9.0, 1.5), 7.0, 5.0, 520, (1.0, 0.97, 0.93), shadow=False)
    M.world(sc, 'interior', 0.45, rot_deg=200, sat=0.2, backdrop=True)


def split(path):
    """Tinted glass can't be one straight-alpha layer (amber passes red but hardly any blue, so the old matte made
    it opaque with the page colour baked in). Two layers instead, from the same two renders (glass seeing the page
    backdrop W, and black B): T = what the product lets through per channel, E = the light it adds on its own
    (reflections, label, cap). On the page: result = background × T + E, i.e. an <img> of T with
    mix-blend-mode: multiply under an <img> of E with mix-blend-mode: plus-lighter — any background shows through."""
    P = M.PAGE_DISPLAY
    if not os.path.exists(path[:-4] + '.white.png'):     # no glass in view (the pen): plain straight alpha
        A = M.read_png(path)
        W = B = A
        T = np.repeat(1 - A[..., 3:4], 3, -1)
        E = A[..., :3] * A[..., 3:4]
        one = np.ones_like(A[..., :1])
        M.write_png16(path[:-4] + '.mul.png', np.concatenate([T, one], -1))
        M.write_png16(path[:-4] + '.add.png', np.concatenate([E, one], -1))
        return
    W, B = M.read_png(path[:-4] + '.white.png'), M.read_png(path[:-4] + '.black.png')
    Wc = W[..., :3] * W[..., 3:4] + (1 - W[..., 3:4]) * P
    E = B[..., :3] * B[..., 3:4]
    T = np.clip((Wc - E) / P, 0, 1)
    one = np.ones_like(W[..., :1])
    M.write_png16(path[:-4] + '.mul.png', np.concatenate([T, one], -1))
    M.write_png16(path[:-4] + '.add.png', np.concatenate([np.clip(E, 0, 1), one], -1))


SHOTS = [
    # name, kind, slug, rot (x, y, z degrees), canvas
    ('vial-tilt', 'vial', 'tirz', (8, -28, 24), (900, 1100)),
    ('vial-tilt-b', 'vial', 'cagri', (-6, 34, -18), (900, 1100)),
    ('pen-tilt', 'pen', 'tirz', (4, 18, 10), (700, 1200)),
]

for name, kind, slug, rot, (w, h) in SHOTS:
    if ONLY and name not in ONLY:
        continue
    if PREVIEW:
        w, h = int(w * 0.4), int(h * 0.4)
    sc = M.reset(w, h, 64 if PREVIEW else 384, True, EXPO)
    if kind == 'vial':
        mats = {'glass': M.mat_glass('amber',   # the name M.visible_has_glass looks for
                                      absorb=AMBER, density=DENSITY)}
        obj = M.build_vial(slug, contents=False, mats=mats)
        size = M.VIAL_H
    else:
        obj = M.build_pen(slug)
        size = M.PEN_L
    cz = size * 0.5 + 2.6                       # floating well above the floor: a faint, soft shadow
    M.place(obj, (0, 0, cz), rot)
    rig(sc, (0, 0, cz), k=1.0 if kind == 'vial' else 1.3)
    if FLOOR:
        M.shadow_floor(sc, 0.0)
    dist = 15.5 if kind == 'vial' else 22.0
    M.camera(sc, (0, -dist, cz + 1.0), (0, 0, cz - 0.4), lens=85, sensor=36 if w >= h else 36 * w / h)
    path = os.path.join(OUT, name + ('-p' if PREVIEW else '') + '.png')
    M.render_png(sc, path, 0.003)
    split(path)
print('done ->', OUT)
