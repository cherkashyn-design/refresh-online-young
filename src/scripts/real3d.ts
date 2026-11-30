/**
 * Live product models that render like the Cycles pack shots (tool/mocks): same geometry (GLB exported
 * from mocklib), same labels, the SAME studio rig baked into an HDR environment (tool/mocks/env_rig.py:
 * area lights + 'interior' HDRI as seen from the product), the same sun, AgX at Blender's exposure, the
 * same camera as the turntables, real glass (transmission + IOR + volume absorption) seen against the page
 * colour exactly as Cycles mattes it, brushed gold, matte label stock, satin ivory.
 *
 * Units are Blender units (BU) as in mocklib: the GLB (metres) is scaled by 1 / SCALE.
 */
import * as THREE from 'three';
import viewLutMeta from '../assets/models/view-lut.json';
import { cachedBytes, viaCache } from './model-cache';

export type Kind = 'amber' | 'clear' | 'pen';
export interface RealSpec { kind: 'vial' | 'pen'; name: string; clear?: boolean; slug?: string }

const SCALE = 0.06 / 4.17;            // metres per BU (tool/mocks/export_glb.py)
const VIAL_H = 4.17, PEN_L = 7.4, PEN_C = 3.7, PEN_R = 0.36;
// turntable.py framing: product 78 % of the frame height, foot 8 % above the bottom (14 % free above);
// in a viewport too narrow for that, the product's width fills at most 86 % of it
const LEAN = 12, FILL = 0.78, BOTTOM = 0.08, FILL_W = 0.86;
export const EXPOSURE = Math.pow(2, -2.1); // Blender view exposure -2.1
/** Look values fitted against the raw Cycles posters on /dev/posters/ (window.shade + a coordinate-descent
 *  fit, scored per part), with the background pinned to the site's plate colour. Physical where Cycles is:
 *  backdrop radiance, environment 0.85 ≈ 1, the trim's polish, the cap's brushed anisotropy. */
export const TUNE = {
  backdrop: 3.3,                      // radiance of the backdrop the glass refracts, after exposure (mocklib BACKDROP_S0)
  // lights: physical Cycles values (sun 7 W/m² x sun, environment = the baked rig) under Blender's own view LUT
  envIntensity: 1.075, sun: 1.19, shadowRadius: 3,
  contact: 0.15,                      // the floor shadow under the product: darkest point, a light, clean falloff
  // amber glass: absorption thick / dist along the view, darkening toward the silhouette (edgeFloor); the
  // refracted ray travels `refract` BU (sees the stopper inside the neck, the label's back through the body)
  amberThick: 0.17, amberDist: 0.18, amberColor: [0.64, 0.32, 0.025] as [number, number, number],
  edgeFloor: 0.5, refract: 0.15, glassSpec: 1, glassDouble: 1,   // both walls, like Cycles' two-wall path
  clearThick: 0.12, clearDist: 2.0, clearColor: [0.9, 0.975, 0.955] as [number, number, number], clearRough: 0.012, clearTint: 0.9,
  labelRough: 0.58, labelBoost: 0.8, clearLabelBoost: 1.0,
  capColor: [0.88, 0.60, 0.27] as [number, number, number], capRough: 0.22, silverColor: [0.80, 0.80, 0.81] as [number, number, number],
  capAniso: 0.65, capAnisoRot: Math.PI / 2,   // brushed like Cycles (anisotropic 0.65); this orientation matches its streaks
  trimColor: [0.88, 0.63, 0.34] as [number, number, number], trimRough: 0.12,
  penRough: 0.435, penCoat: 0.02, penBoost: 1.0, penShell: 1.05,   // pens a little lighter than the renders (owner: "too dark")
  cakeColor: [0.42, 0.33, 0.25] as [number, number, number],
  // inside the amber vial: the stopper sits under the cap, the label's glued side faces the inside
  innerFilter: 0, stopperEnv: 0.35, innerEnv: 0.5,
  ao: 0.03, aoGlass: 1.49, aoPen: 0.4,   // baked self-occlusion (COLOR_0): diffuse + specular occlusion
  // the floor the glass refracts: its own soft shadow at the foot and the key softbox's
  footShadow: 1, footRadius: 1.5, keyShadow: 0.35,
  floorColor: [0.8, 0.77, 0.73] as [number, number, number],   // mocklib shadow_floor material
};
const SUN = { az: 250, el: 66, strength: 7, color: new THREE.Color(1.0, 0.9, 0.78) };
const KEY = new THREE.Vector3(-5.5, -6.0, 5.5);   // key softbox offset (Blender), the soft shadow caster

// only the files the live products load (a wider glob pulled the folder's JSON in as base64 data: URIs)
const urls = import.meta.glob<string>('../assets/models/{*.glb,*.hdr.png,view-lut.png,labels/*.webp}', { query: '?url', import: 'default', eager: true });
/** Built asset URLs come out site-root-absolute (/_astro/…); resolve them next to this module instead, so the
 *  site works under any base path (e.g. a sub-folder). Dev URLs (/src/…) are left as they are. */
const near = (u: string | undefined) => (u && u.includes('/_astro/') ? new URL(u.replace(/^.*\/_astro\//, './'), import.meta.url).href : u ?? '');
const url = (n: string) => near(urls[`../assets/models/${n}`]);
const b2t = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);

export const kindOf = (s: RealSpec): Kind => (s.kind === 'pen' ? 'pen' : s.clear ? 'clear' : 'amber');
export function labelOf(s: RealSpec) {
  const slug = s.slug ?? '';
  if (s.kind === 'pen') return `labels/pen-${slug.replace(/-pen$/, '')}.webp`;
  if (s.clear) return 'labels/vial-water.webp';
  return `labels/vial-${slug.replace(/^vial-/, '')}.webp`;
}

// ------------------------------------------------------------------------------------------- assets
const cache = new Map<string, Promise<unknown>>();
function once<T>(key: string, f: () => Promise<T>): Promise<T> { if (!cache.has(key)) cache.set(key, f()); return cache.get(key) as Promise<T>; }
// every file comes through Cache Storage (model-cache.ts): a page after the first reads it locally
const glb = (file: string) => once(file, async () => parseGlb(await cachedBytes(url(file))));
const tex = (file: string, aniso: number) => once(file, () => viaCache(url(file), (s) => new THREE.TextureLoader().loadAsync(s)).then((t) => {
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}));
const envs = new WeakMap<THREE.WebGLRenderer, Map<string, Promise<THREE.Texture>>>();
/** The Cycles rig baked per scene (tool/mocks/env_rig.py): 'turntable' (every live product on the site) or 'poster' (dev pages). */
export type Rig = 'turntable' | 'poster';
function env(renderer: THREE.WebGLRenderer, which: 'vial' | 'pen', rig: Rig = 'turntable') {
  let m = envs.get(renderer);
  if (!m) { m = new Map(); envs.set(renderer, m); }
  const key = `${rig}-${which}`;
  if (!m.has(key)) m.set(key, cachedBytes(url(`env-${rig === 'poster' ? 'poster' : 'rig'}-${which}.hdr.png`)).then((bytes) => {
    const t = envTexture(bytes);
    const pm = new THREE.PMREMGenerator(renderer);
    const e = pm.fromEquirectangular(t).texture;
    pm.dispose(); t.dispose();
    return e;
  }));
  return m.get(key)!;
}

/**
 * The models (tool/mocks/export_glb.py) as three objects: a minimal reader of exactly what that exporter writes
 * (one level of named mesh nodes; per primitive: POSITION, NORMAL, TEXCOORD_0, COLOR_0 = the baked AO, indices;
 * material names and base PBR values, which dress() replaces anyway). It stands in for three's GLTFLoader,
 * whose general-purpose decoding (data URIs, embedded files) the artifact's sharing check refuses to verify.
 */
function parseGlb(buf: ArrayBuffer): THREE.Group {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB');
  type Acc = { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean };
  type Prim = { attributes: Record<string, number>; indices?: number; material?: number };
  let js: { accessors: Acc[]; bufferViews: { byteOffset?: number; byteStride?: number }[]; meshes: { name: string; primitives: Prim[] }[];
    nodes: { name?: string; mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[] }[];
    materials?: { name: string; pbrMetallicRoughness?: { baseColorFactor?: number[]; roughnessFactor?: number; metallicFactor?: number } }[] } | null = null;
  let bin: ArrayBuffer | null = null;
  for (let off = 12; off < dv.byteLength;) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
    if (type === 0x4e4f534a) js = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len)));
    else if (type === 0x004e4942) bin = buf.slice(off + 8, off + 8 + len);
    off += 8 + len;
  }
  if (!js || !bin) throw new Error('GLB without JSON or BIN');
  const doc = js, data = bin;
  const size: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const arrays: Record<number, new (b: ArrayBuffer, o: number, n: number) => ArrayLike<number>> = {
    5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array,
  };
  const attr = (i: number) => {
    const a = doc.accessors[i], v = doc.bufferViews[a.bufferView], n = size[a.type];
    if (v.byteStride && v.byteStride !== n * (arrays[a.componentType] as unknown as { BYTES_PER_ELEMENT: number }).BYTES_PER_ELEMENT) throw new Error('interleaved GLB data');
    const arr = new arrays[a.componentType](data, (v.byteOffset ?? 0) + (a.byteOffset ?? 0), a.count * n);
    return new THREE.BufferAttribute(arr as unknown as THREE.TypedArray, n, !!a.normalized);
  };
  const mats = (doc.materials ?? []).map((m) => {
    const p = m.pbrMetallicRoughness ?? {}, c = p.baseColorFactor ?? [1, 1, 1, 1];
    return new THREE.MeshStandardMaterial({ name: m.name, color: new THREE.Color(c[0], c[1], c[2]), roughness: p.roughnessFactor ?? 1, metalness: p.metallicFactor ?? 1 });
  });
  const names: Record<string, string> = { POSITION: 'position', NORMAL: 'normal', TEXCOORD_0: 'uv', COLOR_0: 'color' };
  const root = new THREE.Group();
  for (const node of doc.nodes) {
    if (node.mesh === undefined) continue;
    const mesh = doc.meshes[node.mesh];
    const holder = new THREE.Group();
    holder.name = node.name ?? mesh.name;
    if (node.translation) holder.position.fromArray(node.translation);
    if (node.rotation) holder.quaternion.fromArray(node.rotation);
    if (node.scale) holder.scale.fromArray(node.scale);
    mesh.primitives.forEach((pr, k) => {
      const g = new THREE.BufferGeometry();
      for (const [key, name] of Object.entries(names)) if (pr.attributes[key] !== undefined) g.setAttribute(name, attr(pr.attributes[key]));
      if (pr.indices !== undefined) g.setIndex(attr(pr.indices));
      const m = new THREE.Mesh(g, pr.material !== undefined ? mats[pr.material] : new THREE.MeshStandardMaterial());
      m.name = mesh.primitives.length > 1 ? `${holder.name}_${k}` : holder.name;
      holder.add(m);
    });
    root.add(holder);
  }
  return root;
}

/** An environment map from its RGBE payload (tool/mocks/env_rgbe.py): 'RGBE', width, height, then 4 bytes per
 *  texel (mantissas + shared exponent), rows from the top. Decoded to half floats, as three's EXR/RGBE loaders
 *  do: 32-bit float textures can't be filtered on iPhones (no OES_texture_float_linear), so a FloatType map
 *  samples black there and every reflection is lost (black gold caps, dark labels, olive pens). */
function envTexture(buf: ArrayBuffer) {
  const dv = new DataView(buf);
  if (new TextDecoder().decode(new Uint8Array(buf, 0, 4)) !== 'RGBE') throw new Error('not an RGBE environment');
  const w = dv.getUint32(4, true), h = dv.getUint32(8, true);
  const src = new Uint8Array(buf, 12, w * h * 4), out = new Uint16Array(w * h * 4);
  const half = (v: number) => THREE.DataUtils.toHalfFloat(Math.min(v, 65504));
  const one = half(1);
  for (let y = 0; y < h; y++) {
    // three samples equirectangular data with v = 0 at the first row: store the image bottom-up
    const row = (h - 1 - y) * w * 4;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, o = row + x * 4, e = src[i + 3];
      const f = e ? Math.pow(2, e - 136) : 0;
      out[o] = e ? half((src[i] + 0.5) * f) : 0; out[o + 1] = e ? half((src[i + 1] + 0.5) * f) : 0;
      out[o + 2] = e ? half((src[i + 2] + 0.5) * f) : 0; out[o + 3] = one;
    }
  }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function makeRealRenderer(canvas?: HTMLCanvasElement) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: !canvas, powerPreference: 'high-performance' });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.CustomToneMapping;   // Blender's own AgX + look, as a 3D LUT (blenderView)
  r.toneMappingExposure = EXPOSURE;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.VSMShadowMap;
  r.debug.checkShaderErrors = false;
  return r;
}

// ------------------------------------------------------------------------------------ view transform
/** The renders' view transform - Blender 5's AgX with the 'AgX - Medium High Contrast' look - baked from
 *  Blender's own OCIO config into a 3D LUT (tool/mocks/bake_view_lut.py; checked against Blender: 0.2 levels
 *  mean). three's built-in AgX is the older analytic one with no looks, which renders everything flatter. */
const LUT = viewLutMeta as { n: number; min: number; max: number };
const viewLut = () => once('view-lut', async () => {
  const blob = await viaCache(url('view-lut.png'), async (s) => (await fetch(s)).blob());
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0);
  const t = new THREE.Data3DTexture(new Uint8Array(g.getImageData(0, 0, bmp.width, bmp.height).data.buffer), LUT.n, LUT.n, LUT.n);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
  t.unpackAlignment = 1; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  return t;
});
const f4 = (v: number) => v.toFixed(5);
// three r170 puts the tone-mapping functions in the program prefix, so the hook is the body's
// #include <tonemapping_fragment>; both parts only exist when TONE_MAPPING is defined (not in the transmission
// pass, which renders into a target without tone mapping)
const LUT_GLSL = `#ifdef TONE_MAPPING
uniform highp sampler3D blenderViewLut;
vec3 blenderViewMap( vec3 color ) {
  vec3 l = log2( max( color * toneMappingExposure, vec3( 1e-12 ) ) );
  vec3 f = clamp( ( l - ${f4(LUT.min)} ) / ${f4(LUT.max - LUT.min)}, 0.0, 1.0 );
  vec3 d = texture( blenderViewLut, f * ${f4((LUT.n - 1) / LUT.n)} + ${f4(0.5 / LUT.n)} ).rgb;
  // the LUT holds display (sRGB-encoded) values; three encodes the output afterwards, so hand it linear
  return mix( d / 12.92, pow( ( d + 0.055 ) / 1.055, vec3( 2.4 ) ), step( 0.04045, d ) );
}
#endif`;
function blenderView(mat: THREE.Material, lut: THREE.Data3DTexture) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    sh.uniforms.blenderViewLut = { value: lut };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${LUT_GLSL}`)
      .replace('#include <tonemapping_fragment>', '#if defined( TONE_MAPPING )\n\tgl_FragColor.rgb = blenderViewMap( gl_FragColor.rgb );\n#endif');
  };
  const prevKey = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${prevKey()}-view`;
}

// ---------------------------------------------------------------------------------------- materials
/** The model's ambient occlusion, baked by Cycles into COLOR_0 (tool/mocks/export_glb.py bake_ao), applied
 *  through three's own aomap_fragment logic: it scales the environment's diffuse light and occludes its
 *  reflections (the neck under the cap reflects the shoulder, not the bright floor). */
function useVertexAO(mat: THREE.MeshPhysicalMaterial, geo: THREE.BufferGeometry, strength: number) {
  const col = geo.getAttribute('color');
  if (!col || strength <= 0) return;
  if (!geo.getAttribute('aoV')) geo.setAttribute('aoV', col);
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev.call(mat, sh, r);
    const chunk = THREE.ShaderChunk.aomap_fragment.replace('#ifdef USE_AOMAP', '').replace(/#endif\s*$/, '')
      .replace('( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0', `( vAO - 1.0 ) * ${strength.toFixed(3)} + 1.0`);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aoV;\nvarying float vAO;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO = aoV.r;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAO;')
      .replace('#include <aomap_fragment>', chunk);
  };
  const prevKey = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${prevKey()}-ao${strength}`;
}

/** Light reaching anything INSIDE an amber vial has crossed one amber wall first (Cycles traces it); three
 *  lights it unfiltered, so its colour carries that transmittance instead. */
function innerFilter(kind: Kind) {
  if (kind !== 'amber' || !TUNE.innerFilter) return new THREE.Color(1, 1, 1);
  const e = (TUNE.amberThick / TUNE.amberDist) * TUNE.innerFilter;
  const [r, g, b] = TUNE.amberColor;
  return new THREE.Color(r ** e, g ** e, b ** e);
}
function dress(root: THREE.Object3D, kind: Kind, label: THREE.Texture | null, lut: THREE.Data3DTexture) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const src = m.material as THREE.MeshPhysicalMaterial;
    const name = `${src.name} ${m.name}`.toLowerCase();
    const mat = new THREE.MeshPhysicalMaterial({ name: src.name, map: src.map ?? null, normalMap: src.normalMap ?? null });
    m.castShadow = true; m.receiveShadow = true;
    if (name.includes('glass')) {
      // Cycles: clear Principled transmission, IOR 1.52, colour from volume absorption over ~0.17 BU of glass
      // clear glass: Cycles reads ~10 % darker than the page through the glass (refraction of the floor and room)
      mat.color.setScalar(kind === 'clear' ? TUNE.clearTint : 1); mat.metalness = 0; mat.roughness = kind === 'clear' ? TUNE.clearRough : 0.012; mat.ior = 1.52;
      mat.transmission = 1; mat.specularIntensity = TUNE.glassSpec;
      // three uses `thickness` for two things: how far the refracted ray travels before it samples the scene
      // behind (the lens effect of the thick, curved vial: seeing the stopper, the cap's inside, the far wall)
      // AND the absorption path. Decoupled: thickness = TUNE.refract (in mesh units: three multiplies it by
      // the model scale), and the attenuation distance is set so the absorption equals thick / dist.
      const E = kind === 'clear' ? TUNE.clearThick / TUNE.clearDist : TUNE.amberThick / TUNE.amberDist;
      mat.thickness = TUNE.refract * SCALE;
      mat.attenuationColor = kind === 'clear' ? new THREE.Color(...TUNE.clearColor) : new THREE.Color(...TUNE.amberColor);
      mat.attenuationDistance = TUNE.refract / E;
      mat.side = TUNE.glassDouble ? THREE.DoubleSide : THREE.FrontSide; m.castShadow = false;
      // Cycles' volume absorption darkens the glass toward the silhouette (the path through the wall grows
      // as 1 / cos θ); three.js uses one thickness for the whole surface, so scale it by the view angle.
      mat.onBeforeCompile = (sh) => {
        // the chunk is still an #include at this point: expand it, then patch the thickness line
        // the view-angle factor goes into the absorption only (shorter attenuation distance = longer path),
        // so it darkens the edges like Cycles' volume without bending the refraction further
        sh.fragmentShader = sh.fragmentShader.replace('#include <transmission_fragment>', THREE.ShaderChunk.transmission_fragment.replace('material.attenuationDistance = attenuationDistance;',
          `material.attenuationDistance = attenuationDistance * clamp(abs(dot(normalize(normal), normalize(vViewPosition))), ${TUNE.edgeFloor.toFixed(3)}, 1.0);`));
      };
      mat.customProgramCacheKey = () => `glass-edge-${TUNE.edgeFloor}`;
    } else if (name.includes('label_inner')) {
      // the label's glued side, seen from inside the vial through the glass: plain stock, lit only by light
      // that crossed the amber wall, with most of the room hidden from it by the vial itself
      mat.color.setRGB(0.80, 0.78, 0.74, THREE.LinearSRGBColorSpace).multiply(innerFilter(kind));
      mat.roughness = 0.6; mat.metalness = 0; mat.envMapIntensity = TUNE.innerEnv;
    } else if (name.includes('label')) {
      mat.userData.label = true; mat.userData.defMap = src.map ?? null;   // swapped per product (RealScene.setLabel)
      mat.map = label ?? mat.map; mat.metalness = 0;
      if (kind === 'pen') {
        // the pen's printed shell is the same satin plastic as its body (Cycles 'print': roughness 0.42), lifted
        // a little above the renders' grey-beige on the site (penShell)
        mat.color.setScalar(TUNE.penShell); mat.roughness = TUNE.penRough; mat.clearcoat = TUNE.penCoat; mat.clearcoatRoughness = 0.32;
        mat.sheen = 0.15; mat.sheenRoughness = 0.4; mat.sheenColor.set(0xffffff);
      } else {
        mat.color.setScalar(kind === 'clear' ? TUNE.clearLabelBoost : TUNE.labelBoost); mat.roughness = TUNE.labelRough; mat.specularIntensity = 0.7;
      }
    } else if (name.includes('cap')) {
      const silver = kind === 'clear';
      mat.color.setRGB(...(silver ? TUNE.silverColor : TUNE.capColor), THREE.LinearSRGBColorSpace);
      mat.metalness = 1; mat.roughness = TUNE.capRough;
      if (TUNE.capAniso > 0) {
        // the cap is a surface of revolution about the GLB's Y axis: the brush tangent runs around it
        const g = m.geometry;
        if (!g.getAttribute('tangent')) {
          const pos = g.getAttribute('position');
          const t = new Float32Array(pos.count * 4);
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), z = pos.getZ(i), l = Math.hypot(x, z) || 1;
            t.set([-z / l, 0, x / l, 1], i * 4);
          }
          g.setAttribute('tangent', new THREE.BufferAttribute(t, 4));
        }
        mat.anisotropy = TUNE.capAniso; mat.anisotropyRotation = TUNE.capAnisoRot;
      }
    } else if (name.includes('trim')) {
      mat.color.setRGB(...TUNE.trimColor, THREE.LinearSRGBColorSpace); mat.metalness = 1; mat.roughness = TUNE.trimRough;
    } else if (name.includes('pen_body') || name.includes('ivory')) {
      mat.userData.label = true; mat.userData.defMap = src.map ?? null;
      mat.map = label ?? mat.map;
      mat.color.setScalar(TUNE.penBoost); mat.roughness = TUNE.penRough; mat.clearcoat = TUNE.penCoat; mat.clearcoatRoughness = 0.32;
      mat.sheen = 0.15; mat.sheenRoughness = 0.4; mat.sheenColor.set(0xffffff);
    } else if (name.includes('stopper') || name.includes('rubber')) {
      // mocklib.mat_rubber: grey (0.16) for the water vial, near-black (0.05) for the amber ones
      if (kind === 'clear') { mat.color.setRGB(0.16, 0.16, 0.17, THREE.LinearSRGBColorSpace); mat.roughness = 0.55; }
      else { mat.color.setRGB(0.05, 0.05, 0.055, THREE.LinearSRGBColorSpace).multiply(innerFilter(kind)); mat.roughness = 0.6; }
      mat.envMapIntensity = TUNE.stopperEnv;   // it sits under the cap: most of the room is hidden from it
    } else if (name.includes('cake')) {
      mat.color.setRGB(...TUNE.cakeColor, THREE.LinearSRGBColorSpace).multiply(innerFilter(kind)); mat.roughness = 0.95; mat.specularIntensity = 0.4;
    } else if (name.includes('liquid') || name.includes('water')) {
      // the water reads as nothing but a faint refraction in Cycles; a second transmissive volume here
      // samples the backdrop at full strength and goes milky, so it is drawn only as a faint surface
      m.visible = false;
    } else {
      mat.color.copy((src as THREE.MeshStandardMaterial).color ?? new THREE.Color(1, 1, 1));
      mat.roughness = (src as THREE.MeshStandardMaterial).roughness ?? 0.5;
      mat.metalness = (src as THREE.MeshStandardMaterial).metalness ?? 0;
    }
    if (!m.visible) { m.material = mat; return; }
    // the pen's printed shell sits directly on its body, which the bake reads as fully occluded: its own strength
    useVertexAO(mat, m.geometry, kind === 'pen' ? TUNE.aoPen : name.includes('glass') ? TUNE.aoGlass : TUNE.ao);
    blenderView(mat, lut);
    m.material = mat;
  });
}

// -------------------------------------------------------------------------------------------- scene
let contactTex: THREE.Texture | null = null;
function contactTexture() {
  if (contactTex) return contactTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d')!;
  // a smooth bell (no visible edge or ring): full at the centre, gone at the rim; TUNE.contact sets its depth
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  [[0, 1], [0.2, 0.82], [0.4, 0.5], [0.6, 0.22], [0.8, 0.06], [1, 0]].forEach(([o, a]) => r.addColorStop(o, `rgba(0,0,0,${a})`));
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  contactTex = new THREE.CanvasTexture(cv);
  return contactTex;
}

/** One product lit and framed like its turntable. Same interface as ProductScene (products3d.ts). */
export class RealScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(2 * THREE.MathUtils.radToDeg(Math.atan(18 / 85)), 4 / 5, 0.1, 200);
  private spin = new THREE.Group();
  private holder = new THREE.Group();
  private kind: Kind;
  private visH: number;
  private visW: number;
  private phase: number;
  private model!: THREE.Object3D;
  private sun!: THREE.DirectionalLight;
  private tFloor!: THREE.Mesh;
  private contact!: THREE.Mesh;
  private labelMats: THREE.MeshPhysicalMaterial[] = [];
  private shownLabel: THREE.Texture | null = null;
  private shadowAt = NaN;
  /** true: the page colour is painted around the product (product page stage, dev pages); false: transparent,
   *  the page shows through and only the product and its shadow are drawn (cards, product view). */
  opaque = true;
  yaw = 0;
  pitch = 0;

  constructor(readonly spec: RealSpec, model: THREE.Group, label: THREE.Texture | null, environment: THREE.Texture, background: THREE.ColorRepresentation, seed = 0, rig: Rig = 'turntable', lut: THREE.Data3DTexture) {
    this.kind = kindOf(spec);
    this.phase = (seed % 97) / 97;
    // Two jobs, one sphere. On screen it is the page colour EXACTLY (not tone-mapped: AgX would desaturate
    // and shift it). In the transmission pass (what the glass refracts) it is Cycles' backdrop: the page
    // colour at the radiance mocklib.world gives transmission rays (3.3 after exposure), so the glass sees the
    // same light as in the renders. three renders that pass into a render target without tone mapping.
    const bg = new THREE.Color(background);           // working (linear) colour of the page colour
    const backdropMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false });
    const backdrop = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), backdropMat);
    backdrop.onBeforeRender = (r) => {
      const pass = !!r.getRenderTarget();
      backdropMat.colorWrite = pass || this.opaque;   // transparent instances: the glass still refracts it
      if (pass) backdropMat.color.copy(bg).multiplyScalar(TUNE.backdrop / EXPOSURE);   // scene units, before exposure
      else backdropMat.color.copy(bg);
    };
    backdrop.renderOrder = -1;
    this.scene.add(backdrop);
    this.scene.environment = environment;
    this.scene.environmentIntensity = TUNE.envIntensity;
    const m = model.clone(true);
    m.scale.setScalar(1 / SCALE);
    dress(m, this.kind, label, lut);
    this.model = m;
    const pen = this.kind === 'pen';
    if (pen) {
      // turntable: the pen spins about its own long axis, leaning 12° (top to the right), its centre at z_c
      const lean = THREE.MathUtils.degToRad(LEAN);
      const zc = PEN_C * Math.cos(lean) + 0.335 * Math.sin(lean);
      m.position.y = -PEN_C;                    // spin about the pen's centre
      this.spin.add(m);
      this.holder.add(this.spin);
      this.holder.rotation.z = -lean;
      this.holder.position.set(0, zc, 0);
      this.visH = PEN_L * Math.cos(lean) + 2 * PEN_R * Math.sin(lean) + 0.1;
    } else {
      this.spin.add(m);
      this.holder.add(this.spin);
      this.visH = VIAL_H;
    }
    this.scene.add(this.holder);
    // widest outline over a full turn (the vial's label, the pen's lean and clip), for narrow viewports
    this.scene.updateMatrixWorld(true);
    const wb = new THREE.Box3().setFromObject(this.holder, true).getSize(new THREE.Vector3());
    this.visW = Math.max(wb.x, wb.z) + 0.1;

    // the turntable sun (warm, crisp-ish): its light is already in the baked environment, so it adds only a
    // little direct light, and its shadow map shades the product itself (the cap over the shoulder, the clip)
    const a = THREE.MathUtils.degToRad(SUN.az), e = THREE.MathUtils.degToRad(SUN.el);
    const sun = new THREE.DirectionalLight(SUN.color, SUN.strength * TUNE.sun);
    sun.position.copy(b2t(Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)).multiplyScalar(30));
    this.shadowCam(sun, 8, TUNE.shadowRadius, 12);
    this.scene.add(sun, sun.target);
    this.sun = sun;
    // On the floor: one light, clean contact shadow right under the product (placeContact). The renders' sun
    // and key-softbox shadows fall back-right of the product, which on the site reads as a heavy, misplaced
    // stain, so neither is drawn on the floor.
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false, toneMapped: false, color: 0x000000, opacity: TUNE.contact }));
    contact.rotation.x = -Math.PI / 2;
    this.scene.add(contact);
    this.contact = contact;
    this.placeContact();
    // What the glass refracts includes the floor: Cycles' shadow catcher is a plain lit floor to transmission
    // rays (render.py posters: endless; turntable.py: a 6.4 BU square), so rays bent down through the vial
    // see it instead of the bright backdrop. Drawn only in three's transmission pass (a render target).
    const tFloorMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(...TUNE.floorColor), roughness: 0.9 });
    // the glass casts a (tinted, see-through) shadow in Cycles, and the key softbox a very soft one: seen
    // through the vial's base the floor at its foot is dark. Two soft falloffs in the floor colour.
    // clear glass barely darkens its own shadow (Cycles' see-through shadow rays): a fraction for the water vial
    const clearK = this.kind === 'clear' ? 0.2 : 1;
    const foot = pen ? 0 : TUNE.footShadow * clearK, key = pen ? 0 : TUNE.keyShadow * clearK;
    tFloorMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTWPos;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvTWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTWPos;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 fq = vTWPos.xz / ${TUNE.footRadius.toFixed(3)};
          vec2 kq = (vTWPos.xz - vec2(1.5, -0.6)) / vec2(2.8, 1.2);
          diffuseColor.rgb *= (1.0 - ${foot.toFixed(3)} * exp(-dot(fq, fq))) * (1.0 - ${key.toFixed(3)} * exp(-dot(kq, kq)));`);
    };
    tFloorMat.customProgramCacheKey = () => `tfloor-${foot}-${key}-${TUNE.footRadius}`;
    const tSize = rig === 'poster' ? 300 : 6.4;
    const tFloor = new THREE.Mesh(new THREE.PlaneGeometry(tSize, tSize), tFloorMat);
    tFloor.rotation.x = -Math.PI / 2; tFloor.receiveShadow = true;
    tFloor.onBeforeRender = (r) => { const on = !!r.getRenderTarget(); tFloorMat.colorWrite = on; tFloorMat.depthWrite = on; };
    this.scene.add(tFloor);
    this.tFloor = tFloor;
    // the materials whose map is the product's label (vial label, pen body): every instance swaps its own in
    m.traverse((o) => {
      const mat = (o as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
      if (mat?.userData?.label) this.labelMats.push(mat);
    });
    this.shownLabel = label;
    this.frame(4 / 5);
  }

  /** The contact shadow sits right under the product: centred on its footprint and sized to it; a floating
   *  product (the poster pen) gets a wider, fainter one. */
  private placeContact() {
    this.scene.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(this.holder, true);   // vertex-exact: the leaning pen's box stays tight
    const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
    const lift = Math.max(0, b.min.y);
    this.contact.position.set(c.x, 0.004, c.z);
    // the plane lies in XY rotated onto the floor: scale.y spans world z
    this.contact.scale.set(s.x * 1.3 + 0.8 + lift, s.z * 1.3 + 0.8 + lift, 1);
    (this.contact.material as THREE.MeshBasicMaterial).opacity = TUNE.contact / (1 + lift * 0.4);
  }

  /** Puts this product's label on the shared model (no recompile: only the texture changes). */
  setLabel(t: THREE.Texture | null) {
    const next = t ?? (this.labelMats[0]?.userData.defMap as THREE.Texture | null) ?? null;
    if (!next || next === this.shownLabel) return;
    for (const mat of this.labelMats) mat.map = next;
    this.shownLabel = next;
  }

  /**
   * Draws one instance (RealView) with this shared model: its label, framing, turn and lean. The lean is a
   * small camera move rather than a tilt of the product, so the shadow map only changes when the product's
   * outline seen from the sun does: never for the vials (solids of revolution turning about their axis), every
   * 2° for the pen (its clip). Each instance re-renders only the passes that differ.
   */
  draw(renderer: THREE.WebGLRenderer, v: ViewState) {
    this.opaque = v.opaque;
    // transparent instances (cards) draw the floor shadow as their own layer behind the product, so it
    // parallaxes with the plate and stays on the floor as the product floats (shadowBox, products3d.ts)
    this.contact.visible = v.opaque;
    this.setLabel(v.label);
    this.frame(v.aspect, v.zoom, v.pitch);
    this.spin.rotation.y = v.angle;
    const s = this.sun.shadow;
    s.autoUpdate = false;
    const at = this.kind === 'pen' ? v.angle : 0;
    if (!(Math.abs(at - this.shadowAt) < 0.035)) { s.needsUpdate = true; this.shadowAt = at; }
    renderer.render(this.scene, this.camera);
  }

  /** Where this instance's floor shadow falls, in 0..1 of its viewport (y down): centre and half-extents of
   *  the contact ellipse as the camera sees it, without the lean. */
  shadowBox(v: ViewState) {
    this.frame(v.aspect, v.zoom, 0);
    this.camera.updateMatrixWorld();
    const c = this.contact.position, sx = this.contact.scale.x / 2, sz = this.contact.scale.y / 2;
    const at = (x: number, z: number) => new THREE.Vector3(x, 0, z).project(this.camera);
    const m = at(c.x, c.z), l = at(c.x - sx, c.z), r = at(c.x + sx, c.z), n = at(c.x, c.z + sz), f = at(c.x, c.z - sz);
    return { x: (m.x + 1) / 2, y: (1 - m.y) / 2, w: Math.abs(r.x - l.x) / 4, h: Math.abs(n.y - f.y) / 4 };
  }

  private shadowCam(l: THREE.DirectionalLight, half: number, radius: number, samples: number) {
    l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048);
    l.shadow.radius = radius; l.shadow.blurSamples = samples;
    l.shadow.bias = -0.0004; l.shadow.normalBias = 0.03;
    const c = l.shadow.camera as THREE.OrthographicCamera;
    c.left = -half; c.right = half; c.top = half; c.bottom = -half; c.near = 1; c.far = 80;
  }

  /** Height of the frame (BU) for a viewport of this aspect: the product fills 78 % of the height, unless
   *  the viewport is too narrow for its width, which then sets the frame. */
  private span(aspect: number, zoom = 1) { return Math.max(this.visH / FILL, this.visW / (aspect * FILL_W)) / zoom; }

  /** The turntable camera (85 mm on the turntables' 36 × 45 mm frame, 7° up, product = 78 % of the frame
   *  height, its foot 8 % above the bottom) for any viewport shape: the lens stays, so the perspective is the
   *  turntables' in a tall promo box as in a wide tile. `zoom` > 1 fills more, `lift` (radians) raises the
   *  camera for a lean toward the viewer. At 4:5 this is exactly turntable.py's camera. */
  frame(aspect: number, zoom = 1, lift = 0) {
    const c = this.camera;
    c.aspect = aspect;
    const frameH = this.span(aspect, zoom);
    const half = 45 / 2 / 85;                        // tan of the half vertical field of view
    c.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(half));
    const dist = frameH / 2 / half;
    const mid = frameH * (0.5 - BOTTOM);
    const el = THREE.MathUtils.degToRad(7) + lift;
    c.position.set(0, mid + Math.sin(el) * dist, Math.cos(el) * dist);
    c.lookAt(0, mid, 0);
    c.updateProjectionMatrix();
  }

  /**
   * The exact pose of tool/mocks/render.py poster(): object placed at Blender `loc` with Blender XYZ euler
   * `rot` (degrees) about its centre, camera at Blender `cam` aimed at `target`, `lens` mm on a 36 mm sensor
   * fitted horizontally, the studio's own sun (az 244°, el 52°).
   */
  posePoster(which: 'vial' | 'pen', aspect: number) {
    const P = which === 'vial'
      ? { loc: [0, 0, 2.08], rot: [0, 0, 18], cam: [0, -16.0, 4.6], target: [0, 0, 2.02], lens: 100, centre: 2.08 }
      : { loc: [0, 0, 2.6], rot: [8, 55, 0], cam: [0, -17.0, 5.2], target: [0, 0, 2.15], lens: 85, centre: 3.7 };
    const d2r = THREE.MathUtils.degToRad;
    // Blender XYZ euler = Rz·Ry·Rx in Blender axes; conjugate by the axis change (x, y, z) -> (x, z, -y)
    const rb = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(d2r(P.rot[0]), d2r(P.rot[1]), d2r(P.rot[2]), 'ZYX'));
    const C = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
    const r3 = C.clone().multiply(rb).multiply(C.clone().invert());
    this.model.position.set(0, -P.centre, 0);           // GLB origin is the base; Blender pivots at the centre
    this.spin.rotation.set(0, 0, 0);
    this.holder.rotation.set(0, 0, 0);
    this.holder.position.copy(b2t(P.loc[0], P.loc[1], P.loc[2]));
    this.holder.quaternion.setFromRotationMatrix(r3);
    const c = this.camera;
    c.aspect = aspect;
    const hfov = 2 * Math.atan(18 / P.lens);
    c.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hfov / 2) / aspect));
    c.position.copy(b2t(P.cam[0], P.cam[1], P.cam[2]));
    c.up.set(0, 1, 0);
    c.lookAt(b2t(P.target[0], P.target[1], P.target[2]));
    c.updateProjectionMatrix();
    const a = d2r(244), e = d2r(52);
    this.sun.position.copy(b2t(Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)).multiplyScalar(30));
    this.placeContact();
  }

  /** Renders only the product as a white silhouette on transparent (geometry check), then restores. */
  renderSilhouette(renderer: THREE.WebGLRenderer) {
    const hidden: THREE.Object3D[] = [];
    for (const o of this.scene.children) if (o !== this.holder && o.visible && !(o as THREE.Light).isLight) { o.visible = false; hidden.push(o); }
    const bg = this.scene.background, env = this.scene.environment;
    this.scene.background = null;
    this.scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const tm = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(0x000000, 0);
    renderer.render(this.scene, this.camera);
    renderer.toneMapping = tm;
    this.scene.overrideMaterial = null;
    this.scene.background = bg; this.scene.environment = env;
    hidden.forEach((o) => (o.visible = true));
  }

  /** Renders each part in a flat ID colour (R channel = part id × 20) for the per-part shading scores. */
  renderParts(renderer: THREE.WebGLRenderer) {
    const ids: [string, number][] = [['glass', 1], ['cap', 2], ['label', 3], ['stopper', 4], ['cake', 4], ['pen_body', 5], ['trim', 6]];
    const hidden: THREE.Object3D[] = [];
    for (const o of this.scene.children) if (o !== this.holder && o.visible && !(o as THREE.Light).isLight) { o.visible = false; hidden.push(o); }
    const saved = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    this.holder.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const n = `${(m.material as THREE.Material).name} ${m.name}`.toLowerCase();
      const id = ids.find(([k]) => n.includes(k))?.[1] ?? 7;
      saved.set(m, m.material);
      m.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(id * 20 / 255, 0, 0) });
    });
    const tm = renderer.toneMapping, cs = renderer.outputColorSpace;
    renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setClearColor(0x000000, 1);
    renderer.render(this.scene, this.camera);
    renderer.toneMapping = tm; renderer.outputColorSpace = cs;
    saved.forEach((mat, m) => { (m.material as THREE.Material).dispose(); m.material = mat; });
    hidden.forEach((o) => (o.visible = true));
  }

  /** Share of the viewport height the product takes with `frame(aspect, zoom)`. */
  fill(aspect: number, zoom = 1) { return this.visH / this.span(aspect, zoom); }

  /** Turntable frame `i` (0..35) exactly: label to the viewer's left by 10° per frame. */
  setFrame(i: number) { this.spin.rotation.y = THREE.MathUtils.degToRad(-10 * i); this.holder.rotation.x = 0; }

  /** Live motion: calm sway + the user's turn. */
  pose(t: number, calm = 1) {
    this.spin.rotation.y = sway(t, this.phase, calm) + this.yaw;
    this.holder.rotation.x = this.pitch;
  }
}

/** The calm side-to-side turn (±22°, 9 s) shared by every live product. */
const sway = (t: number, phase: number, calm: number) => THREE.MathUtils.degToRad(22) * Math.sin((t / 9 + phase) * Math.PI * 2) * calm;

/** What one instance brings to the shared scene of its model. */
type ViewState = { label: THREE.Texture | null; opaque: boolean; aspect: number; zoom: number; angle: number; pitch: number };

/**
 * One instance of a product on the page (a catalogue card, the product view, the product page stage): only
 * its label, framing and motion. It draws with the ONE prepared scene of its model (sharedScene), so a page of
 * twelve cards holds three models, three sets of materials and shaders, two environments and three shadow
 * maps, not twelve of each. Same interface as ProductScene (products3d.ts), plus render().
 */
export class RealView {
  yaw = 0;
  pitch = 0;
  private st: ViewState;
  private phase: number;

  constructor(readonly spec: RealSpec, private shared: RealScene, label: THREE.Texture | null, seed = 0, opaque = true) {
    this.phase = (seed % 97) / 97;
    this.st = { label, opaque, aspect: 0.8, zoom: 1, angle: 0, pitch: 0 };
  }

  frame(aspect: number, zoom = 1) { this.st.aspect = aspect; this.st.zoom = zoom; }
  fill(aspect: number, zoom = 1) { return this.shared.fill(aspect, zoom); }
  /** Live motion at time t (s): the calm sway plus the user's / pointer's turn (yaw) and lean (pitch). */
  pose(t: number, calm = 1) { this.st.angle = sway(t, this.phase, calm) + this.yaw; }
  render(renderer: THREE.WebGLRenderer) { this.st.pitch = this.pitch; this.shared.draw(renderer, this.st); }
  /** Its floor shadow's place in the viewport (see RealScene.shadowBox). */
  shadowBox() { return this.shared.shadowBox(this.st); }
}

/** Loads everything for a product and builds its scene. */
export async function createRealScene(spec: RealSpec, renderer: THREE.WebGLRenderer, background: THREE.ColorRepresentation = 0xf4f3f1, seed = 0, rig: Rig = 'turntable') {
  const kind = kindOf(spec);
  const [model, label, environment, lut] = await Promise.all([
    glb(kind === 'pen' ? 'pen.glb' : kind === 'clear' ? 'vial-clear.glb' : 'vial-amber.glb'),
    labelTex(spec, renderer),
    env(renderer, kind === 'pen' ? 'pen' : 'vial', rig),
    viewLut(),
  ]);
  return new RealScene(spec, model, label, environment, background, seed, rig, lut);
}

const labelTex = (spec: RealSpec, renderer: THREE.WebGLRenderer) =>
  tex(labelOf(spec), Math.min(8, renderer.capabilities.getMaxAnisotropy())).catch(() => null);

/** The one prepared scene per model (amber vial, water vial, pen) on a renderer, built on first use. */
const sharedScenes = new WeakMap<THREE.WebGLRenderer, Map<Kind, Promise<RealScene>>>();
function sharedScene(spec: RealSpec, renderer: THREE.WebGLRenderer) {
  let m = sharedScenes.get(renderer);
  if (!m) { m = new Map(); sharedScenes.set(renderer, m); }
  const kind = kindOf(spec);
  let p = m.get(kind);
  if (!p) {
    // its shaders compile in the background (KHR_parallel_shader_compile) before the first frame needs them
    p = createRealScene(spec, renderer).then(async (s) => {
      try { await renderer.compileAsync(s.scene, s.camera); } catch { /* compiled on first draw instead */ }
      return s;
    });
    p.catch(() => m!.delete(kind));   // a failed load may be retried by the next instance
    m.set(kind, p);
  }
  return p;
}

/** A product instance drawn with its model's shared scene; `opaque` paints the page colour around it. */
export async function createRealView(spec: RealSpec, renderer: THREE.WebGLRenderer, seed = 0, opaque = true) {
  const [scene, label] = await Promise.all([sharedScene(spec, renderer), labelTex(spec, renderer)]);
  return new RealView(spec, scene, label, seed, opaque);
}
