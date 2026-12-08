"""Diagnostics for the live-model shading fit: the poster-vial scene at preview size with parts toggled.

  blender -b --factory-startup -P tool/mocks/probe_poster.py -- <out-dir> [variant ...]

variants: full, nocake, nolabel, nostopper, nofloor (default: all). Opaque film over the page-coloured
backdrop so the frames compare directly.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocklib as M  # noqa: E402
import bpy  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0]) if argv else os.path.join(M.HERE, 'out-probe')
VARIANTS = argv[1:] or ['full', 'nocake', 'nolabel', 'nostopper', 'nofloor']
os.makedirs(OUT, exist_ok=True)

for var in VARIANTS:
    sc = M.reset(560, 720, 96, transparent=True)
    v = M.build_vial('tirz')
    M.place(v, (0, 0, M.VIAL_C), (0, 0, 18))
    fl = M.studio(sc, t=(0, 0, 2.0), k=1.0, floor_z=0.0)
    M.camera(sc, (0, -16.0, 4.6), (0, 0, 2.02), lens=100)
    for o in M.all_children(v):
        n = o.name.lower()
        if (var == 'nocake' and 'cake' in n) or (var == 'nolabel' and 'label' in n) or (var == 'nostopper' and 'stopper' in n):
            o.hide_render = True
    if var == 'nofloor':
        fl.hide_render = True
    path = os.path.join(OUT, f'{var}.png')
    M.render_png(sc, path)
    print('WROTE', path)
