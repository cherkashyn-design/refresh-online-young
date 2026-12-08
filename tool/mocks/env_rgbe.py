"""Environment maps for the browser: EXR (env_rig.py) -> RGBE packed in a lossless PNG (*.hdr.png).

  blender -b --factory-startup -P tool/mocks/env_rgbe.py

Reads tool/mocks/env-exr/env-*.exr (moved there from src/assets/models on first run) and writes
src/assets/models/env-*.hdr.png. The site decodes them in a few lines (real3d.ts envTexture) instead of shipping
three's EXRLoader, whose compression code the claude.ai artifact's sharing check refuses to verify.

Payload, packed like model-cache.ts unpack() reads it (3 bytes per pixel, the first 4 bytes = payload length):
  b'RGBE', width u32, height u32, then width * height * 4 bytes: R, G, B mantissas and the shared exponent + 128
  (Radiance RGBE), rows from the top of the image.
"""
import glob
import os
import shutil
import struct
import zlib

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
ASSETS = os.path.join(ROOT, 'src', 'assets', 'models')
SRC = os.path.join(HERE, 'env-exr')
os.makedirs(SRC, exist_ok=True)
for f in glob.glob(os.path.join(ASSETS, 'env-*.exr')):
    shutil.move(f, os.path.join(SRC, os.path.basename(f)))


def png_pack(data, width=1024):
    raw = struct.pack('<I', len(data)) + data
    raw += b'\0' * ((-len(raw)) % (width * 3))
    rows = [b'\0' + raw[i:i + width * 3] for i in range(0, len(raw), width * 3)]
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    ihdr = struct.pack('>IIBBBBB', width, len(rows), 8, 2, 0, 0, 0)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', zlib.compress(b''.join(rows), 9)) + chunk(b'IEND', b'')


def rgbe(px):
    rgb = np.maximum(px[..., :3].astype(np.float64), 0)
    m = rgb.max(-1)
    mant, exp = np.frexp(m)                              # m = mant * 2^exp, mant in [0.5, 1)
    scale = np.where(m > 1e-32, mant * 256.0 / np.maximum(m, 1e-300), 0)
    out = np.zeros(px.shape[:2] + (4,), np.uint8)
    out[..., :3] = np.clip(rgb * scale[..., None], 0, 255).astype(np.uint8)
    out[..., 3] = np.where(m > 1e-32, exp + 128, 0).astype(np.uint8)
    return out


for f in sorted(glob.glob(os.path.join(SRC, 'env-*.exr'))):
    name = os.path.basename(f)[:-4]
    if name == 'env-studio':
        continue                                         # the old studio map: no longer used
    im = bpy.data.images.load(f)
    im.colorspace_settings.name = 'Non-Color'            # the stored scene-linear floats, untouched
    w, h = im.size
    px = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1]   # Blender rows run bottom-up
    enc = rgbe(px)
    dec = (enc[..., :3].astype(np.float64) + 0.5) * np.ldexp(1.0, enc[..., 3:4].astype(np.int32) - 136)
    dec[enc[..., 3] == 0] = 0
    err = np.abs(dec - px[..., :3]).max(-1) / np.maximum(px[..., :3].max(-1), 1e-6)
    payload = b'RGBE' + struct.pack('<II', w, h) + enc.tobytes()
    out = os.path.join(ASSETS, name + '.hdr.png')
    open(out, 'wb').write(png_pack(payload))
    print('ENV', name, w, h, 'max rel err %.4f' % float(err[px[..., :3].max(-1) > 1e-4].max()), os.path.getsize(out))
