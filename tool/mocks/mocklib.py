"""Procedural Young 4EVER product models (amber vial, clear bacteriostatic-water vial,
injector pen), photographic materials, light rigs (HDRI + softboxes / sun + gobo), simple
sets (travertine plinth, plaster wall, linen) and the layer renderer used by render.py.
Blender 5.x, Cycles. Also imported by export_glb.py (same geometry, lower segment counts).

Units: 1 BU = body radius of the vial. The vial is 4.17 BU tall; the web models are
scaled to 0.06 m (see export_glb.py). Camera DOF uses tiny f-stops (see render.py).
"""
import glob
import math
import os
import random
import struct
import zlib

import bmesh
import bpy
import mathutils
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, 'tex')
EXPOSURE = -2.1
FRONT = -math.pi / 2          # azimuth that faces a camera on -Y


def _hdri_dir():
    try:
        p = bpy.utils.system_resource('DATAFILES', path='studiolights/world')
        if p and os.path.isdir(p):
            return p
    except Exception:
        pass
    c = sorted(glob.glob('/Applications/Blender.app/Contents/Resources/*/datafiles/studiolights/world'))
    return c[-1] if c else ''


HDRI_DIR = _hdri_dir()

# What the transparent cut-outs are matted against: the page colour #f4f3f1 as it comes out of
# AgX for the "seen through glass" backdrop (measured: S = 3.3 at exposure 0 -> ~0.95 display).
PAGE_DISPLAY = np.array([0.952, 0.943, 0.949], np.float32)
BACKDROP_S0 = 3.3
STATE = {'backdrop': None, 'backdrop_on': 0.0, 'exposure': EXPOSURE}


# ----------------------------------------------------------------------------- scene

def reset(w, h, samples=192, transparent=True, exposure=EXPOSURE):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MAT.clear()
    STATE.update(backdrop=None, backdrop_on=0.0, exposure=exposure)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type != 'CPU'      # GPU only: CPU+GPU hybrid is slower on Apple silicon
        sc.cycles.device = 'GPU'
    except Exception as e:  # CPU fallback
        print('GPU unavailable:', e)
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = transparent
    sc.cycles.film_transparent_glass = False
    sc.view_settings.view_transform = 'AgX'
    for look in ('AgX - Medium High Contrast', 'Medium High Contrast', 'None'):
        try:
            sc.view_settings.look = look
            break
        except TypeError:
            pass
    sc.view_settings.exposure = exposure
    sc.cycles.samples = samples
    sc.cycles.seed = 7
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.005
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.sample_clamp_indirect = 8.0
    sc.cycles.blur_glossy = 0.2
    sc.cycles.max_bounces = 32
    sc.cycles.diffuse_bounces = 4
    sc.cycles.glossy_bounces = 10
    sc.cycles.transmission_bounces = 32
    sc.cycles.transparent_max_bounces = 32
    sc.cycles.volume_bounces = 0
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.color_depth = '16'
    return sc


def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def camera(sc, loc, target, lens=85.0, fstop=None, focus=None, sensor=36.0, shift=(0, 0)):
    cd = bpy.data.cameras.new('cam')
    cd.lens = lens
    cd.sensor_fit = 'HORIZONTAL'
    cd.sensor_width = sensor
    cd.shift_x, cd.shift_y = shift
    cam = bpy.data.objects.new('cam', cd)
    sc.collection.objects.link(cam)
    cam.location = loc
    look_at(cam, target)
    if fstop:
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = fstop
        cd.dof.aperture_blades = 7
        cd.dof.aperture_ratio = 1.0
        if isinstance(focus, bpy.types.Object):
            cd.dof.focus_object = focus
        else:
            cd.dof.focus_distance = focus if focus else (Vector(target) - Vector(loc)).length
    sc.camera = cam
    return cam


def area(sc, name, loc, sx, sy, energy, target, color=(1, 1, 1), spread=180):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.shape = 'RECTANGLE'
    ld.size, ld.size_y = sx, sy
    ld.energy = energy
    ld.color = color
    ld.spread = math.radians(spread)
    o = bpy.data.objects.new(name, ld)
    o.location = loc
    look_at(o, target)
    sc.collection.objects.link(o)
    return o


def sun(sc, az_deg, el_deg, strength, angle_deg=1.0, color=(1.0, 0.86, 0.70), name='sun'):
    """Sun placed at azimuth/elevation (degrees; az 0 = +X, 90 = +Y). Returns (obj, dir to sun)."""
    ld = bpy.data.lights.new(name, 'SUN')
    ld.energy = strength
    ld.angle = math.radians(angle_deg)
    ld.color = color
    o = bpy.data.objects.new(name, ld)
    a, e = math.radians(az_deg), math.radians(el_deg)
    d = Vector((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))
    o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(o)
    return o, d


def world(sc, hdri='interior', strength=0.5, rot_deg=0.0, sat=0.35, backdrop=False, tint=(1, 1, 1)):
    """HDRI world (Blender's bundled studiolights) for real reflections and fill.
    backdrop=True: rays leaving the scene THROUGH glass see a flat page-coloured backdrop
    instead, so a second pass with the backdrop off lets render_png matte the glass to true alpha."""
    w = bpy.data.worlds.new('world')
    sc.world = w
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value = (0, 0, math.radians(rot_deg))
    env = nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(os.path.join(HDRI_DIR, hdri + '.exr'), check_existing=True)
    hs = nt.nodes.new('ShaderNodeHueSaturation')
    hs.inputs['Saturation'].default_value = sat
    tn = nt.nodes.new('ShaderNodeVectorMath')
    tn.operation = 'MULTIPLY'
    tn.inputs[1].default_value = tint
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.inputs['Strength'].default_value = strength
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
    nt.links.new(env.outputs['Color'], hs.inputs['Color'])
    nt.links.new(hs.outputs['Color'], tn.inputs[0])
    nt.links.new(tn.outputs['Vector'], bg.inputs['Color'])
    if not backdrop:
        nt.links.new(bg.outputs[0], out.inputs[0])
        return w
    seen = nt.nodes.new('ShaderNodeBackground')
    seen.inputs['Color'].default_value = (1, 1, 1, 1)
    on = BACKDROP_S0 * 2 ** (-STATE['exposure'])
    seen.inputs['Strength'].default_value = on
    lp = nt.nodes.new('ShaderNodeLightPath')
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Transmission Ray'], mix.inputs[0])
    nt.links.new(bg.outputs[0], mix.inputs[1])
    nt.links.new(seen.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    STATE['backdrop'] = seen
    STATE['backdrop_on'] = on
    return w


def shadow_floor(sc, z, name='floor'):
    me = bpy.data.meshes.new(name)
    s = 200
    me.from_pydata([(-s, -s, z), (s, -s, z), (s, s, z), (-s, s, z)], [], [(0, 1, 2, 3)])
    fl = bpy.data.objects.new(name, me)
    fl.is_shadow_catcher = True
    me.materials.append(principled('floor', (0.8, 0.77, 0.73), rough=0.9))
    sc.collection.objects.link(fl)
    return fl


def studio(sc, t=(0, 0, 0), k=1.0, floor_z=None, hdri_strength=0.6, backdrop=True, sun_strength=7.0):
    """Pack-shot rig around target t, k scales distances (energy scales with k^2).
    Big key softbox front-left (the only shadow caster besides the top box -> soft contact
    shadows), long strips both sides for the glass/metal edge highlights, two back rims that
    light the amber glass from behind, and the 'interior' HDRI (desaturated) for the real
    window/room reflections that make glass and metal read as photographed."""
    t = Vector(t)
    e = k * k

    def L(name, off, sx, sy, en, col=(1, 1, 1), shadow=True):
        o = area(sc, name, t + Vector(off) * k, sx * k, sy * k, en * e, t, col)
        o.data.use_shadow = shadow
        return o

    L('key', (-5.5, -6.0, 5.5), 4.5, 5.5, 1500, (1.0, 0.95, 0.89))
    L('top', (0.5, 1.0, 9.0), 6.0, 5.0, 700, (1.0, 0.99, 0.97))
    L('stripL', (-6.5, -1.6, 1.0), 0.6, 6.5, 750, shadow=False)
    L('stripR', (6.8, -0.8, 1.2), 0.5, 6.5, 1000, (1.0, 0.97, 0.93), shadow=False)
    L('fill', (3.0, -9.0, 1.0), 6.0, 3.0, 170, (1.0, 0.95, 0.88), shadow=False)
    L('rimL', (-4.0, 7.0, 2.5), 1.0, 6.0, 1000, (1.0, 0.90, 0.78), shadow=False)
    L('rimR', (4.5, 6.5, 1.8), 1.0, 6.0, 1000, (1.0, 0.90, 0.78), shadow=False)
    if sun_strength:   # warm 'window sun' key: crisp-edged but not razor shadows
        sun(sc, 244, 52, sun_strength, angle_deg=3.5, color=(1.0, 0.90, 0.78))
    world(sc, 'interior', hdri_strength, rot_deg=200, sat=0.25, backdrop=backdrop)
    if floor_z is not None:
        return shadow_floor(sc, floor_z)


# ----------------------------------------------------------------------------- materials

_MAT = {}


def principled(name, base=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, trans=0.0, ior=1.5, coat=0.0,
               aniso=0.0, spec=0.5):
    if name in _MAT:
        return _MAT[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['IOR'].default_value = ior
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Specular IOR Level'].default_value = spec
    if aniso:
        b.inputs['Anisotropic'].default_value = aniso
        nt = m.node_tree
        tg = nt.nodes.new('ShaderNodeTangent')
        tg.direction_type = 'RADIAL'
        tg.axis = 'Z'
        nt.links.new(tg.outputs[0], b.inputs['Tangent'])
    _MAT[name] = m
    return m


def _img(path, non_color=False):
    im = bpy.data.images.load(path, check_existing=True)
    if non_color:
        im.colorspace_settings.name = 'Non-Color'
    return im


def _n(nt, kind, **inputs):
    n = nt.nodes.new(kind)
    for k, v in inputs.items():
        n.inputs[k].default_value = v
    return n


def _noise(nt, scale, detail=2.0, rough=0.5, vec=None):
    n = _n(nt, 'ShaderNodeTexNoise', Scale=scale, Detail=detail, Roughness=rough)
    if vec is not None:
        nt.links.new(vec, n.inputs['Vector'])
    else:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    return n


def _maprange(nt, src, a, b, fa=0.0, fb=1.0):
    mr = _n(nt, 'ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = fa
    mr.inputs['From Max'].default_value = fb
    mr.inputs['To Min'].default_value = a
    mr.inputs['To Max'].default_value = b
    nt.links.new(src, mr.inputs['Value'])
    return mr.outputs['Result']


def _bump(nt, height, strength, distance=0.02, normal=None):
    bm = _n(nt, 'ShaderNodeBump', Strength=strength, Distance=distance)
    nt.links.new(height, bm.inputs['Height'])
    if normal is not None:
        nt.links.new(normal, bm.inputs['Normal'])
    return bm.outputs['Normal']


def mat_glass(name, absorb=None, density=0.0, rough=(0.003, 0.025), shadow_tint=(1, 1, 1), ior=1.52):
    """Real glass: clear Principled transmission (IOR 1.52) on a closed shell with wall thickness,
    colour from VOLUME absorption (so thick edges are darker, like real amber glass), faint
    roughness variation + waviness, and see-through shadows (shadow rays pass, absorbed by the
    same volume -> amber-tinted shadows) instead of black ones."""
    if name in _MAT:
        return _MAT[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    out = nt.nodes['Material Output']
    b.inputs['Base Color'].default_value = (1, 1, 1, 1)
    b.inputs['Transmission Weight'].default_value = 1.0
    b.inputs['IOR'].default_value = ior
    b.inputs['Specular IOR Level'].default_value = 0.5
    nz = _noise(nt, 5.0, 4.0, 0.6)
    nt.links.new(_maprange(nt, nz.outputs['Fac'], rough[0], rough[1], 0.35, 0.7), b.inputs['Roughness'])
    wav = _noise(nt, 2.2, 1.0, 0.4)
    nt.links.new(_bump(nt, wav.outputs['Fac'], 0.012, 0.02), b.inputs['Normal'])
    lp = nt.nodes.new('ShaderNodeLightPath')
    lw = _n(nt, 'ShaderNodeLayerWeight', Blend=0.35)
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*[0.92 * c for c in shadow_tint], 1)
    ramp.color_ramp.elements[1].position = 0.85
    ramp.color_ramp.elements[1].color = (0.12, 0.12, 0.12, 1)
    nt.links.new(lw.outputs['Facing'], ramp.inputs['Fac'])
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    nt.links.new(ramp.outputs['Color'], tr.inputs['Color'])
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Shadow Ray'], mix.inputs[0])
    nt.links.new(b.outputs[0], mix.inputs[1])
    nt.links.new(tr.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    if absorb is not None and density > 0:
        va = _n(nt, 'ShaderNodeVolumeAbsorption', Color=(*absorb, 1), Density=density)
        nt.links.new(va.outputs[0], out.inputs['Volume'])
    _MAT[name] = m
    return m


def mat_amber():
    # transmission over the ~0.17 BU two-wall path head-on ~ (0.55, 0.22, 0.05)
    return mat_glass('amber', absorb=(0.84, 0.52, 0.10), density=25.0)


def mat_clear_glass():
    return mat_glass('clearglass', absorb=(0.90, 0.975, 0.955), density=0.9, rough=(0.002, 0.012))


def mat_water():
    return principled('water', (1, 1, 1), rough=0.0, trans=1.0, ior=1.333)


def mat_brushed(name, base, rough=(0.14, 0.30), aniso=0.65):
    """Spun / brushed aluminium: anisotropic, circular brush lines on the top and horizontal
    rings on the sides (noise driven by (radius, height) only)."""
    if name in _MAT:
        return _MAT[name]
    m = principled(name, base, rough=rough[0], metal=1.0, aniso=aniso)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Object'], sep.inputs[0])
    cxy = nt.nodes.new('ShaderNodeCombineXYZ')
    nt.links.new(sep.outputs['X'], cxy.inputs['X'])
    nt.links.new(sep.outputs['Y'], cxy.inputs['Y'])
    ln = nt.nodes.new('ShaderNodeVectorMath')
    ln.operation = 'LENGTH'
    nt.links.new(cxy.outputs[0], ln.inputs[0])
    rz = nt.nodes.new('ShaderNodeCombineXYZ')
    nt.links.new(ln.outputs['Value'], rz.inputs['X'])
    nt.links.new(sep.outputs['Z'], rz.inputs['Y'])
    fine = _noise(nt, 340.0, 3.0, 0.65, rz.outputs[0])
    broad = _noise(nt, 9.0, 2.0, 0.5, rz.outputs[0])
    mx = nt.nodes.new('ShaderNodeMath')
    mx.operation = 'MULTIPLY_ADD'
    nt.links.new(fine.outputs['Fac'], mx.inputs[0])
    mx.inputs[1].default_value = 0.6
    nt.links.new(broad.outputs['Fac'], mx.inputs[2])
    nt.links.new(_maprange(nt, mx.outputs[0], rough[0], rough[1], 0.5, 1.0), b.inputs['Roughness'])
    nt.links.new(_bump(nt, fine.outputs['Fac'], 0.06, 0.004), b.inputs['Normal'])
    return m


def mat_gold_cap():
    return mat_brushed('goldcap', (0.88, 0.60, 0.27))


def mat_silver_cap():
    return mat_brushed('silvercap', (0.80, 0.80, 0.81), rough=(0.12, 0.26))


def mat_gold_trim():
    return principled('goldtrim', (0.88, 0.63, 0.34), rough=0.16, metal=1.0)


def mat_rubber(grey=False):
    if grey:
        return principled('rubber_grey', (0.16, 0.16, 0.17), rough=0.55)
    return principled('rubber', (0.05, 0.05, 0.055), rough=0.6)


def mat_cake():
    return principled('cake', (0.42, 0.33, 0.25), rough=0.95, spec=0.2)


def _satin(nt, b):
    """Moulded satin plastic: soft sheen, a little subsurface, faint orange-peel texture."""
    b.inputs['Roughness'].default_value = 0.42
    b.inputs['Coat Weight'].default_value = 0.18
    b.inputs['Coat Roughness'].default_value = 0.32
    b.inputs['Subsurface Weight'].default_value = 0.12
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.8, 0.6)
    b.inputs['Subsurface Scale'].default_value = 0.03
    b.inputs['Sheen Weight'].default_value = 0.15
    b.inputs['Sheen Roughness'].default_value = 0.4
    pe = _noise(nt, 160.0, 2.0, 0.5)
    nt.links.new(_bump(nt, pe.outputs['Fac'], 0.025, 0.004), b.inputs['Normal'])


IVORY = (0.69, 0.62, 0.53)      # linear; the print background #efe7d9 x (0.80, 0.78, 0.76)


def mat_ivory():
    if 'ivory' in _MAT:
        return _MAT['ivory']
    m = principled('ivory', IVORY)
    _satin(m.node_tree, m.node_tree.nodes['Principled BSDF'])
    return m


def mat_label(slug):
    """Matte label stock: printed texture, paper tooth bump, very slight waviness."""
    name = 'label_' + slug
    if name in _MAT:
        return _MAT[name]
    m = principled(name, rough=0.58, spec=0.35)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Sheen Weight'].default_value = 0.08
    b.inputs['Sheen Roughness'].default_value = 0.5
    tx = nt.nodes.new('ShaderNodeTexImage')
    tx.image = _img(os.path.join(TEX, f'vial-label-{slug}.png'))
    tx.interpolation = 'Cubic'
    # the inner (glued) side of the label is plain white stock, seen through the glass from behind
    tc = nt.nodes.new('ShaderNodeTexCoord')
    dp = nt.nodes.new('ShaderNodeVectorMath')
    dp.operation = 'DOT_PRODUCT'
    nt.links.new(tc.outputs['Normal'], dp.inputs[0])
    nt.links.new(tc.outputs['Object'], dp.inputs[1])
    inner = nt.nodes.new('ShaderNodeMath')
    inner.operation = 'LESS_THAN'
    nt.links.new(dp.outputs['Value'], inner.inputs[0])
    inner.inputs[1].default_value = 0.0
    mx = nt.nodes.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    nt.links.new(inner.outputs[0], mx.inputs[0])
    nt.links.new(tx.outputs['Color'], mx.inputs[6])
    mx.inputs[7].default_value = (0.80, 0.78, 0.74, 1)
    nt.links.new(mx.outputs[2], b.inputs['Base Color'])
    tooth = _noise(nt, 700, 3.0, 0.7)
    wav = _noise(nt, 3.0, 1.0, 0.5)
    n1 = _bump(nt, tooth.outputs['Fac'], 0.10, 0.002)
    nt.links.new(_bump(nt, wav.outputs['Fac'], 0.025, 0.01, n1), b.inputs['Normal'])
    return m


def mat_pen(slug):
    name = 'pen_' + slug
    if name in _MAT:
        return _MAT[name]
    m = principled(name)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    _satin(nt, b)
    tx = nt.nodes.new('ShaderNodeTexImage')
    tx.image = _img(os.path.join(TEX, f'pen-{slug}.png'))
    tx.interpolation = 'Cubic'
    mk = nt.nodes.new('ShaderNodeTexImage')
    mk.image = _img(os.path.join(TEX, f'pen-{slug}-metal.png'), non_color=True)
    dim = nt.nodes.new('ShaderNodeVectorMath')
    dim.operation = 'MULTIPLY'
    dim.inputs[1].default_value = (0.80, 0.78, 0.76)
    nt.links.new(tx.outputs['Color'], dim.inputs[0])
    nt.links.new(dim.outputs['Vector'], b.inputs['Base Color'])
    nt.links.new(mk.outputs['Color'], b.inputs['Metallic'])
    nt.links.new(_maprange(nt, mk.outputs['Color'], 0.42, 0.2), b.inputs['Roughness'])
    return m


# ----------------------------------------------------------------------------- geometry

def mesh_object(name, verts, faces, mats, fmat=None, uvs=None, smooth=True, closed=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    for m in mats:
        me.materials.append(m)
    if fmat:
        me.polygons.foreach_set('material_index', fmat)
    if uvs:
        ul = me.uv_layers.new(name='UVMap')
        for poly, fu in zip(me.polygons, uvs):
            for k in range(poly.loop_total):
                ul.data[poly.loop_start + k].uv = fu[k]
    me.validate()
    if closed:   # consistent outward normals: refraction / volume depend on them
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def arc_pts(cr, cz, rad, a0, a1, n=8):
    return [(cr + rad * math.cos(a0 + (a1 - a0) * i / n), cz + rad * math.sin(a0 + (a1 - a0) * i / n))
            for i in range(n + 1)]


def dedupe(pts, eps=1e-7):
    out = []
    for p in pts:
        if not out or abs(p[0] - out[-1][0]) > eps or abs(p[1] - out[-1][1]) > eps:
            out.append(p)
    return out


def lathe(name, profile, segs, mats, face_mat=None, uvfunc=None, rfunc=None,
          a0=FRONT - math.pi, a1=FRONT + math.pi, smooth=True, closed=False):
    """Revolve an (r, z) profile around Z between azimuths a0..a1 (full turn by default,
    seam at the back). Points with r == 0 become single axis vertices."""
    profile = dedupe(profile)
    full = abs((a1 - a0) - 2 * math.pi) < 1e-6
    ncol = segs if full else segs + 1
    ang = [a0 + (a1 - a0) * j / segs for j in range(segs + 1)]
    verts, ring = [], []
    for (r, z) in profile:
        if r < 1e-7:
            ring.append(('axis', len(verts)))
            verts.append((0, 0, z))
            continue
        ring.append(('ring', len(verts)))
        for j in range(ncol):
            ph = ang[j]
            rr = rfunc(r, z, ph) if rfunc else r
            verts.append((rr * math.cos(ph), rr * math.sin(ph), z))

    def vid(k, j):
        kind, base = ring[k]
        if kind == 'axis':
            return base
        return base + (j % segs if full else j)

    faces, fm, fuv = [], [], []
    for k in range(len(profile) - 1):
        if ring[k][0] == 'axis' and ring[k + 1][0] == 'axis':
            continue
        for j in range(segs):
            corners = [(k, j), (k, j + 1), (k + 1, j + 1), (k + 1, j)]
            if ring[k][0] == 'axis':
                corners = [(k, j), (k + 1, j + 1), (k + 1, j)]
            elif ring[k + 1][0] == 'axis':
                corners = [(k, j), (k, j + 1), (k + 1, j)]
            faces.append(tuple(vid(a, b) for a, b in corners))
            fm.append(face_mat(k) if face_mat else 0)
            if uvfunc:
                fuv.append([uvfunc(profile[a][0], profile[a][1], ang[b]) for a, b in corners])
    return mesh_object(name, verts, faces, mats, fm, fuv if uvfunc else None, smooth, closed)


def group(name, children, center_z):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    for c in children:
        c.parent = e
        c.location = (0, 0, -center_z)
    return e


def place(obj, loc, rot_deg=(0, 0, 0)):
    obj.location = loc
    obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    obj.rotation_mode = 'XYZ'


def all_children(obj):
    out = [obj]
    for c in obj.children:
        out += all_children(c)
    return out


# ----------------------------------------------------------------------------- vial

VIAL_H = 4.17     # bottom of glass to top of the flip-off
VIAL_C = 2.08
LABEL_Z = (0.54, 2.42)
LABEL_R = 1.006
LABEL_HALF = math.radians(75)     # 150 deg wrap, centred on the front (-Y)


def vial_parts(slug, segs=160, kind='amber', label_segs=96, inner_segs=96, mats=None, cap_segs=None, contents=True):
    """Vial parts at their natural height (base at z=0). kind 'amber' (lyophilised cake inside,
    gold cap) or 'clear' (bacteriostatic water: liquid, grey stopper, silver cap).
    mats: optional dict overriding materials (glass, cap, stopper, label, cake, liquid)."""
    clear = kind == 'clear'
    mats = mats or {}
    t = 0.08
    outer = [(0.0, 0.035), (0.70, 0.02)]
    outer += arc_pts(0.86, 0.14, 0.14, -math.pi / 2, 0, 6)
    outer += [(1.0, 2.62)]
    for i in range(1, 15):
        a = (math.pi / 2) * i / 14
        outer.append((0.62 + 0.38 * math.cos(a) ** 0.9, 2.62 + 0.56 * math.sin(a)))
    outer += [(0.585, 3.28), (0.58, 3.40), (0.60, 3.44), (0.665, 3.47), (0.68, 3.52), (0.68, 3.70), (0.655, 3.745), (0.46, 3.75)]
    inner = [(0.44, 3.74), (0.44, 3.36), (0.47, 3.28)]
    for i in range(14, -1, -1):
        a = (math.pi / 2) * i / 14
        inner.append((0.62 - t * 0.4 + (0.38 - t * 0.6) * math.cos(a) ** 0.9, 2.62 + (0.56 - t) * math.sin(a)))
    inner += [(1.0 - t, 0.22)]
    inner += arc_pts(0.86 - t * 0.2, 0.22, 0.14 - t * 0.8, 0, -math.pi / 2, 5)
    inner += [(0.0, 0.11)]
    gmat = mats.get('glass') or (mat_clear_glass() if clear else mat_amber())
    parts = {'glass': lathe(f'glass_{slug}', outer + inner, segs, [gmat], closed=True)}

    if not contents:      # empty glass (Refresh 3D brief, 2026-12-07: «флаконы без жидкости»)
        pass
    elif clear:
        ri = 1.0 - t - 0.008
        liq = [(0, 0.122), (0.80, 0.152), (0.87, 0.17), (0.905, 0.21), (ri, 0.25), (ri, 2.355),
               (ri - 0.012, 2.338), (ri - 0.05, 2.326), (ri - 0.15, 2.32), (0, 2.318)]
        parts['liquid'] = lathe(f'liquid_{slug}', liq, inner_segs, [mats.get('liquid') or mat_water()], closed=True)
    else:
        parts['cake'] = lathe(f'cake_{slug}', [(0, 0.125), (0.86, 0.15), (0.89, 0.33), (0.78, 0.37), (0.4, 0.36), (0, 0.355)],
                              inner_segs, [mats.get('cake') or mat_cake()], closed=True)
    parts['stopper'] = lathe(f'stopper_{slug}', [(0, 3.40), (0.43, 3.40), (0.435, 3.76), (0.66, 3.76), (0.66, 3.80), (0, 3.80)],
                             inner_segs, [mats.get('stopper') or mat_rubber(grey=clear)], closed=True)
    cap_p = [(0.64, 3.60), (0.70, 3.595)]
    cap_p += arc_pts(0.70, 3.635, 0.04, -math.pi / 2, 0, 4)
    cap_p += [(0.745, 3.66), (0.745, 4.03)]
    cap_p += arc_pts(0.705, 4.03, 0.04, 0, math.pi / 2, 5)
    cap_p += [(0.665, 4.07), (0.655, 4.075), (0.648, 4.085), (0.648, 4.13)]
    cap_p += arc_pts(0.618, 4.13, 0.03, 0, math.pi / 2, 4)
    cap_p += [(0.30, 4.162), (0.0, 4.165)]
    cmat = mats.get('cap') or (mat_silver_cap() if clear else mat_gold_cap())
    parts['cap'] = lathe(f'cap_{slug}', [(0.0, 3.60)] + cap_p, cap_segs or segs, [cmat])

    z0, z1 = LABEL_Z

    def uv(r, z, ph):
        return ((ph - (FRONT - LABEL_HALF)) / (2 * LABEL_HALF), (z - z0) / (z1 - z0))
    lab_p = [(LABEL_R, z0 + (z1 - z0) * i / 4) for i in range(5)]
    parts['label'] = lathe(f'label_{slug}', lab_p, label_segs, [mats.get('label') or mat_label(slug)], uvfunc=uv,
                           a0=FRONT - LABEL_HALF, a1=FRONT + LABEL_HALF)
    return parts


def build_vial(slug, segs=160, kind='amber', contents=True, mats=None):
    """Render vial: parts + label edge thickness, grouped under an empty at the vial centre."""
    p = vial_parts(slug, segs, kind, mats=mats, contents=contents)
    sm = p['label'].modifiers.new('solid', 'SOLIDIFY')
    sm.thickness = 0.007
    sm.offset = 1.0
    return group(f'vial_{slug}', list(p.values()), VIAL_C)


# ----------------------------------------------------------------------------- pen

PEN_L = 7.4
PEN_C = 3.7
PEN_R = 0.36


def _catmull(pts, n):
    """Catmull-Rom through 2D pts, n samples per segment."""
    P = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = (Vector(P[i - 1]), Vector(P[i]), Vector(P[i + 1]), Vector(P[i + 2]))
        for s in range(n):
            t = s / n
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(Vector(pts[-1]))
    return out


def pen_clip(name, mat, ring=24, per_seg=8):
    """Moulded clip: a tapered bar with a rounded (superellipse) section swept along a path that
    rises out of the domed cap top, rolls over the shoulder and runs down the cap on +X, ending
    in a rounded tip. Its flared root is sunk into the dome, so it reads as one moulding."""
    # centreline: half-sunk into the cap top, hugging the shoulder, then a 0.012 gap down the side
    path = [(0.03, 7.32), (0.15, 7.33), (0.235, 7.25), (0.319, 7.18), (0.383, 7.13), (0.414, 7.03),
            (0.4185, 6.75), (0.4185, 5.60), (0.415, 5.10), (0.407, 4.95)]
    pts = _catmull(path, per_seg)
    n = len(pts)
    L = [0.0]
    for i in range(1, n):
        L.append(L[-1] + (pts[i] - pts[i - 1]).length)
    total = L[-1]
    verts, faces = [], []
    for i, p in enumerate(pts):
        tng = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        nrm = Vector((-tng.y, tng.x))            # outward in the XZ plane
        u = L[i] / total
        w = 0.19 - 0.05 * u                      # width (Y) tapers towards the tip
        th = 0.085 - 0.015 * u                   # radial thickness
        if u < 0.08:                             # flared root
            w *= 1.0 + 0.5 * (1 - u / 0.08) ** 2
        tip = 0.11
        rem = total - L[i]
        if rem < tip:
            f = math.sqrt(max(0.0, 1 - ((tip - rem) / tip) ** 2))
            w *= max(f, 0.02)
            th *= max(f, 0.02)
        for k in range(ring):
            a = 2 * math.pi * k / ring
            c, s = math.cos(a), math.sin(a)
            ex = 0.3                             # superellipse ~ rounded rectangle
            sx = math.copysign(abs(c) ** ex, c)
            sy = math.copysign(abs(s) ** ex, s)
            off = nrm * (th / 2 * sx)
            verts.append((p.x + off.x, w / 2 * sy, p.y + off.y))
    for i in range(n - 1):
        for k in range(ring):
            a, b = i * ring + k, i * ring + (k + 1) % ring
            faces.append((a, b, b + ring, a + ring))
    c0 = len(verts)
    verts.append((pts[0].x, 0, pts[0].y))
    c1 = len(verts)
    verts.append((pts[-1].x, 0, pts[-1].y))
    b = (n - 1) * ring
    for k in range(ring):
        faces.append((c0, (k + 1) % ring, k))
        faces.append((c1, b + k, b + (k + 1) % ring))
    return mesh_object(name, verts, faces, [mat], closed=True)


def pen_parts(slug, segs=128, mats=None, ribs=True, clip_ring=24, clip_seg=8):
    """Ivory injector pen along +Z, knob end at z=0, domed cap end at 7.33."""
    mats = mats or {}
    R = PEN_R
    gold = mats.get('trim') or mat_gold_trim()
    ivory = mats.get('body') or mat_ivory()

    def uv(r, z, ph):
        u = ((ph - FRONT) / (2 * math.pi)) + 0.5
        return (u, z / PEN_L)
    shell = [(0.33, 0.50), (R, 0.53), (R, 4.08), (R - 0.006, 4.095)]
    shell += [(R - 0.006, 4.155), (R + 0.004, 4.17), (R + 0.004, 7.05)]
    for i in range(1, 13):
        a = (math.pi / 2) * i / 12
        shell.append((R + 0.004 - 0.12 + 0.12 * math.cos(a), 7.05 + 0.12 * math.sin(a)))
    shell += [(0.16, 7.30), (0.08, 7.325), (0.0, 7.33)]
    p = {'shell': lathe(f'penbody_{slug}', shell, segs, [mats.get('print') or mat_pen(slug)], uvfunc=uv)}
    p['ring'] = lathe(f'penring1_{slug}', [(R - 0.01, 4.085), (R + 0.012, 4.09), (R + 0.016, 4.125), (R + 0.012, 4.16), (R - 0.01, 4.165)],
                      segs, [gold])
    rib = (lambda r, z, ph: r + (0.012 * (0.5 + 0.5 * math.cos(ph * 18)) ** 3 if 0.12 < z < 0.44 else 0.0)) if ribs else None
    p['knob'] = lathe(f'penknob_{slug}', [(0.0, 0.11), (0.33, 0.11), (0.352, 0.13), (0.356, 0.16), (0.356, 0.44), (0.345, 0.48), (0.33, 0.50)],
                      segs, [ivory], rfunc=rib)
    p['end'] = lathe(f'penend_{slug}', [(0.0, 0.0), (0.30, 0.0), (0.33, 0.02), (0.335, 0.06), (0.33, 0.10), (0.31, 0.115), (0.0, 0.115)],
                     segs, [gold])
    p['clip'] = pen_clip(f'penclip_{slug}', ivory, clip_ring, clip_seg)
    return p


def build_pen(slug, segs=128):
    return group(f'pen_{slug}', list(pen_parts(slug, segs).values()), PEN_C)


# ----------------------------------------------------------------------------- sets

def box(name, x0, x1, y0, y1, z0, z1, mat, bevel=0.05, segs=3):
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    f = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = mesh_object(name, v, f, [mat], smooth=False)
    if bevel:
        bv = o.modifiers.new('bevel', 'BEVEL')
        bv.width = bevel
        bv.segments = segs
        o.modifiers.new('wn', 'WEIGHTED_NORMAL')
    return o


def plane(name, corners, mat):
    return mesh_object(name, corners, [(0, 1, 2, 3)], [mat], smooth=False)


def mat_travertine():
    """Honed travertine: warm beige, horizontal strata, elongated pores (darker + recessed)."""
    if 'travertine' in _MAT:
        return _MAT['travertine']
    m = principled('travertine', rough=0.62, spec=0.4)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    # irregular horizontal strata: noise on coordinates squashed along Z, a little warped
    smap = nt.nodes.new('ShaderNodeMapping')
    smap.inputs['Scale'].default_value = (0.25, 0.25, 3.2)
    nt.links.new(tc.outputs['Object'], smap.inputs['Vector'])
    strata = _noise(nt, 1.0, 7.0, 0.62, smap.outputs['Vector'])
    strata.inputs['Distortion'].default_value = 0.6
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.30
    ramp.color_ramp.elements[0].color = (0.64, 0.555, 0.445, 1)
    ramp.color_ramp.elements[1].position = 0.70
    ramp.color_ramp.elements[1].color = (0.75, 0.68, 0.575, 1)
    nt.links.new(strata.outputs['Fac'], ramp.inputs['Fac'])
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (0.5, 0.5, 2.6)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    vo = _n(nt, 'ShaderNodeTexVoronoi', Scale=7.0, Randomness=1.0)
    nt.links.new(mp.outputs['Vector'], vo.inputs['Vector'])
    pz = _noise(nt, 4.0, 2.0, 0.5)
    pores = nt.nodes.new('ShaderNodeMath')
    pores.operation = 'MULTIPLY'
    nt.links.new(_maprange(nt, vo.outputs['Distance'], 1.0, 0.0, 0.0, 0.09), pores.inputs[0])
    nt.links.new(_maprange(nt, pz.outputs['Fac'], 0.0, 1.0, 0.45, 0.6), pores.inputs[1])
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    nt.links.new(pores.outputs[0], mix.inputs[0])
    nt.links.new(ramp.outputs['Color'], mix.inputs[6])
    mix.inputs[7].default_value = (0.44, 0.36, 0.28, 1)
    nt.links.new(mix.outputs[2], b.inputs['Base Color'])
    fine = _noise(nt, 60.0, 4.0, 0.6)
    inv = nt.nodes.new('ShaderNodeMath')
    inv.operation = 'SUBTRACT'
    nt.links.new(fine.outputs['Fac'], inv.inputs[0])
    nt.links.new(pores.outputs[0], inv.inputs[1])
    nt.links.new(_bump(nt, inv.outputs[0], 0.35, 0.01), b.inputs['Normal'])
    nt.links.new(_maprange(nt, pores.outputs[0], 0.55, 0.85), b.inputs['Roughness'])
    return m


def mat_plaster(base=(0.80, 0.78, 0.745)):
    if 'plaster' in _MAT:
        return _MAT['plaster']
    m = principled('plaster', base, rough=0.9, spec=0.3)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    n1 = _noise(nt, 18.0, 6.0, 0.6)
    n2 = _noise(nt, 0.8, 2.0, 0.5)
    nt.links.new(_bump(nt, n1.outputs['Fac'], 0.06, 0.01), b.inputs['Normal'])
    tint = nt.nodes.new('ShaderNodeMix')
    tint.data_type = 'RGBA'
    nt.links.new(_maprange(nt, n2.outputs['Fac'], 0.0, 1.0, 0.35, 0.65), tint.inputs[0])
    tint.inputs[6].default_value = (base[0] * 0.97, base[1] * 0.965, base[2] * 0.95, 1)
    tint.inputs[7].default_value = (*base, 1)
    nt.links.new(tint.outputs[2], b.inputs['Base Color'])
    return m


def mat_linen():
    """Natural oat linen: plain weave (two band textures), slubs, soft creases."""
    if 'linen' in _MAT:
        return _MAT['linen']
    m = principled('linen', rough=0.85, spec=0.3)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Sheen Weight'].default_value = 0.4
    b.inputs['Sheen Roughness'].default_value = 0.35
    tc = nt.nodes.new('ShaderNodeTexCoord')
    wx = nt.nodes.new('ShaderNodeTexWave')
    wx.bands_direction = 'X'
    wy = nt.nodes.new('ShaderNodeTexWave')
    wy.bands_direction = 'Y'
    for w_ in (wx, wy):
        w_.wave_profile = 'SIN'
        w_.inputs['Scale'].default_value = 16.0
        w_.inputs['Distortion'].default_value = 0.6
        w_.inputs['Detail'].default_value = 1.0
        nt.links.new(tc.outputs['Object'], w_.inputs['Vector'])
    weave = nt.nodes.new('ShaderNodeMath')
    weave.operation = 'MULTIPLY'
    nt.links.new(wx.outputs['Fac'], weave.inputs[0])
    nt.links.new(wy.outputs['Fac'], weave.inputs[1])
    slub = _noise(nt, 3.0, 6.0, 0.7)
    sm = nt.nodes.new('ShaderNodeMapping')
    sm.inputs['Scale'].default_value = (1.0, 14.0, 1.0)
    nt.links.new(tc.outputs['Object'], sm.inputs['Vector'])
    slub2 = _noise(nt, 2.5, 3.0, 0.6, sm.outputs['Vector'])
    cr = _noise(nt, 0.22, 3.0, 0.55)
    col = nt.nodes.new('ShaderNodeValToRGB')
    col.color_ramp.elements[0].color = (0.50, 0.43, 0.34, 1)
    col.color_ramp.elements[1].color = (0.70, 0.63, 0.52, 1)
    mixc = nt.nodes.new('ShaderNodeMath')
    mixc.operation = 'MULTIPLY_ADD'
    nt.links.new(slub2.outputs['Fac'], mixc.inputs[0])
    mixc.inputs[1].default_value = 0.6
    nt.links.new(slub.outputs['Fac'], mixc.inputs[2])
    nt.links.new(_maprange(nt, mixc.outputs[0], 0.0, 1.0, 0.55, 1.25), col.inputs['Fac'])
    nt.links.new(col.outputs['Color'], b.inputs['Base Color'])
    n1 = _bump(nt, weave.outputs[0], 0.35, 0.01)
    nt.links.new(_bump(nt, cr.outputs['Fac'], 0.8, 1.2, n1), b.inputs['Normal'])
    return m


def only_shadow(o):
    """Gobo / flag: casts sun shadows, invisible to everything else."""
    for attr in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter'):
        setattr(o, attr, False)
    o.visible_shadow = True


def gobo_window(sc, center, sun_dir, dist=16.0, w=9.0, h=11.0, bar=0.45, rows=2, cols=2, roll=0.0):
    """A window frame (outer occluder + mullions) between the sun and the scene, shadow-only.
    Returns (objects, (centre, x axis, y axis)) of the window plane."""
    mat = principled('gobo', (0.1, 0.1, 0.1), rough=1)
    d = Vector(sun_dir).normalized()
    xa = Vector((0, 0, 1)).cross(d).normalized()
    ya = d.cross(xa).normalized()
    if roll:
        rm = mathutils.Matrix.Rotation(math.radians(roll), 3, d)
        xa, ya = rm @ xa, rm @ ya
    c = Vector(center) + d * dist
    parts = []
    S = 60.0

    def quad(name, u0, u1, v0, v1):
        vs = [tuple(c + xa * u + ya * v) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
        o = plane(name, vs, mat)
        only_shadow(o)
        parts.append(o)
    hw, hh = w / 2, h / 2
    quad('gobo_l', -S, -hw, -S, S)
    quad('gobo_r', hw, S, -S, S)
    quad('gobo_t', -hw, hw, hh, S)
    quad('gobo_b', -hw, hw, -S, -hh)
    for i in range(1, cols):
        u = -hw + w * i / cols
        quad(f'gobo_v{i}', u - bar / 2, u + bar / 2, -hh, hh)
    for i in range(1, rows):
        v = -hh + h * i / rows
        quad(f'gobo_h{i}', -hw, hw, v - bar / 2, v + bar / 2)
    return parts, (c, xa, ya)


def mat_leaf():
    if 'leaf' in _MAT:
        return _MAT['leaf']
    m = principled('leaf', (0.20, 0.26, 0.19), rough=0.5)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Subsurface Weight'].default_value = 0.2
    b.inputs['Subsurface Radius'].default_value = (0.4, 0.8, 0.3)
    b.inputs['Subsurface Scale'].default_value = 0.02
    return m


def leaf_mesh(name, length, width, mat, bend=0.15, n=10):
    """Lanceolate leaf in its local XY plane (tip on +X), slight bend along the midrib."""
    verts, faces = [], []
    for i in range(n + 1):
        t = i / n
        x = t * length
        hw = width / 2 * math.sin(math.pi * t ** 0.85) ** 0.9
        z = bend * length * (t - 0.5) ** 2 - bend * length * 0.25
        verts += [(x, -hw, z + 0.04 * width), (x, 0, z), (x, hw, z + 0.04 * width)]
    for i in range(n):
        a = i * 3
        faces += [(a, a + 3, a + 4, a + 1), (a + 1, a + 4, a + 5, a + 2)]
    return mesh_object(name, verts, faces, [mat])


def branch(name, origin, direction, length, n_leaves, leaf_len, leaf_w, mat, seed=1, shadow_only=False,
           up=(0, 0, 1), stem_r=0.03):
    """Stem (thin tube) with alternating leaves; returns the list of objects."""
    rnd = random.Random(seed)
    o = Vector(origin)
    d = Vector(direction).normalized()
    side = d.cross(Vector(up))
    side = side.normalized() if side.length > 1e-6 else Vector((1, 0, 0))
    nrm2 = side.cross(d).normalized()
    stem_pts = [o + d * (length * i / 12) + side * (math.sin(i / 12 * 2.2) * length * 0.04) for i in range(13)]
    sverts, sfaces, ring = [], [], 6
    for i, p in enumerate(stem_pts):
        r = stem_r * (1 - 0.6 * i / 12)
        for k in range(ring):
            a = 2 * math.pi * k / ring
            sverts.append(tuple(p + side * (r * math.cos(a)) + nrm2 * (r * math.sin(a))))
    for i in range(12):
        for k in range(ring):
            a, b = i * ring + k, i * ring + (k + 1) % ring
            sfaces.append((a, b, b + ring, a + ring))
    objs = [mesh_object(name + '_stem', sverts, sfaces, [principled('stem', (0.20, 0.21, 0.14), rough=0.6)])]
    for i in range(n_leaves):
        t = 0.10 + 0.88 * i / max(1, n_leaves - 1)
        p = stem_pts[min(12, int(round(t * 12)))]
        lf = leaf_mesh(f'{name}_leaf{i}', leaf_len * (0.8 + 0.35 * rnd.random()) * (1.0 - 0.35 * t),
                       leaf_w * (0.85 + 0.3 * rnd.random()), mat, bend=0.10 + 0.1 * rnd.random())
        lf.location = p
        sgn = 1 if i % 2 == 0 else -1
        ax = (side * sgn * 0.8 + d * 0.65 + nrm2 * (rnd.random() - 0.5) * 0.5).normalized()
        q = ax.to_track_quat('X', 'Z') @ mathutils.Quaternion((1, 0, 0), (rnd.random() - 0.5) * 1.2)
        lf.rotation_mode = 'QUATERNION'
        lf.rotation_quaternion = q
        objs.append(lf)
    if shadow_only:
        for ob in objs:
            only_shadow(ob)
    return objs


def pebble(name, loc, size, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1.0, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = (size * 1.35, size, size * 0.55)
    tex = bpy.data.textures.new(name + '_tx', 'CLOUDS')
    tex.noise_scale = 0.9
    dm = o.modifiers.new('disp', 'DISPLACE')
    dm.texture = tex
    dm.strength = 0.18
    dm.texture_coords = 'OBJECT'
    o.modifiers.new('sub', 'SUBSURF').levels = 1
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def mat_stone():
    if 'stone' in _MAT:
        return _MAT['stone']
    m = principled('stone', (0.46, 0.42, 0.37), rough=0.7)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    n1 = _noise(nt, 14.0, 6.0, 0.65)
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (0.33, 0.30, 0.27, 1)
    ramp.color_ramp.elements[1].color = (0.56, 0.52, 0.46, 1)
    nt.links.new(n1.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(_bump(nt, n1.outputs['Fac'], 0.2, 0.01), b.inputs['Normal'])
    return m


# ----------------------------------------------------------------------------- render

def solo(sc, keep):
    """Render only the objects in `keep` (+ lights, camera, shadow catcher)."""
    keep_set = set()
    for k in keep:
        keep_set.update(all_children(k))
    for o in sc.objects:
        if o.type in ('LIGHT', 'CAMERA') or o.name == 'floor':
            continue
        o.hide_render = o not in keep_set


def visible_has_glass(sc):
    for o in sc.objects:
        if o.type == 'MESH' and not o.hide_render:
            for m in o.data.materials:
                if m and m.name in ('amber', 'clearglass', 'water'):
                    return True
    return False


def read_png(path):
    im = bpy.data.images.load(path)
    im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    a = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1].copy()


def write_png16(path, a):
    """HxWx4 float (top row first, straight alpha) -> 16-bit RGBA PNG, no colour transform."""
    h, w, _ = a.shape
    d = np.ascontiguousarray((np.clip(a, 0, 1) * 65535 + 0.5).astype('>u2'))
    raw = np.zeros((h, 1 + w * 8), np.uint8)
    raw[:, 1:] = d.reshape(h, w * 4).view(np.uint8)

    def chunk(t, data):
        c = struct.pack('>I', len(data)) + t + data
        return c + struct.pack('>I', zlib.crc32(t + data) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 16, 6, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(raw.tobytes(), 6)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)


def grain(a, amount, seed=11):
    """Gentle film grain (luma-correlated, a little stronger in the mid-tones)."""
    rng = np.random.default_rng(seed)
    h, w, _ = a.shape
    n = rng.standard_normal((h, w)).astype(np.float32)
    n = (n + np.roll(n, 1, 0) + np.roll(n, 1, 1) + np.roll(np.roll(n, 1, 0), 1, 1)) * 0.5
    lum = a[..., :3].mean(-1)
    k = amount * (0.55 + 1.8 * lum * (1 - lum))
    a[..., :3] += (n * k)[..., None] * np.array([1.0, 0.98, 0.96], np.float32)
    return a


def matte(W, B):
    """Two renders of the same frame: W = glass sees the page-coloured backdrop, B = glass sees
    black. Solve for straight RGBA that reproduces W exactly over the page colour and keeps the
    glass see-through (alpha = 1 - smallest channel transmission)."""
    P = PAGE_DISPLAY
    Wa, Ba = W[..., 3:4], B[..., 3:4]
    Wc = W[..., :3] * Wa + (1 - Wa) * P
    Bc = B[..., :3] * Ba
    T = np.clip((Wc - Bc) / P, 0, 1)
    tmin = T.min(-1)
    tmin = np.clip((tmin - 0.03) / 0.97, 0, 1)        # render noise on opaque parts -> opaque
    a = 1 - tmin
    safe = np.maximum(a, 1e-4)[..., None]
    C = (Wc - (1 - a)[..., None] * P) / safe
    C = np.where(a[..., None] > 1e-4, C, 0)
    return np.concatenate([np.clip(C, 0, 1), a[..., None]], -1)


def clean_alpha(a, floor=0.02):
    """Drop the faint noisy haze a shadow catcher leaves everywhere (it bloats webp alpha) and
    smooth the remaining soft-shadow alpha a little; opaque/product pixels are untouched."""
    al = a[..., 3]
    soft = al < 0.6
    k = (al + np.roll(al, 1, 0) + np.roll(al, -1, 0) + np.roll(al, 1, 1) + np.roll(al, -1, 1)) / 5
    al = np.where(soft, k, al)
    t = np.clip((al - floor * 0.25) / (floor * 1.75), 0, 1)
    al = al * t * t * (3 - 2 * t)                     # smooth roll-off, no contour at the cut
    a[..., 3] = al
    return a


def render_png(sc, path, grain_amt=0.0):
    """Render to path. When glass is visible on a transparent film, render twice and matte."""
    glass = sc.render.film_transparent and STATE['backdrop'] is not None and visible_has_glass(sc)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    if not glass and not grain_amt and not sc.render.film_transparent:
        return
    a = read_png(path)
    if glass:
        bpath = path[:-4] + '.black.png'
        STATE['backdrop'].inputs['Strength'].default_value = 0.0
        sc.render.filepath = bpath
        bpy.ops.render.render(write_still=True)
        STATE['backdrop'].inputs['Strength'].default_value = STATE['backdrop_on']
        os.replace(path, path[:-4] + '.white.png')
        a = matte(a, read_png(bpath))
    if sc.render.film_transparent:
        a = clean_alpha(a)
    if grain_amt:
        a = grain(a, grain_amt)
    write_png16(path, a)


def project(sc, co):
    from bpy_extras.object_utils import world_to_camera_view
    bpy.context.view_layer.update()
    v = world_to_camera_view(sc, sc.camera, Vector(co))
    return (v.x * sc.render.resolution_x, (1 - v.y) * sc.render.resolution_y)


def screen_bbox(sc, obj):
    """Pixel bbox (x0, y0, x1, y1) of an object hierarchy in the current camera."""
    bpy.context.view_layer.update()
    xs, ys = [], []
    for o in all_children(obj):
        if o.type != 'MESH':
            continue
        for c in o.bound_box:
            x, y = project(sc, o.matrix_world @ Vector(c))
            xs.append(x)
            ys.append(y)
    return (round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys)))
