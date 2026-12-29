// terrain.js: the ground you see. Sculpted from the same height grid the game walks on, so feet always touch what they stand on.
import * as T from '../vendor/three.module.min.js';
import { U, GLSL, LOOK } from './look.js';
import { groundSet, noise } from './tex.js';
import { coastField } from './shore.js';

export const R = 4,
  OUT = 0.34; // grid points per step; how far the soft field reaches out past the hard cells
export const VOID = -99,
  STRIP = 14;
// One entry per world. tones: average colour of ground, second ground, path, cliff. tile: how many steps one picture covers.
// hang: how far the ground hangs over the edge. mix: how much second ground. dry: tint of the patchy places.
const GROUND = [
  {
    tones: ['#78b043', '#8ea04e', '#d3a26c', '#a8703f'],
    tile: [3.4, 4.6, 4.2, 4.4],
    rough: [0.95, 0.95, 0.92, 0.9],
    bump: [0.9, 1.0, 1.0, 1.3],
    hang: 0.24,
    mix: 0,
    dry: [1.28, 1.04, 0.62],
    ledge: 0.8,
  },
  {
    tones: ['#f0d8a8', '#f1d9a9', '#cfac79', '#d8b98a'],
    tile: [3.4, 5.4, 4.4, 2.6],
    rough: [0.92, 0.9, 0.85, 0.86],
    bump: [1.1, 0.9, 1.0, 1.2],
    hang: 0.13,
    mix: 0,
    dry: [0.96, 0.92, 0.86],
    ledge: 1,
    beach: 1,
  },
  {
    tones: ['#2f6f62', '#46706a', '#7d749a', '#56526e'],
    tile: [3.4, 4.4, 3.8, 3.4],
    rough: [0.92, 0.92, 0.85, 0.7],
    bump: [1.1, 1.0, 1.0, 1.2],
    hang: 0.3,
    mix: -0.02,
    dry: [0.7, 0.92, 1.35],
    ledge: 1,
  },
  {
    tones: ['#e9f1fa', '#d9e4f2', '#abd2ea', '#8ba6c9'],
    tile: [5.2, 5.0, 3.6, 4.6],
    rough: [0.62, 0.66, 0.28, 0.6],
    bump: [1.0, 0.8, 0.7, 1.2],
    hang: 0.36,
    mix: -0.12,
    dry: [0.9, 0.96, 1.06],
    ledge: 1,
    frost: 1,
  },
  {
    tones: ['#5b4f55', '#5e4744', '#a06a4c', '#4a3d43'],
    tile: [4.4, 4.0, 3.4, 4.2],
    rough: [0.72, 0.9, 0.9, 0.7],
    bump: [1.3, 1.1, 1.1, 1.4],
    hang: 0.1,
    mix: 0.02,
    dry: [1.25, 0.86, 0.78],
    ledge: 0.3,
    heat: 1,
  },
  {
    tones: ['#a9abc6', '#8d88a6', '#c4bdd6', '#4d4b70'],
    tile: [6.0, 5.0, 6.4, 4.6],
    rough: [0.4, 0.85, 0.36, 0.55],
    bump: [0.8, 1.0, 0.9, 1.3],
    hang: 0.14,
    mix: 0.09,
    dry: [1.06, 0.94, 1.1],
    ledge: 0.9,
    veins: 1,
    space: 1,
  },
];
// ---------- fields: smooth versions of the height grid ----------
const KERNEL = (() => {
  const s = 0.42 * R,
    k = [];
  let t = 0;
  for (let i = -5; i <= 5; i++) {
    const v = Math.exp((-i * i) / (2 * s * s));
    k.push(v);
    t += v;
  }
  return k.map((v) => v / t);
})();
function blur(src, w, h, times = 1) {
  let a = src;
  for (let q = 0; q < times; q++) {
    const b = new Float32Array(w * h),
      c = new Float32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = 0;
        for (let i = -5; i <= 5; i++) {
          const X = x + i;
          if (X >= 0 && X < w) v += a[y * w + X] * KERNEL[i + 5];
        }
        b[y * w + x] = v;
      }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = 0;
        for (let i = -5; i <= 5; i++) {
          const Y = y + i;
          if (Y >= 0 && Y < h) v += b[Y * w + x] * KERNEL[i + 5];
        }
        c[y * w + x] = v;
      }
    a = c;
  }
  return a;
}
// every island is one lump of touching cells
function lumps(S) {
  const { H, WX, DZ } = S,
    id = new Int16Array(WX * DZ).fill(-1),
    out = [];
  for (let i = 0; i < H.length; i++) {
    if (H[i] === VOID || id[i] >= 0) continue;
    const c = { id: out.length, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, lo: 1e9, hi: -1e9, n: 0, far: S.RM[i] === 900 },
      q = [i];
    id[i] = c.id;
    while (q.length) {
      const j = q.pop(),
        x = j % WX,
        z = (j / WX) | 0;
      c.n++;
      c.x0 = Math.min(c.x0, x);
      c.x1 = Math.max(c.x1, x);
      c.z0 = Math.min(c.z0, z);
      c.z1 = Math.max(c.z1, z);
      c.lo = Math.min(c.lo, H[j]);
      c.hi = Math.max(c.hi, H[j]);
      for (let dz = -1; dz < 2; dz++)
        for (let dx = -1; dx < 2; dx++) {
          const X = x + dx,
            Z = z + dz;
          if (X < 0 || Z < 0 || X >= WX || Z >= DZ) continue;
          const k = Z * WX + X;
          if (H[k] !== VOID && id[k] < 0) {
            id[k] = c.id;
            q.push(k);
          }
        }
    }
    out.push(c);
  }
  return { id, out };
}

// ---------- from a field to a flat top and its outline ----------
function outline(F, w, h, X, Z, cover) {
  // marching squares. Returns triangles for the top and closed loops for the rim
  const pts = [],
    tri = [],
    corner = new Int32Array(w * h).fill(-1),
    eh = new Int32Array(w * h).fill(-1),
    ev = new Int32Array(w * h).fill(-1),
    next = new Map();
  const C = (i, j) => {
    const k = j * w + i;
    if (corner[k] < 0) {
      corner[k] = pts.length / 2;
      pts.push(X(i), Z(j));
    }
    return corner[k];
  };
  const EH = (i, j) => {
    const k = j * w + i;
    if (eh[k] < 0) {
      const a = F[k],
        b = F[k + 1],
        t = (OUT - a) / (b - a);
      eh[k] = pts.length / 2;
      pts.push(X(i + t), Z(j));
    }
    return eh[k];
  };
  const EV = (i, j) => {
    const k = j * w + i;
    if (ev[k] < 0) {
      const a = F[k],
        b = F[k + w],
        t = (OUT - a) / (b - a);
      ev[k] = pts.length / 2;
      pts.push(X(i), Z(j + t));
    }
    return ev[k];
  };
  // Flat ground needs few triangles: whole 4 x 4 blocks become one square, a hair too big so no cracks can show between neighbours.
  const done = new Uint8Array(w * h);
  for (let j = 0; j + 4 < h; j += 4)
    for (let i = 0; i + 4 < w; i += 4) {
      let full = true;
      for (let b = 0; b <= 4 && full; b++) for (let a = 0; a <= 4; a++) if (F[(j + b) * w + i + a] < OUT || (cover && cover[(j + b) * w + i + a] > 0.5)) full = false;
      if (!full) continue;
      for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) done[(j + b) * w + i + a] = 1;
      const n = pts.length / 2, e = 0.012;
      pts.push(X(i) - e, Z(j) - e, X(i + 4) + e, Z(j) - e, X(i + 4) + e, Z(j + 4) + e, X(i) - e, Z(j + 4) + e);
      tri.push(n, n + 3, n + 2, n, n + 2, n + 1);
    }
  for (let j = 0; j < h - 1; j++)
    for (let i = 0; i < w - 1; i++) {
      if (done[j * w + i]) continue;
      const k = j * w + i,
        a = F[k] >= OUT,
        b = F[k + 1] >= OUT,
        c = F[k + w + 1] >= OUT,
        d = F[k + w] >= OUT;
      if (!a && !b && !c && !d) continue;
      if (cover && cover[k] > 0.5 && cover[k + 1] > 0.5 && cover[k + w] > 0.5 && cover[k + w + 1] > 0.5) continue; // the next step up hides it
      if (a && b && c && d) {
        const p = C(i, j),
          q = C(i + 1, j),
          r = C(i + 1, j + 1),
          s = C(i, j + 1);
        tri.push(p, s, r, p, r, q);
        continue;
      }
      const walk = [
        [a, () => C(i, j)],
        [a !== b, () => EH(i, j), a],
        [b, () => C(i + 1, j)],
        [b !== c, () => EV(i + 1, j), b],
        [c, () => C(i + 1, j + 1)],
        [c !== d, () => EH(i, j + 1), c],
        [d, () => C(i, j + 1)],
        [d !== a, () => EV(i, j), d],
      ];
      const polys =
        a && c && !b && !d
          ? [
              [0, 1, 7],
              [3, 4, 5],
            ]
          : b && d && !a && !c
            ? [
                [1, 2, 3],
                [5, 6, 7],
              ]
            : [[0, 1, 2, 3, 4, 5, 6, 7]];
      for (const P of polys) {
        const v = [],
          cut = [];
        for (const q of P)
          if (walk[q][0]) {
            const id = walk[q][1]();
            v.push(id);
            if (q & 1) cut.push([id, walk[q][2]]);
          }
        for (let q = 1; q < v.length - 1; q++) tri.push(v[0], v[q + 1], v[q]);
        if (cut.length === 2) {
          const [p, q] = cut;
          if (p[1]) next.set(p[0], q[0]);
          else next.set(q[0], p[0]);
        }
      }
    }
  const loops = [];
  while (next.size) {
    const s = next.keys().next().value,
      l = [];
    let p = s;
    while (next.has(p)) {
      const q = next.get(p);
      next.delete(p);
      l.push(pts[p * 2], pts[p * 2 + 1]);
      p = q;
    }
    if (l.length > 12) loops.push(l);
  }
  return { pts, tri, loops };
}

// ---------- rims, cliffs and the rock below ----------
const LIP = [
  [0, 0],
  [0.06, -0.018],
  [0.115, -0.07],
  [0.14, -0.16],
]; // a soft rounded edge: outwards, down
function profile(kind, o) {
  // rows of [out, down, roughness of the rock, how far it follows the smooth direction]
  const rows = LIP.map(([a, b], i) => [a, b, i * 0.012, 0]);
  if (kind === 'ledge')
    return o.beach
      ? // layers of sandstone, one standing out a little further than the other, and blown sand at the foot
        [...rows, [0.09, -0.235, 0.05, 0], [0.15, -0.29, 0.06, 0], [0.17, -0.43, 0.07, 0], [0.11, -0.5, 0.06, 0], [0.19, -0.555, 0.07, 0], [0.22, -0.74, 0.07, 0], [0.16, -0.81, 0.06, 0], [0.27, -0.88, 0.05, 0], [0.42, -0.97, 0.03, 0], [0.7, -1.04, 0, 0]]
      : [...rows, [0.08, -0.28, 0.05, 0], [0.05, -0.46, 0.09, 0], [0.07, -0.68, 0.09, 0], [0.12, -0.88, 0.06, 0], [0.2, -1.06, 0.03, 0]];
  if (kind === 'beach')
    return [
      ...rows,
      [0.09, -0.225, 0.045, 0],
      [0.15, -0.28, 0.05, 0],
      [0.17, -0.4, 0.05, 0],
      [0.24, -0.49, 0.04, 0.05],
      [0.4, -0.57, 0.02, 0.1], // from here a flat strip of beach. The sea comes and goes on it
      [0.64, -0.655, 0.02, 0.2],
      [0.95, -0.75, 0.02, 0.35],
      [1.4, -0.87, 0.02, 0.55],
      [2.1, -1.06, 0.02, 0.8],
      [3.1, -1.42, 0.02, 1],
      [4.2, -1.95, 0.02, 1],
    ];
  if (kind === 'shore') return [...rows, [0.06, -0.3, 0.08, 0], [0.04, -0.52, 0.12, 0], [0.1, -0.76, 0.14, 0], [0.24, -0.98, 0.14, 0.2], [0.5, -1.3, 0.1, 0.4]];
  const n = o.far ? 6 : 10,
    T0 = o.deep;
  rows.push([0.07, -0.3, 0.07, 0]);
  for (let i = 0; i < n; i++) {
    const k = (i + 1) / n,
      y = 0.3 + (T0 - 0.3) * Math.pow(k, 1.25);
    rows.push([0.05 - o.half * (o.far ? 0.5 : 0.2) * Math.pow(k, 2.0), -y, 0.1 + 0.32 * Math.min(1, k * 2.2), Math.min(1, k * 1.6)]);
  }
  return rows;
}
// how far down the beach is, this far out from the rim
function slope(rows, d) {
  let i = 1;
  while (i < rows.length - 1 && (rows[i][0] < d || rows[i][0] < 0.24)) i++;
  const [a, b] = rows[i - 1], [c, e] = rows[i];
  return b + (e - b) * Math.max(0, Math.min(1, (d - a) / (c - a || 1)));
}
function wall(B, loop, F, w, h, g, y, rows, n, o) {
  let P = loop;
  if (o.far) {
    P = [];
    for (let i = 0; i < loop.length; i += 4) P.push(loop[i], loop[i + 1]);
  }
  const N = P.length / 2,
    m = rows.length;
  if (N < 4) return;
  const at = (x, z, F2 = F) => {
    const i = Math.max(0, Math.min(w - 2, (x - g.x) * R)),
      j = Math.max(0, Math.min(h - 2, (z - g.z) * R)),
      a = i | 0,
      b = j | 0,
      u = i - a,
      v = j - b,
      k = b * w + a;
    return (F2[k] * (1 - u) + F2[k + 1] * u) * (1 - v) + (F2[k + w] * (1 - u) + F2[k + w + 1] * u) * v;
  };
  const nx = new Float32Array(N),
    nz = new Float32Array(N),
    sx = new Float32Array(N),
    sz = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const x = P[i * 2],
      z = P[i * 2 + 1],
      a = at(x - 0.2, z) - at(x + 0.2, z),
      b = at(x, z - 0.2) - at(x, z + 0.2),
      l = Math.hypot(a, b) || 1;
    nx[i] = a / l;
    nz[i] = b / l;
  }
  const W2 = Math.min(10, (N / 4) | 0);
  for (let i = 0; i < N; i++) {
    let a = 0,
      b = 0;
    for (let k = -W2; k <= W2; k++) {
      const j = (i + k + N) % N;
      a += nx[j];
      b += nz[j];
    }
    const l = Math.hypot(a, b) || 1;
    sx[i] = a / l;
    sz[i] = b / l;
  }
  const base = B.pos.length / 3,
    pos = new Float32Array(N * m * 3),
    nor = new Float32Array(N * m * 3);
  for (let k = 0; k < m; k++) {
    const [out, dn, rg, sm] = rows[k];
    for (let i = 0; i < N; i++) {
      const x = P[i * 2],
        z = P[i * 2 + 1],
        ax = nx[i] * (1 - sm) + sx[i] * sm,
        az = nz[i] * (1 - sm) + sz[i] * sm;
      let d = out;
      if (rg > 0.03) {
        const lay = Math.floor((dn + n(x * 0.25, z * 0.25) * 0.5) / 0.46),
          s = n(lay * 3.7 + 11, 5.3) - 0.5;
        d += rg * ((n(x * 1.15 + dn * 2.1, z * 1.15 - dn * 1.3) - 0.5) * 1.7 + (n(x * 0.42 + dn, z * 0.42 + 9) - 0.5) * 1.3 + s * 0.9);
      }
      if (o.under && out > 0.2) while (d > 0.1 && at(x + ax * (d + 0.06), z + az * (d + 0.06), o.under) < OUT) d -= 0.07; // sand at the foot of a step never sticks out over the edge of the step below
      const q = (k * N + i) * 3;
      pos[q] = x + ax * d;
      pos[q + 1] = y + dn + (rg > 0.05 ? (n(x * 0.8 + 3, z * 0.8 + dn * 3) - 0.5) * 0.12 : 0);
      pos[q + 2] = z + az * d;
      if (o.sea && out > 0.3) pos[q + 1] = y + slope(rows, Math.max(0.24, o.sea.at(pos[q], pos[q + 2]) + (d - out)));
    }
  }
  for (let k = 0; k < m; k++)
    for (let i = 0; i < N; i++) {
      const a = (k * N + ((i + 1) % N)) * 3,
        b = (k * N + ((i + N - 1) % N)) * 3,
        c = (Math.min(m - 1, k + 1) * N + i) * 3,
        d = (Math.max(0, k - 1) * N + i) * 3,
        q = (k * N + i) * 3,
        ux = pos[a] - pos[b],
        uy = pos[a + 1] - pos[b + 1],
        uz = pos[a + 2] - pos[b + 2],
        vx = pos[c] - pos[d],
        vy = pos[c + 1] - pos[d + 1],
        vz = pos[c + 2] - pos[d + 2];
      let X = uy * vz - uz * vy,
        Y = uz * vx - ux * vz,
        Z = ux * vy - uy * vx;
      if (X * nx[i] + Z * nz[i] + (k < 4 ? Y : 0) < 0) {
        X = -X;
        Y = -Y;
        Z = -Z;
      }
      if (o.sea && rows[k][0] > 0.3) {
        // on the beach the lean comes from the shore distance too, so inner corners have no fold
        const x = pos[q], z = pos[q + 2], e = 0.2, f = (a, b) => slope(rows, Math.max(0.24, o.sea.at(a, b)));
        X = f(x - e, z) - f(x + e, z);
        Y = 2 * e;
        Z = f(x, z - e) - f(x, z + e);
      }
      const l = Math.hypot(X, Y, Z) || 1;
      if (k === 0) {
        nor[q + 1] = 1;
        continue;
      }
      nor[q] = X / l;
      nor[q + 1] = Y / l;
      nor[q + 2] = Z / l;
    }
  for (const v of pos) B.pos.push(v);
  for (const v of nor) B.nor.push(v);
  const last = rows[m - 1][1];
  for (let k = 0; k < m; k++) for (let i = 0; i < N; i++) B.inf.push(-rows[k][1], o.kind === 'ledge' ? 1 - 0.5 * Math.pow(rows[k][1] / last, 3) : 1);
  let turn = 0;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    turn += (P[j * 2 + 1] - P[i * 2 + 1]) * nx[i] - (P[j * 2] - P[i * 2]) * nz[i];
  }
  const flip = turn < 0; // which way round the outline runs
  for (let k = 0; k < m - 1; k++)
    for (let i = 0; i < N; i++) {
      const a = base + k * N + i,
        b = base + k * N + ((i + 1) % N),
        c = a + N,
        d = b + N;
      if (flip) B.ind.push(a, c, b, b, c, d);
      else B.ind.push(a, b, c, b, d, c);
    }
  // the light version for the lower quality steps: the rim stays, further down only every second point is used
  const tri = (a, b, c) => (flip ? B.lite.push(a, c, b) : B.lite.push(a, b, c)),
    p = (k, i) => base + k * N + (i % N),
    keep = [];
  for (let k = 0; k < m; k++) if (k < 3 || k === m - 1 || (k % 2 === 0 && k < m - 2)) keep.push(k);
  for (let q = 0; q < keep.length - 1; q++) {
    const k = keep[q],
      l = keep[q + 1],
      step = q < 1 ? 1 : 2;
    for (let i = 0; i < N; i += step) {
      const j = Math.min(N, i + step),
        mid = i + 1;
      if (q === 1 && j - i === 2) {
        tri(p(k, i), p(k, mid), p(l, i));
        tri(p(k, mid), p(k, j), p(l, j));
        tri(p(k, mid), p(l, j), p(l, i));
      } else {
        tri(p(k, i), p(k, j), p(l, i));
        tri(p(k, j), p(l, j), p(l, i));
      }
    }
  }
}
export function groundLevel(S, k) {
  for (const { mesh } of S.seen || []) {
    const { full, lite } = mesh.geometry.userData;
    if (lite) mesh.geometry.setIndex(k ? lite : full);
  }
}

// ---------- only draw what the camera can see ----------
// The camera looks down, so islands further on are above the top of the screen. Tight boxes find that out, round bounds do not.
export function track(S, mesh, casts) {
  const b = new T.Box3();
  if (mesh.isInstancedMesh) {
    mesh.computeBoundingBox();
    b.copy(mesh.boundingBox);
    mesh.computeBoundingSphere();
  } else {
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
    b.copy(mesh.geometry.boundingBox);
  }
  if (casts) b.expandByVector(new T.Vector3(3, 0, 2.5));
  S.seen.push({ mesh, b });
  return mesh; // a tree just outside the picture may still throw its shadow into it
}
export const FR = new T.Frustum();
const PM = new T.Matrix4();
export function cull(S, cam) {
  FR.setFromProjectionMatrix(PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  S.tick?.(cam); // water and lava draw their waves before the picture starts
  const far = LOOK[S.w].far[1];
  for (const q of S.seen) {
    const d = q.b.distanceToPoint(cam.position);
    q.mesh.visible = FR.intersectsBox(q.b) && d < far;
    if (q.thin && q.mesh.visible) q.thin(d);
  }
}

// ---------- build ----------
const side = () => ({ pos: [], nor: [], inf: [], ind: [], lite: [] });
let old = []; // pictures made for the last island, thrown away when the next one is built
export const throwaway = (t) => {
  old.push(t);
  return t;
};
export function buildGround(S, w, PT, n) {
  const G = GROUND[w],
    { WX, DZ, x0, z0, H } = S,
    gw = WX * R,
    gh = DZ * R,
    big = new Float32Array(gw * gh),
    mask = new Uint8Array(gw * gh * 4),
    { id, out } = lumps(S),
    strips = new Map(),
    rims = [],
    coast = [],
    later = [], // beaches wait until the whole coast is known
    sea = S.W.sea;
  const land = new Uint8Array(gw * gh);
  for (const c of out) {
    const px = 2,
      i0 = Math.max(0, (c.x0 - px) * R),
      i1 = Math.min(gw, (c.x1 + 1 + px) * R),
      j0 = Math.max(0, (c.z0 - px) * R),
      j1 = Math.min(gh, (c.z1 + 1 + px) * R),
      fw = i1 - i0,
      fh = j1 - j0,
      key = c.far ? 'far' + Math.floor((z0 + (c.z0 + c.z1) / 2) / (STRIP * 2)) : Math.floor((z0 + (c.z0 + c.z1) / 2) / STRIP),
      g = { x: x0 - 0.5 + (i0 + 0.5) / R, z: z0 - 0.5 + (j0 + 0.5) / R },
      X = (i) => g.x + i / R,
      Z = (j) => g.z + j / R;
    let B = strips.get(key);
    if (!B) strips.set(key, (B = { top: { pos: [], ind: [] }, ledge: side(), deep: side() }));
    const cell = (i, j) => {
        const k = (((j0 + j) / R) | 0) * WX + (((i0 + i) / R) | 0);
        return id[k] === c.id ? H[k] : VOID;
      },
      wob = new Float32Array(fw * fh);
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) wob[j * fw + i] = (n(X(i) * 1.1 + 5, Z(j) * 1.1) - 0.5) * 0.12;
    const field = (L) => {
      const m = new Float32Array(fw * fh);
      for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) m[j * fw + i] = cell(i, j) >= L ? 1 : 0;
      const f = blur(m, fw, fh);
      for (let i = 0; i < f.length; i++) if (f[i] > 0.02) f[i] += wob[i];
      return f;
    };
    let F = field(c.lo),
      under = null;
    const half = Math.min(c.x1 - c.x0, c.z1 - c.z0) / 2 + 0.5;
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) if (F[j * fw + i] >= OUT) land[(j0 + j) * gw + i0 + i] = 1;
    for (let L = c.lo; L <= c.hi; L++) {
      const up = L < c.hi ? field(L + 1) : null,
        { pts, tri, loops } = outline(F, fw, fh, X, Z, up),
        b0 = B.top.pos.length / 3;
      for (let i = 0; i < pts.length; i += 2) B.top.pos.push(pts[i], L, pts[i + 1]);
      for (const t of tri) B.top.ind.push(b0 + t);
      const kind = L > c.lo ? 'ledge' : sea ? (G.beach ? 'beach' : 'shore') : 'deep',
        o = { under, far: c.far, half, deep: c.far ? 1.6 + half * 0.9 : 5.2 + half * 0.35, beach: G.beach, kind },
        rows = profile(kind, o);
      for (const l of loops) {
        const into = kind === 'ledge' && !c.far ? B.ledge : B.deep, f = F;
        if (kind === 'beach') later.push((sea) => wall(into, l, f, fw, fh, g, L, rows, n, { ...o, sea }));
        else wall(into, l, F, fw, fh, g, L, rows, n, o);
        if (!c.far) rims.push({ l, y: L });
        if (L === c.lo) coast.push(l);
      }
      // the mask: path, distance from the rim, shade at the foot of a ledge
      for (let j = 0; j < fh; j++)
        for (let i = 0; i < fw; i++) {
          const k = j * fw + i,
            q = (j0 + j) * gw + i0 + i,
            hh = cell(i, j);
          if (hh === L || (hh < L && F[k] > 0.2)) {
            mask[q * 4 + 1] = Math.max(0, Math.min(1, (F[k] - 0.34) * 1.6)) * 255;
            mask[q * 4 + 2] = up ? Math.max(0, Math.min(1, up[k] * 2)) * 255 : 0;
          }
        }
      under = F;
      F = up;
    }
  }
  S.look = { G, mask, gw, gh, land, rims, coast, R };
  if (sea) S.look.field = coastField(S, S.look);
  for (const f of later) f(S.look.field);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) big[j * gw + i] = PT[((j / R) | 0) * WX + ((i / R) | 0)];
  const path = blur(big, gw, gh),
    play = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      const k = ((j / R) | 0) * WX + ((i / R) | 0),
        q = S.R[S.RM[k]];
      if (q) {
        const x = x0 - 0.5 + (i + 0.5) / R,
          z = z0 - 0.5 + (j + 0.5) / R;
        play[j * gw + i] = Math.max(0, Math.min(1, (0.78 - Math.hypot((x - q.cx) / q.rx, (z - q.cz) / q.rz)) * 5));
      }
      mask[(j * gw + i) * 4] = Math.min(1, path[j * gw + i]) * 255;
      mask[(j * gw + i) * 4 + 3] = play[j * gw + i] * 255;
    }
  const mt = new T.DataTexture(mask, gw, gh);
  mt.magFilter = mt.minFilter = T.LinearFilter;
  mt.needsUpdate = true;
  setGround(w, G, mt, S);
  const root = new T.Group();
  for (const t of old) t.dispose();
  old = [mt];
  S.seen = [];
  for (const B of strips.values()) {
    const a = new T.BufferGeometry();
    a.setAttribute('position', new T.Float32BufferAttribute(B.top.pos, 3));
    a.setIndex(B.top.ind);
    const top = track(S, new T.Mesh(a, topMat()));
    top.receiveShadow = true;
    root.add(top);
    for (const s of [B.ledge, B.deep]) {
      if (!s.ind.length) continue;
      const b = new T.BufferGeometry();
      b.setAttribute('position', new T.Float32BufferAttribute(s.pos, 3));
      b.setAttribute('normal', new T.Float32BufferAttribute(s.nor, 3));
      b.setAttribute('inf', new T.Float32BufferAttribute(s.inf, 2));
      b.setIndex(s.ind);
      if (s === B.deep) b.userData = { full: b.index, lite: new T.BufferGeometry().setIndex(s.lite).index };
      const m = track(S, new T.Mesh(b, cliffMat()), s === B.ledge);
      m.castShadow = s === B.ledge;
      m.receiveShadow = true;
      root.add(m);
    }
  }
  return root;
}

// far islands sink with the water around them
export const SINK = `if (uCurve > 0.0) { vec3 q0 = mvPosition.xyz * mat3(viewMatrix); float f0 = max(0.0, length(q0.xz) - 40.0); mvPosition.xyz -= viewMatrix[1].xyz * uCurve * f0 * f0; gl_Position = projectionMatrix * mvPosition; }`;
// ---------- ground materials: the same two for every world, only the numbers change ----------
export const UG = {
  uAlb: { value: null },
  uNrm: { value: null },
  uMask: { value: null },
  uMaskBox: { value: new T.Vector4() },
  uTile: { value: new T.Vector4() },
  uRough4: { value: new T.Vector4() },
  uBump4: { value: new T.Vector4() },
  uDry: { value: new T.Vector3() },
  uGk: { value: new T.Vector4() },
  uGf: { value: new T.Vector4() },
  uSeaY: { value: -50 },
};
function setGround(w, G, mt, S) {
  const set = groundSet(w, G.tones);
  UG.uAlb.value = set.alb;
  UG.uNrm.value = set.nrm;
  UG.uMask.value = mt;
  UG.uMaskBox.value.set(S.x0 - 0.5, S.z0 - 0.5, 1 / S.WX, 1 / S.DZ);
  UG.uTile.value.set(...G.tile);
  UG.uRough4.value.set(...G.rough);
  UG.uBump4.value.set(...G.bump);
  UG.uDry.value.set(...G.dry);
  UG.uGk.value.set(G.hang, G.mix, G.ledge, G.space || 0);
  UG.uGf.value.set(G.beach || 0, G.heat || 0, G.veins || 0, G.frost || 0);
  UG.uSeaY.value = S.W.sea ? S.W.sea.y : -50;
  U.uNoise.value = noise();
}
const HEAD = `uniform float uTime; uniform sampler2D uNoise, uMask; uniform highp sampler2DArray uAlb, uNrm; uniform vec4 uMaskBox, uTile, uRough4, uBump4, uGk, uGf;
  uniform vec3 uDry; uniform float uSeaY; varying vec3 vWP; varying vec3 vGN; varying vec2 vInf; float pathV = 0.0;
${GLSL.awake} ${GLSL.shade} ${GLSL.pools} ${GLSL.feet} ${GLSL.duskVars} ${GLSL.inWay}
vec3 macro(vec3 c, vec2 p){ float b = texture2D(uNoise, p * 0.0127 + 0.3).r, d = texture2D(uNoise, p * 0.047).r; c *= 0.82 + 0.36 * b;
  return mix(c, c * uDry, smoothstep(0.48, 0.8, d) * 0.55); }
vec2 mood; float shadeV, roughV, glowV; vec3 normalV;
vec3 bumpN(vec3 t, float k, vec3 X, vec3 Y, vec3 N){ vec2 q = (t.xy * 2.0 - 1.0) * k; return normalize(X * q.x + Y * q.y + N * sqrt(max(0.05, 1.0 - dot(q, q)))); }`;
const TOP = `{ if (vWP.y > uHero.y + 0.06 && vWP.y < uHero.y + 3.5) thin(covers());
  vec2 p = vWP.xz; vec4 mk = texture2D(uMask, (p - uMaskBox.xy) * uMaskBox.zw), nz = texture2D(uNoise, p * 0.047); vec2 ua = p / uTile.x, ub = vec2(-p.y, p.x) / uTile.y, up = p / uTile.z;
  vec3 na = texture(uNrm, vec3(ua, 0.0)).rgb, nb = texture(uNrm, vec3(ub, 1.0)).rgb, np = texture(uNrm, vec3(up, 2.0)).rgb;
  float fine = texture2D(uNoise, p * 0.19).g, wb = nz.r * 0.55 + nz.g * 0.45 + uGk.y + (0.5 - mk.g) * 0.12 + mk.b * 0.14; if (uGf.x > 0.5) wb = nz.r * 0.5 + nz.g * 0.5 + 0.10 - 0.55 * (1.0 - mk.g) - 0.5 * mk.b; /* wind ripples only on open flat sand */
    wb = smoothstep(0.5, 0.64, wb + (nb.b - na.b) * 0.1); float hb = mix(na.b, nb.b, wb);
  float wp = mk.r + (fine - 0.5) * 0.5 * (1.0 - abs(mk.r * 2.0 - 1.0)); wp = smoothstep(0.38, 0.62, wp + (np.b - hb) * 0.14); pathV = wp;
  vec3 c = mix(mix(texture(uAlb, vec3(ua, 0.0)).rgb, texture(uAlb, vec3(ub, 1.0)).rgb, wb), texture(uAlb, vec3(up, 2.0)).rgb, wp); c = macro(c, p); float h = mix(hb, np.b, wp);
  c *= (0.8 + 0.3 * h) * (1.0 - 0.42 * mk.b) * (1.0 - 0.22 * smoothstep(0.5, 0.0, abs(wp - 0.5)) * (1.0 - uGf.w));
  if (uGf.y > 0.5) c = mix(c, dot(c, vec3(0.3, 0.59, 0.11)) * vec3(0.95, 0.93, 1.22), (0.8 - 0.45 * wb) * (1.0 - wp)); /* cool dark stone, so the fire looks hot */
  vec3 a = bumpN(na, uBump4.x, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, -1.0), vec3(0.0, 1.0, 0.0)), b = bumpN(nb, uBump4.y, vec3(0.0, 0.0, -1.0), vec3(-1.0, 0.0, 0.0),
    vec3(0.0, 1.0, 0.0)), q = bumpN(np, uBump4.z, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, -1.0), vec3(0.0, 1.0, 0.0));
  normalV = normalize(mix(mix(a, b, wb), q, wp)); vec2 e = vec2(0.6, 0.0); float g0 = texture2D(uNoise, p * 0.06).r;
    normalV = normalize(normalV + vec3(g0 - texture2D(uNoise, (p + e.xy) * 0.06).r, 0.0, g0 - texture2D(uNoise, (p + e.yx) * 0.06).r) * 1.1);
  roughV = mix(mix(uRough4.x, uRough4.y, wb), uRough4.z, wp); glowV = uGf.z * wp * smoothstep(0.62, 0.95, dot(c, vec3(0.33))) * 0.0;
  if (uGk.w > 0.5) { // the space station: no two floor plates are the same
    vec2 id = floor(p), f = p - id - 0.5, big = vec2(4.0, 3.0), bp = p + vec2(0.0, 1.5 * mod(floor(p.x / 4.0), 2.0)), bi = floor(bp / big), bf = bp - bi * big; float h1 = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5), h2 = fract(h1 * 71.7), h3 = fract(sin(dot(bi, vec2(39.35, 11.13))) * 24634.6);
    float o8 = max(max(abs(f.x), abs(f.y)), (abs(f.x) + abs(f.y)) * 0.7071), sea = min(min(bf.x, big.x - bf.x), min(bf.y, big.y - bf.y)), on = (1.0 - wb) * (1.0 - wp), rub = texture2D(uNoise, p * vec2(0.9, 0.13) + h2).b, dirt = texture2D(uNoise, p * 0.11 + 0.4).r;
    vec3 k = c * mix(mix(vec3(0.62, 0.62, 0.86), vec3(0.5, 0.66, 0.84), step(0.45, h3)), vec3(0.78, 0.66, 0.9), step(0.76, h3)) * (0.84 + 0.3 * h1); // hull panels in three tones
    float old = step(h2, 0.17) * smoothstep(0.47, 0.44, o8); k = mix(k, vec3(0.13, 0.11, 0.2) + vec3(0.22, 0.14, 0.11) * smoothstep(0.5, 0.75, rub), old * 0.85); k *= 1.0 - 0.3 * smoothstep(0.55, 0.8, rub) * (1.0 - old); // worn plates, scratches
    k *= 1.0 - 0.72 * smoothstep(0.075, 0.035, sea); float dust = smoothstep(0.5, 0.72, dirt + (fine - 0.5) * 0.3); k = mix(k, vec3(0.42, 0.27, 0.5) * (0.7 + 0.5 * fine), dust * 0.7); c = mix(c, k, on); normalV = normalize(mix(normalV, vec3(0.0, 1.0, 0.0), dust * 0.6 * on)); roughV = mix(roughV, 0.24 + 0.4 * dust, on * 0.8);
    float lamp = step(0.93, h1) * smoothstep(0.03, 0.012, abs(o8 - 0.33)) * (0.6 + 0.4 * sin(uTime * 1.3 + h2 * 40.0)), strip = step(0.6, h3) * step(h3, 0.86) * smoothstep(0.03, 0.012, abs(sea - 0.012));
    vec2 rq = p / uTile.z * 6.0, rf = fract(rq) - 0.5; float spot1 = smoothstep(0.17, 0.12, length(rf)), run = fract(rq.y * 0.11 + uTime * 0.22); glowV = (lamp * 1.1 + strip * 0.55) * on * (1.0 - dust) + wp * spot1 * (0.35 + 2.0 * smoothstep(0.7, 1.0, run)); // lights run along the path and show the way
    c = mix(c, c * vec3(0.84, 0.82, 1.0), wp); }
  diffuseColor.rgb = c * feet(p); }`;
const CLIFF = `{ if (vWP.y > uHero.y + 0.06 && vWP.y < uHero.y + 3.5) thin(covers());
  vec3 N = normalize(vGN); vec2 w = pow(abs(N.xz) + 0.001, vec2(5.0)); w /= w.x + w.y; float sx = N.x < 0.0 ? -1.0 : 1.0, sz = N.z < 0.0 ? -1.0 : 1.0;
    vec2 ux = vec2(-vWP.z * sx, -vWP.y), uz = vec2(vWP.x * sz, -vWP.y); float below = vInf.x;
  vec3 rx = texture(uAlb, vec3(ux / uTile.w, 3.0)).rgb, rz = texture(uAlb, vec3(uz / uTile.w, 3.0)).rgb, qx = texture(uNrm, vec3(ux / uTile.w, 3.0)).rgb,
    qz = texture(uNrm, vec3(uz / uTile.w, 3.0)).rgb; vec3 rock = rx * w.x + rz * w.y; float h = qx.b * w.x + qz.b * w.y;
  vec3 X = vec3(0.0, 0.0, -sx), Z = vec3(sz, 0.0, 0.0), Y = vec3(0.0, 1.0, 0.0); vec3 rn = normalize(bumpN(qx, uBump4.w, X, Y, N) * w.x + bumpN(qz, uBump4.w, Z, Y, N) * w.y);
  float n1 = texture2D(uNoise, vWP.xz * 0.085 + vec2(0.0, vWP.y * 0.02 + 0.4)).g, n2 = texture2D(uNoise, vWP.xz * 0.29 + 0.2).g, big = texture2D(uNoise,
    vWP.xz * 0.02 + vWP.y * 0.05).r; rock *= (0.72 + 0.45 * h) * (0.8 + 0.42 * big);
  // the ground hangs over the rim, and lies on every little ledge
  vec2 gu = (N.y > 0.7 ? vWP.xz : w.x > 0.5 ? ux : uz) / uTile.x; vec3 gn = texture(uNrm, vec3(gu, 0.0)).rgb, gc = macro(texture(uAlb, vec3(gu, 0.0)).rgb, vWP.xz);
    float path = texture2D(uMask, (vWP.xz - N.xz * 0.3 - uMaskBox.xy) * uMaskBox.zw).r; gc = mix(gc, texture(uAlb, vec3(gu, 2.0)).rgb, smoothstep(0.35, 0.65, path));
  float hang = uGk.x * (0.35 + 1.0 * n1 + 0.7 * (n2 - 0.4)), g = smoothstep(hang + 0.035, hang - 0.035, below + (0.5 - gn.b) * 0.1);
    float led = smoothstep(0.5, 0.78, rn.y * 0.6 + N.y * 0.6 + (big - 0.5) * 0.3) * uGk.z * smoothstep(5.0, 1.0, below); g = max(g, led);
    if (uGf.y > 0.5) rock = mix(rock, dot(rock, vec3(0.3, 0.59, 0.11)) * vec3(0.95, 0.92, 1.2), 0.7);
    if (uGf.x > 0.5) { // sandstone: old sea floors on top of each other, each with its own colour, a thin dark line between them
      float wave = (n1 - 0.5) * 0.34 + (big - 0.5) * 0.5 + (h - 0.5) * 0.07, ly = (vWP.y + wave) * 5.6, id = floor(ly), f = ly - id, k = fract(sin(id * 12.9898) * 43758.5), k2 = fract(k * 57.3);
      vec3 tone = k < 0.36 ? vec3(0.90, 0.75, 0.54) : k < 0.62 ? vec3(0.78, 0.57, 0.38) : k < 0.86 ? vec3(0.98, 0.89, 0.72) : vec3(0.62, 0.42, 0.29);
      rock *= mix(vec3(0.88, 0.73, 0.54), tone, 0.85) * 1.34; rock *= 1.0 - 0.34 * smoothstep(0.16, 0.0, f) * (0.35 + 0.65 * k2) - 0.10 * smoothstep(0.84, 1.0, f);
      // sand lies on every little step and trickles down in places
      float fall = smoothstep(0.52, 0.78, n1 * 0.75 + n2 * 0.45), s1 = smoothstep(0.40, 0.62, N.y + (gn.b - 0.5) * 0.3 + (big - 0.5) * 0.3); g = max(g * smoothstep(0.35, 0.6, N.y + 0.9 * smoothstep(0.17, 0.09, below)), max(s1, fall * (0.75 + 0.5 * (gn.b - h)))); }
  vec3 c = mix(rock, gc * (0.82 + 0.25 * gn.b), g); c *= 1.0 - 0.5 * (1.0 - g) * exp(-max(0.0, below - hang) * 6.0); c *= vInf.y;
  normalV = normalize(mix(rn, bumpN(gn, uBump4.x * 0.8, normalize(cross(Y, N) + 0.0001), Y, N), g)); roughV = mix(uRough4.w, uRough4.x, g); glowV = 0.0;
  if (uGf.x > 0.5) { float wet = smoothstep(uSeaY + 0.155, uSeaY + 0.085, vWP.y + (n2 - 0.5) * 0.07); c *= mix(vec3(1.0), vec3(0.50, 0.44, 0.40), wet); roughV = mix(roughV, 0.34, wet); normalV = normalize(mix(normalV, N, wet * 0.6)); }
  if (uGf.y > 0.5) glowV = exp(-max(0.0, vWP.y - uSeaY) * 7.0) * (0.13 + 1.35 * (1.0 - h) * (1.0 - h)) * (0.45 + 1.1 * n1) + 0.35 * smoothstep(0.3, 0.05, h) * smoothstep(0.2, -0.6, vWP.y);
  if (uGf.z > 0.5) glowV = pow(smoothstep(0.24, 0.62, dot(rock, vec3(0.33, 0.33, 0.34))), 1.5) * (1.0 - g) * (0.6 + 0.4 * sin(uTime * 0.9 + vWP.x * 0.6 + vWP.y));
  diffuseColor.rgb = c; }`;
function groundMat(cliff) {
  const m = new T.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.defines.GOLDK = cliff ? 3 : 2;
  m.userData.shared = true;
  if (cliff) m.shadowSide = T.DoubleSide;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, UG);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uCurve; varying vec3 vWP, vGN; varying vec2 vInf; ${cliff ? 'attribute vec2 inf;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vWP = position; vInf = ${cliff ? 'inf' : 'vec2(0.0, 1.0)'}; vGN = objectNormal;`)
      .replace('#include <project_vertex>', () => '#include <project_vertex>\n' + SINK);
    if (!cliff) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', () => '#include <common>\n' + HEAD)
      .replace('#include <color_fragment>', () => (cliff ? CLIFF : TOP))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughV;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalV, 0.0)).xyz); mood = awake(vWP.xz); shadeV = cloudShade(vWP.xz);')
      .replace(
        '#include <aomap_fragment>',
        () =>
          'reflectedLight.indirectDiffuse += diffuseColor.rgb * pool(vWP.xz) * exp(-vInf.x * 0.8);\n' +
          GLSL.duskLight.replace('max(K, gold)', 'max(mood.x, gold)').replace('* SH', '* shadeV'),
      )
      .replace(
        '#include <opaque_fragment>',
        () =>
          `if (glowV > 0.0) outgoingLight += glowV * (uGf.y > 0.5 ? vec3(1.7, 0.34, 0.05) : vec3(0.35, 0.85, 2.1)) * (0.3 + 0.7 * mood.x);\n` +
          GLSL.duskOut.replace('dull, outgoingLight, K', 'dull, outgoingLight, mood.x').replace('EDGE', 'mood.y') +
          '\n#include <opaque_fragment>\ngl_FragColor.a = uPlain;',
      );
  };
  m.customProgramCacheKey = () => 'ground' + cliff;
  return m;
}
let topM = null,
  cliffM = null;
const topMat = () => (topM ||= groundMat(false)),
  cliffMat = () => (cliffM ||= groundMat(true));
