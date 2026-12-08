"""Export web (three.js) models from the same mocklib geometry -> public/models/*.glb + models.json.

  blender -b --factory-startup -P tool/mocks/export_glb.py

- glTF 2.0 binary, Y-up, metres: the vial is 0.06 m tall, the pen keeps the render proportions.
- origin at the centre of the base (pen: the dose-knob end, standing along +Y); label front faces +Z.
- materials: glass (KHR_materials_transmission + ior + volume), cap_metal, stopper, cake / liquid,
  label (vials); label, pen_body, pen_trim (pen). Every model has a mesh named `label` whose
  UVs map the printed texture 0..1 (vial: the 150 deg wrap; pen: u around the body with the
  front at u = 0.5, v = z / 7.4 along the pen, knob end v = 0).
- a default label texture is embedded (JPEG); the site swaps it per product from
  public/models/labels/*.webp (sRGB, flipY = false as for any glTF texture).
"""
import json
import math
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mocklib as M  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix  # noqa: E402

ROOT = os.path.abspath(os.path.join(M.HERE, '..', '..'))
_argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
# --out DIR: where the GLBs / models.json go and where labels/*.webp are read (default public/models)
OUT = os.path.abspath(_argv[_argv.index('--out') + 1]) if '--out' in _argv else os.path.join(ROOT, 'public', 'models')
# Web LOD (same silhouette as the renders, far fewer triangles), structured, never a free decimation: every part
# is a surface of revolution, so it keeps its profile rings wherever the profile bends (rings = where the normals
# change) and loses only rings across which the profile turns less than `rings` degrees, plus radial segments
# down to what the silhouette needs (64 around the vial: <= 0.5 px off a true circle on the largest stage).
# A collapse decimation used to cut long triangles across the glass's rounded base: their interpolated normals
# drew dark vertical wedges in the refraction. --full exports the render resolution untouched.
FULL = '--full' in _argv
AO_DIST = 1.2          # BU: how far self-occlusion reaches (the vial is 4.17 tall, 2 wide)
LOD = dict(vial=160, cap=160, label=96, inner=96, pen=128, clip_ring=24, clip_seg=8, dissolve=0.0, rings=0.0) if FULL else \
    dict(vial=64, cap=64, label=48, inner=32, pen=48, clip_ring=12, clip_seg=6, dissolve=0.6, rings=4.0)
LABELS = os.path.join(OUT, 'labels')
SCALE = 0.06 / M.VIAL_H            # metres per BU
os.makedirs(OUT, exist_ok=True)


def pbr(name, base=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, trans=0.0, ior=1.5, tex=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['IOR'].default_value = ior
    if tex:
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = tex
        m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return m


def label_image(file, width=None):
    im = bpy.data.images.load(os.path.join(LABELS, file))
    if width and im.size[0] > width:
        im.scale(width, round(im.size[1] * width / im.size[0]))
    return im


def bake_ao(objs, distance=AO_DIST, samples=128):
    """Ambient occlusion of the model by itself (the cap over the neck, the shoulder under the cap, the
    stopper inside, the clip on the pen), baked by Cycles into a per-vertex colour attribute 'AO' (COLOR_0).
    Image-based light in the browser has no visibility; real3d.ts multiplies the environment's diffuse light
    by it and uses it for specular occlusion, which brings back the renders' dark areas. It depends only on
    the model's own shape, so it stays right as the product turns."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = samples
    sc.cycles.device = 'CPU'
    if sc.world is None:
        sc.world = bpy.data.worlds.new('w')
    sc.world.light_settings.distance = distance * SCALE      # meshes are already scaled to metres here
    # modifiers (the LOD decimation) must be real geometry before baking per vertex
    for o in objs:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    for o in objs:
        if 'AO' not in o.data.color_attributes:
            o.data.color_attributes.new('AO', 'BYTE_COLOR', 'POINT')
        o.data.color_attributes.active_color = o.data.color_attributes['AO']
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    for o in bpy.context.scene.objects:
        o.select_set(o in objs)


def simplify_rings(bm, limit_deg):
    """Profile simplification of a surface of revolution about Z, on its quads: repeatedly dissolve the whole
    ring (a loop of edges at one height and radius) across which the faces turn the least, while that turn is
    below `limit_deg`. A merged ring's neighbours then carry the turn it had, so every ring left bends by at
    least the limit and every face spans at most about that much of the profile: straight runs become single
    faces, curves keep a ring every few degrees. Radial edges are never touched (the silhouette stays round),
    nor ring edges between materials (the label's inner side) or on open borders."""
    if limit_deg <= 0:
        return
    import bmesh
    lim = math.radians(limit_deg)
    while True:
        bm.normal_update()
        rings = {}
        for e in bm.edges:
            a, b = e.verts
            if abs(a.co.z - b.co.z) > 1e-7 or len(e.link_faces) != 2 or e.seam:
                continue
            f0, f1 = e.link_faces
            if f0.material_index != f1.material_index:
                continue
            ra, rb = math.hypot(a.co.x, a.co.y), math.hypot(b.co.x, b.co.y)
            if ra < 1e-6 or abs(ra - rb) > 1e-6:
                continue
            rings.setdefault((round(a.co.z, 6), round(ra, 5)), []).append(e)
        best = None
        for es in rings.values():
            turn = max(e.calc_face_angle(math.pi) for e in es)
            if turn < lim and (best is None or turn < best[0]):
                best = (turn, es)
        if best is None:
            return
        bmesh.ops.dissolve_edges(bm, edges=best[1], use_verts=True, use_face_split=False)


def finish(objs, path):
    """Scale to metres, name meshes = object names, export only these objects."""
    for o in bpy.context.scene.objects:
        o.select_set(o in objs)
    for o in objs:
        o.data.transform(Matrix.Scale(SCALE, 4))
        o.location = (0, 0, 0)
        o.data.name = o.name
        o.modifiers.clear()
        if LOD['dissolve'] > 0:
            import bmesh
            bm = bmesh.new()
            bm.from_mesh(o.data)
            before = len(bm.faces)
            simplify_rings(bm, LOD['rings'])
            bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(LOD['dissolve']), use_dissolve_boundaries=False,
                                       verts=bm.verts[:], edges=bm.edges[:], delimit={'MATERIAL', 'SEAM', 'UV', 'SHARP'})
            bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method='BEAUTY', ngon_method='BEAUTY')
            print('LOD', o.name, before, 'faces ->', len(bm.faces), 'triangles')
            bm.to_mesh(o.data)
            bm.free()
            o.data.update()
    bake_ao(objs)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=True, export_texcoords=True, export_normals=True,
                              export_materials='EXPORT', export_image_format='JPEG',
                              export_jpeg_quality=86, export_cameras=False, export_lights=False,
                              export_extras=False, export_vertex_color='NAME', export_vertex_color_name='AO',
                              export_all_vertex_colors=False)


# ----------------------------------------------------------------------------- GLB post-processing

def read_glb(path):
    data = open(path, 'rb').read()
    magic, ver, length = struct.unpack_from('<4sII', data, 0)
    assert magic == b'glTF' and ver == 2
    off, js, binc = 12, None, b''
    while off < length:
        clen, ctype = struct.unpack_from('<I4s', data, off)
        chunk = data[off + 8: off + 8 + clen]
        if ctype == b'JSON':
            js = json.loads(chunk.decode('utf8'))
        elif ctype == b'BIN\x00':
            binc = chunk
        off += 8 + clen
    return js, binc


def write_glb(path, js, binc):
    j = json.dumps(js, separators=(',', ':')).encode('utf8')
    j += b' ' * ((4 - len(j) % 4) % 4)
    b = binc + b'\x00' * ((4 - len(binc) % 4) % 4)
    total = 12 + 8 + len(j) + (8 + len(b) if b else 0)
    out = struct.pack('<4sII', b'glTF', 2, total) + struct.pack('<I4s', len(j), b'JSON') + j
    if b:
        out += struct.pack('<I4s', len(b), b'BIN\x00') + b
    open(path, 'wb').write(out)


GLASS = {
    'amber': dict(base=[0.86, 0.46, 0.16, 1.0], rough=0.04, att=[0.62, 0.26, 0.06], dist=0.0025, thick=0.0023),
    'clear': dict(base=[0.98, 0.995, 0.99, 1.0], rough=0.02, att=[0.90, 0.97, 0.95], dist=0.05, thick=0.0023),
}


def patch(path, glass=None):
    js, binc = read_glb(path)
    used = set(js.get('extensionsUsed', []))
    for m in js.get('materials', []):
        if m['name'] == 'glass' and glass:
            g = GLASS[glass]
            pm = m.setdefault('pbrMetallicRoughness', {})
            pm['baseColorFactor'] = g['base']
            pm['metallicFactor'] = 0.0
            pm['roughnessFactor'] = g['rough']
            ext = m.setdefault('extensions', {})
            ext['KHR_materials_transmission'] = {'transmissionFactor': 1.0}
            ext['KHR_materials_ior'] = {'ior': 1.52}
            ext['KHR_materials_volume'] = {'thicknessFactor': g['thick'], 'attenuationDistance': g['dist'],
                                           'attenuationColor': g['att']}
            m['doubleSided'] = False
            used.update(ext.keys())
        if m['name'] == 'liquid':
            ext = m.setdefault('extensions', {})
            ext['KHR_materials_transmission'] = {'transmissionFactor': 1.0}
            ext['KHR_materials_ior'] = {'ior': 1.333}
            ext['KHR_materials_volume'] = {'thicknessFactor': 0.025, 'attenuationDistance': 0.5,
                                           'attenuationColor': [0.95, 0.98, 0.99]}
            used.update(ext.keys())
    if used:
        js['extensionsUsed'] = sorted(used)
    write_glb(path, js, binc)
    tris = 0
    for mesh in js['meshes']:
        for p in mesh['primitives']:
            tris += js['accessors'][p['indices']]['count'] // 3
    return dict(triangles=tris, bytes=os.path.getsize(path),
                materials=[m['name'] for m in js.get('materials', [])],
                meshes=[m['name'] for m in js['meshes']])


# ----------------------------------------------------------------------------- models

def glass_wall_rings(o, zs):
    """Rings across the vial's straight wall at the label's edges (and just above the base fillet). Otherwise
    the wall is one quad from the fillet to the shoulder: its end vertices carry normals tilted toward those
    curves, and each long triangle spreads the tilt differently, which drew light and dark wedges in the glass
    showing below the label. With the rings, the visible strips get their own short faces whose normals are
    all truly radial. They are marked as seams so the ring simplification keeps them."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for z in zs:
        cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-6,
                                     plane_co=(0, 0, z), plane_no=(0, 0, 1))['geom_cut']
        for e in cut:
            if isinstance(e, bmesh.types.BMEdge):
                e.seam = True
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()


def halve_inner_wall(o, segs):
    """The glass's inner surface is only ever seen through the glass: half the radial segments of the outside.
    Every other profile-direction edge inside it is dissolved, so pairs of quads merge; the vertices where it
    meets the lip stay (shared with the outside's faces), so there are no cracks."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.normal_update()

    def inner(f):
        c, n = f.calc_center_median(), f.normal
        r = math.hypot(c.x, c.y)
        nr = (n.x * c.x + n.y * c.y) / r if r > 1e-6 else 0.0
        return nr < -0.1 or (n.z > 0.5 and c.z < 1.0)     # inward walls, or the inside of the base (faces up)

    step, a0 = 2 * math.pi / segs, M.FRONT - math.pi
    col = lambda v: round((math.atan2(v.co.y, v.co.x) - a0) / step) % segs
    odd = []
    for e in bm.edges:
        a, b = e.verts
        if math.hypot(a.co.x, a.co.y) < 1e-6 or math.hypot(b.co.x, b.co.y) < 1e-6:
            continue
        if col(a) != col(b) or col(a) % 2 == 0 or len(e.link_faces) != 2:
            continue
        if all(inner(f) for f in e.link_faces):
            odd.append(e)
    n0 = len(bm.faces)
    bmesh.ops.dissolve_edges(bm, edges=odd, use_verts=True, use_face_split=False)
    print('LOD glass inner wall', n0, '->', len(bm.faces), 'faces')
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()


def vial(kind, file, default_label):
    M.reset(64, 64, 1)
    clear = kind == 'clear'
    mats = {
        'glass': pbr('glass', (0.86, 0.46, 0.16) if not clear else (0.98, 0.99, 0.99), rough=0.04, trans=1.0, ior=1.52),
        'cap': pbr('cap_metal', (0.80, 0.80, 0.81) if clear else (0.88, 0.60, 0.27), rough=0.32, metal=1.0),
        'stopper': pbr('stopper', (0.16, 0.16, 0.17) if clear else (0.05, 0.05, 0.055), rough=0.6),
        'label': pbr('label', rough=0.6, tex=label_image(default_label)),
        'cake': pbr('cake', (0.42, 0.33, 0.25), rough=0.95),
        'liquid': pbr('liquid', (1, 1, 1), rough=0.0, trans=1.0, ior=1.333),
    }
    # exactly the render geometry (mocklib.build_vial): 160 segments, 96-segment label/inner wall, label edge
    p = M.vial_parts('x', segs=LOD['vial'], kind=kind, label_segs=LOD['label'], inner_segs=LOD['inner'], mats=mats, cap_segs=LOD['cap'])
    if not FULL:
        glass_wall_rings(p['glass'], (0.30, M.LABEL_Z[0], M.LABEL_Z[1]))
        halve_inner_wall(p['glass'], LOD['vial'])
    sm = p['label'].modifiers.new('solid', 'SOLIDIFY')
    sm.thickness = 0.007
    sm.offset = 1.0
    # APPLY it (finish() clears modifiers, which used to drop it): the label is a real 0.007 shell as in the
    # renders, and its inner side - seen from inside the vial, through the glass - is plain white stock
    # (mocklib.mat_label), not the print. It blocks the backdrop behind the vial, which is what makes the
    # renders' amber read deep; without it the glass looks thin and flat.
    lab = p['label']
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(lab.evaluated_get(dg))
    lab.modifiers.clear()
    lab.data = me
    me.materials.append(pbr('label_inner', (0.80, 0.78, 0.74), rough=0.6))
    inner = len(me.materials) - 1
    for poly in me.polygons:
        c, n = poly.center, poly.normal
        r = math.hypot(c.x, c.y)
        if r > 1e-6 and (n.x * c.x + n.y * c.y) / r < -0.5:
            poly.material_index = inner
    names = {'glass': 'glass', 'cap': 'cap', 'stopper': 'stopper', 'label': 'label', 'cake': 'cake', 'liquid': 'liquid'}
    # the water reads as nothing in Cycles and the site never draws it (real3d.ts hides it): not exported
    if 'liquid' in p:
        bpy.data.objects.remove(p.pop('liquid'), do_unlink=True)
    objs = []
    for k, o in p.items():
        o.name = names[k]
        objs.append(o)
    path = os.path.join(OUT, file)
    finish(objs, path)
    return patch(path, 'clear' if clear else 'amber')


def pen(file, default_label):
    M.reset(64, 64, 1)
    tex = label_image(default_label)
    mats = {
        'print': pbr('label', rough=0.42, tex=tex),
        'body': pbr('pen_body', (0.86, 0.80, 0.69), rough=0.42),
        'trim': pbr('pen_trim', (0.88, 0.63, 0.34), rough=0.2, metal=1.0),
    }
    # exactly the render geometry (mocklib.build_pen): 128 segments, full clip resolution
    p = M.pen_parts('x', segs=LOD['pen'], mats=mats, ribs=True, clip_ring=LOD['clip_ring'], clip_seg=LOD['clip_seg'])
    p['shell'].name = 'label'

    def join(name, objs):
        for o in bpy.context.scene.objects:
            o.select_set(o in objs)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        objs[0].name = name
        return objs[0]
    body = join('pen_body', [p['knob'], p['clip']])
    trim = join('pen_trim', [p['ring'], p['end']])
    path = os.path.join(OUT, file)
    finish([p['shell'], body, trim], path)
    return patch(path)


report = {
    'generated_by': 'tool/mocks/export_glb.py (Blender, same geometry as the renders)',
    'units': 'metres, Y-up, origin = centre of the base, label front faces +Z',
    'files': {},
}
specs = [
    ('vial-amber.glb', lambda: vial('amber', 'vial-amber.glb', 'vial-tirz.webp'), 0.06,
     'label mesh UVs span 0..1: image left->right = the 150 deg wrap left->right seen from the front, image top row = label top (texture 1024x731, load with flipY = false)'),
    ('vial-clear.glb', lambda: vial('clear', 'vial-clear.glb', 'vial-water.webp'), 0.06,
     'same label geometry/UVs as vial-amber.glb'),
    ('pen.glb', lambda: pen('pen.glb', 'pen-tirz.webp'), round(0.06 * 7.375 / M.VIAL_H, 4),
     'image x = around the body (centre column = front, clip side = right), image y = along the pen, top row = cap end; the shell uses image rows 0.9%..93.2% (the rest is under the knob); texture 1024x3360, flipY = false'),
]
for file, fn, height, uvnote in specs:
    r = fn()
    r.update(label_mesh='label', label_material='label', height_m=height, label_uv=uvnote)
    if file == 'pen.glb':
        r['diameter_m'] = round(0.06 * 2 * M.PEN_R / M.VIAL_H, 4)
    else:
        r['diameter_m'] = round(0.06 * 2 * 1.0 / M.VIAL_H, 4)
    report['files'][file] = r
    print('GLB', file, r)

lab = {}
for f in sorted(os.listdir(LABELS)):
    if not f.endswith('.webp'):
        continue
    slug = f[:-5]
    glb = 'pen.glb' if slug.startswith('pen-') else ('vial-clear.glb' if slug == 'vial-water' else 'vial-amber.glb')
    lab[slug] = {'file': 'labels/' + f, 'glb': glb, 'bytes': os.path.getsize(os.path.join(LABELS, f))}
report['labels'] = lab
env = [f for f in os.listdir(OUT) if f.startswith('env-studio.')]
if env:
    report['environment'] = {'file': env[0], 'bytes': os.path.getsize(os.path.join(OUT, env[0])),
                             'size': [1024, 512], 'projection': 'equirectangular, three.js convention (+Y up, '
                             'key softbox front-left-high when the model faces +Z toward the camera)'}
json.dump(report, open(os.path.join(OUT, 'models.json'), 'w'), indent=2)
print('models.json written')
