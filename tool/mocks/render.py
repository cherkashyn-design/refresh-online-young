"""Render the Young 4EVER product mock layers.

  blender -b --factory-startup -P tool/mocks/render.py -- [--scene hero|poster|float|group|all] [--preview]

Writes 16-bit RGBA PNGs to tool/mocks/out/ (or out-preview/) plus out/meta.json
(callout anchors, canvas sizes). build.py turns them into public/mocks/*.webp + manifest.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocklib as M  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402


argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SCENE = argv[argv.index('--scene') + 1] if '--scene' in argv else 'all'
ONLY = argv[argv.index('--only') + 1].split(',') if '--only' in argv else None
PREVIEW = '--preview' in argv
PX, PY, PZ, PRY, PRZ, FSTOP = -1.2, -7.0, 2.45, 88, 254, 0.07
if '--pen' in argv:
    PX, PY, PZ, PRY, PRZ = [float(v) for v in argv[argv.index('--pen') + 1].split(',')]
OUT = os.path.join(M.HERE, 'out-preview' if PREVIEW else 'out')
os.makedirs(OUT, exist_ok=True)
META_PATH = os.path.join(OUT, 'meta.json')
META = json.load(open(META_PATH)) if os.path.exists(META_PATH) else {}


def setup(w, h, samples, transparent=True, exposure=M.EXPOSURE):
    if PREVIEW:
        w, h, samples = int(w * 0.4), int(h * 0.4), max(48, samples // 6)
    return M.reset(w, h, samples, transparent, exposure)


def wanted(name):
    return not ONLY or name in ONLY


def layer(sc, name, keep, extra=None, grain=0.0035):
    """keep=None renders the whole scene (opaque group shots)."""
    if keep:
        print('BBOX', name, [M.screen_bbox(sc, k) for k in keep], 'canvas', sc.render.resolution_x, sc.render.resolution_y)
    if not wanted(name) or '--dry' in argv:
        return
    if keep:
        M.solo(sc, keep)
    path = os.path.join(OUT, name + '.png')
    M.render_png(sc, path, grain)
    META[name] = dict(w=sc.render.resolution_x, h=sc.render.resolution_y, **(extra or {}))
    json.dump(META, open(META_PATH, 'w'), indent=1)


# ----------------------------------------------------------------------------- hero

def hero():
    sc = setup(2400, 1500, 256)
    main = M.build_vial('tirz')
    M.place(main, (1.6, 0.0, 3.0), (-6, 17, 24))
    back = M.build_vial('retata')
    M.place(back, (-3.4, 8.0, 4.0), (4, -13, -28))
    far = M.build_vial('cagri')
    M.place(far, (7.4, 20.0, 1.6), (0, -10, 35))
    pen = M.build_pen('tirz')
    M.place(pen, (PX, PY, PZ), (0, PRY, PRZ))
    M.studio(sc, t=(0.3, -2.5, 3.0), k=1.4)
    cam_loc = (0.0, -25.0, 4.4)
    focus = (Vector(cam_loc) - main.location).length - 0.8   # label front
    M.camera(sc, cam_loc, (0.3, 0.0, 3.1), lens=85, fstop=FSTOP, focus=focus)
    from mathutils import Vector as V
    bpy.context.view_layer.update()
    print('PEN ends', [tuple(round(c) for c in M.project(sc, pen.matrix_world @ V((0, 0, z)))) for z in (-3.7, 3.7)])
    # Harley-style floating composition: no floor, so no cast shadows in the hero layers
    layer(sc, 'hero-far', [far], dict(scene='hero', depth=0.0))
    layer(sc, 'hero-back', [back], dict(scene='hero', depth=0.3))
    layer(sc, 'hero-front', [pen], dict(scene='hero', depth=1.0))
    layer(sc, 'hero-main', [main], dict(scene='hero', depth=0.6))


# ----------------------------------------------------------------------------- posters

def poster():
    sc = setup(1400, 1800, 256)
    v = M.build_vial('tirz')
    M.place(v, (0, 0, M.VIAL_C), (0, 0, 18))
    M.studio(sc, t=(0, 0, 2.0), k=1.0, floor_z=0.0)
    M.camera(sc, (0, -16.0, 4.6), (0, 0, 2.02), lens=100)
    # callout anchors in world space (vial rotated 18deg about Z; points on the front)
    import mathutils
    rot = mathutils.Matrix.Rotation(math.radians(18), 4, 'Z')
    pts = {
        'cap': (0.0, -0.72, 3.88),
        'label': (0.0, -1.01, 1.55),
        'glass': (-0.42, -0.90, 2.95),
    }
    anchors = {}
    for k, p in pts.items():
        wp = rot @ mathutils.Vector(p)
        x, y = M.project(sc, wp)
        anchors[k] = [round(x), round(y)]
    print('ANCHORS', json.dumps(anchors))
    if '--dry' in argv and not PREVIEW and 'poster-vial' in META:
        META['poster-vial']['anchors'] = anchors
        json.dump(META, open(META_PATH, 'w'), indent=1)
    layer(sc, 'poster-vial', [v], dict(scene='poster', depth=0.5, anchors=anchors))

    sc = setup(1800, 1400, 256)
    p = M.build_pen('tirz')
    M.place(p, (0, 0, 2.6), (8, 55, 0))
    M.studio(sc, t=(0, 0, 2.2), k=1.2, floor_z=0.0)
    M.camera(sc, (0, -17.0, 5.2), (0, 0, 2.15), lens=85)
    layer(sc, 'poster-pen', [p], dict(scene='poster', depth=0.5))


# ----------------------------------------------------------------------------- floats

def floats():
    # each float is its own small scene; long side ~1000 px before trim
    specs = [
        # name, kind, slug, rot, canvas, fstop, focus offset, depth
        ('float-vial-left', 'vial', 'cagri', (4, -24, 20), (900, 1100), 0.09, 0.0, 0.7),
        ('float-vial-lying', 'vial', 'retata', (0, 74, 28), (1100, 800), 0.07, -0.9, 0.4),
        ('float-pen', 'pen', 'tirz', (6, 12, 4), (600, 1200), 0.11, 0.6, 0.8),
        ('float-vial-capdown', 'vial', 'mots-c', (8, 162, -22), (900, 1100), 0.0, 0.0, 0.25),
    ]
    for name, kind, slug, rot, (w, h), fstop, foff, depth in specs:
        if ONLY and name not in ONLY:
            continue
        sc = setup(w, h, 192)
        obj = M.build_vial(slug) if kind == 'vial' else M.build_pen(slug)
        size = M.VIAL_H if kind == 'vial' else M.PEN_L
        cz = size * 0.5 + 1.2
        M.place(obj, (0, 0, cz), rot)
        M.studio(sc, t=(0, 0, cz), k=1.0 if kind == 'vial' else 1.3, floor_z=0.0)
        dist = 15.5 if kind == 'vial' else 22.0
        focus = None
        if fstop:
            focus = dist + foff
        cam = M.camera(sc, (0, -dist, cz + 1.4), (0, 0, cz - 0.15), lens=85, fstop=fstop or None, focus=focus,
                       sensor=36 if w >= h else 36 * w / h)
        layer(sc, name, [obj], dict(scene='float', depth=depth))


# ----------------------------------------------------------------------------- group shots (opaque)

def lay(obj, loc, yaw, roll=0.0):
    """Lay a vial/pen group on its side: roll about its own axis (0 = print facing up), then
    yaw in the ground plane (0 = cap/knob axis along +Y)."""
    import mathutils
    m = (mathutils.Matrix.Rotation(math.radians(yaw), 4, 'Z') @ mathutils.Matrix.Rotation(math.radians(-90), 4, 'X')
         @ mathutils.Matrix.Rotation(math.radians(roll), 4, 'Z'))
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = m.to_quaternion()
    obj.location = loc


GP_EXP = float(argv[argv.index('--gexp') + 1]) if '--gexp' in argv else -0.65
GF_EXP = float(argv[argv.index('--fexp') + 1]) if '--fexp' in argv else -1.0


def group_plinth():
    """TIRZ, MOTS-C, RETATA, the water vial and a pen on travertine steps against a warm
    off-white plaster wall; low warm sun through a window, with a plant in the light."""
    if not wanted('group-plinth'):
        return
    sc = setup(2400, 1500, 640, transparent=False, exposure=GP_EXP)
    trav = M.mat_travertine()
    M.box('step_low', -14, 14, -3.8, 3.0, 0, 2.0, trav, bevel=0.04)
    M.box('step_high', 1.0, 14, -0.7, 3.0, 2.0, 4.4, trav, bevel=0.04)
    wall = M.mat_plaster((0.80, 0.775, 0.74))
    M.plane('wall', [(-60, 3.0, -2), (60, 3.0, -2), (60, 3.0, 40), (-60, 3.0, 40)], wall)
    M.plane('ground', [(-60, -60, 0), (60, -60, 0), (60, 3.0, 0), (-60, 3.0, 0)], wall)
    tirz = M.build_vial('tirz')
    M.place(tirz, (-1.0, -1.7, 2.0 + M.VIAL_C), (0, 0, 12))
    mots = M.build_vial('mots-c')
    M.place(mots, (-4.4, -0.3, 2.0 + M.VIAL_C), (0, 0, -14))
    water = M.build_vial('water', kind='clear')
    M.place(water, (3.1, 0.9, 4.4 + M.VIAL_C), (0, 0, 10))
    ret = M.build_vial('retata')
    M.place(ret, (6.0, 0.4, 4.4 + M.VIAL_C), (0, 0, -16))
    pen = M.build_pen('tirz')
    lay(pen, (2.6, -2.75, 2.0 + 0.366), -84, 28)
    s, d = M.sun(sc, 214, 23, 7.5, angle_deg=1.3, color=(1.0, 0.83, 0.64))
    M.world(sc, 'interior', 0.8, rot_deg=140, sat=0.3, tint=(1.0, 0.97, 0.93))
    centre = Vector((1.0, 0.0, 3.0))
    _, (wc, xa, ya) = M.gobo_window(sc, centre, d, dist=20.0, w=12.0, h=13.0, bar=0.5, rows=3, cols=2, roll=4)
    leaf = M.mat_leaf()
    # a potted plant on the sill: branches inside the window opening, nearer the wall -> crisper leaves
    for i, (u, v, ang, ln) in enumerate([(-3.0, -6.0, 62, 7.5), (-4.5, -6.0, 40, 6.5), (-1.5, -6.0, 82, 6.0), (-5.5, -5.0, 20, 5.0)]):
        o = wc + xa * u + ya * v - d * 9.0
        dirv = xa * math.cos(math.radians(ang)) + ya * math.sin(math.radians(ang))
        M.branch(f'plant{i}', o, dirv, ln, 12, 1.3, 0.55, leaf, seed=3 + i, shadow_only=True, up=d)
    cam_loc = (-0.6, -31.0, 8.2)
    M.camera(sc, cam_loc, (0.9, 0.0, 3.55), lens=58, fstop=0.22,
             focus=(Vector(cam_loc) - Vector((-1.0, -2.7, 4.0))).length)
    for nm, o in (('tirz', tirz), ('mots', mots), ('water', water), ('retata', ret), ('pen', pen)):
        print('BBOX', nm, M.screen_bbox(sc, o))
    layer(sc, 'group-plinth', None, dict(scene='group', depth=0.5), grain=0.006)


def group_flatlay():
    """Top-down flat lay on oat linen: two pens, TIRZ lying, RETATA / MOTS-C / water standing,
    hard low sun from the top left with long shadows, a eucalyptus sprig and a pebble."""
    if not wanted('group-flatlay'):
        return
    sc = setup(2000, 2000, 512, transparent=False, exposure=GF_EXP)
    M.plane('cloth', [(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], M.mat_linen())
    p1 = M.build_pen('tirz')
    lay(p1, (-3.7, -0.6, 0.366), -32, 0)
    p2 = M.build_pen('retata')
    lay(p2, (-1.6, 0.7, 0.366), -32, 10)
    tz = M.build_vial('tirz')
    lay(tz, (2.0, -4.3, 1.012), 72, 0)
    rt = M.build_vial('retata')
    M.place(rt, (5.0, 2.5, M.VIAL_C), (0, 0, 20))
    wt = M.build_vial('water', kind='clear')
    M.place(wt, (2.5, 5.1, M.VIAL_C), (0, 0, -15))
    mc = M.build_vial('mots-c')
    M.place(mc, (5.6, -1.3, M.VIAL_C), (0, 0, 40))
    M.pebble('pebble', (-5.7, -5.4, 0.36), 0.8, M.mat_stone())
    M.pebble('pebble2', (-4.2, -6.3, 0.22), 0.45, M.mat_stone())
    leaf = M.mat_leaf()
    M.branch('sprig', (-9.6, 8.2, 0.25), (1.0, -0.5, 0.0), 5.2, 13, 0.95, 0.5, leaf, seed=9, up=(0, 0, 1), stem_r=0.032)
    s, d = M.sun(sc, 128, 31, 6.0, angle_deg=0.9, color=(1.0, 0.86, 0.70))
    M.world(sc, 'interior', 0.5, rot_deg=60, sat=0.3, tint=(1.0, 0.97, 0.93))
    cam = M.camera(sc, (0.0, 0.0, 31.0), (0.0, 0.001, 0.0), lens=58, fstop=0.35, focus=30.0)
    cam.data.sensor_fit = 'HORIZONTAL'
    for nm, o in (('p1', p1), ('p2', p2), ('tz', tz), ('rt', rt), ('wt', wt), ('mc', mc)):
        print('BBOX', nm, M.screen_bbox(sc, o))
    layer(sc, 'group-flatlay', None, dict(scene='group', depth=0.5), grain=0.006)


if SCENE in ('hero', 'all'):
    hero()
if SCENE in ('poster', 'all'):
    poster()
if SCENE in ('float', 'all'):
    floats()
if SCENE in ('group', 'all'):
    group_plinth()
    group_flatlay()
print('done ->', OUT)
