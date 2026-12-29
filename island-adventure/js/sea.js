// sea.js: what lies around and below the islands. The sea (water.js), the lava (lava.js), clouds, beams of light, and pools of light on the ground.
import * as T from '../vendor/three.module.min.js';
import { U, GLSL, LOOK, noPools } from './look.js';
import { throwaway } from './terrain.js';
import { shoreMap } from './shore.js';
import { water, CURVE } from './water.js';
import { lava } from './lava.js';

// ---------- pools of light ----------
// list: [x, z, colour, reach, strength]. Painted once per island, so a hundred glowing mushrooms cost nothing.
export function lightPools(S, list) {
  if (!list.length) return noPools();
  const K = 2,
    w = S.WX * K,
    h = S.DZ * K,
    f = new Float32Array(w * h * 3),
    c = new T.Color(),
    px = new Uint8Array(w * h * 4);
  for (const [x, z, col, reach, k] of list) {
    c.set(col);
    const cx = (x - S.x0 + 0.5) * K,
      cz = (z - S.z0 + 0.5) * K,
      r = reach * K;
    for (let j = Math.max(0, Math.floor(cz - r)); j < Math.min(h, cz + r); j++)
      for (let i = Math.max(0, Math.floor(cx - r)); i < Math.min(w, cx + r); i++) {
        const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / r;
        if (d >= 1) continue;
        const a = k * (1 - d) * (1 - d),
          q = (j * w + i) * 3;
        f[q] += c.r * a;
        f[q + 1] += c.g * a;
        f[q + 2] += c.b * a;
      }
  }
  for (let i = 0; i < w * h; i++) {
    const top = Math.max(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]);
    if (top > 0.95) for (let q = 0; q < 3; q++) f[i * 3 + q] *= (0.95 + (top - 0.95) * 0.12) / top; // a whole bed of glowing flowers is not brighter than a lamp
    for (let q = 0; q < 3; q++) px[i * 4 + q] = Math.min(255, Math.sqrt(f[i * 3 + q] / 5) * 255);
    px[i * 4 + 3] = 255;
  }
  const t = new T.DataTexture(px, w, h);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  throwaway(t);
  U.uGlowT.value = t;
  U.uGlowBox.value.set(S.x0 - 0.5, S.z0 - 0.5, 1 / S.WX, 1 / S.DZ);
}

// ---------- the sea or the lava. The clouds under the other islands are in sky.js ----------
export function under(S, w, r) {
  const g = new T.Group(),
    sea = S.W.sea;
  g.name = 'under';
  U.uCurve.value = sea ? CURVE : 0;
  if (sea) {
    const map = shoreMap(S);
    throwaway(map.tex);
    g.add(sea.lava ? lava(S, map) : water(S, map));
    S.seaY = sea.y;
  }
  if (LOOK[w].shafts) {
    const s = shafts(S, w, r);
    if (s) g.add(s);
  }
  return g;
}
const quad = () => {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
// slanted beams of light between the trees
function shafts(S, w, r) {
  const A = [],
    L = LOOK[w];
  for (const q of S.R) for (let i = 0; i < 4; i++) A.push(q.cx + (r() - 0.5) * q.rx * 1.7, q.y, q.cz - q.rz * (0.25 + r() * 0.7), 0.6 + r() * 0.9);
  if (!A.length) return null;
  const g = quad();
  g.setAttribute('iA', new T.InstancedBufferAttribute(new Float32Array(A), 4));
  g.boundingSphere = new T.Sphere(new T.Vector3(), 1e5);
  const c = new T.Color(L.shaftCol);
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    side: T.DoubleSide,
    uniforms: { ...U, uC: { value: new T.Vector3(c.r, c.g, c.b).multiplyScalar(L.shafts) } },
    vertexShader: `attribute vec4 iA; uniform float uTime; uniform vec3 uSunDir, uHero; varying vec2 q; varying float k, id; ${GLSL.awake} void main(){ id = iA.x * 0.37 + iA.z * 0.21;
      float y = position.y * 0.5 + 0.5; vec3 c = iA.xyz + uSunDir * y * 11.0, side = normalize(cross(uSunDir, cameraPosition - c));
      c += side * position.x * iA.w * (1.2 + 1.5 * y); q = vec2(position.x, y);
      k = (0.55 + 0.45 * sin(uTime * 0.35 + iA.x * 2.0)) * awake(iA.xz).x * smoothstep(1.0, 4.0, distance(iA.xz, uHero.xz)); gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.0); }`,
    fragmentShader: `varying vec2 q; varying float k, id; uniform vec3 uC; uniform sampler2D uNoise; uniform float uTime; void main(){ float a = 0.5 + 0.5 * cos(3.14159 * q.x); // no edge anywhere
      a *= a * smoothstep(0.0, 0.2, q.y) * (1.0 - smoothstep(0.2, 0.95, q.y)); a *= 0.45 + 0.95 * texture2D(uNoise, vec2(q.x * 0.16 + id + uTime * 0.004, 0.3 + q.y * 0.015)).g; gl_FragColor = vec4(uC * a * k, 0.0); }`,
  });
  const p = new T.Mesh(g, m);
  p.renderOrder = 3;
  p.userData.shaft = true;
  S.shafts = p;
  return p;
}
