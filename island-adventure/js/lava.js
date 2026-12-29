// lava.js: the lake of fire in Ember Forge. Dark plates of cooled rock float on it and drift slowly. The cracks between them glow,
// brightest where two plates pull apart. The plates are worked out anew for every picture in one tile that repeats without a seam.
import * as T from '../vendor/three.module.min.js';
import { U, UDuskSky, GLSL, LOOK, QUAL } from './look.js';
import { gpu, noise } from './tex.js';
import { UG } from './terrain.js';
import { SHEET, seaDisc } from './water.js';

const num = (value) => ({ value });
const TILE = 24, // metres covered by the tile
  CELLS = 9; // plates across it
const PLATES = `varying vec2 u; uniform float uTime; uniform sampler2D uNoise;
  vec4 h4(vec2 c){ c = mod(c, ${CELLS.toFixed(1)}); vec4 q = fract(vec4(c.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099) + 0.13); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
  // a plate: where its middle is now, and which way it goes
  vec4 plate(vec2 c){ vec4 r = h4(c), s = vec4(0.055, 0.041, 0.041, 0.055) ; vec2 a = uTime * (0.07 + 0.07 * r.zw) + r.xy * 6.2831853, b = a.yx * 1.31 + 2.0; return vec4(0.5 + (r.zw - 0.5) * 0.5 + 0.21 * sin(a) + 0.07 * sin(b), 0.21 * cos(a) * (0.045 + 0.045 * r.zw)); }
  void main(){ vec2 n1 = texture2D(uNoise, u * 2.0).rg - 0.5, n2 = texture2D(uNoise, u * 5.0 + 0.3).gb - 0.5, p = u * ${CELLS.toFixed(1)} + n1 * 1.25 + n2 * 0.30 + (texture2D(uNoise, u * 3.0 + 0.1).ba - 0.5) * vec2(0.20, 0.10), c = floor(p), f = p - c, best = vec2(0.0), mr = vec2(0.0), mv = vec2(0.0); float md = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec4 o = plate(c + g); vec2 r = g + o.xy - f; float d = dot(r, r); if (d < md) { md = d; mr = r; best = g; mv = o.zw; } }
    float e = 9.0, part = 0.0; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = best + vec2(float(i), float(j)); vec4 o = plate(c + g); vec2 r = g + o.xy - f, k = r - mr; float l = dot(k, k); if (l < 1e-4) continue;
      k /= sqrt(l); float d = dot(0.5 * (mr + r), k); if (d < e) { e = d; part = dot(o.zw - mv, k); } }
    float g = length(vec2(dFdx(e), dFdy(e))) / (fwidth(u.x) * ${CELLS.toFixed(1)}); e /= clamp(g, 0.42, 1.0); // the bends must not make a crack wide
    gl_FragColor = vec4(e, clamp(0.5 + part * 32.0, 0.0, 1.0), h4(c + best + 0.5).x, sqrt(md)); }`;
let tile = null;
function plateTile() {
  if (tile) return tile;
  const m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uTime: num(0), uNoise: num(null) }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: PLATES }),
    scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    q = new T.Mesh(new T.PlaneGeometry(2, 2), m);
  q.frustumCulled = false;
  scene.add(q);
  tile = { rt: null, at: -1 };
  tile.draw = (t, n) => {
    const r = gpu();
    if (!r || (tile.at === t && tile.rt?.width === n)) return tile.rt?.texture;
    if (tile.rt?.width !== n) {
      tile.rt?.dispose();
      tile.rt = new T.WebGLRenderTarget(n, n, { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 4 });
    }
    tile.at = t;
    m.uniforms.uTime.value = t;
    m.uniforms.uNoise.value = noise();
    const was = r.getRenderTarget();
    r.setRenderTarget(tile.rt);
    r.render(scene, cam);
    r.setRenderTarget(was);
    return tile.rt.texture;
  };
  return tile;
}
export const NHOT = 4; // places where it bursts just now
const LAVA = `
  uniform sampler2D uShore, uPlates, uNoise; uniform highp sampler2DArray uAlb, uNrm; uniform vec4 uSeaBox, uHot[${NHOT}]; uniform vec2 uFar; uniform float uTime, uLv, uSunE, uPlain, uAlone; uniform vec3 uSunDir, uSunCol, uAmbUp, uHaze; varying vec3 w; varying float dd;
  ${GLSL.awake} ${GLSL.sleepySky}
  const float K = ${(1 / TILE).toFixed(5)};
  // colour of glowing rock: dark red, orange, yellow
  vec3 fire(float h){ return vec3(1.0, 0.035, 0.004) * smoothstep(0.0, 0.35, h) * 0.85 + vec3(1.5, 0.42, 0.03) * smoothstep(0.25, 0.75, h) + vec3(1.1, 1.0, 0.32) * smoothstep(0.82, 1.35, h); }
  void main(){ vec2 p = w.xz; vec3 v = cameraPosition - w; float dist = length(v); v /= dist; float t = uTime;
    vec2 uv = (p - uSeaBox.xy) * uSeaBox.zw; vec3 m = texture2D(uShore, clamp(uv, 0.002, 0.998)).rgb; m += length(max(abs(uv - 0.5) - 0.498, 0.0) / uSeaBox.zw); float s = min(m.r - 0.12, m.b - 0.02);
    vec4 nz = texture2D(uNoise, p * 0.0137 + 0.21); float hot = 0.0; for (int i = 0; i < ${NHOT}; i++) { vec4 h = uHot[i]; if (h.w > 0.0) { vec2 d = p - h.xy; hot += h.w * exp(-dot(d, d) / (h.z * h.z)); } }
    // the plates drift. A soft bend hides that the tile repeats
    vec2 q = p + 2.6 * sin(p.yx * vec2(0.071, 0.083) + vec2(0.4, 2.1)) + 1.1 * sin(p.yx * vec2(0.19, 0.173) + vec2(1.7, 0.2)) + vec2(0.055, 0.032) * t, off = -v.xz / max(v.y, 0.3) * 0.075; vec4 a = texture2D(uPlates, q * K); vec2 lean = vec2(dFdx(a.x), dFdy(a.x));
    // how wide the crack is: more where plates part, near rock, and where it bursts
    float part = smoothstep(0.50, 0.80, a.y), rim = smoothstep(0.55, 0.0, s + (nz.b - 0.5) * 0.35), wide = 0.0175 + 0.052 * part * part + 0.05 * rim + 0.16 * hot; float aa = max(0.004, fwidth(a.x) * 0.7);
    float e1 = uLv < 1.5 ? texture2D(uPlates, (q + off * 0.5) * K).x : a.x, e2 = uLv < 2.5 ? texture2D(uPlates, (q + off) * K).x : a.x;
    float top = smoothstep(wide - aa, wide + aa, a.x), w1 = smoothstep(wide * 0.9 - aa, wide * 0.9 + aa, e1), w2 = smoothstep(wide * 0.8 - aa, wide * 0.8 + aa, e2);
    // the melt far down in the crack
    float swirl = texture2D(uNoise, p * 0.11 + 0.05 * sin(p.yx * 0.9 + t * 0.13) - vec2(0.008, 0.012) * t).g, heat = 0.52 + 0.36 * part + 0.20 * rim + 0.6 * hot + (swirl - 0.5) * 0.45; heat *= 0.94 + 0.06 * sin(t * 1.1 + nz.g * 20.0);
    vec2 cq = q + (a.z - 0.5) * 17.0; float turn = a.z * 6.283; cq = vec2(cq.x * cos(turn) - cq.y * sin(turn), cq.x * sin(turn) + cq.y * cos(turn)); vec3 nt = texture(uNrm, vec3(cq * 0.30, 0.0)).rgb;
    heat -= smoothstep(0.45, 0.75, nt.b * 0.6 + swirl * 0.5) * smoothstep(wide, 0.0, a.x) * 0.5; // a dark skin forms again on open melt
    vec3 melt = fire(heat) * 1.15; vec3 side = fire(heat * 0.72) * 0.85; melt = mix(melt, side, w2); melt = mix(melt, side * 0.55, w1);
    // the crust: dark, cool, folded like cloth, a little shiny
    vec3 rock = texture(uAlb, vec3(cq * 0.30, 0.0)).rgb; float l = dot(rock, vec3(0.3, 0.5, 0.2)), near = 1.0 - 0.7 * smoothstep(13.0, 34.0, dist); /* far away the folds go quiet */ l = mix(0.09, l, near); nt = mix(vec3(0.5), nt, near);
    vec2 ns = (nt.xy * 2.0 - 1.0) * 0.75; float bevel = exp(-(a.x - wide) * 26.0); vec3 n = normalize(vec3(ns.x, 1.0, -ns.y));
    float sun = max(dot(n, uSunDir), 0.0), gl = pow(max(dot(reflect(-v, n), normalize(vec3(0.35, 0.55, -0.75))), 0.0), 18.0);
    vec3 crust = mix(vec3(0.060, 0.068, 0.108), vec3(0.105, 0.092, 0.118), nz.g) * (0.62 + 4.0 * l) * (0.62 + 0.62 * a.z) * (0.66 + 0.42 * nt.b); crust *= mix(uAmbUp, vec3(dot(uAmbUp, vec3(0.34))) * vec3(0.86, 0.96, 1.25), 0.7) * 0.75 + mix(uSunCol, vec3(0.8), 0.6) * uSunE * sun * 0.95; crust += vec3(0.20, 0.24, 0.36) * gl * 0.40 * (0.4 + nt.b);
    // thin veins in the plates, red and dull. Close to a crack the rock itself is hot
    if (uLv < 2.5) { vec4 b = texture2D(uPlates, vec2(q.y, -q.x) * K * 2.7 + 0.4); float old = smoothstep(0.50, 0.68, nz.g * 0.6 + nz.r * 0.4), va = fwidth(b.x) * 0.8, vein = smoothstep(0.014 + va, 0.006 - va * 0.5, b.x) * 0.014 / (0.014 + va * 0.6) * old; crust = mix(crust, fire(0.26 + 0.22 * b.y) * 0.7, vein * 0.55); }
    float warm = exp(-(a.x - wide) * mix(34.0, 13.0, clamp(part + rim * 0.6 + hot, 0.0, 1.0))); crust += vec3(0.95, 0.13, 0.015) * warm * (0.18 + 0.42 * part + 0.3 * rim + hot * 0.6) * (0.4 + 0.8 * (1.0 - nt.b)); crust *= 1.0 + 0.35 * bevel * (nt.b - 0.3);
    vec3 col = mix(melt, crust, top); col = mix(col, fire(0.92 + 0.3 * swirl) * 1.1, smoothstep(0.13, 0.03, s + (swirl - 0.5) * 0.16) * 0.9);
    vec2 aw = awake(p); float day = max(clamp((uSea - 0.35) / 0.65, 0.0, 1.0), aw.x), asleep = 1.0 - day; col += vec3(1.0, 0.62, 0.22) * aw.y * aw.y * 0.45; col = mix(col, col * vec3(0.52, 0.36, 0.42) + vec3(0.022, 0.006, 0.034), asleep); /* asleep: embers under a violet crust */
    gl_FragColor = vec4(mix(mix(col, sleepy(col), 0.2 * asleep), uHaze, smoothstep(uFar.x, uFar.y, dd)), max(uPlain, uAlone)); }`;

export function lava(S, shore) {
  const L = LOOK[S.w],
    dir = new T.Vector3(...L.sun).normalize(),
    u = {
      ...U,
      uAlb: UG.uAlb,
      uNrm: UG.uNrm,
      uDuskSky: UDuskSky,
      uFar: num(new T.Vector2(...L.far)),
      uShore: num(shore.tex),
      uSeaBox: num(shore.box),
      uPlates: num(null),
      uHot: num(Array.from({ length: NHOT }, () => new T.Vector4(0, 0, 1, 0))),
      uLv: num(0),
      uSunE: num((L.power * dir.y) / Math.PI),
      uAlone: num(S.R.length === 1 ? 0 : 1),
    },
    o = new T.Mesh(seaDisc(), new T.ShaderMaterial({ uniforms: u, vertexShader: SHEET, fragmentShader: LAVA, side: T.DoubleSide }));
  o.position.y = S.W.sea.y;
  o.frustumCulled = false;
  S.hot = u.uHot.value; // life.js lets it burst here
  const P = plateTile();
  let trees = S.trees;
  S.tick = () => {
    if (S.trees !== trees) (trees = S.trees), shore.stamp();
    u.uLv.value = QUAL.level;
    u.uPlates.value = P.draw(U.uTime.value, [512, 384, 256, 256][QUAL.level]);
  };
  S.tick();
  return o;
}
