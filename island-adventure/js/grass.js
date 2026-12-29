// grass.js: thousands of little blades that sway in the wind, and lean away from the hero.
import * as T from '../vendor/three.module.min.js';
import { U, GLSL } from './look.js';
import { UG, R, VOID } from './terrain.js';
import { onPlanks } from './scenery.js';

// Blades that grow on the ground. n: clumps per step, h: height, w: width, tip/base: colours, edge: how much more at the edges, glow: light in the tips.
const GRASS = [
  { n: 12, h: 0.31, w: 0.04, base: '#4c8a38', tip: '#a0cf56', edge: 1.3, low: 0.5 },
  { n: 1.1, h: 0.42, w: 0.034, base: '#a99a55', tip: '#dfd48c', edge: 2.6, low: 0.35, few: 1 },
  { n: 9, h: 0.3, w: 0.04, base: '#245c50', tip: '#5cbf98', edge: 1.4, low: 0.5, glow: 0.22 },
  { n: 0.7, h: 0.34, w: 0.03, base: '#9db4c9', tip: '#f4faff', edge: 2.4, low: 0.4, few: 1 },
  { n: 0.8, h: 0.34, w: 0.034, base: '#3a2a2c', tip: '#d9703a', edge: 2.4, low: 0.4, few: 1, glow: 0.8 },
  { n: 1.6, h: 0.32, w: 0.03, base: '#5a5790', tip: '#8fe4ff', edge: 2.0, low: 0.4, few: 1, glow: 1.2 },
];

// ---------- grass: thousands of little blades that sway, and lean away from the hero ----------
const BLADES = 6;
function bladeGeo() {
  const p = [],
    ind = [];
  for (let b = 0; b < BLADES; b++) {
    const o = b * 5;
    p.push(-1, 0, b, 1, 0, b, -0.8, 0.5, b, 0.8, 0.5, b, 0, 1, b);
    ind.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  return { p: new T.Float32BufferAttribute(p, 3), ind };
}
let blade = null,
  grassM = null;
const UB = { uGrW: { value: 0.05 }, uGrBase: { value: new T.Color() }, uGrTip: { value: new T.Color() }, uGrGlow: { value: 0 }, uGrFew: { value: 0 }, uGrDry: { value: 0 } };
const GRASSV = `
  float id = position.z + iB.w * 17.0, r1 = fract(sin(id * 12.7 + iB.w) * 43758.5), r2 = fract(sin(id * 39.3 + 1.7) * 24634.6), r3 = fract(sin(id * 73.1 + 4.1) * 13758.3), hangs = step(1.0, iB.y);
  float ang = iB.x + mix(position.z * 2.399 + r3, (position.z - 2.5) * 0.3 + r3 * 0.4, hangs);
    vec2 dir = vec2(cos(ang), sin(ang)), root = iA.xz + dir * sqrt(r1) * mix(0.27 - 0.13 * uGrFew, 0.05, hangs) + vec2(-dir.y, dir.x) * (r2 - 0.5) * 0.3 * hangs;
    vMood = vec3(awake(root), cloudShade(root));
  float tuft = texture2D(uNoise, root * 0.085 + 0.21).g, own = fract(r1 * 13.0 + r2 * 7.0), dry = step(0.93, own) * (1.0 - hangs) * uGrDry, t = position.y, H = iA.w * mix(0.42 + 0.95 * r2 * r2 + 0.75 * smoothstep(0.42, 0.72, tuft) + 0.3 * dry, 0.45 + 0.6 * r2, hangs) * (mix(0.72, 1.0, vMood.x) + vMood.y * 0.45), gust = texture2D(uNoise, root * 0.024 - vec2(uTime * 0.035,
    uTime * 0.014)).r; vec2 wind = vec2(0.85, 0.4) * (gust - 0.38) * 1.5 + vec2(sin(uTime * 1.9 + id), cos(uTime * 1.5 + id * 1.3)) * 0.05;
  vec2 off = root - uHero.xz; float dd = length(off) + 0.001, push = (1.0 - smoothstep(0.2, 0.95, dd)) * step(abs(iA.y - uHero.y), 1.3);
    vec2 comb = (texture2D(uNoise, root * 0.031 + 0.6).rg - 0.45) * 1.7, bend = dir * (iB.y + 0.55 * r3 * r3) + comb * (1.0 - hangs) + wind * mix(0.75, 0.3, hangs) + off / dd * push * 1.5; H *= 1.0 - 0.5 * push;
  vec3 gp = vec3(root.x, iA.y, root.y) + vec3(bend.x, 0.0, bend.y) * H * t * t; gp.y += H * (t - mix(0.2, 0.42, hangs) * min(dot(bend, bend), 3.6) * t * t);
    gp.xz += vec2(-dir.y, dir.x) * position.x * uGrW * (0.5 + 0.55 * r3) * (1.0 - t * t * 0.3);
  vec3 objectNormal = normalize(vec3(dir.x * 0.35 + bend.x * 0.2 - dir.y * position.x * 0.55, 1.0, dir.y * 0.35 + bend.y * 0.2 + dir.x * position.x * 0.55)); // round across, so a blade is not a flat strip
    float mb = texture2D(uNoise, root * 0.0127 + 0.3).r, md = texture2D(uNoise, root * 0.047).r;
    vec3 gcol = mix(uGrBase, uGrTip, t * (0.55 + 0.5 * r2)) * (0.82 + 0.36 * mb) * (0.86 + 0.28 * iB.z); gcol = mix(gcol, gcol * uDry, smoothstep(0.48, 0.8, md) * 0.55);
    gcol *= mix(vec3(0.86, 0.97, 1.06), vec3(1.16, 1.03, 0.82), fract(r1 * 7.0 + r3)) * (1.0 + 0.13 * position.x); // no two blades the same green, one side lighter
    gcol = mix(gcol, mix(vec3(0.62, 0.52, 0.22), vec3(1.25, 1.08, 0.60), t) * dot(uGrTip, vec3(0.45, 0.9, 0.35)), dry * 0.75) * (1.0 - 0.24 * hangs); // a few dry blades. The fringe on the rim hangs in its own shade
    vCol = gcol * (0.36 + 0.64 * smoothstep(0.0, 0.62, t));
    vCol = mix(vCol, mix(uGrBase, uGrTip, 0.5) * (0.82 + 0.36 * mb) * 0.78, 0.6 * smoothstep(11.0, 30.0, distance(cameraPosition, gp))); // far away single blades melt together, so they do not sparkle when he walks
    vPool = pool(root); vCol *= feet(root); vTip = t * t * uGrGlow * step(0.45, r1 * uGrGlow + 0.4);`;
function grassMat() {
  if (grassM) return grassM;
  const m = (grassM = new T.MeshLambertMaterial({ side: T.DoubleSide }));
  m.userData.shared = true;
  m.defines = { GOLDK: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, UG, UB);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        () =>
          `#include <common>\nattribute vec4 iA, iB; uniform float uTime, uGrW, uGrGlow, uGrFew, uGrDry; uniform sampler2D uNoise; uniform vec3 uGrBase, uGrTip, uDry, uHero;
            varying vec3 vMood, vWP, vCol, vPool; varying float vTip; ${GLSL.awake} ${GLSL.shade} ${GLSL.pools} ${GLSL.feet}`,
      )
      .replace('#include <beginnormal_vertex>', () => GRASSV)
      .replace('#include <begin_vertex>', 'vec3 transformed = gp; vWP = gp;');
    s.fragmentShader = '#undef SHADOWMAP_TYPE_PCF_SOFT\n' + s.fragmentShader; // blades are so thin that one look at the shadow is enough
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        () =>
          `#include <common>\nuniform float uTime; uniform sampler2D uNoise; uniform vec3 uAmbUp, uAmbDn, uHero; varying vec3 vMood, vWP, vCol, vPool; varying float vTip; ${GLSL.duskVars}`,
      )
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vCol;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal; float faceDirection = 1.0;')
      .replace('#include <lights_fragment_maps>', 'irradiance += PI * (mix(uAmbDn, uAmbUp, 0.85) + vPool);')
      .replace('#include <aomap_fragment>', () =>
        GLSL.duskLight
          .replace('max(K, gold)', 'max(vMood.x, gold)')
          .replace('* SH', '* vMood.z')
          .replaceAll(/reflectedLight\.(in)?directSpecular \*= [sa];/g, ''),
      )
      .replace(
        '#include <opaque_fragment>',
        () =>
          `outgoingLight += vCol * vTip * (0.25 + 0.75 * vMood.x);\n` +
          GLSL.duskOut.replace('dull, outgoingLight, K', 'dull, outgoingLight, vMood.x').replace('EDGE', 'vMood.y * 0.7') +
          '\n#include <opaque_fragment>\ngl_FragColor.a = uPlain;',
      );
  };
  m.customProgramCacheKey = () => 'grass';
  return m;
}
const THIN = [1, 0.72, 0.45, 0.22]; // how much of the grass is drawn at each quality step
let level = 1;
export const grassLevel = (S, k) => {
  level = THIN[k];
};
// Far grass is thinner: the blades are in random order, so drawing the first part of the list thins it evenly.
const thin = (g) => (d) => {
  g.instanceCount = Math.ceil(g.userData.all * level * Math.max(0.08, Math.min(1, 1.35 - d / 19)));
};
export function plantGrass(S, w, r, o = {}) {
  const g = GRASS[w],
    L = S.look,
    by = new Map(),
    root = new T.Group();
  UB.uGrW.value = g.w;
  UB.uGrBase.value.set(g.base);
  UB.uGrTip.value.set(g.tip);
  UB.uGrGlow.value = g.glow || 0;
  UB.uGrFew.value = g.few || 0;
  UB.uGrDry.value = w < 2 ? 1 : 0;
  const add = (x, y, z, h, ang, lean, far) => {
    if (onPlanks(S, x, z)) return; // no grass through the boards of a bridge
    const k = far ? 'far' + Math.floor(z / 28) : Math.floor(z / 11);
    let a = by.get(k);
    if (!a) by.set(k, (a = []));
    a.push([x, y, z, h, ang, lean, r(), r()]);
  };
  for (let z = S.z0; z < S.z0 + S.DZ; z++)
    for (let x = S.x0; x < S.x0 + S.WX; x++) {
      const i = S.idx(x, z),
        y = S.H[i];
      if (y === VOID) continue;
      const far = S.RM[i] === 900,
        n = g.n * (far ? 0.22 : 1);
      let c = Math.floor(n) + (r() < n % 1 ? 1 : 0);
      if (g.few) c = r() < 0.5 ? c * 2 : 0;
      for (; c > 0; c--) {
        const X = x + r() - 0.5,
          Z = z + r() - 0.5,
          q = ((((Z - S.z0 + 0.5) * R) | 0) * L.gw + (((X - S.x0 + 0.5) * R) | 0)) * 4,
          path = L.mask[q] / 255,
          rim = L.mask[q + 1] / 255,
          play = L.mask[q + 3] / 255;
        if (path > 0.2 + r() * 0.2 || L.mask[q + 2] > 215) continue;
        if (g.few && r() < play * 0.75) continue;
        add(X, y, Z, g.h * (0.65 + 0.6 * r()) * (1 - g.low * play) * (1 + (g.edge - 1) * (1 - rim) * 0.4), r() * 6.283, 0.12, far);
      }
    }
  if (!g.few)
    for (const { l, y } of L.rims)
      for (let i = 0; i < l.length; i += 2) {
        const j = (i + 2) % l.length,
          k = (i + l.length - 2) % l.length,
          tx = l[j] - l[k],
          tz = l[j + 1] - l[k + 1];
        for (let q = 0; q < 2; q++)
          if (r() < 0.8)
            add(l[i] - tx * r() * 0.5, y + 0.005, l[i + 1] - tz * r() * 0.5, g.h * (0.55 + 0.5 * r()), Math.atan2(-tx, tz) + (S.look.turn || 0), 1.15 + r() * 0.35);
      }
  blade ||= bladeGeo();
  S.grass = [];
  for (const a of by.values()) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    const G = new T.InstancedBufferGeometry(),
      A = new Float32Array(a.length * 4),
      B = new Float32Array(a.length * 4),
      box = new T.Box3(),
      v = new T.Vector3();
    a.forEach((e, i) => {
      A.set([e[0], e[1], e[2], e[3]], i * 4);
      B.set([e[4], e[5], e[6], e[7]], i * 4);
      box.expandByPoint(v.set(e[0], e[1], e[2]));
    });
    G.setAttribute('position', blade.p);
    G.setIndex(blade.ind);
    G.setAttribute('iA', new T.InstancedBufferAttribute(A, 4));
    G.setAttribute('iB', new T.InstancedBufferAttribute(B, 4));
    box.expandByScalar(0.45);
    G.boundingSphere = box.getBoundingSphere(new T.Sphere());
    G.userData.all = a.length;
    G.instanceCount = a.length;
    const m = new T.Mesh(G, grassMat());
    m.receiveShadow = true;
    root.add(m);
    S.grass.push(G);
    S.seen.push({ mesh: m, b: box, thin: thin(G) });
  }
  return root;
}
