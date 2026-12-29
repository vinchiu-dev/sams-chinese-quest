// sky.js: the sky of each world and the sea of clouds under the floating islands.
// The clouds are real shapes: art/sky/bake_sky.py lets sunlight travel through them once, and the game only colours the result, by day and by night.
import * as T from '../vendor/three.module.min.js';
import { U, GLSL, UDuskSky } from './look.js';
import { picture } from './tex.js';

// ---------- colours ----------
// up: overhead, mid: the blue you see most, low: at the horizon. lit, shade, deep: the clouds in the sun, in the shade, and what shines through the gaps.
// heaps: how many big clouds stand on the horizon. stars, moon, north: how strong. Each world has a day (awake) and a night (asleep).
const SKY = [
  {
    day: { up: '#0b4cb8', mid: '#2489ea', low: '#b9e4fa', air: '#8cc4ee', lit: '#fff8ee', shade: '#8fbbe8', deep: '#3a8cc4', glow: 1.12 },
    night: { up: '#06164e', mid: '#1a55ac', low: '#6cc4e6', air: '#3f86bc', lit: '#b4d8ff', shade: '#3468b0', deep: '#0c3c78', glow: 0.68, stars: 0.9, moon: 1 },
  },
  {
    day: { up: '#0753b8', mid: '#1e94e6', low: '#b4e8f8', air: '#8fd0ea', lit: '#fffaf0', shade: '#a3cbea', deep: '#3f93c6', glow: 1.18 },
    night: { up: '#140f52', mid: '#4a3cba', low: '#f0a2d2', air: '#8576cc', lit: '#f0c4e4', shade: '#5a4aae', deep: '#2a2a70', glow: 0.66, stars: 0.9, moon: 1 },
  },
  {
    day: { up: '#050827', mid: '#152a74', low: '#3f8fb8', air: '#234c8c', lit: '#8fb8ee', shade: '#2f4590', deep: '#0c1648', glow: 0.7, stars: 1, moon: 1, north: 0.35 },
    night: { up: '#04051c', mid: '#141a52', low: '#3a5f96', air: '#1f2f66', lit: '#7f98d6', shade: '#28336f', deep: '#0b1038', glow: 0.5, stars: 1, moon: 1 },
  },
  {
    day: { up: '#2458c8', mid: '#6ba4f0', low: '#ffd3e0', air: '#b4c6f4', lit: '#ffeaea', shade: '#8ba4ec', deep: '#5478cc', glow: 1.02, north: 0.5 },
    night: { up: '#0a1040', mid: '#2a3f92', low: '#8ea6dc', air: '#5f78bc', lit: '#cfdcfb', shade: '#4a5ba8', deep: '#1f2f74', glow: 0.62, stars: 1, moon: 1, north: 1 },
  },
  {
    day: { up: '#120f3c', mid: '#6c2b5e', low: '#ff9c5c', air: '#8a4160', lit: '#a4586a', shade: '#3a2448', deep: '#241026', glow: 0.86, stars: 0.35 },
    night: { up: '#0a0a2c', mid: '#331c50', low: '#b8483c', air: '#4e2a50', lit: '#5c3658', shade: '#251a3a', deep: '#180c1e', glow: 0.62, stars: 0.8 },
  },
  { day: { up: '#04030f', mid: '#0c0a2c', low: '#241c56', air: '#241c56', lit: '#8f86e0', shade: '#2f2a6c', deep: '#0c0a2c', glow: 0.7 }, night: { up: '#04030f', mid: '#0a0826', low: '#1c1646', air: '#1c1646', lit: '#6f68b8', shade: '#262258', deep: '#0a0826', glow: 0.5 } },
];
const KEYS = ['up', 'mid', 'low', 'air', 'lit', 'shade', 'deep'];
const C = new T.Color();
const read = (o) => ({ ...Object.fromEntries(KEYS.map((k) => [k, C.set(o[k]).toArray()])), glow: o.glow, stars: o.stars || 0, moon: o.moon || 0, north: o.north || 0 });
const P = SKY.map((s) => ({ day: read(s.day), night: read(s.night) }));

// what the sky shaders share. uFar: where the bend begins, and how strong it is
export const US = {
  uUp: { value: new T.Vector3() },
  uLit: { value: new T.Vector3() },
  uShade: { value: new T.Vector3() },
  uDeep: { value: new T.Vector3() },
  uBits: { value: new T.Vector4() }, // stars, moon, northern lights, day
  uSunWay: { value: new T.Vector2(1, 0) },
};
// time of day: k 0 asleep .. 1 awake. Gives the colour of the horizon back, for the haze.
const low = new T.Color();
export const airNow = new T.Color(); // what far things fade into: bluer than the horizon, as in real air
export function skyTime(w, k) {
  const { day: a, night: b } = P[w],
    mix = (n, out, s = 1) => out.set(...[0, 1, 2].map((i) => (b[n][i] + (a[n][i] - b[n][i]) * k) * s)),
    g = b.glow + (a.glow - b.glow) * k;
  mix('up', U.uSkyTop.value, g);
  mix('mid', U.uSkyMid.value, g);
  mix('lit', US.uLit.value, g);
  mix('shade', US.uShade.value, g);
  mix('deep', US.uDeep.value, g);
  US.uBits.value.set(b.stars + (a.stars - b.stars) * k, b.moon + (a.moon - b.moon) * k, b.north + (a.north - b.north) * k, k);
  airNow.setRGB(...[0, 1, 2].map((i) => (b.air[i] + (a.air[i] - b.air[i]) * k) * g));
  return low.setRGB(...[0, 1, 2].map((i) => (b.low[i] + (a.low[i] - b.low[i]) * k) * g));
}

// ---------- the dome ----------
const DOTS = `
  float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  vec3 starry(vec3 n, float cell, float thin){ vec3 q = floor(n * cell); float r = hash(q); if (r < thin) return vec3(0.0); vec3 f = fract(n * cell) - 0.5;
    float b = smoothstep(0.36, 0.0, length(f)) * (0.7 + 0.3 * sin(uTime * 1.6 + r * 900.0)); return b * mix(vec3(1.0, 0.82, 0.7), vec3(0.72, 0.84, 1.0), fract(r * 77.0)); }`;
const DEEP = `// a giant sleepy planet under the station, thin air glowing at its rim, coloured gas far behind
    vec3 deep(vec3 n){ vec3 k = vec3(0.012, 0.01, 0.045); vec2 p = vec2(atan(n.x, -n.z), n.y * 1.4);
      float a = texture2D(uNoise, p * 0.21 + 0.13).r, b = texture2D(uNoise, p * 0.43 + a * 0.25).g, c = texture2D(uNoise, p * 0.17 - b * 0.12 + 0.5).r;
      k += vec3(0.62, 0.12, 0.62) * pow(smoothstep(0.42, 0.95, a * 0.6 + b * 0.5), 1.6) * 0.55 + vec3(0.06, 0.34, 0.72) * pow(smoothstep(0.42, 0.95, c * 0.7 + b * 0.4), 1.7) * 0.6;
      k += starry(n, 95.0, 0.9925) * 1.5 + starry(n, 190.0, 0.994) * 0.7;
      vec3 C = vec3(-22.0, -92.0, -96.0); float R = 74.0, h = dot(n, C), q = dot(C, C) - h * h, rr = R * R; float rim = sqrt(max(q, 0.0)) - R;
        k += vec3(0.35, 0.55, 1.5) * exp(-max(rim, 0.0) * 0.32) * step(0.0, rim) * 0.9;
      if (q < rr) { vec3 s = (n * (h - sqrt(max(0.0, rr - q))) - C) / R; vec3 to = normalize(-C), ax = normalize(cross(vec3(0.0, 0.0, -1.0), to)), ay = cross(to, ax); vec2 g = vec2(dot(s, ax), dot(s, ay)) / (1.0 + max(0.0, dot(s, to))) * 1.9 + vec2(0.2, uTime * 0.0035);
        // coasts and mountains from the fine cloud picture, so they stay sharp; the clouds are the same heaps that lie under the islands
        float w = texture2D(uNoise, g * 0.42).r, e = texture2D(uNoise, g * 0.95 + w * 0.22).g; float lod = 0.6 + 2.6 * pow(max(0.0, 1.0 - abs(dot(s, n))), 2.0); vec3 fine = textureLod(uFloor, g * 1.7, lod).rgb, puffs = textureLod(uFloor, g * 0.62 + vec2(w, e) * 0.05 - uTime * 0.0006, lod).rgb;
        float coast = smoothstep(0.5, 0.53, w + (fine.r - 0.5) * 0.14), f = smoothstep(0.52, 0.7, puffs.r * 0.55 + texture2D(uNoise, g * vec2(0.5, 0.9) + 0.4).r * 0.5);
        vec3 land = mix(vec3(0.02, 0.08, 0.3), mix(vec3(0.3, 0.1, 0.42), vec3(0.12, 0.3, 0.42), smoothstep(0.4, 0.6, e + (fine.r - 0.5) * 0.3)) * (0.5 + 0.8 * fine.b), coast);
        land = mix(land * (1.0 - 0.35 * f), vec3(0.72, 0.68, 0.95) * (0.35 + 0.8 * puffs.b), f * 0.9);
        float l = clamp(dot(s, normalize(vec3(0.62, 0.5, 0.3))), 0.0, 1.0); float edge = pow(max(0.0, 1.0 - abs(dot(s, n))), 3.0);
          k = land * (0.1 + 1.0 * l) + vec3(0.25, 0.45, 1.3) * edge * (0.25 + l); }
      return k; }`;
// a big friendly moon: grey seas, a few craters, a soft halo in the mist
const MOON = `float pit(vec2 s, vec2 c, float r){ float d = length(s - c) / r; vec2 n = (s - c) / r; float inn = 1.0 - smoothstep(0.75, 1.0, d), rim = smoothstep(0.75, 1.0, d) * (1.0 - smoothstep(1.0, 1.35, d)); return dot(n, vec2(0.6, -0.8)) * inn * 0.11 - inn * 0.07 + rim * 0.08; }
  const vec3 MOON = vec3(-0.035, -0.098, -0.99);
  vec3 moon(vec3 n, vec3 k){ vec3 m = normalize(MOON), x = normalize(cross(m, vec3(0.0, 1.0, 0.0))), y = cross(x, m); vec2 q = vec2(dot(n, x), dot(n, y)) / 0.036; float r = length(q), up = step(0.0, dot(n, m));
    float halo = exp(-max(r - 1.0, 0.0) * 0.55) * 0.32 + exp(-max(r - 1.0, 0.0) * 0.12) * 0.16; k += vec3(0.62, 0.78, 1.0) * halo * uBits.y * up;
    if (r < 1.02 && up > 0.0) { float z = sqrt(max(0.0, 1.0 - r * r)); vec2 s = q / (0.6 + 0.4 * z); float sea = smoothstep(0.44, 0.58, texture2D(uNoise, s * 0.1 + 0.21).r + (texture2D(uNoise, s * 0.35).g - 0.5) * 0.12), pits = 0.0;
      pits += pit(s, vec2(-0.34, 0.42), 0.17) + pit(s, vec2(0.42, 0.2), 0.12) + pit(s, vec2(0.1, -0.5), 0.2) + pit(s, vec2(-0.55, -0.2), 0.11) + pit(s, vec2(0.62, -0.34), 0.09) + pit(s, vec2(0.02, 0.1), 0.07) + pit(s, vec2(0.2, 0.68), 0.1);
      float l = 0.86 + 0.16 * z - 0.2 * sea + pits; k = mix(k, vec3(1.0, 0.97, 0.88) * l * 1.15, uBits.y * smoothstep(1.02, 0.97, r)); }
    return k; }`;
// northern lights: two long curtains that hang in folds. A sharp lower hem, thin rays standing on it, green below and violet above
const NORTH = `float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(fract(sin(i * 127.1) * 43758.5), fract(sin((i + 1.0) * 127.1) * 43758.5), f); }
  vec3 north(vec3 n){ float az = atan(n.x, -n.z), e = asin(clamp(n.y, -1.0, 1.0)) + uDip, t = uTime; vec3 k = vec3(0.0);
    for (int i = 0; i < 2; i++) { float f = float(i), s = az + f * 2.3, hem = 0.075 + 0.06 * f + 0.026 * sin(s * 2.1 + t * 0.05) + 0.014 * sin(s * 5.3 - t * 0.09 + f) + 0.007 * sin(s * 13.0 + t * 0.2), h = e - hem;
      float fold = az + 0.03 * sin(s * 9.0 + t * 0.11), ray = 0.3 + 0.45 * n1(fold * 34.0 + f * 17.0 + t * 0.25) + 0.4 * n1(fold * 95.0 - t * 0.4), tall = 0.035 + 0.075 * n1(fold * 11.0 + f * 31.0 - t * 0.12);
      float where = smoothstep(-0.55, 0.7, sin(s * 1.6 + 0.7 + t * 0.03)); vec3 c = mix(vec3(0.10, 1.0, 0.62), vec3(0.16, 0.62, 0.95), smoothstep(0.0, 0.06, h)); c = mix(c, vec3(0.62, 0.26, 1.0), smoothstep(0.04, 0.15, h));
      k += c * smoothstep(-0.012, 0.014, h) * exp(-max(h, 0.0) / tall) * ray * where * (0.95 - 0.35 * f); }
    return k; }`;
export function makeSky(L) {
  const m = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    defines: L.space ? { DEEP: 1 } : {},
    uniforms: { ...U, ...US, uDuskSky: UDuskSky, ...(L.space ? { uFloor: { value: floorPicture() } } : {}) },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 q = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = q.xyww; }',
    fragmentShader: `varying vec3 d; uniform float uTime, uPlain; uniform sampler2D uNoise; uniform vec3 uSunDir, uSunCol; uniform vec4 uBits; ${GLSL.sky} ${GLSL.sleepySky} ${DOTS} ${MOON} ${NORTH}
    #ifdef DEEP
    uniform sampler2D uFloor;
    ${DEEP}
    #endif
    void main(){ vec3 n = normalize(d);
    #ifdef DEEP
      vec3 k = sleepy(deep(n));
    #else
      vec3 k = skyCol(n); float e = n.y + uDip;
      if (uBits.x > 0.01 && e > 0.02) k += (starry(n, 120.0, 0.9935) + starry(n, 230.0, 0.996) * 0.6) * uBits.x * smoothstep(0.03, 0.16, e);
      if (uBits.z > 0.01) k += north(n) * uBits.z * 0.85;
      if (uBits.y > 0.01) k = moon(n, k);
      k += uSunCol * pow(max(dot(n, uSunDir), 0.0), 400.0) * 1.5 * uBits.w;
    #endif
    gl_FragColor = vec4(k, uPlain); }`,
  });
  const s = new T.Mesh(new T.SphereGeometry(60, 32, 20), m);
  s.renderOrder = -10;
  s.frustumCulled = false;
  return s;
}

// ---------- the sea of clouds ----------
// Four square rings around the camera, each twice as coarse as the one inside it. Heights come from the picture, so the heaps are real shapes with real edges.
const N = 80;
let ringsG = null;
function rings() {
  if (ringsG) return ringsG;
  const pos = [],
    idx = [],
    lite = []; // every second point only, for the lighter quality steps
  for (let r = 0; r < 4; r++) {
    const s = 0.8 * 2 ** r,
      base = pos.length / 3,
      hole = N / 4 - 1;
    for (let j = -N / 2; j <= N / 2; j++) for (let i = -N / 2; i <= N / 2; i++) pos.push(i, j, s);
    for (let j = -N / 2; j < N / 2; j++)
      for (let i = -N / 2; i < N / 2; i++) {
        if (r && i >= -hole && i < hole && j >= -hole && j < hole) continue;
        const a = base + (j + N / 2) * (N + 1) + i + N / 2,
          b = a + 1,
          c = a + N + 1;
        idx.push(a, c, b, b, c, c + 1);
      }
    for (let j = -N / 2; j < N / 2; j += 2)
      for (let i = -N / 2; i < N / 2; i += 2) {
        if (r && i >= -hole && i + 2 <= hole && j >= -hole && j + 2 <= hole) continue;
        const a = base + (j + N / 2) * (N + 1) + i + N / 2,
          c = a + 2 * (N + 1);
        lite.push(a, c, a + 2, a + 2, c, c + 2);
      }
  }
  const g = (ringsG = new T.BufferGeometry());
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.boundingSphere = new T.Sphere(new T.Vector3(), 1e6);
  g.userData = { keep: true, full: g.index, lite: new T.BufferGeometry().setIndex(lite).index };
  return g;
}
export const BEND = 'float dBend = max(0.0, distance(p.xz, cameraPosition.xz) - uBend.x); p.y -= uBend.y * dBend * dBend;';
const FLOOR = {
  vert: `uniform sampler2D uFloor; uniform float uTime, uBase; uniform vec2 uSunWay, uBend; varying vec2 vA, vB; varying float vD, vH;
    vec2 turn(vec2 p){ return vec2(dot(p, uSunWay), dot(p, vec2(-uSunWay.y, uSunWay.x))); }
    void main(){ float s = position.z, big = 2.0 * s; vec2 mid = cameraPosition.xz + vec2(0.0, -25.0), c = floor(mid / big) * big, ij = position.xy, q = c + ij * s;
      float edge = max(abs(ij.x), abs(ij.y)) / ${(N / 2).toFixed(1)}, a = smoothstep(0.72, 0.94, edge); q -= fract(ij * 0.5) * 2.0 * s * a; // the rim of a ring melts into the next one
      vec2 t = turn(q); vA = (t + uTime * vec2(0.22, 0.1)) / 72.0; vB = (vec2(t.y, -t.x) * 1.7 + uTime * vec2(-0.2, 0.26)) / 72.0; float lod = log2(s * 9.0) + a;
      float h = textureLod(uFloor, vA, lod).r * 9.6 + (textureLod(uFloor, vB, lod + 0.77).r - 0.45) * 3.4; vH = h; vec3 p = vec3(q.x, uBase + h, q.y);
      p.y -= 1.6 * step(1.0, s) * smoothstep(0.52, 0.46, edge); ${BEND} vec4 v = viewMatrix * vec4(p, 1.0); vD = length(v.xyz); gl_Position = projectionMatrix * v; }`,
  frag: `uniform sampler2D uFloor; uniform vec3 uLit, uShade, uDeep, uHaze; uniform float uPlain, uMilk; varying vec2 vA, vB; varying float vD, vH;
    void main(){ float low = smoothstep(5.2, 2.2, vH); vec3 a = texture2D(uFloor, vA, low * 3.6).rgb, b = texture2D(uFloor, vB, low * 3.6).rgb; // in the hollows there is only soft mist
      float sun = a.b * mix(1.0, b.b * 1.35, 0.45), sky = a.g * mix(1.0, b.g * 1.12, 0.6), h = a.r * 0.74 + b.r * 0.26;
      sky = mix(sky, max(sky, 0.42), low); vec3 c = mix(uShade * (0.46 + 0.69 * sky), uLit * 0.86, pow(smoothstep(0.16, 1.0, sun), 1.7) * (0.25 + 0.75 * sky * sky)); float gap = smoothstep(0.4, 0.12, h + sky * 0.12); c = mix(c, uDeep, gap * 0.8);
      float far = 1.0 - exp(-pow(max(vD - 26.0, 0.0) / uMilk, 1.35)); gl_FragColor = vec4(mix(c, uHaze, far), uPlain); }`,
};
function floorPicture() {
  const t = picture('assets/sky/cloud_floor.webp', { tone: '#b0d8c8', aniso: 4 });
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  return t;
}
function cloudFloor(w) {
  const m = new T.ShaderMaterial({ uniforms: { ...U, ...US, uFloor: { value: floorPicture() }, uBase: { value: -18.5 }, uMilk: { value: 135 } }, vertexShader: FLOOR.vert, fragmentShader: FLOOR.frag }),
    o = new T.Mesh(rings(), m);
  o.frustumCulled = false;
  o.renderOrder = 5; // after the islands: what they hide is not drawn
  return o;
}

// ---------- big clouds on the horizon ----------
// [turn left or right, how high above the horizon, width in degrees, which cloud 0..5, wind]
const HEAPS = [
  [-0.78, -0.012, 17, 4, 1],
  [-0.5, -0.008, 11, 5, 1.3],
  [-0.3, -0.014, 14, 0, 0.8],
  [0.13, -0.012, 9, 3, 1.1],
  [0.34, -0.014, 15, 1, 0.7],
  [0.56, -0.008, 10, 2, 1.2],
  [0.86, -0.012, 16, 4, 1],
  [-0.14, 0.07, 6, 2, 2.2],
  [-0.46, 0.13, 8, 5, 1.9],
  [0.3, 0.15, 7, 2, 2.1],
];
function heaps(w) {
  const g = new T.InstancedBufferGeometry(),
    n = HEAPS.length;
  g.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iA', new T.InstancedBufferAttribute(new Float32Array(HEAPS.flatMap(([a, h, s, c]) => [a, h, (s * Math.PI) / 180, c])), 4));
  g.setAttribute('iV', new T.InstancedBufferAttribute(new Float32Array(HEAPS.map((q) => q[4])), 1));
  g.instanceCount = n;
  const t = picture('assets/sky/cloud_heaps.webp', { tone: '#808000', wrapS: T.ClampToEdgeWrapping, wrapT: T.ClampToEdgeWrapping }),
    m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...U, ...US, uHeap: { value: t }, uFire: { value: w === 4 ? 1 : 0 } },
      vertexShader: `attribute vec4 iA; attribute float iV; uniform float uTime, uDip; uniform vec2 uSunWay; varying vec2 q, r; varying float vIn; void main(){ float az = mod(iA.x + uTime * 0.0011 * iV + 1.15, 2.3) - 1.15, R = 178.0;
        vec3 out1 = vec3(sin(az), 0.0, -cos(az)), side = vec3(cos(az), 0.0, sin(az)); float wide = iA.z * R; r = position.xy + vec2(0.5, 0.0); q = r; if (uSunWay.x > 0.0) q.x = 1.0 - q.x;
        q = (q * 0.985 + 0.0075 + vec2(mod(iA.w, 3.0), 1.0 - floor(iA.w / 3.0))) / vec2(3.0, 2.0); vec3 p = cameraPosition + out1 * R + side * position.x * wide; p.y += R * (iA.y - uDip) + (position.y - 0.1) * wide * 0.6667;
        // a cloud of which only a slice would hang in from the top of the picture stays away
        mat4 PV = projectionMatrix * viewMatrix; vec3 mid = cameraPosition + out1 * R; mid.y += R * (iA.y - uDip); vec4 lo = PV * vec4(mid + vec3(0.0, 0.12 * wide, 0.0), 1.0), hi = PV * vec4(mid + vec3(0.0, 0.5 * wide, 0.0), 1.0);
        float a0 = lo.y / lo.w, a1 = hi.y / hi.w; vIn = smoothstep(0.42, 0.52, (1.0 - a0) / max(a1 - a0, 0.01));
        gl_Position = PV * vec4(p, 1.0); if (vIn < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `varying vec2 q, r; varying float vIn; uniform sampler2D uHeap, uNoise; uniform float uFire; uniform vec3 uLit, uShade, uHaze, uSkyMid; uniform vec4 uBits; void main(){ vec3 t = texture2D(uHeap, q).rgb; float wisp = texture2D(uNoise, vec2(r.x * 0.5 + floor(q.x * 3.0) * 0.31, r.y * 0.22)).r; float rag = texture2D(uNoise, vec2(r.x * 1.3 + floor(q.x * 3.0) * 0.17, r.y * 0.6 + 0.4)).g; // the foot melts away in rags and wisps
        float a = smoothstep(0.03, 0.85, t.b) * smoothstep(0.02, 0.62, r.y + (wisp - 0.5) * 0.55 + (rag - 0.5) * 0.35) * vIn; if (a < 0.004) discard;
        vec3 c = mix(uShade * (0.55 + 0.6 * t.g), uLit * 1.04, smoothstep(0.08, 0.8, t.r)); c = mix(c, uSkyMid, 0.42 * (1.0 - uBits.w)); c += uFire * vec3(1.15, 0.3, 0.05) * smoothstep(0.62, 0.12, r.y) * (0.25 + 0.75 * t.g) * (0.5 + 0.5 * uBits.w); /* smoke, lit from below by the lava */ gl_FragColor = vec4(mix(c, uHaze, 0.08 + 0.42 * smoothstep(0.4, 0.05, r.y)), a); }`,
    }),
    o = new T.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = -6;
  return o;
}
export const skyLevel = (S, k) => S.floor?.geometry.setIndex(S.floor.geometry.userData[k > 1 ? 'lite' : 'full']);
// everything outside the islands that belongs to the sky
export function skyScape(S, w) {
  const g = new T.Group(),
    d = U.uSunDir.value,
    l = Math.hypot(d.x, d.z) || 1;
  US.uSunWay.value.set(d.x / l, d.z / l);
  if (w === 5) return g;
  if (!S.W.sea) g.add((S.floor = cloudFloor(w)));
  g.add(heaps(w));
  return g;
}
