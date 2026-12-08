"""Soft studio environment for the three.js models -> public/models/env-studio.exr (1024x512, half float, ZIP).

  blender -b --factory-startup -P tool/mocks/env_hdr.py

Built analytically (not a camera render) so the projection is exactly three.js'
equirectUv convention: u = atan2(dir.z, dir.x) / 2pi + 0.5, v = asin(dir.y) / pi + 0.5 (top row = up).
The softboxes mirror mocklib.studio() converted to glTF axes (Blender (x, y, z) -> three (x, z, -y)):
big warm key front-left-high, top box, two tall strips left/right, low front fill, two warm rims behind,
over a dim warm-grey studio gradient. Linear scene-referred values (use with ACES/AgX tone mapping).
"""
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocklib as M  # noqa: E402

W, H = 1024, 512
_argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.join(_argv[_argv.index('--out') + 1] if '--out' in _argv else os.path.join(M.HERE, '..', '..', 'public', 'models'),
                   'env-studio.exr')


def b2t(v):        # Blender axes -> three.js axes
    x, y, z = v
    return np.array([x, z, -y], np.float64)


BOXES = [   # name, centre (Blender, from studio()), size x, size y, radiance, colour
    ('key', (-5.5, -6.0, 5.5), 4.5, 5.5, 9.0, (1.0, 0.95, 0.89)),
    ('top', (0.5, 1.0, 9.0), 6.0, 5.0, 4.0, (1.0, 0.99, 0.97)),
    ('stripL', (-6.5, -1.6, 1.0), 0.6, 6.5, 7.0, (1.0, 1.0, 1.0)),
    ('stripR', (6.8, -0.8, 1.2), 0.5, 6.5, 9.0, (1.0, 0.97, 0.93)),
    ('fill', (3.0, -9.0, 1.0), 6.0, 3.0, 1.2, (1.0, 0.95, 0.88)),
    ('rimL', (-4.0, 7.0, 2.5), 1.0, 6.0, 6.0, (1.0, 0.90, 0.78)),
    ('rimR', (4.5, 6.5, 1.8), 1.0, 6.0, 6.0, (1.0, 0.90, 0.78)),
]

u = (np.arange(W) + 0.5) / W
v = 1 - (np.arange(H) + 0.5) / H
phi = (u - 0.5) * 2 * np.pi
theta = (v - 0.5) * np.pi
P, T = np.meshgrid(phi, theta)
d = np.stack([np.cos(T) * np.cos(P), np.sin(T), np.cos(T) * np.sin(P)], -1)      # three.js dirs

# studio gradient: dark warm floor, brighter warm-grey walls, soft ceiling
y = d[..., 1]
img = np.empty((H, W, 3))
floor = np.array([0.16, 0.145, 0.13])
wall = np.array([0.42, 0.39, 0.36])
ceil = np.array([0.55, 0.53, 0.50])
t1 = np.clip((y + 0.15) / 0.3, 0, 1)[..., None]
t2 = np.clip((y - 0.2) / 0.8, 0, 1)[..., None]
img = floor * (1 - t1) + wall * t1
img = img * (1 - t2) + ceil * t2

for name, cb, sx, sy, rad, col in BOXES:
    c = b2t(cb)
    n = -c / np.linalg.norm(c)
    up = np.array([0.0, 1.0, 0.0]) if abs(n[1]) < 0.9 else np.array([0.0, 0.0, -1.0])
    ax = np.cross(up, n)
    ax /= np.linalg.norm(ax)
    ay = np.cross(n, ax)
    dn = d @ n
    with np.errstate(divide='ignore', invalid='ignore'):
        t = (c @ n) / dn
    hit = (dn < -1e-6) & (t > 0)
    p = d * np.where(hit, t, 0)[..., None] - c
    lx, ly = np.abs(p @ ax) / (sx / 2), np.abs(p @ ay) / (sy / 2)
    # soft-edged box with a slight hot centre (diffusion fabric)
    edge = np.clip((1 - np.maximum(lx, ly)) / 0.08, 0, 1)
    edge = edge * edge * (3 - 2 * edge)
    hot = 1.0 + 0.15 * np.clip(1 - np.hypot(lx, ly), 0, 1)
    k = np.where(hit, edge * hot, 0.0)[..., None]
    img = img * (1 - k) + np.array(col) * rad * k

im = bpy.data.images.new('env', W, H, alpha=False, float_buffer=True)
im.colorspace_settings.name = 'Linear Rec.709' if 'Linear Rec.709' in [i.name for i in bpy.types.ColorManagedInputColorspaceSettings.bl_rna.properties['name'].enum_items] else 'Non-Color'
rgba = np.concatenate([img, np.ones((H, W, 1))], -1)[::-1].astype(np.float32)      # Blender rows bottom-up
im.pixels.foreach_set(rgba.ravel())
sc = bpy.context.scene
s = sc.render.image_settings
s.file_format = 'OPEN_EXR'
s.color_depth = '16'
s.exr_codec = 'ZIP'
s.color_mode = 'RGB'
im.filepath_raw = os.path.abspath(OUT)
im.file_format = 'OPEN_EXR'
im.save_render(os.path.abspath(OUT), scene=sc)
print('ENV', os.path.abspath(OUT), os.path.getsize(OUT), 'max', img.max(), 'mean', img.mean())
