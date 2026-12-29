// water.js: the sea of Splash Cove. Real waves, worked out anew for every picture in one small tile, laid over the whole sea in two sizes and directions.
// Clear over the sand, blue where it is deep, light nets on the bottom, foam that rolls in, leaves lace behind and runs back, wet sand, a sun path of glints.
import * as T from '../vendor/three.module.min.js';
import { U, UDuskSky, GLSL, LOOK, QUAL } from './look.js';
import { gpu, picture } from './tex.js';
import { UG } from './terrain.js';
import { rng } from './math.js';

const V2 = (x, y) => ({ value: new T.Vector2(x, y) }),
  num = (value) => ({ value });

// ---------- the wave tile ----------
export const TILE = 15, // metres covered by one tile
  NW = 30;
const G9 = 9.81;
// Each wave: whole numbers of crests across the tile, so it repeats without a seam. Long waves run faster than short ones, as in the real sea.
function waveSet() {
  const r = rng(41), W = [];
  for (let i = 0; i < NW; i++) {
    const len = TILE / (1.7 + 1.0 * Math.pow(i / (NW - 1), 1.5) * 34), // from long to short
      spread = i < 5 ? 0.45 : i < 14 ? 0.85 : 1.25,
      a = Math.PI * 0.5 + 0.32 + (r() - 0.5) * 2 * spread; // they come from the back and run towards us, a little to the left
    let kx = Math.round((Math.cos(a) * TILE) / len), kz = Math.round((Math.sin(a) * TILE) / len);
    if (!kx && !kz) kz = 1;
    const k = (Math.PI * 2 * Math.hypot(kx, kz)) / TILE;
    W.push({ kx, kz, k, om: Math.sqrt(G9 * k) * 0.72, ph: r() * 6.283, a: (0.075 + 0.05 * r()) / k, s: i < 6 ? 1.7 : i < 16 ? 1.25 : 0.8 });
  }
  return W;
}
let tile = null;
function waveTile() {
  if (tile) return tile;
  const W = waveSet(),
    A = W.map(() => new T.Vector4()),
    B = W.map((q) => new T.Vector4(q.a, q.s, 0, 0)),
    m = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { uA: num(A), uB: num(B) },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      // Crests are sharp and troughs are flat. Small waves are pushed towards the crests of the bigger ones they ride on.
      fragmentShader: `varying vec2 u; uniform vec4 uA[${NW}], uB[${NW}]; void main(){ vec2 p = u * 6.2831853, s = vec2(0.0); float h = 0.0;
        for (int i = 0; i < ${NW}; i++) { vec4 a = uA[i], b = uB[i]; float t = dot(a.xy, p) + a.z, w = exp(b.y * (sin(t) - 1.0)), d = b.y * w * cos(t);
          s += a.xy * (d * b.x); h += w * b.x; p -= a.xy * (d * 0.42 / dot(a.xy, a.xy)); }
        s *= ${((Math.PI * 2) / TILE).toFixed(5)}; gl_FragColor = vec4(s, h, dot(s, s)); }`,
    }),
    scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    q = new T.Mesh(new T.PlaneGeometry(2, 2), m);
  q.frustumCulled = false;
  scene.add(q);
  const make = (n) => {
    const t = new T.WebGLRenderTarget(n, n, { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 4 });
    return t;
  };
  tile = { rt: null, at: -1 };
  tile.draw = (t, n) => {
    const r = gpu();
    if (!r || (tile.at === t && tile.rt?.width === n)) return tile.rt?.texture;
    if (tile.rt?.width !== n) (tile.rt?.dispose(), (tile.rt = make(n)));
    tile.at = t;
    W.forEach((q, i) => A[i].set(q.kx, q.kz, (q.ph - q.om * t) % 6.2831853, 0));
    const was = r.getRenderTarget();
    r.setRenderTarget(tile.rt);
    r.render(scene, cam);
    r.setRenderTarget(was);
    return tile.rt.texture;
  };
  return tile;
}

// ---------- the sheet the sea is drawn on ----------
// A disc that travels with the camera: flat for 40 steps, then it bends down like a small planet, so there is a clean horizon.
export const CURVE = 0.004;
let disc = null;
export function seaDisc() {
  if (disc) return disc;
  const N = 96, rad = [0, 12, 26, 40];
  for (let r = 42; r < 74; r += 2) rad.push(r);
  rad.push(78, 84, 92, 104, 122);
  const pos = [], ind = [];
  for (const r of rad) for (let i = 0; i < N; i++) pos.push(Math.sin((i / N) * Math.PI * 2) * r, 0, -Math.cos((i / N) * Math.PI * 2) * r);
  for (let k = 0; k < rad.length - 1; k++)
    for (let i = 0; i < N; i++) {
      const a = k * N + i, b = k * N + ((i + 1) % N), c = a + N, d = b + N;
      if (k) ind.push(a, b, c);
      ind.push(b, d, c);
    }
  disc = new T.BufferGeometry();
  disc.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  disc.setIndex(ind);
  disc.userData.keep = true;
  return disc;
}
export const SHEET = `varying vec3 w; varying float dd; void main(){ vec3 P = vec3(position.x + cameraPosition.x, modelMatrix[3].y, position.z + cameraPosition.z);
  float far0 = max(0.0, distance(P.xz, cameraPosition.xz) - 40.0); P.y -= ${CURVE} * far0 * far0; w = P; vec4 q = viewMatrix * vec4(P, 1.0); dd = -q.z; gl_Position = projectionMatrix * q; }`;

// ---------- water ----------
export const TOP = 0.14; // the sheet lies a hand higher than the resting water, so waves can run up the sand
const REST = 0.95; // where the resting water line is, counted from the edge of the grass or sand he walks on
export const NSTIR = 3; // whale and fish: places where something breaks the surface. x, z, how wide the ring is, how strong
const WATER = `
  uniform sampler2D uShore, uWaves, uSeaT, uNoise; uniform highp sampler2DArray uAlb; uniform vec4 uSeaBox, uTile; uniform vec2 uFar; uniform vec4 uStir[${NSTIR}];
  uniform float uTime, uLv, uSunE, uOne; uniform vec3 uSunDir, uSunCol, uAmbUp, uA, uB; uniform vec2 uGlint; varying vec3 w; varying float dd;
  #include <packing>
  ${GLSL.awake} ${GLSL.sky} ${GLSL.sleepySky}
  // the shadows of trees and cliffs fall on the water too
  #if NUM_DIR_LIGHT_SHADOWS > 0
  uniform sampler2D directionalShadowMap[NUM_DIR_LIGHT_SHADOWS]; uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
  float tap(vec3 c){ return step(c.z - 0.0006, unpackRGBAToDepth(texture2D(directionalShadowMap[0], c.xy))); }
  float shade(vec3 q){ vec3 c = (directionalShadowMatrix[0] * vec4(q, 1.0)).xyz; if (c.x < 0.002 || c.x > 0.998 || c.y < 0.002 || c.y > 0.998 || c.z > 1.0) return 1.0;
    if (uLv > 0.5) return tap(c); const vec2 o = vec2(0.0021, 0.0009);
    return 0.25 * (tap(c + vec3(o, 0.0)) + tap(c - vec3(o, 0.0)) + tap(c + vec3(-o.y, o.x, 0.0)) + tap(c + vec3(o.y, -o.x, 0.0))); }
  #else
  float shade(vec3 q){ return 1.0; }
  #endif
  // foam: k is how much of the spot is covered. Thin foam opens into round holes, then only threads are left
  float lace(float k, float f){ float e = max(0.12, fwidth(f)); return smoothstep(1.0 - k - e, 1.0 - k + e, f) * smoothstep(0.0, 0.08, k); }
  void main(){
    vec2 p = w.xz; vec3 v = cameraPosition - w; float dist = length(v); v /= dist; float t = uTime; vec2 wake2 = awake(p); float day = max(clamp((uSea - 0.35) / 0.65, 0.0, 1.0), wake2.x); /* the sea wakes up where the land does */
    // where are we: s = metres of water between here and the resting water line, out here = how far out it feels
    vec2 uv = (p - uSeaBox.xy) * uSeaBox.zw; vec3 m = texture2D(uShore, clamp(uv, 0.002, 0.998)).rgb; m += length(max(abs(uv - 0.5) - 0.498, 0.0) / uSeaBox.zw);
    vec4 nz = texture2D(uNoise, p * 0.019 + 0.37); float s = m.r - ${REST.toFixed(2)}, far = max(smoothstep(uFar.x, uFar.y, dd), uOne * 0.62 * smoothstep(34.0, 72.0, dist));
    float x = max(0.0, mix(s, m.g + (nz.r - 0.5) * 5.0, smoothstep(0.6, 4.5, s))); x = min(x, mix(x, max(0.0, m.b) + 0.5, smoothstep(4.0, 0.0, m.b) * 0.6));
    float D = 0.31 * x + 0.035 * x * x; D = min(D, 14.0);
    // the waves: one tile in two sizes and two directions
    float calm = mix(0.42, 1.0, smoothstep(0.0, 6.0, x)); vec4 a = texture2D(uWaves, p / ${TILE.toFixed(1)});
    vec2 pr = vec2(p.x * 0.788 - p.y * 0.616, p.x * 0.616 + p.y * 0.788); vec4 b = uLv < 2.5 ? texture2D(uWaves, pr / 4.3 + vec2(0.012, -0.05) * t) : vec4(0.0); vec2 bs = vec2(b.x * 0.788 + b.y * 0.616, b.y * 0.788 - b.x * 0.616);
    vec2 sl = (a.xy + bs * 0.75) * calm; float rough = max(0.0, a.w - dot(a.xy, a.xy)) + 0.56 * max(0.0, b.w - dot(b.xy, b.xy)); rough = rough * calm * calm + 0.0012;
    // the long swell: low ridges that roll in from the open sea, each a little bent
    float sw = dot(p, vec2(-0.17, 0.985)) * 0.60 + (nz.r - 0.5) * 7.0 + (nz.g - 0.5) * 1.6 - t * 0.95, sc = cos(sw), ridge = pow(0.5 + 0.5 * sin(sw), 3.0), sea1 = smoothstep(1.5, 7.0, x) * (0.55 + 0.9 * nz.b);
    sl += vec2(-0.17, 0.985) * sc * ridge * 0.16 * sea1;
    float h = a.z + b.z * 0.2; vec2 bend = normalize(p - cameraPosition.xz) * 0.008 * max(0.0, distance(p, cameraPosition.xz) - 40.0);
    vec3 n = normalize(vec3(bend.x - sl.x, 1.0, bend.y - sl.y)); float nv = max(dot(n, v), 0.02), sig = sqrt(rough * 0.5);
    // mirror: how much sky it shows
    float fr = 0.02 + 0.98 * pow(1.0 - nv, 5.0 * exp(-2.69 * sig)) / (1.0 + 22.7 * pow(sig, 1.5)); vec3 r = reflect(-v, n); r.y = abs(r.y) + 0.02; vec3 sky = uLv < 2.5 ? skyCol(normalize(r)) : mix(uHaze, uSkyTop, 0.6);
    // the sand below, seen through the bent surface
    vec2 q = p - v.xz / max(v.y, 0.35) * 0.7 * D * smoothstep(4.0, 1.0, D) - sl * min(D, 0.9) * 0.95; vec3 sunE = uSunCol * uSunE;
    vec3 sand = uLv < 1.5 ? texture(uAlb, vec3(q / uTile.x, 0.0)).rgb : vec3(0.86, 0.68, 0.39); float lit = dot(sand, vec3(0.3, 0.55, 0.15));
    sand = mix(sand, vec3(1.0, 0.98, 0.90) * lit * 1.12, 0.35 + 0.55 * smoothstep(0.0, 0.30, D)) ; sand *= 1.0 - 0.30 * smoothstep(0.56, 0.78, nz.g) * smoothstep(1.5, 4.0, x);
    vec2 qw = q + sl * 0.35; float net = texture2D(uSeaT, qw * 0.40 + vec2(0.030, 0.019) * t, D * 1.5).r; net += uLv < 1.5 ? texture2D(uSeaT, qw.yx * 0.29 - vec2(0.017, 0.034) * t, D * 1.5).r : net * 0.9;
    float web = smoothstep(0.62, 1.6, net); web *= web * smoothstep(0.0, 0.25, D) * exp(-D * 0.34);
    float sh = uLv < 1.5 ? mix(1.0, shade(vec3(q.x, w.y - 0.1, q.y)), day * 0.92 + 0.08) : 1.0; sunE *= sh; vec3 sunW = mix(sunE, vec3(0.92, 1.0, 1.04) * dot(sunE, vec3(0.34)), smoothstep(0.0, 0.8, D) * 0.85); /* light under water is white, not yellow */
    vec3 bed = sand * (uAmbUp * 0.60 + sunW * (0.60 + 2.3 * web)); vec3 T3 = exp(-vec3(2.9, 0.33, 0.12) * D);
    // the water itself: bright turquoise, then blue. Crests let the light through
    vec3 body = mix(uA * vec3(1.0, 0.94, 1.22), uB * vec3(1.0, 1.1, 1.3), smoothstep(0.5, 4.5, D)) * (uAmbUp * 0.45 + sunW * 0.62); vec3 col = bed * T3 + body * (1.0 - T3);
    float lift = (smoothstep(0.24, 0.60, h) - 0.5) * 0.42 * calm + (ridge - 0.32) * 0.55 * sea1; float relief = clamp(-dot(sl, uSunDir.xz) * 1.5, -0.24, 0.34); col *= 1.0 + (lift + relief) * smoothstep(0.2, 2.2, D); col += uA * max(0.0, lift - 0.12) * 0.35 * smoothstep(1.0, 4.0, D);
    col = mix(col, sky, fr);
    // sun path: small facets that flash when they lean the right way. Far away, where one dot holds many of them, it is a soft shine
    vec2 fw = normalize(p - cameraPosition.xz + 1e-4), sd = vec2(-fw.y, fw.x); vec2 dl = fw * 0.17 + sd * dot(sd, uGlint) * 0.62 + sl; float vs = 0.0010 + rough * 1.2, lobe = exp(-dot(dl, dl) / (2.0 * vs)) / (vs * 6.28);
    // close by every glint is a little star that winks slowly
    vec2 gp = p * 8.5, gi = floor(gp); vec3 gh = fract(sin(vec3(dot(gi, vec2(127.1, 311.7)), dot(gi, vec2(269.5, 183.3)), dot(gi, vec2(419.2, 371.9)))) * 43758.5453); vec2 gl = abs(gp - gi - 0.5 - (gh.xy - 0.5) * 0.4);
    float star = smoothstep(0.17, 0.02, length(gl)) + 0.55 * smoothstep(0.46, 0.0, gl.x + gl.y * 9.0) + 0.55 * smoothstep(0.46, 0.0, gl.y + gl.x * 9.0); star *= smoothstep(0.25, 0.9, 0.5 + 0.5 * sin(t * (1.6 + 2.2 * gh.z) + gh.x * 40.0));
    lobe = min(lobe * 0.05, 7.0); lobe *= mix(star * 1.5, 1.0, smoothstep(17.0, 34.0, dist));
    vec3 shine = mix(vec3(0.66, 0.76, 1.0) * 1.15, sunE, day) * lobe * smoothstep(0.1, 1.2, x);
    // foam. A wave runs up the sand, stops, and slides back slower than it came. Every stretch of beach has its own beat
    float beat = t / 6.6 + nz.b * 0.15 + nz.r * 2.4, u = fract(beat), up = u < 0.3 ? 1.0 - pow(1.0 - u / 0.3, 2.2) : 1.0 - smoothstep(0.3, 1.0, u);
    vec2 fp = p + sl * 0.22; float f1 = texture2D(uSeaT, fp * 0.50).g, f2 = uLv < 1.5 ? texture2D(uSeaT, fp.yx * 1.17 + 0.3).g : f1, f = f1 * 0.55 + f2 * 0.45;
    float edge = mix(0.30, -0.40, up) + (nz.g - 0.5) * 0.34 + (f1 - 0.5) * 0.06 + (f2 - 0.5) * 0.04, in0 = s - edge, old = smoothstep(0.95, 0.2, u);
    float tear = uLv < 1.5 ? texture2D(uNoise, p * 0.11 + 0.2).g : nz.b;
    float line = smoothstep(0.12 + 1.15 * nz.g * nz.g * (0.5 + tear), 0.02, in0 + (nz.b - 0.5) * 0.14) * (0.92 + 0.5 * up), wake = smoothstep(1.9, 0.1, in0) * (0.20 + 0.46 * old) * (0.15 + 2.4 * tear * tear) * (0.6 + 0.7 * nz.g);
    // the next wave, on its way in: a thin breaking crest that grows as the water gets shallow, with lace dragging behind it. And whitecaps on the swell far out
    float roll = fract(s * 0.42 + t * 0.105 + nz.r * 1.1 + 0.2), back = (1.0 - roll) * 2.38, open = smoothstep(0.32, 0.58, nz.g + (tear - 0.5) * 0.25) * smoothstep(0.35, 0.9, s) * smoothstep(3.4, 1.5, s);
    float fs = fwidth(s) * 1.3, wd = max(0.11, fs), thin1 = 0.11 / wd; /* far away the line gets wider and fainter, not dashed */
    float crest = (smoothstep(wd, 0.0, abs(roll - 0.955) * 2.38) * thin1 * (0.35 + 0.75 * tear) + smoothstep(1.05, 0.0, back) * step(roll, 0.955) * 0.80 * tear) * open; col *= 1.0 - 0.20 * open * smoothstep(0.24, 0.0, abs(roll - 0.995 + step(roll, 0.4)) * 2.38); /* the dark front of the little wave */
    float cap = smoothstep(0.86, 1.0, ridge) * smoothstep(0.43, 0.56, h) * smoothstep(0.46, 0.62, nz.g) * smoothstep(3.0, 7.0, x) * smoothstep(60.0, 30.0, dist); crest = max(crest, cap * (0.30 + 0.35 * tear));
    float cover = max(max(line, wake), crest), lap = 0.10 + 0.10 * sin(t * 1.25 + nz.g * 12.0 + tear * 5.0); cover = max(cover, max(smoothstep(0.13, 0.0, m.b - lap) * (0.35 + 0.95 * tear), smoothstep(0.95, 0.05, m.b) * (0.05 + 0.85 * tear * tear)));
    // rings around the whale and the fish: a foamy rim that runs outwards, torn foam inside, a dark dip behind it
    for (int i = 0; i < ${NSTIR}; i++) { vec4 k = uStir[i]; if (k.w > 0.0) { float d = length(p - k.xy) + (nz.g - 0.5) * 0.5 + (tear - 0.5) * 0.5, rim = smoothstep(0.42, 0.0, abs(d - k.z)); cover = max(cover, k.w * (rim * (0.42 + 0.75 * tear) + smoothstep(k.z, k.z * 0.35, d) * 0.62 * tear));
      col *= 1.0 + 0.26 * k.w * (smoothstep(0.5, 0.0, abs(d - k.z - 0.45)) - smoothstep(0.5, 0.0, abs(d - k.z + 0.55))); } }
    float foam = mix(lace(clamp(cover, 0.0, 1.0), f), clamp(cover, 0.0, 1.0) * 0.8, smoothstep(0.12, 0.45, fs)) * smoothstep(-0.02, 0.02, in0); vec3 white = (uAmbUp * 0.72 + sunW * 1.18) * mix(vec3(0.66, 0.80, 0.92), vec3(0.97, 1.0, 1.03), smoothstep(0.25, 0.80, f2 * 0.6 + f1 * 0.4 + 0.25 * cover));
    // under the foam and behind it the water is full of air: milky and bright
    float milk = clamp(max(line, wake * 1.1) + crest * 0.8, 0.0, 1.0) * 0.30; col = mix(col, white * vec3(0.80, 0.98, 0.98), milk * (1.0 - foam)); col = mix(col, white, foam);
    float al = max(smoothstep(-0.02, 0.62, in0), foam);
    // asleep: moonlight. Dark blue water, a silver path, and foam and nets that glow a little by themselves
    float thick = smoothstep(0.35, 0.95, cover) * (0.55 + 0.45 * f2); vec3 glow = mix(vec3(0.30, 0.34, 0.95), vec3(0.52, 0.98, 1.10), thick);
    vec3 moon = mix(vec3(dot(col, vec3(0.3, 0.55, 0.15))), col, 0.6) * vec3(0.15, 0.20, 0.44) * (1.0 - 0.55 * foam) + vec3(0.004, 0.012, 0.045) + glow * foam * (0.30 + 0.22 * thick) + vec3(0.06, 0.60, 0.80) * web * 0.20 * exp(-D * 0.45) * (1.0 - foam) + vec3(0.30, 0.34, 0.75) * 0.35 * max(0.0, lift + relief) * calm;
    col = mix(moon, col, day); col += shine * (1.0 - foam); col += vec3(1.0, 0.70, 0.28) * wake2.y * (0.16 + 0.5 * wake2.y * wake2.y + 1.6 * smoothstep(0.55, 0.9, f1) * wake2.y); /* the golden wave runs over the water */
    // the sand stays dark and shiny for a while where a wave has just been
    if (in0 < 0.0) { col = mix(mix(vec3(0.05, 0.05, 0.12), vec3(0.20, 0.12, 0.06), day), sleepy(sky), 0.2 + fr); float top = -0.40 + (nz.g - 0.5) * 0.34 + (f1 - 0.5) * 0.06 + (f2 - 0.5) * 0.04; al = smoothstep(top - 0.01, top + 0.05, s) * step(0.3, u) * smoothstep(1.0, 0.4, u) * 0.42; }
    if (al < 0.004) discard;
    gl_FragColor = vec4(mix(col, uHaze, far * 0.8), max(al, far));
  }`;

export function water(S, shore) {
  const L = LOOK[S.w],
    sea = S.W.sea,
    one = S.R.length === 1,
    dir = new T.Vector3(...L.sun).normalize(),
    lin = (c) => {
      const k = new T.Color(c);
      return num(new T.Vector3(k.r, k.g, k.b));
    },
    // the sun stands behind him, so its path on the water would never be seen. The water has its path on the same side, but in front of him
    glint = new T.Vector2(Math.sign(dir.x) * 0.5, -0.866),
    u = {
      ...T.UniformsUtils.clone(T.UniformsLib.lights),
      ...U,
      uAlb: UG.uAlb,
      uTile: UG.uTile,
      uDuskSky: UDuskSky,
      uFar: V2(...L.far),
      uShore: num(shore.tex),
      uSeaBox: num(shore.box),
      uWaves: num(null),
      uSeaT: num(picture('assets/tex/sea.jpg', { tone: '#404040', aniso: 4 })),
      uA: lin(sea.a),
      uB: lin(sea.b),
      uLv: num(0),
      uSunE: num((L.power * dir.y) / Math.PI),
      uGlint: num(glint),
      uOne: num(one ? 1 : 0),
      uStir: num(Array.from({ length: NSTIR }, () => new T.Vector4(0, 0, 1, 0))),
    },
    // on the map (one island) the far water goes soft like everything far away: then it must not mark its pixels as see-through
    keepA = one ? { blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor } : {},
    m = new T.ShaderMaterial({ uniforms: u, vertexShader: SHEET, fragmentShader: WATER, transparent: true, lights: true, side: T.DoubleSide, ...keepA }),
    o = new T.Mesh(seaDisc(), m);
  o.position.y = sea.y + TOP;
  o.frustumCulled = false;
  o.receiveShadow = true;
  o.renderOrder = -1; // first of all see-through things, so drops and bubbles in front of the sea stay visible
  S.stir = u.uStir.value; // life.js moves these
  const W = waveTile();
  let trees = S.trees;
  S.tick = () => {
    if (S.trees !== trees) (trees = S.trees), shore.stamp(); // the rocks are here now: measure them
    u.uLv.value = QUAL.level;
    u.uWaves.value = W.draw(U.uTime.value, QUAL.level > 1 ? 128 : 256);
  };
  S.tick();
  return o;
}
