// props.js: the things he plays with. The game describes them as simple boxes; this file knows those shapes
// and puts a real model in their place. When the models are not here yet, the boxes are drawn as they always were.
import * as T from '../vendor/three.module.min.js';
import { U } from './look.js';
import { plug, SURF, dress, mat } from './gfx.js';
import { merge, wear, has, load } from './scenery.js';
import { homeBlock, bounceCap, wallBlock, plank, vaultFrame, vaultDoor, slime, spikes, gloss, snowball } from './toybox.js';

const is = (b, w, h, d) => b && Math.abs(b[0] - w) < 0.011 && Math.abs(b[1] - h) < 0.011 && (d == null || Math.abs(b[2] - d) < 0.011);
const at = (k, x, y, z, more = {}) => ({ k, x, y, z, s: 1, r: 0, ...more });

// Each rule looks at the list of boxes [w, h, d, x, y, z, colour] and gives the pieces to use, or nothing.
const RULES = [
  function crate(b) {
    return is(b[0], 0.92, 0.92, 0.92) ? [at(b[0][6] === '#ffc628' ? 'goldcrate' : 'crate', 0, 0, 0)] : null;
  },
  function plankBridge(b) {
    if (!is(b[0], 2.5, 0.16, 0.44)) return null;
    const out = [],
      zs = [];
    b.forEach((q, i) => {
      if (is(q, 2.5, 0.16, 0.44)) out.push(at('plank', Math.sin(i * 7.3) * 0.05, Math.sin(i * 3.1) * 0.012, q[5], { r: (i % 2) * Math.PI + Math.sin(i * 5.7) * 0.025 }));
      else if (is(q, 0.16, 0.9, 0.16)) {
        out.push(at('ropepost', q[3], -0.08, q[5], { r: i }));
        zs.push(q[5]);
      }
    });
    const lo = Math.min(...zs),
      hi = Math.max(...zs),
      n = Math.max(1, Math.round((hi - lo) / 2.4)),
      L = (hi - lo) / n;
    for (const x of [-1.25, 1.25])
      for (let i = 0; i < n; i++) {
        if (i) out.push(at('ropepost', x, -0.08, lo + L * i, { r: i * 2 }));
        out.push(at('rope', x, 0.74, lo + L * (i + 0.5), { sz: L, sy: 1.6 }));
      }
    return out;
  },
  function bridgeCorners(b) {
    return is(b[0], 0.3, 1.5, 0.3) && b.length === 8 ? b.filter((q) => is(q, 0.3, 1.5, 0.3)).map((q) => at('bridgepost', q[3], -0.06, q[5])) : null;
  },
  function gate(b) {
    return is(b[0], 0.74, 1.3, 0.6) || is(b[0], 0.74, 1.6, 0.6)
      ? b.filter((q) => Math.abs(q[0] - 0.74) < 0.01).map((q, i) => at(q[1] > 1.45 ? 'gatepost2' : 'gatepost1', q[3], 0, 0, { r: Math.sin(i * 9) * 0.06 }))
      : null;
  },
  function goal(b) {
    return is(b[0], 0.18, 1.7, 0.18) ? [at('goal', 0, 0, 0)] : is(b[0], 0.22, 2.2, 0.22) ? [at('goal', 0, 0, 0, { s: 1.42 })] : null;
  },
  function spring(b) {
    return is(b[0], 1.7, 0.24, 1.7) && b[0][6] === '#5b667d' ? [at('spring', 0, 0, 0)] : null;
  },
  function bouncePad(b) {
    return b.length === 3 && b[0][6] === '#4a5468' && b[1][6] === '#ff5f9e' ? [at('spring', 0, -0.5, 0, { sx: b[0][0] / 1.7, sy: 0.54, sz: b[0][2] / 1.7 })] : null;
  },
  function cannon(b) {
    return is(b[0], 1.5, 0.5, 2.1) && b[0][6] === '#8a5a35' ? [at('cannon', 0, 0, 0)] : null;
  },
  function flag(b) {
    return is(b[0], 0.14, 1.8, 0.14) ? [at('flag', 0, 0, 0)] : null;
  },
  function nest(b) {
    return b.length === 12 && is(b[0], 0.7, 0.24, 0.26) ? [at('nest', 0, 0, 0)] : null;
  },
];

const kept = new Map(); // single pieces are shared, so a hundred crates are one shape
function build(list, world, cast) {
  const one = list.length === 1 ? JSON.stringify(list) : null;
  let parts = one && kept.get(one);
  if (!parts) {
    parts = merge(list);
    if (!parts.length) return null;
    if (one) {
      for (const p of parts) p.geo.userData.keep = true;
      kept.set(one, parts);
    }
  }
  const mesh = parts.map(({ mat, geo }) => {
      const m = new T.Mesh(geo, wear(mat, { world, gold: list[0].k.startsWith('gold') }));
      m.castShadow = cast;
      m.receiveShadow = true;
      return m;
    }),
    top = mesh[0];
  for (const m of mesh.slice(1)) top.add(m);
  return top;
}

// ---------- stepping stones: little floating islands with a real shape ----------
const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
function islet(b) {
  if (b.length !== 3 || Math.abs(b[0][1] - 0.28) > 0.001 || Math.abs(b[1][1] - 0.4) > 0.001) return null;
  const [w, , d, , , , top] = b[0],
    rock = b[1][6],
    N = 28,
    seed = w * 3.7 + d * 9.1,
    c1 = new T.Color(top),
    c2 = new T.Color(rock),
    k1 = SURF.get(top) || 0,
    k2 = SURF.get(rock) || 2;
  // rows from the middle of the top, over the rounded edge, down to the tip: [size, height, rock 0..1, lumps]
  const rows = [
    [0, 0, 0, 0],
    [0.8, 0, 0, 0],
    [0.83, 0, 0, 0],
    [0.955, 0, 0, 0],
    [0.99, -0.03, 0, 0],
    [1.0, -0.09, 0, 0.01],
    [0.985, -0.17, 0, 0.03],
    [0.93, -0.24, 1, 0.06],
    [0.88, -0.42, 1, 0.1],
    [0.72, -0.66, 1, 0.13],
    [0.45, -0.9, 1, 0.14],
    [0.16, -1.1, 1, 0.08],
    [0, -1.16, 1, 0],
  ];
  const P = rows.map(([s, y, , lump], j) =>
    Array.from({ length: N }, (_, i) => {
      const a = (i / N) * Math.PI * 2,
        cx = Math.cos(a),
        cz = Math.sin(a),
        sq = Math.pow(Math.pow(Math.abs(cx), 5) + Math.pow(Math.abs(cz), 5), -0.2),
        k = s * sq * (1 + lump * (hash(i >> 1, j + seed) - 0.45) * 2);
      return [(cx * k * w) / 2, y - (j > 5 && j < 12 ? hash(i, j + seed) * 0.1 : 0) - (j === 6 ? hash(i >> 1, seed) * 0.09 : 0), (cz * k * d) / 2];
    }),
  );
  const pos = [],
    nor = [],
    col = [],
    sur = [],
    A = new T.Vector3(),
    B = new T.Vector3(),
    C = new T.Vector3(),
    n = new T.Vector3();
  const tri = (a, b2, c, j) => {
    A.fromArray(a);
    B.fromArray(b2);
    C.fromArray(c);
    n.crossVectors(B.clone().sub(A), C.clone().sub(A));
    if (n.lengthSq() < 1e-9) return;
    n.normalize();
    const r = rows[j][2],
      q = r ? c2 : c1,
      k = r ? k2 : k1,
      up = Math.abs(n.y) > 0.6;
    for (const v of [a, b2, c]) {
      const shade = r ? 0.98 + v[1] * 0.42 : j >= 5 ? 0.86 : 1;
      pos.push(...v);
      if (!r && j < 5) nor.push(0, 1, 0);
      else nor.push(n.x, n.y, n.z);
      const inset = !k1 && !r && j < 2 ? 0.2 : !k1 && !r && j === 2 ? 0.06 : 0; // coloured stones have a lighter middle
      col.push(q.r * shade + (1 - q.r) * inset, q.g * shade + (1 - q.g) * inset, q.b * shade + (1 - q.b) * inset);
      sur.push((up ? v[0] : v[0] + v[2]) * 0.55, (up ? v[2] : v[1]) * 0.55, k);
    }
  };
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < N; i++) {
      const i2 = (i + 1) % N,
        a = P[j][i],
        b2 = P[j][i2],
        c = P[j + 1][i],
        e = P[j + 1][i2];
      tri(a, b2, c, j + (j === 6 ? 1 : 0));
      tri(b2, e, c, j + (j === 6 ? 1 : 0));
    }
  const g = new T.BufferGeometry();
  for (const [k, v] of [
    ['position', pos],
    ['normal', nor],
    ['color', col],
    ['surf', sur],
  ])
    g.setAttribute(k, new T.Float32BufferAttribute(v, 3));
  g.computeBoundingSphere();
  return g;
}

// ---------- water that shoots up, and a strip of ice ----------
function spout(b) {
  // the game stretches it up and down; the shape widens at the top and foams
  if (b.length !== 1 || b[0][6] !== '#bdf3ff') return null;
  const pts = [
      [0.44, 0],
      [0.33, 0.12],
      [0.27, 0.4],
      [0.3, 0.7],
      [0.42, 0.88],
      [0.56, 0.98],
      [0.34, 1.04],
      [0, 1.0],
    ].map(([r, y]) => new T.Vector2(r, y)),
    g = new T.LatheGeometry(pts, 20);
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: U,
    vertexShader: `varying vec2 q; varying vec3 n, v; uniform float uTime; void main(){ q = uv; vec3 p = position;
      float w = sin(uv.x * 25.1 + uTime * 9.0 + p.y * 6.0) * 0.045 * (0.4 + p.y); p.xz *= 1.0 + w; vec4 e = modelViewMatrix * vec4(p, 1.0); v = -e.xyz;
      n = normalMatrix * normal; gl_Position = projectionMatrix * e; }`,
    fragmentShader: `varying vec2 q; varying vec3 n, v; uniform float uTime; uniform sampler2D uNoise; uniform vec3 uAmbUp; void main(){
      float a = texture2D(uNoise, vec2(q.x * 1.0, q.y * 0.35 - uTime * 0.55)).g, b = texture2D(uNoise, vec2(q.x * 2.0 + 0.3, q.y * 0.6 - uTime * 0.9)).b;
      float foam = smoothstep(0.5, 0.75, a * 0.6 + b * 0.5 + q.y * 0.25), f = pow(1.0 - abs(dot(normalize(n), normalize(v))), 2.0);
      vec3 c = mix(vec3(0.07, 0.5, 0.74), vec3(0.9, 0.98, 1.0), clamp(foam * 0.8 + f * 0.35, 0.0, 1.0)) * (0.5 + 0.6 * uAmbUp); gl_FragColor = vec4(c, clamp(0.45 + foam * 0.45 + f * 0.35, 0.0, 0.95)); }`,
  });
  const x = new T.Mesh(g, m);
  x.renderOrder = 2;
  return x;
}
let iceM = null;
function iceStrip(b) {
  if (!is(b[0], 6.2, 0.06, 1.3)) return null;
  if (!iceM) {
    iceM = new T.MeshStandardMaterial({ color: '#8cc6ea', roughness: 0.12, transparent: true, opacity: 0.9, envMapIntensity: 0.7 });
    dress(iceM, {
      world: false,
      extra: (V, F) =>
        F(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
 { vec4 k = texture2D(uNoise, vWP.xz * 0.16), k2 = texture2D(uNoise, vWP.xz * 0.05 + 0.3);
   float crack = smoothstep(0.06, 0.0, k.a) + 0.6 * smoothstep(0.05, 0.0, texture2D(uNoise, vWP.zx * 0.37).a);
   diffuseColor.rgb = mix(diffuseColor.rgb * (0.7 + 0.5 * k2.r), vec3(1.0), clamp(crack, 0.0, 1.0) * 0.75); roughnessFactor += crack * 0.4; }`,
        ),
    });
    iceM.customProgramCacheKey = () => 'icestrip';
    iceM.userData.shared = true;
  }
  const s = new T.Shape(),
    w = 3.1,
    h = 0.65,
    n = 40;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2,
      c = Math.cos(a),
      q = Math.sin(a),
      k = Math.pow(Math.pow(Math.abs(c), 6) + Math.pow(Math.abs(q), 6), -1 / 6) * (0.97 + 0.04 * Math.sin(i * 2.7));
    s[i ? 'lineTo' : 'moveTo'](c * k * w, q * k * h);
  }
  const g = new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 1 }).rotateX(
    -Math.PI / 2,
  );
  g.translate(0, 0.01, 0);
  const x = new T.Mesh(g, iceM);
  x.receiveShadow = true;
  return x;
}

// He can run faster than the models arrive. Whatever was drawn as boxes until then is swapped the moment they are here.
let late = [];
// ---------- toys that are built here, see toybox.js ----------
// each gives [shape, material], or nothing
const nothing = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3));
nothing.userData.keep = true;
const TOYS = [
  function wall(b) {
    const k = b[0][0];
    return b.length === 2 && b[1][6] === '#ffffff' && k === b[0][1] && k === b[0][2] && k < 0.8 && b[0][4] === 0 && Math.abs(b[1][0] / k - 0.3158) < 0.001 ? [wallBlock(k / 0.95, b[0][6]), gloss()] : null;
  },
  (b) => (b.every((q) => Math.abs(q[0] - 2.5) < 0.001 && Math.abs(q[1] - 0.26) < 0.001) ? [plank(b), gloss({ rough: 0.45 })] : null),
  (b) => (is(b[0], 0.7, 0.6, 0.7) && b[1]?.[6] === '#ff4f7f' ? [bounceCap(), gloss({ rough: 0.4, glow: 0.1 })] : null),
  (b) => (is(b[0], 4.6, 3.4, 0.9) ? [vaultFrame(), gloss({ rough: 0.72 })] : null),
  (b) => (is(b[0], 3, 2.4, 0.4) && b[0][6] === '#ffc628' ? [vaultDoor(), gloss({ rough: 0.26, metalness: 0.25 })] : null),
  (b) => (b.length === 2 && is(b[0], 0.62, 0.62, 0.62) && b[1][6] === '#ffffff' ? [slime(b[0][6]), gloss({ rough: 0.14, glow: 0.3 })] : null),
  (b) => (b.length === 6 && b.every((q) => is(q, 0.2, 0.2, 0.2) && q[6] === '#ff2f45') ? [spikes(), gloss({ glow: 0.3 })] : null),
  (b) => (has('cannon') && is(b[0], 1.1, 1.1, 2.3) && b[0][6] === '#2b3358' ? [nothing, gloss()] : null), // the cannon is one piece now
];
plug.late = (log, m, cast, mesh) => {
  if (has('crate')) return;
  for (const rule of RULES) {
    const list = rule(log);
    if (!list) continue;
    if (!late.length) load('shared').then(swap);
    late.push([mesh, list, !!m?.defines?.WORLD, cast]);
    return;
  }
};
function swap() {
  const now = late;
  late = [];
  if (!has('crate')) return;
  for (const [mesh, list, world, cast] of now) {
    let top = mesh;
    while (top.parent) top = top.parent;
    const nice = top.isScene && build(list, world, cast);
    if (!nice) continue;
    mesh.geometry.dispose();
    mesh.geometry = nice.geometry;
    mesh.material = nice.material;
    if (nice.children.length) mesh.add(...nice.children);
  }
}
plug.geo = (log) => (!log.length ? null : is(log[0], 0.98, 0.98, 0.98) && log[0][4] === 0.5 ? homeBlock(log[0][6]) : log.length === 3 && is(log[0], 2, 2, 2) && log[0][6] === '#ffffff' ? snowball() : null);
plug.mesh = (log, m, cast) => {
  const water = spout(log) || iceStrip(log);
  if (water) return water;
  const g = islet(log);
  if (g) {
    const x = new T.Mesh(g, SURF.get(log[0][6]) ? m : mat({ rough: 0.8, world: false })); // a coloured stone is an answer or a prize: it never goes to sleep
    x.castShadow = cast;
    x.receiveShadow = true;
    return x;
  }
  for (const rule of TOYS) {
    const [shape, skin] = rule(log) || [];
    if (!shape) continue;
    const x = new T.Mesh(shape, skin);
    x.castShadow = cast;
    x.receiveShadow = true;
    return x;
  }
  if (!has('crate')) return null;
  for (const rule of RULES) {
    const list = rule(log);
    if (list) return build(list, !!m?.defines?.WORLD, cast);
  }
  return null;
};
