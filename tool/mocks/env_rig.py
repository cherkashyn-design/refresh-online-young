"""Bake the EXACT Cycles studio rig (mocklib.studio + the turntable sun) into equirect HDRs for three.js.

  blender -b --factory-startup -P tool/mocks/env_rig.py

The live models must light like the renders, so instead of an analytic stand-in this renders the real rig:
the same area lights (made visible to camera rays), the same desaturated 'interior' HDRI world, seen from the
product's centre with a panoramic camera, linear (Standard view, exposure 0), then remapped to three.js'
equirect convention (u = atan2(d.z, d.x)/2pi + 0.5, v = asin(d.y)/pi + 0.5, top row = up; Blender (x, y, z) ->
three (x, z, -y)). The sun disc is NOT in the map (sun lamps are invisible to camera rays) but its light on the floor is;
the site adds the sun itself as a directional light (see SUN in the json).
The floor (z = 0, as in the posters and turntables) is baked in: Cycles' shadow catcher shows up in
reflections and bounce light as the plain floor material.
Writes src/assets/models/env-rig-{vial,pen}.exr (turntable rig) and env-poster-{vial,pen}.exr (poster rig) (2048x1024, half float) + env-rig.json.
"""
import json
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocklib as M  # noqa: E402

ROOT = os.path.abspath(os.path.join(M.HERE, '..', '..'))
OUT = os.path.join(ROOT, 'src', 'assets', 'models')
W, H = 1024, 512          # output map
PW, PH = 2048, 1024        # panorama render


def bake(name, t, k, turntable):
    sc = M.reset(512, 256, 64, transparent=False, exposure=0.0)
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0.0
    fl = M.studio(sc, t=t, k=k, floor_z=0.0, backdrop=False)
    # the posters' floor is a shadow catcher: invisible to the camera, but a bright diffuse surface in every
    # reflection and bounce (gold, glass bottoms, the pen's underside) -> bake it as a plain floor
    fl.is_shadow_catcher = False
    if turntable:
        fl.scale = (0.016, 0.016, 1.0)            # turntable.py: a 6 BU catcher, not an endless floor
    sun_dir = None
    for o in list(sc.objects):
        if turntable and o.type == 'LIGHT' and o.data.type == 'SUN':
            # turntable.py raises the sun to az 250, el 66
            az, el = math.radians(250), math.radians(66)
            dvec = M.Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
            o.rotation_euler = (-dvec).to_track_quat('-Z', 'Y').to_euler()
        if o.type == 'LIGHT':
            if o.data.type == 'AREA':
                o.visible_camera = True            # softboxes show up in the panorama (and in reflections)
            elif o.data.type == 'SUN':
                sun_dir = (o.matrix_world.to_quaternion() @ M.Vector((0, 0, 1)))
                # kept: a sun lamp is invisible to camera rays, so in the panorama it only lights the floor
    cam_data = bpy.data.cameras.new('pano')
    cam_data.type = 'PANO'
    try:
        cam_data.panorama_type = 'EQUIRECTANGULAR'
    except AttributeError:
        cam_data.cycles.panorama_type = 'EQUIRECTANGULAR'
    cam = bpy.data.objects.new('pano', cam_data)
    cam.location = t
    # this orientation makes the panorama match Blender's world-texture equirect convention
    cam.rotation_euler = (math.radians(90), 0, math.radians(-90))
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = PW, PH
    sc.cycles.samples = 256
    sc.cycles.use_denoising = False
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '32'
    tmp = os.path.join(M.HERE, 'out', f'_pano-{name}.exr')
    os.makedirs(os.path.dirname(tmp), exist_ok=True)
    sc.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(tmp)
    px = np.array(img.pixels[:], np.float32).reshape(img.size[1], img.size[0], 4)[::-1, :, :3]   # top row first
    hb, wb = px.shape[:2]
    # three.js direction for every output pixel -> Blender direction -> Blender world-equirect pixel
    u = (np.arange(W) + 0.5) / W
    v = 1 - (np.arange(H) + 0.5) / H
    phi = (u - 0.5) * 2 * np.pi
    th = (v - 0.5) * np.pi
    P, T = np.meshgrid(phi, th)
    dx, dy, dz = np.cos(T) * np.cos(P), np.sin(T), np.cos(T) * np.sin(P)      # three
    bx, by, bz = dx, -dz, dy                                                   # Blender
    # measured with coloured markers: Blender +X at u = 0.5, +Y at u = 0.25, -Y at u = 0.75, up at the top row
    ub = (0.5 - np.arctan2(by, bx) / (2 * np.pi)) % 1.0
    vt = 0.5 - np.arcsin(np.clip(bz, -1, 1)) / np.pi          # from the top row
    # box-filter: average a 2x2 neighbourhood of the 2x larger panorama
    xs = ub * wb; ys = vt * hb
    acc = np.zeros((H, W, 3), np.float32)
    for ox in (-0.5, 0.5):
        for oy in (-0.5, 0.5):
            xi = np.clip((xs + ox).astype(int) % wb, 0, wb - 1)
            yi = np.clip((ys + oy).astype(int), 0, hb - 1)
            acc += px[yi, xi]
    out = acc / 4
    im = bpy.data.images.new('env_' + name, W, H, alpha=False, float_buffer=True)
    rgba = np.concatenate([out, np.ones((H, W, 1), np.float32)], -1)[::-1]
    im.pixels.foreach_set(rgba.ravel())
    im.filepath_raw = os.path.join(OUT, f'{name}.exr')
    im.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '16'
    im.save_render(im.filepath_raw, scene=sc)
    return [round(c, 4) for c in sun_dir] if sun_dir is not None else None


info = {}
# turntables (and the live product view, which frames the model like them)
info['vial'] = {'sun_dir_blender': bake('env-rig-vial', (0, 0, 2.0), 1.0, True)}
info['pen'] = {'sun_dir_blender': bake('env-rig-pen', (0, 0, 3.0), 1.2, True)}
# posters (render.py poster(): endless catcher floor, the studio's own sun, pen rig centred at z 2.2)
info['poster-vial'] = {'sun_dir_blender': bake('env-poster-vial', (0, 0, 2.0), 1.0, False)}
info['poster-pen'] = {'sun_dir_blender': bake('env-poster-pen', (0, 0, 2.2), 1.2, False)}
info['note'] = 'sun: strength 7, angle 3.5 deg, colour (1.0, 0.90, 0.78); turntables raise it to az 250 el 66'
json.dump(info, open(os.path.join(OUT, 'env-rig.json'), 'w'), indent=1)
print('DONE', info)
