/**
 * Cursor "water" ripples on images (after fromanother.love/lab): a ping-pong height field
 * (height in .r, velocity in .g) is stirred by the pointer; its slope bends the image's UVs.
 * The grid is sized in screen pixels (one cell = CELL px), and brush/distortion are in px, so waves look
 * the same on a small card and on the full-width hero, and the brush is always round.
 * Usage: <div class="water" data-water><img …></div>. The <img> stays as the fallback; on success a
 * canvas is laid over it. Skipped with prefers-reduced-motion, coarse pointers and missing WebGL.
 */
const CELL = 6; // px per simulation cell

/** Live-tunable parameters (the settings panel writes here; stored in localStorage 'water-params'). */
export const WATER_DEFAULTS = { strength: 1, radius: 36, spread: 0.5, damping: 0.985, gain: 2.2, displacement: 18, shading: 0.9 };
export type WaterParams = typeof WATER_DEFAULTS;
export const waterParams: WaterParams = { ...WATER_DEFAULTS };
// (The tuning panel was removed; the effect always uses WATER_DEFAULTS.)

const VS = `attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

const SIM_FS = `precision highp float;
varying vec2 v; uniform sampler2D s; uniform vec2 m; uniform float vel; uniform vec2 t; uniform vec2 res; uniform float rad; uniform float spread; uniform float damp;
void main(){
  vec4 c = texture2D(s, v);
  float h = c.r, vv = c.g;
  float avg = (texture2D(s, v + vec2(t.x, 0.)).r + texture2D(s, v - vec2(t.x, 0.)).r + texture2D(s, v + vec2(0., t.y)).r + texture2D(s, v - vec2(0., t.y)).r) * .25;
  vv += (avg - h) * spread; vv *= .97; h += vv;
  h += smoothstep(rad, 0., length((v - m) * res)) * vel; // rad in px, round on any aspect
  h *= damp; vv *= damp;
  gl_FragColor = vec4(clamp(h, -5., 5.), clamp(vv, -5., 5.), 0., 1.);
}`;

const DRAW_FS = `precision highp float;
varying vec2 v; uniform sampler2D s; uniform sampler2D img; uniform vec2 t; uniform vec2 scale; uniform vec2 offset; uniform float gain; uniform vec2 disp; uniform float shade;
float H(vec2 p){ // manual bilinear read of the NEAREST height field (works without float-linear support)
  vec2 q = p / t - .5; vec2 i = floor(q); vec2 f = fract(q); f = f * f * (3. - 2. * f);
  float a = texture2D(s, (i + vec2(.5, .5)) * t).r, b = texture2D(s, (i + vec2(1.5, .5)) * t).r;
  float c = texture2D(s, (i + vec2(.5, 1.5)) * t).r, d = texture2D(s, (i + vec2(1.5, 1.5)) * t).r;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
void main(){
  float l = H(v - vec2(t.x, 0.)), r = H(v + vec2(t.x, 0.));
  float b = H(v - vec2(0., t.y)), u = H(v + vec2(0., t.y));
  vec2 n = clamp(vec2(l - r, b - u) * gain, -1., 1.);
  vec2 uv = (vec2(v.x, 1. - v.y) - .5) * scale + .5 + offset;
  uv += vec2(n.x, -n.y) * disp * scale; // disp = px / element size
  vec4 tex = texture2D(img, uv);
  float inside = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
  // the texture is uploaded premultiplied (see texImage2D): linear filtering then blends edge pixels with transparent
  // ones correctly; divide back to straight colour here. Without it the transparent (0,0,0,0) neighbours bled black
  // into anti-aliased edges — a dark rim around the footer wordmark and other cut-outs (user, 2026-12-03).
  vec3 col = tex.a > 0. ? tex.rgb / tex.a : vec3(0.);
  float light = dot(normalize(vec3(n * 1.6, 1.)), normalize(vec3(-.35, .45, 1.)));
  col *= clamp(1. - length(n) * .25, .88, 1.);
  col += clamp(light - .93, -.06, .08) * shade;
  gl_FragColor = vec4(col, tex.a * inside); // keeps transparent PNG/WebP cut-outs transparent
}`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader');
  return sh;
}
function program(gl: WebGLRenderingContext, fs: string) {
  const p = gl.createProgram()!;
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'p');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link');
  return p;
}

function setup(wrap: HTMLElement, img: HTMLImageElement): (() => void) | undefined {
  const canvas = document.createElement('canvas');
  canvas.className = 'water__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false });
  if (!gl) return;
  const half = gl.getExtension('OES_texture_half_float');
  const linear = !!gl.getExtension('OES_texture_half_float_linear');
  if (!half) return;
  const FLOAT = half.HALF_FLOAT_OES;

  let sw = 64, sh = 64;
  // Check that half-float textures are renderable.
  const mkTarget = () => {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const f = gl.NEAREST; void linear;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sw, sh, 0, gl.RGBA, FLOAT, null);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb };
  };
  let a = mkTarget(), b = mkTarget();
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return;
  for (const t of [a, b]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }

  let sim: WebGLProgram, draw: WebGLProgram;
  try { sim = program(gl, SIM_FS); draw = program(gl, DRAW_FS); } catch { return; }

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const imgTex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, imgTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

  const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
  const uSim = { s: U(sim, 's'), m: U(sim, 'm'), vel: U(sim, 'vel'), t: U(sim, 't'), res: U(sim, 'res'), rad: U(sim, 'rad'), spread: U(sim, 'spread'), damp: U(sim, 'damp') };
  const uDraw = { s: U(draw, 's'), img: U(draw, 'img'), t: U(draw, 't'), scale: U(draw, 'scale'), offset: U(draw, 'offset'), gain: U(draw, 'gain'), disp: U(draw, 'disp'), shade: U(draw, 'shade') };

  // object-fit: cover + object-position from the <img>'s computed style
  let scale = [1, 1], offset = [0, 0], size = [1, 1];
  const resize = () => {
    const r = wrap.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    const ir = img.naturalWidth / img.naturalHeight, br = r.width / r.height;
    const contain = getComputedStyle(img).objectFit === 'contain';
    scale = contain ? (ir > br ? [1, ir / br] : [br / ir, 1]) : (ir > br ? [br / ir, 1] : [1, ir / br]);
    const pos = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
    const px = isNaN(pos[0]) ? .5 : pos[0], py = isNaN(pos[1]) ? .5 : pos[1];
    offset = [(1 - scale[0]) * (px - .5), (1 - scale[1]) * (py - .5)];
    size = [r.width, r.height];
    const nw = Math.max(16, Math.min(400, Math.round(r.width / CELL))), nh = Math.max(16, Math.min(400, Math.round(r.height / CELL)));
    if (nw !== sw || nh !== sh) {
      sw = nw; sh = nh;
      for (const tg of [a, b]) {
        gl.bindTexture(gl.TEXTURE_2D, tg.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sw, sh, 0, gl.RGBA, FLOAT, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, tg.fb); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      }
    }
    needs = 3;
  };

  let mouse = [-9, -9], last: number[] | null = null, vel = 0, energy = 0, needs = 3, visible = false, raf = 0;

  const step = () => {
    raf = 0;
    // simulate
    gl.useProgram(sim);
    gl.viewport(0, 0, sw, sh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.tex);
    const P = waterParams;
    gl.uniform1i(uSim.s, 0); gl.uniform2f(uSim.m, mouse[0], mouse[1]); gl.uniform1f(uSim.vel, vel * P.strength); gl.uniform2f(uSim.t, 1 / sw, 1 / sh); gl.uniform2f(uSim.res, size[0], size[1]);
    gl.uniform1f(uSim.rad, P.radius); gl.uniform1f(uSim.spread, P.spread); gl.uniform1f(uSim.damp, P.damping);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    [a, b] = [b, a];
    // draw
    gl.useProgram(draw);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, imgTex);
    gl.uniform1i(uDraw.s, 0); gl.uniform1i(uDraw.img, 1); gl.uniform2f(uDraw.t, 1 / sw, 1 / sh);
    gl.uniform2f(uDraw.scale, scale[0], scale[1]); gl.uniform2f(uDraw.offset, offset[0], offset[1]);
    gl.uniform1f(uDraw.gain, P.gain); gl.uniform2f(uDraw.disp, P.displacement / size[0], P.displacement / size[1]); gl.uniform1f(uDraw.shade, P.shading);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    vel *= .6;
    energy = Math.max(0, energy - 1);
    if (needs > 0) needs--;
    if (visible && (energy > 0 || vel > .001 || needs > 0)) raf = requestAnimationFrame(step);
  };
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(step); };

  const onMove = (e: PointerEvent) => {
    const r = wrap.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) { last = null; return; }
    if (last) vel = Math.min(vel + Math.hypot((x - last[0]) * r.width, (y - last[1]) * r.height) * 0.03, 1.1); // px-based
    last = [x, y]; mouse = [x, y];
    energy = 240; // ~4 s of settling
    kick();
  };
  const onLeave = () => { last = null; mouse = [-9, -9]; };

  wrap.appendChild(canvas);
  wrap.classList.add('is-water');
  resize();
  const ro = new ResizeObserver(() => { resize(); kick(); });
  ro.observe(wrap);
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; kick(); });
  io.observe(wrap);
  // Listen on the wrapper's interactive ancestor so overlays (text, buttons) don't block the effect.
  const target = (wrap.closest('[data-water-area]') as HTMLElement) ?? wrap;
  target.addEventListener('pointermove', onMove, { passive: true });
  target.addEventListener('pointerleave', onLeave);
  // Tear down: the canvas goes and the <img> under it shows again; the context is handed back to the browser
  let gone = false;
  const dispose = () => {
    if (gone) return;
    gone = true;
    if (raf) cancelAnimationFrame(raf);
    ro.disconnect(); io.disconnect();
    target.removeEventListener('pointermove', onMove);
    target.removeEventListener('pointerleave', onLeave);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
    wrap.classList.remove('is-water');
  };
  // the browser took the context anyway (too many at once): drop the blank canvas so the photo stays
  canvas.addEventListener('webglcontextlost', dispose);
  return dispose;
}

/* Browsers keep only ~16 WebGL contexts and silently kill the oldest beyond that (the photos went blank while
   scrolling — user, 2026-12-08). So a context lives only while its photo is on screen (plus a margin) and is released
   when it scrolls away; [data-water-off] wraps (the hero's hidden course photos) get none. */
type Wrap = HTMLElement & { _water?: { on: boolean; dispose?: () => void } };
let enabled = false;
function sync(wrap: Wrap) {
  const st = wrap._water;
  if (!st) return;
  const want = st.on && !wrap.hasAttribute('data-water-off');
  if (!want) { st.dispose?.(); st.dispose = undefined; return; }
  if (st.dispose) return;
  const img = wrap.querySelector('img');
  if (!img) return;
  const go = () => { if (!st.dispose && st.on && !wrap.hasAttribute('data-water-off')) { try { st.dispose = setup(wrap, img); } catch { /* keep the plain image */ } } };
  if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
}

/** Re-check one wrap after toggling its [data-water-off]. */
export function waterSync(wrap: HTMLElement) { if (enabled) sync(wrap as Wrap); }

export function initWater(root: ParentNode = document) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(pointer: fine)').matches) return;
  enabled = true;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const w = e.target as Wrap;
      w._water!.on = e.isIntersecting;
      sync(w);
    }
  }, { rootMargin: '200px' });
  root.querySelectorAll<Wrap>('[data-water]').forEach((wrap) => {
    if (wrap._water) return;
    wrap._water = { on: false };
    io.observe(wrap);
  });
}
