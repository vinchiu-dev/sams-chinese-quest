// skin.js: what the characters are made of.
// 1. TILES: small tiling surfaces (weave, knit, plush, hide...) drawn in code, kept in one texture array.
// 2. skinMat(): one material for every character. Each vertex says what it is made of, so a whole toy is one draw call.
// 3. Clay: the sculpting kit (soft boxes, balls, lathes, tubes, cut-outs) with baked contact shading.
// 4. sculpt(): turns clay on a rig of plain Groups into one SkinnedMesh.
import { T, mat } from './gfx.js';

// ---------- 1. surfaces ----------
const N = 256,
  M = N - 1;
const TAU = 6.28319;
const seeded = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const fract = (v) => v - Math.floor(v),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  sstep = (a, b, v) => {
    v = clamp((v - a) / (b - a), 0, 1);
    return v * v * (3 - 2 * v);
  };

function noise(p, seed) {
  // soft noise that repeats every p cells
  const r = seeded(seed),
    g = new Float32Array(p * p).map(r);
  return (u, v) => {
    const x = u * p,
      y = v * p,
      X = Math.floor(x),
      Y = Math.floor(y);
    let a = x - X,
      b = y - Y;
    a = a * a * (3 - 2 * a);
    b = b * b * (3 - 2 * b);
    const x0 = ((X % p) + p) % p,
      y0 = ((Y % p) + p) % p,
      x1 = (x0 + 1) % p,
      y1 = (y0 + 1) % p;
    return (g[y0 * p + x0] * (1 - a) + g[y0 * p + x1] * a) * (1 - b) + (g[y1 * p + x0] * (1 - a) + g[y1 * p + x1] * a) * b;
  };
}
function cells(p, seed, jit = 0.9) {
  // nearest and second nearest dot of a jittered grid, repeating
  const r = seeded(seed),
    g = new Float32Array(p * p * 3).map(r),
    out = [0, 0, 0];
  return (u, v) => {
    const x = u * p,
      y = v * p,
      X = Math.floor(x),
      Y = Math.floor(y);
    let a = 9,
      b = 9,
      id = 0;
    for (let j = -1; j < 2; j++)
      for (let i = -1; i < 2; i++) {
        const k = (((((Y + j) % p) + p) % p) * p + ((((X + i) % p) + p) % p)) * 3,
          dx = X + i + 0.5 + (g[k] - 0.5) * jit - x,
          dy = Y + j + 0.5 + (g[k + 1] - 0.5) * jit - y,
          d = dx * dx + dy * dy;
        if (d < a) {
          b = a;
          a = d;
          id = g[k + 2];
        } else if (d < b) b = d;
      }
    out[0] = Math.sqrt(a);
    out[1] = Math.sqrt(b);
    out[2] = id;
    return out;
  };
}
const fill = (f) => (H) => {
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) H[i] = f(x / N, y / N);
};
function strokes(n, len, wide, seed, lean) {
  // short hairs laid over each other
  return (H) => {
    const r = seeded(seed);
    H.fill(0.2);
    for (let k = 0; k < n; k++) {
      const x = r() * N,
        y = r() * N,
        a = (r() - 0.5) * lean,
        l = len * (0.6 + r() * 0.8),
        top = 0.35 + 0.65 * (k / n),
        bend = (r() - 0.5) * 0.7,
        w = wide * (0.7 + r() * 0.6);
      for (let s = 0; s < l; s++) {
        const q = s / l,
          cx = x + Math.sin(a) * s + bend * q * q * 6,
          cy = y - Math.cos(a) * s,
          ww = w * (1 - q * 0.75);
        for (let j = -Math.ceil(ww); j <= ww; j++) {
          const d = 1 - Math.abs(j) / (ww + 0.5);
          const i = (Math.round(cy) & M) * N + (Math.round(cx + j) & M);
          H[i] = Math.max(H[i] * 0.93, top * (0.55 + 0.45 * d) * (0.75 + 0.25 * q));
        }
      }
    }
  };
}
const n8 = noise(8, 3),
  n24 = noise(24, 4),
  n64 = noise(64, 5),
  n120 = noise(120, 6);
const weave = (k, soft) => (u, v) => {
  const x = u * k,
    y = v * k,
    odd = (Math.floor(x) + Math.floor(y)) & 1,
    a = Math.cos((fract(x) - 0.5) * 3.1),
    b = Math.cos((fract(y) - 0.5) * 3.1);
  return (odd ? Math.sqrt(a) * (0.55 + 0.45 * b) : Math.sqrt(b) * (0.55 + 0.45 * a)) * soft + n120(u, v) * (1 - soft);
};
const knit = (u, v) => {
  const x = fract(u * 12),
    y = v * 14,
    m = Math.abs(x - 0.5) * 2,
    s = fract(y + (1 - m) * 0.55);
  return Math.sqrt(Math.max(0, Math.sin(s * 3.1416))) * (0.45 + 0.55 * Math.sin(Math.min(1, m * 1.25) * 3.1416)) * 0.9 + n120(u, v) * 0.1;
};
const twill = (u, v) => 0.62 * (0.5 + 0.5 * Math.sin(6.2832 * (u * 26 + v * 26))) + 0.38 * n120(u, v);
const tweed = (u, v) => {
  const c = Math.floor(u * 8),
    d = c & 1 ? 1 : -1;
  return 0.55 * (0.5 + 0.5 * Math.sin(6.2832 * (u * 24 * d + v * 24))) + 0.45 * n120(u, v) - (Math.abs(fract(u * 8) - 0.5) > 0.44 ? 0.2 : 0);
};
const hide = (() => {
  const a = cells(8, 11, 0.75),
    b = cells(22, 12);
  return (u, v) => {
    const p = a(u, v),
      h = p[2] > 0.42 ? 1 - sstep(0.02, 0.2 + 0.22 * p[2], p[0]) : 0;
    const q = b(u, v);
    return clamp(h * 0.75 + (1 - sstep(0.0, 0.55, q[0])) * 0.16 + n24(u, v) * 0.1, 0, 1);
  };
})();
const leather = (() => {
  const a = cells(22, 13);
  return (u, v) => {
    const p = a(u, v);
    return sstep(0, 0.32, p[1] - p[0]) * 0.75 + n64(u, v) * 0.25;
  };
})();
const hair = (() => {
  const a = noise(40, 14),
    b = noise(18, 15),
    w = noise(4, 16);
  return (u, v) => {
    const x = u + (w(u, v) - 0.5) * 0.05;
    return 0.6 * a(x, v * 0.1) + 0.4 * b(x * 1, v * 0.112 + 0.4);
  };
})();
const scales = (u, v) => {
  let best = 0;
  for (let k = 0; k < 2; k++) {
    const y = v * 10 + k,
      r = Math.floor(y),
      x = u * 10 + (r & 1) * 0.5,
      fx = fract(x) - 0.5,
      fy = fract(y) - (k ? 0 : 1) + 0.35,
      d = Math.hypot(fx, fy * 0.8);
    if (d < 0.62) best = Math.max(best, (0.5 + 0.5 * (k ? 1 - fract(y) : fract(y) * 0.4 + 0.6)) * Math.sqrt(1 - (d / 0.62) * 0.8));
  }
  return best;
};
const buds = (() => {
  const a = cells(26, 17, 0.7);
  return (u, v) => 1 - sstep(0.08, 0.5, a(u, v)[0]);
})();
const curls = (() => {
  const a = cells(16, 18, 1),
    w = noise(12, 22);
  return (u, v) => {
    const k = w(u, v) * 0.05,
      p = a(u + k, v - k);
    return (1 - sstep(0.05, 0.75, p[0])) * 0.62 + 0.2 * (0.5 + 0.5 * Math.sin(p[0] * 13 + p[2] * 6)) + n120(u, v) * 0.18;
  };
})();
const wood = (() => {
  const w = noise(3, 19);
  return (u, v) => {
    const x = u * 9 + w(u, v * 0.34) * 1.6;
    return 0.5 + 0.35 * Math.sin(x * 6.2832) * 0.6 + 0.3 * (n64(u, v * 0.0625) - 0.5);
  };
})();
const ridges = (u, v) => 0.6 * n24(u * 0.125, v) + 0.4 * n120(u * 0.05, v);
const brushed = (() => {
  const a = cells(16, 20);
  return (u, v) => 0.7 * sstep(0, 0.7, a(u, v)[0]) + 0.3 * n64(u, v);
})();
// [height maker, bump, tiles per unit, tone, fuzz at the edge, warm glow under the surface]
const TILES = [
  [fill((u, v) => n24(u, v)), 0.14, 1.6, 0.02, 0, 0], // 0 smooth
  [fill((u, v) => n64(u, v) * 0.6 + n120(u, v) * 0.4), 0.16, 2.4, 0.03, 0.14, 0.3], // 1 skin
  [fill(weave(24, 0.9)), 1.7, 3.6, 0.2, 0.45, 0], // 2 cloth
  [fill(knit), 5, 1.5, 0.45, 0.6, 0], // 3 knit
  [fill(twill), 2.2, 2.2, 0.35, 0.35, 0], // 4 denim
  [fill(leather), 1.1, 3, 0.16, 0.1, 0], // 5 leather
  [strokes(5200, 26, 1.7, 21, 1.1), 3.2, 1.3, 0.5, 0.95, 0.06], // 6 plush
  [fill(hide), 2.6, 0.95, 0.12, 0.16, 0.14], // 7 hide
  [fill(hair), 3.2, 1.7, 0.22, 0.4, 0], // 8 hair
  [fill(tweed), 2.2, 2.4, 0.55, 0.5, 0], // 9 tweed
  [fill(scales), 4, 0.95, 0.3, 0.1, 0.05], // 10 scales
  [fill(brushed), 0.35, 1.4, 0.06, 0, 0], // 11 metal
  [fill(buds), 2, 1.3, 0.14, 0.1, 0.25], // 12 tongue
  [fill(curls), 3.4, 1.5, 0.3, 0.9, 0], // 13 wool
  [fill(wood), 2.4, 1.1, 0.4, 0, 0], // 14 wood
  [fill(ridges), 2, 1.6, 0.35, 0, 0.08], // 15 horn
];
// name: [surface, roughness, metal, glow]
export const KIND = {
  smooth: [0, 0.6, 0, 0],
  gloss: [0, 0.22, 0, 0],
  rubber: [0, 0.72, 0, 0],
  tooth: [0, 0.24, 0, 0],
  eye: [0, 0.07, 0, 0],
  ink: [0, 0.1, 0, 0],
  shine: [0, 0.5, 0, 0.85],
  glow: [0, 0.5, 0, 0.6],
  ember: [0, 0.6, 0, 0.28],
  flame: [0, 0.6, 0, 1],
  skin: [1, 0.58, 0, 0],
  gum: [1, 0.2, 0, 0],
  cloth: [2, 0.92, 0, 0],
  knit: [3, 0.95, 0, 0],
  denim: [4, 0.88, 0, 0],
  leather: [5, 0.5, 0, 0],
  plush: [6, 0.95, 0, 0],
  hide: [7, 0.42, 0, 0],
  hair: [8, 0.5, 0, 0],
  tweed: [9, 0.95, 0, 0],
  scale: [10, 0.42, 0, 0],
  metal: [11, 0.34, 0.85, 0],
  gold: [11, 0.26, 0.62, 0.05],
  tongue: [12, 0.2, 0, 0],
  wool: [13, 0.96, 0, 0],
  wood: [14, 0.6, 0, 0],
  horn: [15, 0.36, 0, 0],
};
const uTex = { value: null },
  uKind = { value: TILES.map((t) => new T.Vector4(t[2], t[3], t[4], t[5])) };
function makeTiles() {
  // height to slope (red, green), tone (blue) and shine change (alpha)
  const D = TILES.length,
    px = new Uint8Array(N * N * 4 * D),
    H = new Float32Array(N * N);
  TILES.forEach(([draw, bump], z) => {
    draw(H);
    let mean = 0;
    for (const h of H) mean += h;
    mean /= H.length;
    let o = z * N * N * 4;
    for (let y = 0, i = 0; y < N; y++)
      for (let x = 0; x < N; x++, i++) {
        const gx = (H[y * N + ((x + 1) & M)] - H[y * N + ((x - 1) & M)]) * bump,
          gy = (H[((y + 1) & M) * N + x] - H[((y - 1) & M) * N + x]) * bump;
        px[o++] = clamp(127.5 - gx * 127, 0, 255);
        px[o++] = clamp(127.5 - gy * 127, 0, 255);
        px[o++] = clamp(127.5 + (H[i] - mean) * 255, 0, 255);
        px[o++] = 255;
      }
  });
  const t = new T.DataArrayTexture(px, N, N, D);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 2;
  t.needsUpdate = true;
  return t;
}

// ---------- 2. the material ----------
const VHEAD = 'attribute vec4 aSk; varying vec4 vSk; varying vec3 vOP, vON, vAx, vAy, vAz;\n';
const VBODY = `
vSk = vec4(aSk.x, aSk.yzw / 255.0); vOP = position; vON = normal;
{ mat3 k = normalMatrix;
#ifdef USE_SKINNING
k = normalMatrix * mat3(skinMatrix);
#endif
vAx = k[0]; vAy = k[1]; vAz = k[2]; }
`;
const FHEAD = 'uniform mediump sampler2DArray uSkin; uniform vec4 uKind[16]; varying vec4 vSk; varying vec3 vOP, vON, vAx, vAy, vAz;\n';
// the surface is laid on from three sides, so nothing needs unwrapping and nothing stretches
const FCOLOR = `
vec3 skD; vec4 skK; {
  float id = floor(vSk.x + 0.5), z = mod(id, 16.0); skK = uKind[int(z)]; /* which surface, and how fine */
  vec3 w = abs(normalize(vON)); w *= w; w *= w * w; w /= w.x + w.y + w.z; vec3 q = vOP * skK.x * (id < 15.5 ? 1.0 : id < 31.5 ? 2.3 : 0.55);
  vec3 a = texture(uSkin, vec3(q.zy, z)).rgb, b = texture(uSkin, vec3(q.xz, z)).rgb, c = texture(uSkin, vec3(q.xy, z)).rgb;
  float tone = a.b * w.x + b.b * w.y + c.b * w.z; a = a * 2.0 - 1.0; b = b * 2.0 - 1.0; c = c * 2.0 - 1.0;
  skD = vec3(0.0, a.y, a.x) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.x, c.y, 0.0) * w.z;
  diffuseColor.rgb *= 1.0 + (tone - 0.5) * 2.0 * skK.y;
}`;
const FLIGHT = `
#if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
radiance *= 1.0 + 3.2 * vSk.z + 1.6 * (1.0 - smoothstep(0.08, 0.3, vSk.y));
#endif`;
const FEDGE = `
{ float nv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), e = (1.0 - nv) * (1.0 - nv); vec3 li = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
outgoingLight += li * e * skK.z * 1.1 + li * vec3(1.0, 0.36, 0.2) * skK.w * (0.25 + e); }
`;
const after = (s, chunk, code) => s.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
const ONE_BONE = {
  // every vertex hangs on one bone, so one matrix is enough
  skinbase_vertex: '#ifdef USE_SKINNING\nmat4 boneMatX = getBoneMatrix(skinIndex.x);\n#endif',
  skinnormal_vertex: '#ifdef USE_SKINNING\nmat4 skinMatrix = bindMatrixInverse * boneMatX;\nobjectNormal = mat3(skinMatrix) * objectNormal;\n#endif',
  skinning_vertex: '#ifdef USE_SKINNING\ntransformed = (bindMatrixInverse * boneMatX * vec4(transformed, 1.0)).xyz;\n#endif',
};
const oneBone = (s) => {
  for (const k in ONE_BONE) s = s.replace(`#include <${k}>`, ONE_BONE[k]);
  return s;
};
let made = null,
  depth = null;
export function skinMat() {
  if (made) return made;
  uTex.value = makeTiles();
  const m = (made = mat({ world: false, rough: 0.65, name: 'toy' })),
    base = m.onBeforeCompile;
  m.onBeforeCompile = function (s, r) {
    base?.call(this, s, r);
    s.uniforms.uSkin = uTex;
    s.uniforms.uKind = uKind;
    s.vertexShader = oneBone(after(after(s.vertexShader, 'common', VHEAD), 'begin_vertex', VBODY));
    let f = after(after(s.fragmentShader, 'common', FHEAD), 'color_fragment', FCOLOR);
    f = after(f, 'roughnessmap_fragment', 'roughnessFactor = clamp(vSk.y, 0.05, 1.0);');
    f = after(f, 'metalnessmap_fragment', 'metalnessFactor = vSk.z;');
    f = after(f, 'normal_fragment_maps', 'normal = normalize(normal + vAx * skD.x + vAy * skD.y + vAz * skD.z);');
    f = after(f, 'emissivemap_fragment', 'totalEmissiveRadiance += diffuseColor.rgb * vSk.w;');
    f = after(f, 'lights_fragment_maps', FLIGHT);
    s.fragmentShader = f.replace('#include <opaque_fragment>', FEDGE + '#include <opaque_fragment>');
  };
  return m;
}
function depthMat() {
  // the shadow uses the same one-bone shortcut
  if (depth) return depth;
  depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  depth.onBeforeCompile = (s) => {
    s.vertexShader = oneBone(s.vertexShader);
  };
  depth.customProgramCacheKey = () => 'toyshadow';
  depth.userData.shared = true;
  return depth;
}

// ---------- 3. clay ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const FACES = [
  [0, 1, 2, 1],
  [0, 1, 2, -1],
  [1, 2, 0, 1],
  [1, 2, 0, -1],
  [2, 0, 1, 1],
  [2, 0, 1, -1],
];
const boxes = new Map(); // most toys use the same few boxes again and again
function softBox(w, h, d, r, b, n) {
  // b = steps round the edge, n = steps across the flat part
  const key = [w, h, d, r, b, n].join(),
    had = boxes.get(key);
  if (had) return { P: had.P.slice(), N: had.N, I: had.I.slice() };
  const half = [w / 2, h / 2, d / 2],
    P = [],
    N = [],
    I = [];
  r = Math.min(r, ...half);
  const line = (q) => {
    const f = q - r,
      a = [];
    for (let i = 0; i <= b; i++) a.push([-f, -Math.tan((0.7854 * (b - i)) / b)]);
    if (f > 1e-5) {
      for (let i = 1; i < n; i++) a.push([-f + (2 * f * i) / n, 0]);
      a.push([f, 0]);
    }
    for (let i = 1; i <= b; i++) a.push([f, Math.tan((0.7854 * i) / b)]);
    return a;
  };
  for (const [a, u, v, s] of FACES) {
    const U = line(half[u]),
      V = line(half[v]),
      o = P.length / 3,
      c = V.length;
    for (const p of U)
      for (const q of V) {
        const l = 1 / Math.hypot(1, p[1], q[1]),
          e = [0, 0, 0];
        e[a] = s * (half[a] - r + l * r);
        e[u] = p[0] + p[1] * l * r;
        e[v] = q[0] + q[1] * l * r;
        P.push(e[0], e[1], e[2]);
        e[a] = s * l;
        e[u] = p[1] * l;
        e[v] = q[1] * l;
        N.push(e[0], e[1], e[2]);
      }
    for (let i = 0; i < U.length - 1; i++)
      for (let j = 0; j < c - 1; j++) {
        const k = o + i * c + j;
        if (s > 0) I.push(k, k + c, k + 1, k + 1, k + c, k + c + 1);
        else I.push(k, k + 1, k + c, k + 1, k + c + 1, k + c);
      }
  }
  if (boxes.size > 400) boxes.clear();
  boxes.set(key, { P: Float64Array.from(P), N: Float64Array.from(N), I: Uint32Array.from(I) });
  return { P, N, I };
}
function lathe(prof, seg, arc = 6.28319) {
  // spin a side view [radius, height, crease?] round the y axis
  const P = [],
    I = [],
    grp = [],
    parts = [[]],
    full = arc > 6.28;
  for (const p of prof) {
    parts.at(-1).push(p);
    if (p[2]) parts.push([p]);
  }
  for (const g of parts) {
    if (g.length < 2) continue;
    const o = P.length / 3,
      c = seg + 1;
    g.forEach(([r, y]) => {
      for (let i = 0; i <= seg; i++) {
        const a = full && i === seg ? 0 : (i / seg) * arc;
        P.push(Math.sin(a) * r, y, Math.cos(a) * r);
        grp.push(o);
      }
    });
    for (let j = 0; j < g.length - 1; j++)
      for (let i = 0; i < seg; i++) {
        const k = o + j * c + i;
        if (g[j][0] > 1e-5) I.push(k, k + 1, k + c);
        if (g[j + 1][0] > 1e-5) I.push(k + 1, k + c + 1, k + c);
      }
  }
  return { P, I, grp };
}
function tube(pts, rad, seg, steps, o = {}) {
  // a sausage along a path; o.flat squashes it, o.up says which way is flat
  const v = pts.map((p) => new T.Vector3(...p)),
    curve = pts.length > 2 ? new T.CatmullRomCurve3(v, false, 'centripetal') : new T.LineCurve3(v[0], v[1]),
    R = (t) => {
      if (!Array.isArray(rad)) return rad;
      const x = t * (rad.length - 1),
        i = Math.min(rad.length - 2, Math.floor(x));
      return rad[i] + (rad[i + 1] - rad[i]) * (x - i);
    };
  const dir = sub(pts.at(-1), pts[0]).map(Math.abs),
    up = o.up || (dir[2] <= dir[0] && dir[2] <= dir[1] ? [0, 0, 1] : dir[0] < dir[1] ? [1, 0, 0] : [0, 1, 0]),
    P = [],
    I = [],
    rings = [],
    [fx, fy] = o.flat || [1, 1],
    cap = o.cap ?? 2;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      p = curve.getPointAt(t).toArray(),
      g = curve.getTangentAt(t).toArray(),
      r = R(t);
    if (i === 0 && r > 0.002)
      for (let k = 0; k < cap; k++) {
        const a = 1.5708 * (1 - k / cap);
        rings.push([p.map((q, j) => q - g[j] * Math.sin(a) * r), g, Math.max(1e-4, Math.cos(a) * r)]);
      }
    rings.push([p, g, Math.max(1e-4, r)]);
    if (i === steps && r > 0.002)
      for (let k = 1; k <= cap; k++) {
        const a = (1.5708 * k) / cap;
        rings.push([p.map((q, j) => q + g[j] * Math.sin(a) * r), g, Math.max(1e-4, Math.cos(a) * r)]);
      }
  }
  for (const [p, g, r] of rings) {
    const n = unit(
        sub(
          up,
          g.map((q) => q * (up[0] * g[0] + up[1] * g[1] + up[2] * g[2])),
        ),
      ),
      b = cross(g, n);
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * 6.28319,
        x = Math.cos(a) * r * fx,
        y = Math.sin(a) * r * fy;
      for (let k = 0; k < 3; k++) P.push(p[k] + b[k] * x + n[k] * y);
    }
  }
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < seg; i++) {
      const a = j * seg + i,
        b = j * seg + ((i + 1) % seg);
      I.push(a, a + seg, b, b, a + seg, b + seg);
    }
  return { P, I, line: rings.map((q) => [...q[0], q[2] * Math.min(fx, fy)]) };
}
function pad(out, d, o = {}) {
  // a cookie cut from an outline (seen from the front), with a soft edge and a puffed face
  const n = out.length,
    bev = Math.min(o.bev ?? 0.04, d / 2),
    bs = o.bs ?? 2,
    puff = o.puff ?? 0,
    P = [],
    I = [],
    cx = out.reduce((a, p) => a + p[0], 0) / n,
    cy = out.reduce((a, p) => a + p[1], 0) / n;
  const nor = out.map((p, i) => {
      const a = out[(i + n - 1) % n],
        b = out[(i + 1) % n],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    }),
    at = (inset, k, z) => {
      out.forEach((p, i) => {
        const x = p[0] - nor[i][0] * inset,
          y = p[1] - nor[i][1] * inset;
        P.push(cx + (x - cx) * k, cy + (y - cy) * k, z);
      });
    },
    rows = [];
  P.push(cx, cy, d / 2 + puff);
  for (const k of o.rings || [0.55]) rows.push([bev, k, d / 2 + puff * (1 - k * k)]);
  for (let i = 0; i <= bs; i++) {
    const a = (1.5708 * i) / bs;
    rows.push([bev * (1 - Math.sin(a)), 1, d / 2 - bev * (1 - Math.cos(a))]);
  }
  const back = rows
    .slice(o.rings ? o.rings.length : 1)
    .reverse()
    .map(([a, b, c]) => [a, b, -c]);
  if (d / 2 - bev < 1e-4) back.shift();
  rows.push(...back);
  for (const r of rows) at(...r);
  P.push(cx, cy, -d / 2);
  for (let i = 0; i < n; i++) I.push(0, 1 + i, 1 + ((i + 1) % n));
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < n; i++) {
      const a = 1 + j * n + i,
        b = 1 + j * n + ((i + 1) % n);
      I.push(a, a + n, b, b, a + n, b + n);
    }
  const e = P.length / 3 - 1,
    l = 1 + (rows.length - 1) * n;
  for (let i = 0; i < n; i++) I.push(e, l + ((i + 1) % n), l + i);
  return { P, I };
}
// A body shape: rings stacked up, each { y, w, d, z } (half width, half depth, push forward), rounded square when e is big.
const pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), 2 / e);
function row(rows, t) {
  // smooth in-between ring, t from 0 (bottom) to 1 (top)
  const x = clamp(t, 0, 1) * (rows.length - 1),
    i = Math.min(rows.length - 2, Math.floor(x)),
    f = x - i,
    a = rows[Math.max(0, i - 1)],
    b = rows[i],
    c = rows[i + 1],
    d = rows[Math.min(rows.length - 1, i + 2)],
    o = {};
  for (const k of ['y', 'w', 'd', 'z']) {
    const p = a[k] || 0,
      q = b[k] || 0,
      r = c[k] || 0,
      s = d[k] || 0;
    o[k] = 0.5 * (2 * q + (r - p) * f + (2 * p - 5 * q + 4 * r - s) * f * f + (3 * q - p - 3 * r + s) * f * f * f);
  }
  return o;
}
export function onHull(rows, e, t, a, off = 0) {
  const r = row(rows, t);
  return [(r.w + off) * pw(Math.sin(a), e), r.y, r.z + (r.d + off) * pw(Math.cos(a), e)];
}
function hull(rows, o) {
  // o.open(t): half angle left open at the front. o.span(t): only this half angle at the front. o.thick makes it a shell, like a vest
  const part = o.open || o.span,
    seg = o.seg,
    st = o.steps,
    e = o.e ?? 3,
    P = [],
    I = [],
    c = seg + 1,
    skin = (off, inside) => {
      const b = P.length / 3;
      for (let j = 0; j <= st; j++) {
        const t = j / st,
          a0 = o.span ? -o.span(t) : o.open ? o.open(t) : 0,
          sweep = o.span ? -2 * a0 : TAU - 2 * a0;
        for (let i = 0; i <= seg; i++) P.push(...onHull(rows, e, t, a0 + sweep * (part || i < seg ? i / seg : 0), off));
      }
      for (let j = 0; j < st; j++)
        for (let i = 0; i < seg; i++) {
          const k = b + j * c + i;
          if (inside) I.push(k, k + c, k + 1, k + 1, k + c, k + c + 1);
          else I.push(k, k + 1, k + c, k + 1, k + c + 1, k + c);
        }
      return b;
    };
  const A = skin(o.off || 0);
  if (o.thick) {
    const B = skin((o.off || 0) - o.thick, true),
      rim = (p, q, r, s) => I.push(p, r, q, q, r, s);
    for (let i = 0; i < seg; i++) {
      rim(A + i, A + i + 1, B + i, B + i + 1);
      const t = st * c + i;
      rim(A + t + 1, A + t, B + t + 1, B + t);
    }
    if (part)
      for (let j = 0; j < st; j++) {
        const k = j * c;
        rim(A + k + c, A + k, B + k + c, B + k);
        rim(A + k + seg, A + k + c + seg, B + k + seg, B + k + c + seg);
      }
  }
  return { P, I };
}
// a soft closed outline through a few dots
export function loop(pts, n = 20) {
  const c = new T.CatmullRomCurve3(
    pts.map((p) => new T.Vector3(p[0], p[1], 0)),
    true,
    'centripetal',
  );
  return c
    .getSpacedPoints(n)
    .slice(0, n)
    .map((v) => [v.x, v.y]);
}
function normals({ P, I, grp }) {
  // smooth, and seams between patches are closed
  const n = P.length / 3,
    id = new Int32Array(n),
    lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i++) {
    const k = i % 3;
    if (P[i] < lo[k]) lo[k] = P[i];
    if (P[i] > hi[k]) hi[k] = P[i];
  }
  const s = 8000 / Math.max(1e-6, hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]),
    size = 1 << Math.ceil(Math.log2(n * 2 + 2)),
    table = new Int32Array(size).fill(-1), // finds points that lie on top of each other
    q = new Int32Array(n * 3),
    acc = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = (q[i * 3] = Math.round((P[i * 3] - lo[0]) * s)),
      y = (q[i * 3 + 1] = Math.round((P[i * 3 + 1] - lo[1]) * s)),
      z = (q[i * 3 + 2] = Math.round((P[i * 3 + 2] - lo[2]) * s)),
      gr = grp ? grp[i] : 0;
    let k = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ gr) & (size - 1);
    for (;;) {
      const j = table[k];
      if (j < 0) {
        table[k] = id[i] = i;
        break;
      }
      if (q[j * 3] === x && q[j * 3 + 1] === y && q[j * 3 + 2] === z && (!grp || grp[j] === gr)) {
        id[i] = j;
        break;
      }
      k = (k + 1) & (size - 1);
    }
  }
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3,
      b = I[t + 1] * 3,
      c = I[t + 2] * 3,
      x1 = P[b] - P[a],
      y1 = P[b + 1] - P[a + 1],
      z1 = P[b + 2] - P[a + 2],
      x2 = P[c] - P[a],
      y2 = P[c + 1] - P[a + 1],
      z2 = P[c + 2] - P[a + 2],
      nx = y1 * z2 - z1 * y2,
      ny = z1 * x2 - x1 * z2,
      nz = x1 * y2 - y1 * x2;
    for (let j = 0; j < 3; j++) {
      const k = id[I[t + j]] * 3;
      acc[k] += nx;
      acc[k + 1] += ny;
      acc[k + 2] += nz;
    }
  }
  const O = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = id[i] * 3,
      l = Math.hypot(acc[k], acc[k + 1], acc[k + 2]) || 1;
    O[i * 3] = acc[k] / l;
    O[i * 3 + 1] = acc[k + 1] / l;
    O[i * 3 + 2] = acc[k + 2] / l;
  }
  return O;
}
// how far a point is from each kind of clay (only roughly: it is for soft contact shading)
const away = {
  box:
    ([a, b, c, r]) =>
    (x, y, z) => {
      x = Math.abs(x) - a + r;
      y = Math.abs(y) - b + r;
      z = Math.abs(z) - c + r;
      return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r;
    },
  ball:
    ([a, b, c]) =>
    (x, y, z) => {
      const k = Math.hypot(x / a, y / b, z / c);
      return k < 1e-3 ? -Math.min(a, b, c) : (k * (k - 1)) / Math.hypot(x / a / a, y / b / b, z / c / c);
    },
  lathe: (p) => {
    const lo = Math.min(...p.map((q) => q[1])),
      hi = Math.max(...p.map((q) => q[1])),
      R = Math.max(...p.map((q) => q[0]));
    return (x, y, z) => {
      const c = Math.hypot(x, z);
      let r = R;
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1],
          b = p[i];
        if ((y - a[1]) * (y - b[1]) <= 0 && a[1] !== b[1]) {
          r = a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
          break;
        }
      }
      return Math.max(c - r, lo - y, y - hi);
    };
  },
  hull: (rows, e) => {
    // widths looked up by height
    const L = Array.from({ length: 25 }, (_, i) => row(rows, i / 24)),
      lo = L[0].y,
      hi = L[24].y,
      soft = clamp(2 / e, 0.3, 1),
      n = 24,
      k = n / (hi - lo),
      W = new Float32Array(n + 1),
      D = new Float32Array(n + 1),
      Z = new Float32Array(n + 1);
    for (let i = 0, j = 0; i <= n; i++) {
      const y = lo + i / k;
      while (j < 23 && L[j + 1].y < y) j++;
      W[i] = L[j].w;
      D[i] = L[j].d;
      Z[i] = L[j].z;
    }
    return (x, y, z) => {
      if (y < lo - 0.3 || y > hi + 0.3) return 0.3;
      const i = y <= lo ? 0 : y >= hi ? n : ((y - lo) * k) | 0,
        w = W[i],
        d = D[i],
        c = (w < d ? w : d) * soft,
        a = (x < 0 ? -x : x) - w + c,
        q = z - Z[i],
        b = (q < 0 ? -q : q) - d + c,
        h = (a > 0 && b > 0 ? Math.sqrt(a * a + b * b) : a > b ? a : b) - c,
        v = y < lo ? lo - y : y > hi ? y - hi : -9;
      return h > v ? h : v;
    };
  },
  tube: (l) => {
    const k = Math.max(1, Math.ceil(l.length / 9)),
      q = Float32Array.from(l.filter((_, i) => i % k === 0 || i === l.length - 1).flat());
    return (x, y, z) => {
      let m = 9;
      for (let i = 0; i < q.length; i += 4) {
        const a = x - q[i],
          b = y - q[i + 1],
          c = z - q[i + 2],
          d = Math.sqrt(a * a + b * b + c * c) - q[i + 3];
        if (d < m) m = d;
      }
      return m;
    };
  },
};
const TAPS = [
    [0.03, 0.26],
    [0.075, 0.28],
    [0.15, 0.26],
    [0.3, 0.2],
  ],
  tmpC = new T.Color(),
  e3 = new T.Euler(),
  q4 = new T.Quaternion(),
  one = new T.Vector3(1, 1, 1);
const KEEP = new Set(['ink', 'shine', 'eye', 'tooth', 'gum', 'tongue', 'glow', 'flame']); // these stay themselves when a whole toy turns to gold (c.only)
const BENCH = 70000, // points. One workbench, used again for every toy
  W3 = {
    P: new Float32Array(BENCH * 3),
    N: new Float32Array(BENCH * 3),
    C: new Float32Array(BENCH * 3),
    K: new Uint8Array(BENCH * 4),
    B: new Uint8Array(BENCH),
    A: new Float32Array(BENCH),
    I: new Uint32Array(BENCH * 6),
  };
export class Clay {
  constructor(lod = 0, fine = 0) {
    Object.assign(this, W3, { fine: fine * 16, lod, n: 0, ni: 0, sd: [], parts: [], bone: 0, names: [] });
  }
  on(name) {
    this.bone = this.names.indexOf(name);
    if (this.bone < 0) throw new Error('no bone ' + name);
    return this;
  }
  // o: k kind, rot, warp(p) bend it, tint(p, c) paint it, grad darker at the bottom, c2 colour at the bottom, occ false = casts no contact shade, ao = how much it takes
  put(s, x, y, z, color, o = {}, far) {
    const { P, I } = s,
      n = P.length / 3,
      base = this.n,
      flip = o.flip ? -1 : 1,
      kd = this.only && !KEEP.has(o.k) ? KIND[this.only] : KIND[o.k || 'smooth'];
    if (base + n > BENCH || this.ni + I.length > BENCH * 6) throw new Error('toy too big');
    if (o.warp) {
      s.N = null;
      const v = [0, 0, 0];
      for (let i = 0; i < n * 3; i += 3) {
        v[0] = P[i];
        v[1] = P[i + 1];
        v[2] = P[i + 2];
        o.warp(v);
        P[i] = v[0];
        P[i + 1] = v[1];
        P[i + 2] = v[2];
      }
    }
    if (flip < 0) {
      s.N = null;
      for (let i = 0; i < n; i++) P[i * 3] *= -1;
      for (let i = 0; i < I.length; i += 3) {
        const t = I[i];
        I[i] = I[i + 1];
        I[i + 1] = t;
      }
    }
    const Q = s.N || normals(s),
      ro = o.rot || [0, 0, 0],
      m = new T.Matrix4().compose(new T.Vector3(x, y, z), q4.setFromEuler(e3.set(ro[0], ro[1], ro[2], ro[3] || 'XYZ')), one),
      e = m.elements,
      a = tmpC.set(color).toArray(),
      b = o.c2 ? tmpC.set(o.c2).toArray() : a,
      g = o.grad ?? 0.12,
      box = new T.Box3().setFromArray(P),
      lo = box.min.y,
      tall = Math.max(1e-6, box.max.y - lo),
      k0 = kd[0] + this.fine,
      k1 = (o.rough ?? kd[1]) * 255,
      k2 = kd[2] * 255,
      k3 = Math.min(255, (o.glow ?? kd[3]) * 255),
      ao = o.ao ?? 1,
      p = [0, 0, 0],
      c = [0, 0, 0],
      q = [0, 0, 0];
    for (let i = 0, j = base * 3, k = base; i < n * 3; i += 3, j += 3, k++) {
      const X = (p[0] = P[i]),
        Y = (p[1] = P[i + 1]),
        Z = (p[2] = P[i + 2]),
        u = (q[0] = Q[i]),
        v = (q[1] = Q[i + 1]),
        w = (q[2] = Q[i + 2]),
        t = (Y - lo) / tall,
        d = 1 - g * (1 - t);
      for (let h = 0; h < 3; h++) c[h] = b[h] + (a[h] - b[h]) * t;
      if (o.tint) o.tint(p, c, q);
      for (let h = 0; h < 3; h++) {
        this.P[j + h] = e[h] * X + e[4 + h] * Y + e[8 + h] * Z + e[12 + h];
        this.N[j + h] = e[h] * u + e[4 + h] * v + e[8 + h] * w;
        this.C[j + h] = c[h] * d;
      }
      this.K[k * 4] = k0;
      this.K[k * 4 + 1] = k1;
      this.K[k * 4 + 2] = k2;
      this.K[k * 4 + 3] = k3;
      this.B[k] = this.bone;
      this.A[k] = ao;
    }
    for (let i = 0; i < I.length; i++) this.I[this.ni + i] = base + I[i];
    this.n += n;
    this.ni += I.length;
    const ball = box.getBoundingSphere(new T.Sphere());
    this.parts.push({ from: base, to: this.n, m, bone: this.bone, c: ball.center, R: ball.radius });
    if (far && o.occ !== false) this.sd.push({ f: far, m, bone: this.bone, c: ball.center, R: ball.radius });
    return this;
  }
  box(w, h, d, x, y, z, color, o = {}) {
    const r = Math.min(o.r ?? 0.06, w / 2, h / 2, d / 2),
      b = Math.max(1, (o.b ?? (r > 0.13 ? 3 : r > 0.025 ? 2 : 1)) - this.lod),
      n = Math.max(1, (o.n ?? (o.puff ? 4 : 1)) >> (this.lod ? 1 : 0)),
      s = softBox(w, h, d, r, b, n);
    if (o.puff || o.taper) {
      s.N = null;
      const A = [w / 2, h / 2, d / 2],
        p = Array.isArray(o.puff) ? o.puff : [o.puff || 0, o.puff || 0, o.puff || 0],
        [tx, tz] = o.taper || [1, 1];
      for (let i = 0; i < s.P.length; i += 3) {
        const u = [s.P[i] / A[0], s.P[i + 1] / A[1], s.P[i + 2] / A[2]],
          c = u.map((q) => Math.cos(clamp(q, -1, 1) * 1.5708)),
          k = (u[1] + 1) / 2;
        s.P[i] += u[0] * p[0] * c[1] * c[2];
        s.P[i + 1] += u[1] * p[1] * c[0] * c[2];
        s.P[i + 2] += u[2] * p[2] * c[0] * c[1];
        s.P[i] *= 1 + (tx - 1) * k;
        s.P[i + 2] *= 1 + (tz - 1) * k;
      }
    }
    return this.put(s, x, y, z, color, o, away.box([w / 2, h / 2, d / 2, r]));
  }
  ball(a, b, c, x, y, z, color, o = {}) {
    const s = softBox(2, 2, 2, 1, Math.max(1, (o.b ?? 3) - this.lod), 0);
    for (let i = 0; i < s.P.length; i += 3) {
      s.P[i] *= a;
      s.P[i + 1] *= b;
      s.P[i + 2] *= c;
    }
    if (a !== b || b !== c) {
      const N = (s.N = s.N.slice());
      for (let i = 0; i < N.length; i += 3) {
        const u = N[i] / a,
          v = N[i + 1] / b,
          w = N[i + 2] / c,
          l = 1 / Math.sqrt(u * u + v * v + w * w);
        N[i] = u * l;
        N[i + 1] = v * l;
        N[i + 2] = w * l;
      }
    }
    return this.put(s, x, y, z, color, o, away.ball([a, b, c]));
  }
  spin(prof, x, y, z, color, o = {}) {
    return this.put(lathe(prof, Math.max(6, (o.seg ?? 18) >> (this.lod ? 1 : 0)), o.arc), x, y, z, color, o, away.lathe(prof));
  }
  tube(pts, rad, color, o = {}) {
    const s = tube(pts, rad, Math.max(5, (o.seg ?? 8) - this.lod * 2), Math.max(1, (o.steps ?? (pts.length > 2 ? 8 : 1)) >> this.lod), o);
    return this.put(s, 0, 0, 0, color, o, away.tube(s.line));
  }
  hull(rows, x, y, z, color, o = {}) {
    const L = this.lod ? 2 : 1,
      e = o.e ?? 3;
    return this.put(
      hull(rows, { ...o, e, seg: Math.max(10, Math.round((o.seg ?? 28) / L)), steps: Math.max(3, Math.round((o.steps ?? 12) / L)) }),
      x,
      y,
      z,
      color,
      o,
      o.thick ? null : away.hull(rows, e),
    );
  }
  ring(R, r, x, y, z, color, o = {}) {
    const p = [],
      k = Math.max(4, (o.sides ?? 7) - this.lod);
    for (let i = 0; i <= k; i++) {
      const a = (-i / k) * 6.28319;
      p.push([R + Math.cos(a) * r, -Math.sin(a) * r * (o.tall ?? 1)]);
    }
    return this.put(lathe(p, Math.max(8, (o.seg ?? 20) >> (this.lod ? 1 : 0)), o.arc), x, y, z, color, o, null);
  }
  pad(out, d, x, y, z, color, o = {}) {
    if (this.lod) o = { ...o, bs: 1 };
    const w = Math.max(...out.map((p) => Math.abs(p[0]))),
      h = Math.max(...out.map((p) => Math.abs(p[1])));
    return this.put(pad(out, d, o), x, y, z, color, o, away.ball([w, h, Math.max(d / 2, 0.02)]));
  }
  shade(mats, ground = true) {
    // soft dark where parts meet: every point feels for its neighbours
    const seen = this.sd.map((s) => {
        const m = mats[s.bone].clone().multiply(s.m),
          c = s.c.clone().applyMatrix4(m);
        return { f: s.f, e: m.invert().elements, x: c.x, y: c.y, z: c.z, R: s.R };
      }),
      out = new Float32Array(this.n),
      mid = new T.Vector3();
    for (const part of this.parts) {
      const m = mats[part.bone],
        e = m.elements,
        k = 1 / Math.hypot(e[0], e[1], e[2]);
      mid.copy(part.c).applyMatrix4(part.m).applyMatrix4(m);
      const close = seen.filter((s) => Math.hypot(s.x - mid.x, s.y - mid.y, s.z - mid.z) < s.R + part.R / k + 0.3);
      for (let i = part.from; i < part.to; i++) {
        const A = this.A[i];
        if (!A) {
          out[i] = 1;
          continue;
        }
        const [px, py, pz] = [this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2]],
          [nx, ny, nz] = [this.N[i * 3], this.N[i * 3 + 1], this.N[i * 3 + 2]],
          X = e[0] * px + e[4] * py + e[8] * pz + e[12],
          Y = e[1] * px + e[5] * py + e[9] * pz + e[13],
          Z = e[2] * px + e[6] * py + e[10] * pz + e[14],
          U = (e[0] * nx + e[4] * ny + e[8] * nz) * k,
          V = (e[1] * nx + e[5] * ny + e[9] * nz) * k,
          W = (e[2] * nx + e[6] * ny + e[10] * nz) * k;
        q4d[0] = q4d[1] = q4d[2] = q4d[3] = 9;
        for (let j = 0; j < close.length; j++) {
          const s = close[j],
            a = s.x - X,
            b = s.y - Y,
            c = s.z - Z,
            far = s.R + 0.3;
          if (a * a + b * b + c * c > far * far) continue;
          const M = s.e;
          for (let h = 0; h < 4; h++) {
            const H = TAPS[h][0],
              x = X + U * H,
              y = Y + V * H,
              z = Z + W * H,
              d = s.f(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]);
            if (d < q4d[h]) q4d[h] = d;
          }
        }
        let occ = 0;
        for (let h = 0; h < 4; h++) {
          const H = TAPS[h][0],
            d = Math.max(0, Math.min(H, q4d[h], ground ? Math.max(0, Y + V * H) : H));
          occ += TAPS[h][1] * (1 - d / H);
        }
        out[i] = 1 - 0.86 * occ * A;
      }
    }
    return out;
  }
}
const q4d = new Float64Array(4);

// ---------- 4. clay on a rig ----------
const store = new Map(),
  shades = new Map();
const keep = (m, k, v, n) => {
  m.set(k, v);
  if (m.size > n) m.delete(m.keys().next().value);
  return v;
};
// o.fine 1: small body, finer weave. 2: big body, coarser. o.pose: how to stand while the shading is felt out. o.lod 1: fewer triangles.
// root: the character. rig: { name: Group } (bones). key: what it looks like. form: the same without its colours (the shading is kept per form).
export function sculpt(root, rig, key, draw, o = {}) {
  const names = Object.keys(rig),
    bones = names.map((n) => rig[n]);
  let d = store.get(key);
  if (!d) {
    const c = new Clay(o.lod || 0, o.fine || 0);
    c.names = names;
    draw(c);
    const was = bones.map((b) => [b.position.clone(), b.quaternion.clone(), b.scale.clone()]),
      rel = () => {
        root.updateMatrixWorld(true);
        const inv = root.matrixWorld.clone().invert();
        return bones.map((b) => inv.clone().multiply(b.matrixWorld));
      };
    o.pose?.(rig);
    const form = o.form ?? key;
    let ao = shades.get(form);
    if (!ao || ao.length !== c.n) ao = keep(shades, form, c.shade(rel(), o.ground !== false), 60);
    bones.forEach((b, i) => {
      b.position.copy(was[i][0]);
      b.quaternion.copy(was[i][1]);
      b.scale.copy(was[i][2]);
    });
    const n = c.n,
      C = c.C.slice(0, n * 3),
      mats = rel(),
      box = new T.Box3(),
      v = new T.Vector3(),
      si = new Uint8Array(n * 4),
      sw = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const j = i * 3,
        m = Math.max(C[j], C[j + 1], C[j + 2], 1e-4),
        q = ao[i];
      if (q < 0.999) for (let k = 0; k < 3; k++) C[j + k] *= q * (1 - (1 - q) * 0.55 * (1 - C[j + k] / m)); // shade keeps its colour, like light bouncing inside a toy
      si[i * 4] = c.B[i];
      sw[i * 4] = 255;
      if (i % 3 === 0) box.expandByPoint(v.fromArray(c.P, j).applyMatrix4(mats[c.B[i]]));
    }
    d = keep(store, key, { P: c.P.slice(0, n * 3), N: c.N.slice(0, n * 3), C, K: c.K.slice(0, n * 4), I: n > 65535 ? c.I.slice(0, c.ni) : Uint16Array.from(c.I.subarray(0, c.ni)), si, sw, box }, 90);
  }
  const g = new T.BufferGeometry(),
    A = (n, a, k, nm) => g.setAttribute(n, new T.BufferAttribute(a, k, nm));
  A('position', d.P, 3);
  A('normal', d.N, 3);
  A('color', d.C, 3);
  A('aSk', d.K, 4);
  A('skinIndex', d.si, 4);
  A('skinWeight', d.sw, 4, true);
  g.setIndex(new T.BufferAttribute(d.I, 1));
  g.boundingBox = d.box.clone();
  g.boundingSphere = d.box.getBoundingSphere(new T.Sphere());
  const m = new T.SkinnedMesh(g, skinMat()),
    id = new T.Matrix4(),
    sk = new T.Skeleton(
      bones,
      bones.map(() => id),
    );
  root.add(m);
  m.bind(sk, id);
  m.boundingBox = d.box.clone();
  m.boundingSphere = g.boundingSphere.clone();
  m.boundingSphere.radius *= o.reach || 1.5;
  m.customDepthMaterial = depthMat();
  m.castShadow = o.cast !== false;
  m.receiveShadow = true;
  g.addEventListener('dispose', () => sk.dispose());
  return m;
}
// a prop with no moving parts
export function solid(key, draw, o = {}) {
  const g = new T.Group(),
    m = sculpt(g, { all: new T.Group() }, key, (c) => draw(c.on('all')), o),
    q = new T.Mesh(m.geometry, skinMat());
  q.castShadow = q.receiveShadow = true;
  return q;
}
export function frozen(root) {
  // a still copy of a character, just as it stands now (for the rainbow ghosts)
  const out = new T.Group(),
    v = new T.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const p = o.geometry.attributes.position,
      P = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      o.applyBoneTransform(i, v);
      v.toArray(P, i * 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.setIndex(o.geometry.index.clone());
    g.boundingSphere = o.boundingSphere.clone();
    const m = new T.Mesh(g, skinMat());
    out.add(m);
  });
  return out;
}

// ---------- small helpers for moving things ----------
export const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent?.add(g);
  return g;
};
export const show = (g, on) => {
  g.scale.setScalar(on ? 1 : 0.0001);
};
// a springy number: pull it to a goal and it overshoots a little, like jelly
export function spring(u, k, goal, dt, stiff = 120, damp = 11) {
  const s = (u.sp ||= {}),
    o = (s[k] ||= { x: goal, v: 0 });
  dt = Math.min(dt, 0.1);
  for (let n = Math.max(1, Math.ceil(dt / 0.017)), i = 0, h = dt / n; i < n; i++) {
    o.v += ((goal - o.x) * stiff - o.v * damp) * h;
    o.x += o.v * h;
  }
  return o.x;
}
export const lerp = (a, b, k) => a + (b - a) * k;
export const near = (a, b, dt, speed = 10) => a + (b - a) * (1 - Math.exp(-speed * dt));
export { clamp, sstep };

// ---------- outlines and slices used all over ----------
export const star = (n, a, b, turn = 0) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const r = i % 2 ? b : a,
      q = turn + 1.5708 + (i / (n * 2)) * TAU;
    return [Math.cos(q) * r, Math.sin(q) * r];
  });
export const oval = (a, b, n = 14, e = 2) =>
  Array.from({ length: n }, (_, i) => {
    const q = (i / n) * TAU,
      c = Math.cos(q),
      s = Math.sin(q);
    return [a * Math.sign(c) * Math.pow(Math.abs(c), 2 / e), b * Math.sign(s) * Math.pow(Math.abs(s), 2 / e)];
  });
export const dome = (r, from, to, n = 5) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = lerp(from, to, i / n);
    return [Math.max(0, Math.sin(a) * r), Math.cos(a) * r];
  }); // a slice of a ball, from the bottom up

// ---------- eyes ----------
// a round glassy ball, for the bigger monsters
// bones: eye (blinks nothing, just sits there), pu (turns to look), up and lo (lids)
export function eyeRig(rig, parent, tag, x, y, z) {
  const e = (rig['eye' + tag] = group(parent, x, y, z));
  rig['pu' + tag] = group(e);
  rig['up' + tag] = group(e);
  rig['lo' + tag] = group(e);
  return e;
}
export function eyeClay(c, tag, r, iris, lid, o = {}) {
  const q = 1.5708;
  c.on('eye' + tag).ball(r, r, r, 0, 0, 0, '#fdfcf6', { k: 'eye', b: 3, ao: 0.5, grad: 0.06 });
  c.on('pu' + tag).spin(dome(r * 1.012, o.big || 0.78, 0, 4), 0, 0, 0, '#1a1420', { k: 'ink', rot: [q, 0, 0], seg: 20, occ: false, ao: 0.35, grad: 0 });
  c.spin(dome(r * 1.02, (o.big || 0.78) * 0.86, 0, 4), 0, 0, 0, iris, {
    k: 'ink',
    rot: [q, 0, 0],
    seg: 20,
    occ: false,
    ao: 0.35,
    grad: 0,
    tint: (p, k) => {
      const d = Math.hypot(p[0], p[2]) / r,
        s = 0.62 + 1.1 * d + (p[2] / r) * 0.5;
      k[0] *= s;
      k[1] *= s;
      k[2] *= s;
    },
  });
  c.spin(dome(r * 1.03, (o.big || 0.78) * 0.5, 0, 3), 0, 0, 0, '#0d0b14', { k: 'ink', rot: [q, 0, 0], seg: 16, occ: false, ao: 0, grad: 0 });
  c.ball(r * 0.17, r * 0.19, r * 0.07, r * 0.3, r * 0.36, r * 0.93, '#ffffff', { k: 'shine', occ: false, ao: 0, b: 2, grad: 0 }).ball(
    r * 0.08,
    r * 0.08,
    r * 0.05,
    -r * 0.26,
    -r * 0.3,
    r * 0.96,
    '#ffffff',
    { k: 'shine', glow: 0.35, occ: false, ao: 0, b: 1, grad: 0 },
  );
  const shell = (s) => [[r * 1.07, 0], ...dome(r * 1.07, q, 0, 5).slice(1)].map(([a, b]) => [a, b * s]);
  c.on('up' + tag)
    .spin(shell(1), 0, 0, 0, lid, { k: 'hide', seg: 20, occ: false, ao: 0.7 })
    .ring(r * 1.05, r * 0.06, 0, 0, 0, o.rim || lid, { k: 'hide', seg: 20, sides: 5, occ: false, ao: 0.4 });
  c.on('lo' + tag).spin(shell(1), 0, 0, 0, lid, { k: 'hide', seg: 20, rot: [Math.PI, 0, 0], occ: false, ao: 0.7 });
}
// open 0..1, smile 0..1 pushes the lower lid up, x and y turn the pupil
export function setEye(rig, tag, open, smile, x, y) {
  rig['up' + tag].rotation.x = lerp(0.62, -1.02, open);
  rig['lo' + tag].rotation.x = lerp(1.0, 0.02, Math.max(smile, 0)) - (1 - open) * lerp(0.75, 0.3, smile);
  rig['pu' + tag].rotation.set(-y, x, 0);
}
