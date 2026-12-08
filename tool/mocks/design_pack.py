"""The site's 3D models packed for a designer: one ready-to-open GLB per catalogue product (its label built in),
plus the three base models, the full-resolution label art and the studio light.

  python3 tool/mocks/design_pack.py <out-dir>        (from the repo root; macOS: uses sips)

The site loads three base models (src/assets/models/{vial-amber,vial-clear,pen}.glb) and swaps each product's
label texture in code, so a base file opened on its own shows one default label. Here each product gets a copy
of its base model with the embedded label image replaced by that product's label (tool/mocks/tex, 2x the web
size). Geometry, materials (glTF PBR + KHR transmission/ior/volume for the glass) and UVs are untouched.
"""
import json, os, shutil, struct, subprocess, sys, tempfile

MODELS = 'src/assets/models'
TEX = 'tool/mocks/tex'
ENV = 'tool/mocks/env-exr'
# catalogue slug -> (base model, label art); same mapping as labelOf() in src/scripts/real3d.ts
PRODUCTS = {
    'vial-tirz': ('vial-amber', 'vial-label-tirz'), 'vial-retata': ('vial-amber', 'vial-label-retata'),
    'vial-cagri': ('vial-amber', 'vial-label-cagri'), 'vial-mots-c': ('vial-amber', 'vial-label-mots-c'),
    'aod-9604': ('vial-amber', 'vial-label-aod-9604'), 'igf-1-lr3': ('vial-amber', 'vial-label-igf-1-lr3'),
    'bacterostatic-water': ('vial-clear', 'vial-label-water'),
    'tirz-pen': ('pen', 'pen-tirz'), 'retata-pen': ('pen', 'pen-retata'), 'cagri-pen': ('pen', 'pen-cagri'),
    'mots-c-pen': ('pen', 'pen-mots-c'), '5-amino-1mq-pen': ('pen', 'pen-5-amino-1mq'),
}


def read_glb(path):
    b = open(path, 'rb').read()
    assert b[:4] == b'glTF', path
    jl = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    bl = struct.unpack('<I', b[20 + jl:24 + jl])[0]
    return j, b[28 + jl:28 + jl + bl]


def write_glb(path, j, views):
    """views: the bytes of every bufferView, in order; the BIN chunk is rebuilt from them (4-byte aligned)."""
    blob = b''
    for v, data in zip(j['bufferViews'], views):
        blob += b'\0' * (-len(blob) % 4)
        v['byteOffset'] = len(blob)
        v['byteLength'] = len(data)
        blob += data
    blob += b'\0' * (-len(blob) % 4)
    j['buffers'] = [{'byteLength': len(blob)}]
    js = json.dumps(j, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    out = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(blob))
    out += struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob
    open(path, 'wb').write(out)


def jpeg(png, tmp):
    dst = os.path.join(tmp, os.path.basename(png) + '.jpg')
    subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '92', png, '--out', dst],
                   check=True, stdout=subprocess.DEVNULL)
    return open(dst, 'rb').read()


def main(out):
    shutil.rmtree(out, ignore_errors=True)
    for d in ('products', 'base', 'labels', 'studio-light'):
        os.makedirs(os.path.join(out, d))
    with tempfile.TemporaryDirectory() as tmp:
        for slug, (base, label) in PRODUCTS.items():
            j, bin_ = read_glb(f'{MODELS}/{base}.glb')
            views = [bin_[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in j['bufferViews']]
            (img,) = j['images']
            views[img['bufferView']] = jpeg(f'{TEX}/{label}.png', tmp)
            img.update(mimeType='image/jpeg', name=label)
            j['asset']['extras'] = {'product': slug, 'source': 'Refresh Online Young site, src/assets/models/' + base + '.glb'}
            write_glb(os.path.join(out, 'products', f'{slug}.glb'), j, views)
    for f in ('vial-amber.glb', 'vial-clear.glb', 'pen.glb', 'models.json'):
        shutil.copy2(f'{MODELS}/{f}', os.path.join(out, 'base', f))
    for f in sorted(os.listdir(TEX)):
        if f.endswith('.png'):
            shutil.copy2(f'{TEX}/{f}', os.path.join(out, 'labels', f))
    for f in ('env-rig-vial.exr', 'env-rig-pen.exr'):
        shutil.copy2(f'{ENV}/{f}', os.path.join(out, 'studio-light', f))
    print('packed', len(PRODUCTS), 'products into', out)


if __name__ == '__main__':
    main(sys.argv[1])
