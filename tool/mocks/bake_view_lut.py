"""Bake Blender's exact view transform for the renders into a 3D LUT for the live models.

  blender -b --factory-startup -P tool/mocks/bake_view_lut.py

The renders go through Blender's AgX (5.x: E-Gamut, luminance compensation and AgX_Base_sRGB.cube, 25 stops)
plus the 'AgX - Medium High Contrast' look (mocklib.reset). three.js only has the older analytic AgX and no
looks, which renders everything flatter. This evaluates Blender's own OCIO config with PyOpenColorIO on a
grid of scene-linear values (AFTER the -2.1 exposure, which three applies as toneMappingExposure) and writes

  src/assets/models/view-lut.png   N x (N*N) RGB, sRGB-encoded display values; index r + N*(g + N*b)
  src/assets/models/view-lut.json  {n, min, max}: axis i samples 2^(min + (max - min) * i / (n - 1))

then checks the LUT against Blender saving a float image through the same scene colour management.
"""
import json
import os
import sys

import bpy
import numpy as np
import PyOpenColorIO as OCIO

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocklib as M  # noqa: E402

ROOT = os.path.abspath(os.path.join(M.HERE, '..', '..'))
OUT = os.path.join(ROOT, 'src', 'assets', 'models')
N, LMIN, LMAX = 49, -12.0, 8.0          # log2 range of post-exposure scene-linear values

sc = M.reset(64, 64, 1)                 # the renders' colour management (AgX + look, exposure -2.1)
look, view, display = sc.view_settings.look, sc.view_settings.view_transform, sc.display_settings.display_device
cfg = OCIO.GetCurrentConfig()
src = cfg.getColorSpace(OCIO.ROLE_SCENE_LINEAR).getName()
pipe = OCIO.LegacyViewingPipeline()
pipe.setDisplayViewTransform(OCIO.DisplayViewTransform(src=src, display=display, view=view))
pipe.setLooksOverrideEnabled(True)
pipe.setLooksOverride(look if look != 'None' else '')
cpu = pipe.getProcessor(cfg).getDefaultCPUProcessor()

ax = 2.0 ** (LMIN + (LMAX - LMIN) * np.arange(N) / (N - 1))
b, g, r = np.meshgrid(ax, ax, ax, indexing='ij')                       # r fastest
grid = np.stack([r, g, b], -1).reshape(-1, 3).astype(np.float32)
out = grid.copy()
cpu.applyRGB(out)                                                      # in place, display-encoded sRGB
out = np.clip(out.reshape(-1, 3), 0, 1)
print('LUT', src, '->', display, view, look, 'range', out.min(), out.max())

# image N wide, N*N tall, row (g + N*b) from the top; Blender stores rows bottom-up
img = np.concatenate([out, np.ones((out.shape[0], 1), np.float32)], -1).reshape(N * N, N, 4)[::-1]
im = bpy.data.images.new('view_lut', N, N * N, alpha=False, float_buffer=False)
im.colorspace_settings.name = 'Non-Color'
im.pixels.foreach_set(img.ravel())
im.filepath_raw = os.path.join(OUT, 'view-lut.png')
im.file_format = 'PNG'
im.save()
json.dump({'n': N, 'min': LMIN, 'max': LMAX, 'view': view, 'look': look, 'display': display},
          open(os.path.join(OUT, 'view-lut.json'), 'w'), indent=1)

# check: Blender itself saving float pixels through the scene's colour management (exposure included)
rng = np.random.default_rng(1)
test = (2.0 ** rng.uniform(-8, 6, (64, 3)) * rng.choice([1, 1, 0.05], (64, 3))).astype(np.float32)
t = bpy.data.images.new('t', 64, 1, alpha=False, float_buffer=True)
t.pixels.foreach_set(np.concatenate([test, np.ones((64, 1), np.float32)], -1).ravel())
tmp = os.path.join(M.HERE, 'out', '_lut_check.png')
os.makedirs(os.path.dirname(tmp), exist_ok=True)
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_depth = '16'
t.save_render(tmp, scene=sc)
chk = bpy.data.images.load(tmp)
chk.colorspace_settings.name = 'Non-Color'          # read the stored display values, not linearised ones
chk.reload()
ref = np.array(chk.pixels[:], np.float32).reshape(1, 64, 4)[0, :, :3]
# the LUT path: exposure, then trilinear lookup in log2 space (what the shader does)
e = test * 2.0 ** sc.view_settings.exposure
f = np.clip((np.log2(np.maximum(e, 1e-12)) - LMIN) / (LMAX - LMIN), 0, 1) * (N - 1)
i0 = np.minimum(np.floor(f).astype(int), N - 2)
w = f - i0
lut = out.reshape(N, N, N, 3)                                          # [b, g, r]
acc = np.zeros_like(test)
for db in (0, 1):
    for dg in (0, 1):
        for dr in (0, 1):
            wt = (w[:, 2] if db else 1 - w[:, 2]) * (w[:, 1] if dg else 1 - w[:, 1]) * (w[:, 0] if dr else 1 - w[:, 0])
            acc += wt[:, None] * lut[i0[:, 2] + db, i0[:, 1] + dg, i0[:, 0] + dr]
err = np.abs(acc - ref) * 255
print('CHECK vs Blender save_render: mean %.2f / max %.2f levels of 255' % (err.mean(), err.max()))
