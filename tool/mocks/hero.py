"""Hero renders for /v2/ro/ (client, 2026-12-07: «на сайте не должно быть 3д графики, только рендеры в png»).
Same look as catalog.py (empty amber glass, soft top + front-left key, side rims), transparent PNGs:
  · course-<slug>.png — the course's products as a leaning group, to peek out from the courses card's corner;
  · catalog-row.png / catalog-row-3.png — popular products standing in a row (desktop / phones), cut by the card's
    bottom edge in CSS;
  · float-vial.png — the franchise card's tilted vial.
The glass is matted against the colour it will sit on (a photo's mid blue, the catalogue card's beige, the cream).

  blender -b --factory-startup -P tool/mocks/hero.py -- [--preview] [--only course-beauty,catalog-row]

Writes 16-bit RGBA PNGs to tool/mocks/out-hero/; `node tool/mocks/catalog-ship.mjs hero` → public/img/v2/ro/renders/.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocklib as M  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PREVIEW = '--preview' in argv
ONLY = argv[argv.index('--only') + 1].split(',') if '--only' in argv else None
OUT = os.path.join(M.HERE, 'out-hero' + ('-preview' if PREVIEW else ''))
os.makedirs(OUT, exist_ok=True)

AMBER, DENSITY = (0.80, 0.52, 0.22), 30.0
EXPO = M.EXPOSURE + 0.9
srgb = lambda h: tuple(((int(h[i:i + 2], 16) / 255)) for i in (1, 3, 5))   # display values, as M.PAGE_DISPLAY wants
PHOTO, BEIGE, CREAM, WINE = srgb('#7f98ad'), srgb('#ece7e0'), srgb('#fcf3e8'), srgb('#582933')

# each item: kind ('vial' | 'pen'), slug, location (x, y, z of its centre), rotation (x, y, z degrees)
# y rotation leans it in the picture plane (positive = top to the left), z turns it toward the camera
LEAN = [((-1.0, 0.6, 0.7), (0, -24, 10)), ((1.2, -0.7, -1.2), (0, -14, 12))]          # two vials: back (left, higher), front (right, lower); tops lean up-left, into the card
LEAN_PEN = [((-0.45, 0.9, -0.2), (0, -24, 8)), ((1.25, -0.7, 0.3), (0, -8, 12))]   # the pen leans more than the vial and crosses behind it (user, 2026-12-08: «пересекались … за счёт немного разного поворота»)
COURSES = {
    'weight-loss': [('pen', 'tirz'), ('vial', 'retata')],
    'beauty': [('pen', 'mots-c'), ('vial', 'igf-1-lr3')],
    'hair': [('vial', 'igf-1-lr3'), ('vial', 'aod-9604')],
    'women': [('pen', '5-amino-1mq'), ('vial', 'mots-c')],
    'hormones': [('pen', 'cagri'), ('vial', 'aod-9604')],
    'energy': [('pen', 'mots-c'), ('vial', 'mots-c')],
}
POPULAR = [('vial', 'tirz'), ('pen', 'tirz'), ('vial', 'retata'), ('pen', 'mots-c'), ('vial', 'cagri'), ('pen', 'retata'), ('vial', 'mots-c')]
POPULAR3 = [('vial', 'tirz'), ('pen', 'tirz'), ('vial', 'retata')]


def crisp(o):
    """The pens' plastic, crisper than the shared satin: no sheen (it lights the edges back up) and almost no
    subsurface (it washes the shading out), a clearer coat for one clean highlight (user, 2026-12-08)."""
    for ob in [o, *o.children_recursive]:
        for slot in getattr(ob, 'material_slots', []):
            m = slot.material
            if not m or not m.node_tree or m.get('crisp'):
                continue
            b = m.node_tree.nodes.get('Principled BSDF')
            if b:
                b.inputs['Sheen Weight'].default_value = 0.0
                b.inputs['Subsurface Weight'].default_value = 0.02
                b.inputs['Coat Weight'].default_value = 0.45
                b.inputs['Coat Roughness'].default_value = 0.12
            m['crisp'] = True
    return o


def build(kind, slug):
    if kind == 'pen':
        return crisp(M.build_pen(slug))
    mats = {'glass': M.mat_glass('amber', absorb=AMBER, density=DENSITY)}
    return M.build_vial(slug, contents=False, mats=mats)


SKY_RIM = (0.62, 0.80, 1.0)   # the cards' sky, as a back light (user, 2026-12-08: products sit better in the blue photos)


def rig(sc, t, k, blue=False):
    t = Vector(t)
    e = k * k

    def L(name, off, sx, sy, en, col):
        o = M.area(sc, name, t + Vector(off) * k, sx * k, sy * k, en * e, t, col)
        o.data.use_shadow = name == 'top'
        return o
    # studio form light (user, 2026-12-08, a pen ad as the reference: «лицом к нам освещённое», contrasty falloff, crisp):
    # one soft key from the front and a little above and left, so the face turned to us is lit and the round body falls
    # off into shade towards both edges; no fill and only faint side rims, which would light those edges back up
    L('top', (0.0, 2.5, 9.0), 7.0, 6.0, 450, (1.0, 0.98, 0.95))
    L('key', (-3.5, -9.5, 3.5), 3.5, 8.0, 3400, (1.0, 0.97, 0.93))   # front-left: the face we look at is the lit one (user, 2026-12-08)
    L('rimL', (-8.0, 1.5, 1.5), 0.6, 9.0, 500, (1.0, 0.96, 0.90))
    if blue:   # a cool rim from behind on the right instead of the warm one
        L('rimR', (6.0, 6.5, 2.5), 1.4, 9.0, 7000, SKY_RIM)   # a quiet back light, not a spotlight (user, 2026-12-08)
    else:
        L('rimR', (8.0, 1.0, 1.0), 0.6, 9.0, 1600, (1.0, 0.97, 0.93))
    L('fill', (6.0, -8.0, 0.0), 6.0, 5.0, 60, (0.95, 0.97, 1.0))
    w = M.world(sc, 'interior', 0.12, rot_deg=200, sat=0.2, backdrop=True)   # low: it lit the pens evenly from all round (flat)
    for vis in (getattr(w, 'cycles_visibility', None), getattr(w, 'visibility', None)):
        if vis is not None and hasattr(vis, 'diffuse'):
            vis.diffuse = False


def scene(name, items, w, h, page, margin=0.06, dist=None, measure=False, blue=False):
    """Build the items under one root, light them, frame them with `margin` of the canvas around, render.
    dist: a fixed camera distance instead of fitting (the courses share one, so a vial is the same size next to a pen
    as next to a vial — user, 2026-12-08); measure: only fit and return the distance, no render."""
    if not measure and ONLY and name not in ONLY:
        return
    pw, ph = (int(w * 0.4), int(h * 0.4)) if PREVIEW else (w, h)
    M.PAGE_DISPLAY = np.array(page, np.float32)
    sc = M.reset(pw, ph, 64 if PREVIEW else 384, True, EXPO)
    root = M.group(name, [], 0)
    for kind, slug, loc, rot in items:
        o = build(kind, slug)
        M.place(o, loc, rot)
        o.parent = root
    ctr = sum((Vector(loc) for _, _, loc, _ in items), Vector()) / len(items)
    rig(sc, ctr, 1.4, blue)
    cam = M.camera(sc, (ctr.x, -30.0, ctr.z + 2.0), tuple(ctr), lens=85, sensor=36 * pw / ph if ph > pw else 36)
    # frame: move along the view line until the group fits, then centre with the lens shift
    for _ in range(5):
        x0, y0, x1, y1 = M.screen_bbox(sc, root)
        k = max((x1 - x0) / (pw * (1 - 2 * margin)), (y1 - y0) / (ph * (1 - 2 * margin)))
        cam.location = ctr + (cam.location - ctr) * k
    if measure:
        return (cam.location - ctr).length
    if dist:
        cam.location = ctr + (cam.location - ctr).normalized() * dist
    x0, y0, x1, y1 = M.screen_bbox(sc, root)
    cam.data.shift_x += ((x0 + x1) / 2 - pw / 2) / max(pw, ph)
    cam.data.shift_y -= ((y0 + y1) / 2 - ph / 2) / max(pw, ph)
    print('SCENE', name, M.screen_bbox(sc, root), pw, ph)
    M.render_png(sc, os.path.join(OUT, name + '.png'), 0.002)


PEN_DOWN = -0.9   # the pen a little lower beside its vial (user, 2026-12-08)


def course_items(pair, slug=''):
    items = []
    # every course in the weight-loss composition (user, 2026-12-08): pen behind-left crossing the vial; a course
    # with no pen product puts its first vial where the pen stands
    for n, ((kind, s), (loc, rot)) in enumerate(zip(pair, LEAN_PEN)):
        if n == 0:
            loc = (loc[0], loc[1], loc[2] + PEN_DOWN)
        z = (M.PEN_C if kind == 'pen' else M.VIAL_C)
        items.append((kind, s, (loc[0], loc[1], loc[2] + z), rot))
    return items


# one camera distance for every course: the farthest any of them needs to fit (the pen groups)
CS = 2000   # shown up to ~2.5× larger than before (user, 2026-12-08), so rendered larger too
# fixed at what the pen groups needed when the page sizes were set (2026-12-08): re-measuring after a layout change would
# rescale every course on the page
D = 27.35   # max(scene('course-' + slug, course_items(pair), CS, CS, PHOTO, measure=True) for ...)
print('COURSE DIST', D)
for slug, pair in COURSES.items():
    scene('course-' + slug, course_items(pair, slug), CS, CS, PHOTO, dist=D, blue=True)


def row(items, gap=0.5):
    out, x = [], 0.0
    for kind, s in items:
        wdt = 2 * M.PEN_R if kind == 'pen' else 2.1
        x += wdt / 2
        out.append((kind, s, (x, 0.0, M.PEN_C if kind == 'pen' else M.VIAL_C), (0, 0, 0)))
        x += wdt / 2 + gap
    return out


def floating(name, items, w, h, page, cam_loc, target, lens, fstop, focus=0):
    """The reference look (user, 2026-12-08, a close-up of tilted vials): a close camera, one product in focus, the
    others floating around it at other angles, soft with depth of field and cut by the frame."""
    if ONLY and name not in ONLY:
        return
    pw, ph = (int(w * 0.4), int(h * 0.4)) if PREVIEW else (w, h)
    M.PAGE_DISPLAY = np.array(page, np.float32)
    sc = M.reset(pw, ph, 64 if PREVIEW else 384, True, EXPO)
    objs = []
    for kind, slug, loc, rot in items:
        o = build(kind, slug)
        M.place(o, loc, rot)
        objs.append(o)
    rig(sc, Vector(target), 1.4)
    M.camera(sc, cam_loc, target, lens=lens, fstop=fstop, focus=objs[focus], sensor=36)
    M.render_png(sc, os.path.join(OUT, name + '.png'), 0.002)


# desktop: TIRZ in focus right of centre (the title and button sit top left), a pen in front at the bottom left and
# RETATA behind on the right, both blurred
floating('catalog-float', [
    ('vial', 'tirz', (1.3, 0.0, M.VIAL_C - 0.5), (-12, -14, 24)),
    ('pen', 'tirz', (-3.4, 4.0, M.PEN_C - 3.6), (8, 24, -20)),      # behind, so smaller and whole (not just its cap)
    ('vial', 'retata', (5.0, 5.5, M.VIAL_C - 0.6), (14, -30, -18)),  # behind, inside the frame's top (not cut)
], 2400, 1300, BEIGE, (0.0, -8.0, M.VIAL_C + 1.2), (0.0, 0.0, M.VIAL_C - 0.1), 40, 0.22)   # f 0.22: TIRZ's label sharp
# phones: the half-wide card — TIRZ alone in focus, RETATA blurred behind it
floating('catalog-float-3', [
    ('vial', 'tirz', (0.0, 0.0, M.VIAL_C), (-12, -14, 24)),
    ('vial', 'retata', (2.6, 5.5, M.VIAL_C + 2.0), (14, -30, -18)),
], 1200, 1300, BEIGE, (0.0, -7.0, M.VIAL_C + 1.2), (0.3, 0.0, M.VIAL_C + 0.3), 40, 0.22)

# phones, a special one (user, 2026-12-08: the vials were tiny and the pen lost): a tall frame for the middle of the
# half-wide card — TIRZ large in focus, its pen leaning beside it whole, RETATA blurred behind
floating('catalog-float-m', [
    ('vial', 'tirz', (0.2, 0.0, M.VIAL_C - 0.2), (-10, -12, 22)),
    ('pen', 'tirz', (-1.9, 1.2, M.PEN_C - 0.6), (6, 16, -16)),
    ('vial', 'retata', (2.3, 4.5, M.VIAL_C + 1.6), (14, -30, -18)),
], 1200, 1600, BEIGE, (0.0, -8.2, M.VIAL_C + 0.8), (0.1, 0.0, M.VIAL_C + 0.2), 40, 0.3)

scene('catalog-row', row(POPULAR), 2400, 1300, BEIGE, 0.03)
scene('catalog-row-3', row(POPULAR3, 0.45), 1200, 1300, BEIGE, 0.03)
scene('float-vial', [('vial', 'cagri', (0, 0, M.VIAL_C), (0, -18, -14))], 1000, 1200, CREAM)


def fan(spec, gap=1.3, step=0.7):
    """Products fanned out from one point like cards in a hand: (kind, slug, lean °); each next one a little behind the
    previous. Their tops sit on one circle round the pivot (user, 2026-12-08: «по верхней грани круга»), so a short vial
    stands farther out than a pen and its bottom is cut by the card's edge. Lean: positive = the top to the right
    (Blender's y rotation tips +z toward +x)."""
    import math
    R = 2 * max(M.PEN_C if kind == 'pen' else M.VIAL_C for kind, _, _ in spec) + gap
    out = []
    for k, (kind, slug, a) in enumerate(spec):
        c = R - (M.PEN_C if kind == 'pen' else M.VIAL_C)
        t = math.radians(a)
        out.append((kind, slug, (math.sin(t) * c, k * step, math.cos(t) * c), (0, a, 6)))
    return out


def fan_layers(name, items, w, h, page, margin=0.04):
    """The fan as layers (user, 2026-12-08: it spreads on hover): framed once for the whole group as scene() does, then
    each product rendered alone with that camera to <name>-<k>.png (k = 0 front). Prints the pivot (where the bottoms
    meet, world x = z = 0) in pixels: the layers turn about it in CSS."""
    if ONLY and name not in ONLY:
        return
    pw, ph = (int(w * 0.4), int(h * 0.4)) if PREVIEW else (w, h)
    M.PAGE_DISPLAY = np.array(page, np.float32)
    sc = M.reset(pw, ph, 64 if PREVIEW else 384, True, EXPO)
    root = M.group(name, [], 0)
    objs = []
    for kind, slug, loc, rot in items:
        o = build(kind, slug)
        M.place(o, loc, rot)
        o.parent = root
        objs.append(o)
    ctr = sum((Vector(loc) for _, _, loc, _ in items), Vector()) / len(items)
    rig(sc, ctr, 1.4)
    cam = M.camera(sc, (ctr.x, -30.0, ctr.z + 2.0), tuple(ctr), lens=85, sensor=36)
    for _ in range(5):
        x0, y0, x1, y1 = M.screen_bbox(sc, root)
        k = max((x1 - x0) / (pw * (1 - 2 * margin)), (y1 - y0) / (ph * (1 - 2 * margin)))
        cam.location = ctr + (cam.location - ctr) * k
    x0, y0, x1, y1 = M.screen_bbox(sc, root)
    cam.data.shift_x += ((x0 + x1) / 2 - pw / 2) / max(pw, ph)
    cam.data.shift_y -= ((y0 + y1) / 2 - ph / 2) / max(pw, ph)
    px, py = M.project(sc, (0, sum(l[1] for _, _, l, _ in items) / len(items), 0))
    print('PIVOT', name, round(px / pw * 100, 2), round(py / ph * 100, 2), M.screen_bbox(sc, root), pw, ph)
    for k, o in enumerate(objs):
        for j, other in enumerate(objs):
            for c in M.all_children(other):
                c.hide_render = j != k
        M.render_png(sc, os.path.join(OUT, f'{name}-{k}.png'), 0.002)


# the franchise card (user, 2026-12-08): burgundy, our products fanned out of the bottom-left corner (the title sits top
# left, so the fan leans right, away from it); one layer per product, so it can spread on hover
fan_layers('franchise-fan', fan([('pen', 'tirz', 26), ('vial', 'retata', 44), ('pen', 'mots-c', 62), ('vial', 'cagri', 80)]), 1600, 1600, WINE)
print('done ->', OUT)


# a lighting check for the pens only (never in a full run): blender … -- --only pen-test
if ONLY and 'pen-test' in ONLY:
    scene('pen-test', [('pen', 'tirz', (0, 0, M.PEN_C), (0, -18, 10)), ('vial', 'retata', (2.2, -0.6, M.VIAL_C), (0, -8, 12))], 1400, 1400, PHOTO, blue=True)
