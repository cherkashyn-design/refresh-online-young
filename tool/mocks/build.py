#!/usr/bin/env python3
"""tool/mocks/out/*.png (+ meta.json from render.py) -> public/mocks/*.webp + manifest.json.

- hero/poster layers keep their full canvas (hero layers must stack 1:1)
- float layers are trimmed to their alpha bbox (+pad) and capped at 900 px long side
- floor shadows are faded out towards the canvas edges so no shadow is cut hard
- group shots (scene 'group') are opaque photos: no alpha, q90
- writes tool/mocks/out/_preview-hero.webp (stack over the page colour, for review only)
Usage: python3 tool/mocks/build.py
"""
import json
import os
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(HERE, 'out')
DST = os.path.join(ROOT, 'public', 'mocks')
MAGICK = 'magick'
Q = '82'
os.makedirs(DST, exist_ok=True)
meta = json.load(open(os.path.join(SRC, 'meta.json')))


def run(*a):
    subprocess.run([MAGICK, *a], check=True)


def size(path):
    out = subprocess.run([MAGICK, 'identify', '-format', '%w %h', path], check=True, capture_output=True, text=True)
    w, h = out.stdout.split()
    return int(w), int(h)


def webp(src, dst, q=Q):
    run(src, '-quality', q, '-define', 'webp:alpha-quality=88', '-define', 'webp:method=6',
        '-define', 'webp:exact=false', dst)


def edge_fade(src, dst, margin):
    w, h = size(src)
    m = margin
    run(src, '(', '+clone', '-alpha', 'extract',
        '(', '-size', f'{w}x{h}', 'xc:black', '-fill', 'white', '-draw', f'rectangle {m},{m} {w - m},{h - m}',
        '-blur', f'0x{m / 2:.0f}', ')', '-compose', 'multiply', '-composite', ')',
        '-alpha', 'off', '-compose', 'copy_opacity', '-composite', dst)


manifest = {'generated_by': 'tool/mocks (Blender Cycles, see README.md)', 'files': {}}
tmp = os.path.join(SRC, '_tmp.png')
for name, m in sorted(meta.items()):
    src = os.path.join(SRC, name + '.png')
    if not os.path.exists(src):
        continue
    entry = {'scene': m['scene'], 'depth': m['depth']}
    if m['scene'] == 'hero':
        run(src, '-depth', '8', tmp)
    elif m['scene'] == 'group':
        run(src, '-alpha', 'off', '-depth', '8', tmp)
    elif m['scene'] == 'poster':
        edge_fade(src, tmp, 60)
    else:  # float: fade shadow edges, trim, pad, cap size
        edge_fade(src, tmp, 40)
        run(tmp, '-channel', 'A', '-fuzz', '1.5%', '-trim', '+repage', '+channel',
            '-bordercolor', 'none', '-border', '16', '-resize', '900x900>', tmp)
    out = os.path.join(DST, name + '.webp')
    webp(tmp, out, '90' if m['scene'] == 'group' else Q)
    w, h = size(out)
    entry.update(file=name + '.webp', width=w, height=h, bytes=os.path.getsize(out))
    if 'anchors' in m:
        entry['anchors'] = m['anchors']
        entry['anchors_note'] = ('pixel [x, y] from the top-left of this file: cap = gold crimp cap, '
                                 'label = label centre (near logo), glass = amber shoulder')
    if m['scene'] == 'hero':
        entry['note'] = 'same 2400x1500 canvas + camera for every hero layer: stack at identical size/position'
    if m['scene'] == 'group':
        entry['note'] = 'opaque photo (background included), not a layer'
    elif m['scene'] != 'group':
        entry['alpha'] = 'true transparency: glass matted from two renders, see-through over any light background'
    manifest['files'][name] = entry
os.remove(tmp) if os.path.exists(tmp) else None

# review composite of the hero stack (not for the site)
hero = sorted([(e['depth'], k) for k, e in manifest['files'].items() if e['scene'] == 'hero'])
if hero:
    args = ['-size', '2400x1500', 'xc:#f4f3f1']
    for _, k in hero:
        args += [os.path.join(DST, k + '.webp'), '-composite']
    run(*args, '-resize', '1600x', '-quality', '80', os.path.join(SRC, '_preview-hero.webp'))

total = sum(e['bytes'] for e in manifest['files'].values())
manifest['total_bytes'] = total
json.dump(manifest, open(os.path.join(DST, 'manifest.json'), 'w'), indent=2)
for k, e in manifest['files'].items():
    print(f"{e['file']:28s} {e['width']}x{e['height']}  {e['bytes'] / 1024:7.1f} KB  depth {e['depth']}")
print(f'total {total / 1024:.0f} KB')
