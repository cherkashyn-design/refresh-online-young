"""Solid silhouettes of the poster products from the posters' exact cameras (geometry check for the web models).

  blender -b --factory-startup -P tool/mocks/poster_masks.py
Writes public/dev-match/mask-poster-vial.png and mask-poster-pen.png (white product on transparent).
"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocklib as M  # noqa: E402

OUT = os.path.abspath(os.path.join(M.HERE, '..', '..', 'public', 'dev-match'))
os.makedirs(OUT, exist_ok=True)


def white():
    m = bpy.data.materials.new('mask_white')
    nt = m.node_tree
    nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (1, 1, 1, 1)
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def shoot(name, w, h, build, loc, rot, cam, target, lens):
    sc = M.reset(w, h, 4)
    sc.view_settings.view_transform = 'Standard'
    sc.render.film_transparent = True
    obj = build()
    M.place(obj, loc, rot)
    mat = white()
    for o in M.all_children(obj):
        if o.type == 'MESH':
            o.data.materials.clear()
            o.data.materials.append(mat)
    M.camera(sc, cam, target, lens=lens)
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.filepath = os.path.join(OUT, f'mask-{name}.png')
    bpy.ops.render.render(write_still=True)
    print('MASK', name)


shoot('poster-vial', 1400, 1800, lambda: M.build_vial('tirz'), (0, 0, M.VIAL_C), (0, 0, 18), (0, -16.0, 4.6), (0, 0, 2.02), 100)
shoot('poster-pen', 1800, 1400, lambda: M.build_pen('tirz'), (0, 0, 2.6), (8, 55, 0), (0, -17.0, 5.2), (0, 0, 2.15), 85)
