"""Cycles turntables for every catalogue product -> tool/mocks/turntables/<slug>.webp (+ turntables.json).

The site shows live models now (src/scripts/real3d.ts); these sheets are the reference the models are
matched against (src/pages/dev/match.astro), not shipped.

  blender -b --factory-startup -P tool/mocks/turntable.py -- [--only slug,slug] [--preview] [--samples N]

Same studio rig / materials / matte as poster-vial and poster-pen. 36 frames per product (10 deg
steps); frame 0 = label facing the camera, frame i = product turned so the label moves to the
viewer's LEFT (rotation about the vertical axis of -10 deg * i, i.e. clockwise seen from above).
Frames rendered 480x600, shipped 400x500 RGBA, packed row-major into a 6x6 sprite sheet (2400x3000) webp.
Pens stand upright leaning 12 deg (top to the right) and spin about their own long axis.
--preview: 4 frames only, into tool/mocks/out-turntable/ (no sheet).
"""
import json
import math
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocklib as M  # noqa: E402
import bpy  # noqa: E402
import mathutils  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ONLY = argv[argv.index('--only') + 1].split(',') if '--only' in argv else None
PREVIEW = '--preview' in argv
SAMPLES = int(argv[argv.index('--samples') + 1]) if '--samples' in argv else 64
FW, FH = (int(argv[argv.index('--frame') + 1].split('x')[0]), int(argv[argv.index('--frame') + 1].split('x')[1])) \
    if '--frame' in argv else (480, 600)
COLS = ROWS = 6
# rendered at FW x FH, shipped at SW x SH per frame (480x600 sheets were > 450 KB, so 400x500 as agreed)
SW, SH = (int(argv[argv.index('--ship') + 1].split('x')[0]), int(argv[argv.index('--ship') + 1].split('x')[1])) \
    if '--ship' in argv else (400, 500)
N = 36
ROOT = os.path.abspath(os.path.join(M.HERE, '..', '..'))
DST = os.path.join(M.HERE, 'turntables')
WORK = os.path.join(M.HERE, 'out-turntable')
os.makedirs(DST, exist_ok=True)
os.makedirs(WORK, exist_ok=True)

# slug (= product image file name) -> (kind, texture slug)
PRODUCTS = {
    'vial-tirz': ('amber', 'tirz'), 'vial-retata': ('amber', 'retata'), 'vial-cagri': ('amber', 'cagri'),
    'vial-mots-c': ('amber', 'mots-c'), 'aod-9604': ('amber', 'aod-9604'), 'igf-1-lr3': ('amber', 'igf-1-lr3'),
    'bacterostatic-water': ('clear', 'water'),
    'tirz-pen': ('pen', 'tirz'), 'retata-pen': ('pen', 'retata'), 'mots-c-pen': ('pen', 'mots-c'),
    '5-amino-1mq-pen': ('pen', '5-amino-1mq'), 'cagri-pen': ('pen', 'cagri'),
}
LEAN = 12.0
FILL = 0.78
TOP, BOTTOM = 0.14, 0.08          # frame margins (fraction of height): more room above for a float


def edge_fade(a, m=24):
    h, w, _ = a.shape
    ys = np.minimum(np.arange(h), np.arange(h)[::-1]) / m
    xs = np.minimum(np.arange(w), np.arange(w)[::-1]) / m
    f = np.clip(np.minimum(ys[:, None], xs[None, :]), 0, 1)
    f = f * f * (3 - 2 * f)
    a[..., 3] *= f
    return a


def shadow_mask(a, base):
    """Keep the floor shadow a soft ellipse around the product's foot: the catcher's faint ambient
    haze would otherwise run to the frame edges (and cost alpha bytes). Product pixels untouched."""
    h, w, _ = a.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.hypot((xx - base[0]) / (0.44 * w), (yy - base[1]) / (0.11 * h))
    t = np.clip((1.0 - d) / 0.55, 0, 1)
    m = t * t * (3 - 2 * t)
    floor = (yy > base[1] - 0.16 * h) & (a[..., 3] < 0.7)
    a[..., 3] = np.where(floor, a[..., 3] * m, a[..., 3])
    return a


def render_product(slug, kind, tex):
    sc = M.reset(FW, FH, SAMPLES)
    sc.cycles.adaptive_threshold = 0.01
    sc.render.use_persistent_data = True       # keep BVH / kernels between the 36 (x2) renders
    if kind == 'pen':
        obj = M.build_pen(tex)
        z_c = M.PEN_C * math.cos(math.radians(LEAN)) + 0.335 * math.sin(math.radians(LEAN))
        vis_h = M.PEN_L * math.cos(math.radians(LEAN)) + 2 * M.PEN_R * math.sin(math.radians(LEAN)) + 0.1
        M.studio(sc, t=(0, 0, 3.0), k=1.2, floor_z=0.0)
    else:
        obj = M.build_vial(tex, kind=kind)
        z_c = M.VIAL_C
        vis_h = M.VIAL_H
        M.studio(sc, t=(0, 0, 2.0), k=1.0, floor_z=0.0)
    # same rig as the posters, but the sun a little higher so the contact shadow stays inside the 4:5 frame
    for o in sc.objects:
        if o.type == 'LIGHT' and o.data.type == 'SUN':
            az, el = math.radians(250), math.radians(66)
            dvec = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
            o.rotation_euler = (-dvec).to_track_quat('-Z', 'Y').to_euler()
        if o.name == 'floor':
            o.scale = (0.016, 0.016, 1.0)      # 6 BU catcher: no far-floor haze / horizon line
    obj.location = (0, 0, z_c)
    obj.rotation_mode = 'QUATERNION'
    # camera: 7 deg elevation, product fills FILL of the frame height, placed low in the frame
    frame_h = vis_h / FILL
    lens = 85.0
    sensor_v = 36.0 * FH / FW
    dist = (frame_h / 2) / ((sensor_v / 2) / lens)
    mid = vis_h / 2 + (TOP - BOTTOM) / 2 * frame_h
    el = math.radians(7)
    target = Vector((0, 0, mid))
    loc = target + Vector((0, -math.cos(el), math.sin(el))) * dist
    M.camera(sc, tuple(loc), tuple(target), lens=lens, sensor=36.0)
    base_px = M.project(sc, (0, 0, 0))
    frames = range(0, N, 9) if PREVIEW else range(N)
    out = {}
    for i in frames:
        spin = mathutils.Matrix.Rotation(math.radians(-10.0 * i), 4, 'Z')
        if kind == 'pen':
            m = mathutils.Matrix.Rotation(math.radians(LEAN), 4, 'Y') @ spin
        else:
            m = spin
        obj.rotation_quaternion = m.to_quaternion()
        path = os.path.join(WORK, f'{slug}-{i:02d}.png')
        M.render_png(sc, path)
        out[i] = edge_fade(shadow_mask(M.read_png(path), base_px))
        for ext in ('.white.png', '.black.png'):
            p = path[:-4] + ext
            if os.path.exists(p):
                os.remove(p)
    return out


def sheet(slug, frames):
    big = np.zeros((FH * ROWS, FW * COLS, 4), np.float32)
    for i, a in frames.items():
        r, c = divmod(i, COLS)
        big[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW] = a
    png = os.path.join(WORK, f'{slug}-sheet.png')
    M.write_png16(png, big)
    dst = os.path.join(DST, slug + '.webp')
    for q, aq in ((78, 70), (72, 55), (66, 45)):       # step down until the sheet is <= 450 KB
        subprocess.run(['magick', png, '-filter', 'Lanczos', '-resize', f'{SW * COLS}x{SH * ROWS}!', '-depth', '8',
                        '-quality', str(q), '-define', f'webp:alpha-quality={aq}', '-define', 'webp:alpha-filter=best',
                        '-define', 'webp:method=6', dst], check=True)
        if os.path.getsize(dst) <= 450 * 1024:
            break
    print('ENCODE', slug, q, aq, os.path.getsize(dst))
    os.remove(png)
    return os.path.getsize(dst)


manifest_path = os.path.join(DST, 'turntables.json')
manifest = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}
manifest.update(frameW=SW, frameH=SH, cols=COLS, rows=ROWS, frames=N, order='row-major',
                rotation='frame 0 = label facing the camera; frame i = turned so the label moves to the '
                         "viewer's left by 10 deg per frame (clockwise seen from above); 36 frames = 360 deg",
                camera='7 deg elevation, product ~78% of frame height; pens lean 12 deg (top right) and spin '
                       'about their own axis')
manifest.setdefault('files', {})
for slug, (kind, tex) in PRODUCTS.items():
    if ONLY and slug not in ONLY:
        continue
    fr = render_product(slug, kind, tex)
    if PREVIEW:
        strip = np.concatenate([fr[i] for i in sorted(fr)], 1)
        M.write_png16(os.path.join(WORK, f'{slug}-preview.png'), strip)
        print('PREVIEW', slug)
        continue
    b = sheet(slug, fr)
    manifest['files'][slug] = {'file': slug + '.webp', 'bytes': b, 'kind': 'pen' if kind == 'pen' else 'vial'}
    manifest['frameW'], manifest['frameH'] = SW, SH
    json.dump(manifest, open(manifest_path, 'w'), indent=2)
    for i in fr:
        p = os.path.join(WORK, f'{slug}-{i:02d}.png')
        if os.path.exists(p):
            os.remove(p)
    print('SHEET', slug, b)
print('turntables done')
