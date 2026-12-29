// scenery.js: trees, rocks, flowers and far hills. Decides what stands where, and draws all of it in a handful of draw calls.
// Places never depend on the model files: when a kit file is missing, the same places get simple block shapes.
import * as T from '../vendor/three.module.min.js';
import { kit, loadKit } from './kit.js';
import { U, QUAL } from './look.js';
import { mat, dress } from './gfx.js';
import { hold } from './tex.js';
import { PROPS } from './models.js';
import { SINK } from './terrain.js';

// ---------- what grows in each world ----------
// [piece, how often, smallest, biggest, wall radius, block shape when the kit is missing]
// tall: trees at the back and the sides. mid: rocks and bushes you bump into. low: soft plants. drift: flowers that grow in patches.
// odd: one or two finds per room. hill: big shapes for the far islands. water: things standing in the sea around the islands.
export const PLANTS = [
  {
    tall: [
      ['tree1', 2.2, 0.7, 0.9, 0.36, 'tree'],
      ['tree2', 2.2, 0.66, 0.84, 0.36, 'tree'],
      ['tree4', 1.8, 0.74, 0.94, 0.36, 'tree'],
      ['tree3', 1.8, 0.72, 0.9, 0.36, 'tree'],
    ],
    mid: [
      ['bush1', 3, 0.7, 0.95, 0.42, 'bush'],
      ['bush2', 2, 0.7, 0.95, 0.42, 'bush'],
      ['sapling', 1, 0.78, 0.98, 0.42, 'bush'], // same share and same wall as the bush it took the place of
      ['rock1', 2, 0.7, 1, 0.46, 'rock'],
      ['rock2', 2, 0.7, 1, 0.42, 'rock'],
      ['rock4', 1, 0.8, 1, 0.4, 'rock'],
    ],
    low: [
      ['fern', 4, 0.6, 0.9, 0, 'bush'],
      ['clover', 3, 0.8, 1.1, 0],
      ['tuft', 2, 0.8, 1.1, 0],
      ['mushrooms', 1, 0.8, 1.2, 0, 'glowcap'],
    ],
    drift: [
      ['daisy', 1, 0.8, 1.15, 0, 'flower'],
      ['poppy', 1, 0.8, 1.1, 0, 'flower'],
      ['bluebell', 1, 0.8, 1.15, 0, 'flower'],
    ],
    odd: [
      ['log', 2, 0.85, 1, 0.55, 'rock'],
      ['stump', 2, 0.85, 1.05, 0.5, 'rock'],
      ['rock3', 1, 0.9, 1.1, 0.5, 'rock'],
    ],
    hill: ['cliff'],
  },
  {
    tall: [
      ['palm1', 2.2, 0.85, 1.1, 0.34, 'palm'],
      ['palm3', 1.6, 0.85, 1.05, 0.34, 'palm'],
      ['palm2', 2.2, 0.85, 1.1, 0.34, 'palm'],
    ],
    mid: [
      ['searock1', 3, 0.7, 1.05, 0.46, 'rock'],
      ['searock2', 3, 0.7, 1.05, 0.42, 'rock'],
      ['coral1', 2, 0.9, 1.2, 0.36, 'coral'],
      ['coral2', 1, 0.8, 1.1, 0.4, 'coral'],
      ['coral4', 1, 0.8, 1.1, 0.36, 'coral'],
    ],
    low: [
      ['beachgrass', 6, 0.7, 1.05, 0, 'bush'],
      ['creeper', 4, 0.9, 1.3, 0],
      ['coral3', 1, 0.6, 0.8, 0, 'coral'],
    ],
    drift: [
      ['creeper', 2, 0.9, 1.3, 0, 'flower'],
      ['shells', 1, 0.8, 1.2, 0],
      ['starfish', 1, 0.8, 1.2, 0],
    ],
    odd: [
      ['driftwood', 2, 0.9, 1.1, 0.5, 'rock'],
      ['barrel', 2, 1, 1.15, 0.42, 'rock'],
      ['crabtrap', 1, 1, 1.1, 0.5, 'rock'],
      ['torch', 2, 0.9, 1, 0.24, 'rock'],
      ['umbrella', 1, 0.8, 0.9, 0.26, 'palm'],
    ],
    hill: ['seastack'],
    water: ['seastack'],
  },
  {
    tall: [
      ['mush1', 3, 0.7, 0.95, 0.36, 'shroom'],
      ['mush3', 2, 0.62, 0.82, 0.36, 'shroom'],
      ['mush2', 1, 0.7, 0.9, 0.42, 'shroom'],
      ['twist1', 2, 0.68, 0.86, 0.36, 'tree'],
      ['twist2', 2, 0.72, 0.9, 0.36, 'tree'],
    ],
    mid: [
      ['groverock1', 3, 0.7, 1, 0.46, 'rock'],
      ['groverock2', 2, 0.7, 1, 0.42, 'rock'],
      ['glowcrystal1', 2, 0.6, 0.85, 0.4, 'crystal'],
      ['glowcrystal2', 2, 0.7, 1, 0.34, 'crystal'],
    ],
    low: [
      ['glowfern', 4, 0.55, 0.85, 0, 'bush'],
      ['glowtuft', 3, 0.8, 1.1, 0],
      ['glowlily', 2, 0.8, 1.1, 0, 'glowcap'],
    ],
    drift: [
      ['glowbulb', 2, 0.6, 0.9, 0, 'glowcap'],
      ['glowlily', 1, 0.8, 1.1, 0, 'glowcap'],
    ],
    odd: [
      ['jarpost', 3, 0.85, 1, 0.26, 'glowcap'],
      ['roots', 1, 0.8, 1, 0.55, 'rock'],
      ['jar', 1, 1, 1.2, 0.22, 'glowcap'],
      ['groverock3', 1, 0.9, 1.1, 0.5, 'rock'],
    ],
    hill: ['grovecliff'],
  },
  {
    tall: [
      ['pine1', 3, 0.66, 0.86, 0.36, 'pine'],
      ['pine2', 3, 0.7, 0.95, 0.36, 'pine'],
      ['pine3', 2, 0.85, 1.1, 0.36, 'pine'],
    ],
    mid: [
      ['snowrock1', 3, 0.7, 1, 0.46, 'rock'],
      ['snowrock2', 2, 0.7, 1, 0.42, 'rock'],
      ['frostbush', 3, 0.65, 0.9, 0.42, 'rock'],
      ['ice1', 2, 0.7, 1, 0.42, 'crystal'],
      ['ice2', 1, 0.8, 1.1, 0.36, 'crystal'],
    ],
    low: [
      ['icegrass', 5, 0.8, 1.2, 0],
      ['ice2', 1, 0.45, 0.6, 0, 'crystal'],
    ],
    drift: [['icegrass', 1, 0.8, 1.2, 0]],
    odd: [
      ['snowman', 2, 0.8, 0.95, 0.5, 'rock'],
      ['sled', 1, 0.95, 1.1, 0.5, 'rock'],
      ['lantern', 3, 0.8, 0.95, 0.24, 'pine'],
      ['snowrock3', 1, 0.9, 1.1, 0.5, 'rock'],
    ],
    hill: ['icecliff'],
  },
  {
    tall: [
      ['burnt1', 3, 0.8, 1.05, 0.34, 'deadtree'],
      ['burnt2', 2, 0.85, 1.1, 0.34, 'deadtree'],
      ['basalt1', 3, 0.75, 1.05, 0.5, 'rock'],
    ],
    mid: [
      ['lavarock1', 3, 0.7, 1, 0.46, 'rock'],
      ['lavarock2', 3, 0.7, 1, 0.42, 'rock'],
      ['basalt2', 2, 0.75, 1, 0.46, 'rock'],
      ['embercrystal', 2, 0.65, 0.95, 0.38, 'crystal'],
    ],
    low: [
      ['embergrass', 5, 0.8, 1.2, 0],
      ['fireflower', 2, 0.8, 1.1, 0],
    ],
    drift: [['fireflower', 1, 0.8, 1.15, 0, 'flower']],
    odd: [
      ['brazier', 3, 0.85, 1, 0.45, 'crystal'],
      ['anvil', 1, 0.9, 1, 0.5, 'rock'],
      ['gear', 1, 0.9, 1.1, 0.4, 'rock'],
      ['lavarock3', 1, 0.9, 1.1, 0.5, 'rock'],
    ],
    hill: ['embercliff', 'basalt3'],
    water: ['basalt3', 'embercliff'],
  },
  {
    tall: [
      ['startree1', 2.4, 0.7, 0.9, 0.36, 'tree'],
      ['startree2', 2, 0.75, 0.95, 0.36, 'tree'],
      ['startree3', 1.6, 0.7, 0.88, 0.36, 'tree'],
      ['starcrystal3', 2, 0.6, 0.8, 0.5, 'crystal'],
      ['antenna', 1, 0.9, 1.1, 0.3, 'crystal'],
    ],
    mid: [
      ['moonrock1', 3, 0.7, 1, 0.46, 'rock'],
      ['moonrock2', 2, 0.7, 1, 0.42, 'rock'],
      ['starcrystal1', 2, 0.65, 0.95, 0.42, 'crystal'],
      ['starcrystal2', 2, 0.7, 1, 0.36, 'crystal'],
    ],
    low: [
      ['startuft', 4, 0.8, 1.2, 0],
      ['starflower', 2, 0.7, 1, 0, 'glowcap'],
    ],
    drift: [['starflower', 1, 0.7, 1.05, 0, 'glowcap']],
    odd: [
      ['spacelamp', 3, 0.85, 1, 0.26, 'glowcap'],
      ['panel2', 2, 0.9, 1, 0.5, 'rock'],
      ['pipe2', 1, 0.8, 0.95, 0.4, 'rock'],
      ['dish', 1, 0.8, 0.95, 0.5, 'rock'],
    ],
    hill: ['starcliff'],
    air: ['floatrock1', 'floatrock2'],
  },
];
// the big one-of-a-kind thing of each world: first for the map and the first fight, second (if any) for the boss arena
export const LAND = [
  ['land_treehouse:treehouse', 'land_stonehead:stonehead'],
  ['land_shipwreck:shipwreck'],
  ['land_mushrooms:mushrooms'],
  ['land_icecastle:icecastle'],
  ['land_skullgate:skullgate'],
  ['land_rocket:rocket'],
];
const LANDS = [0.74, 0.86, 0.9, 0.84, 0.86, 0.95],
  SMALL = [0.52, 0.5, 0.68, 0.62, 0.44, 0.66]; // on the title and the map, where all of it has to fit in
// things that light up the ground around them: colour, reach, strength
const SHINE = {
  glowbulb: ['#ff9ae0', 3, 0.8],
  glowlily: ['#9ffbe8', 2.2, 0.55],
  glowcrystal1: ['#ff5fd0', 3.2, 0.9],
  glowcrystal2: ['#6fd8ff', 3, 0.8],
  jarpost: ['#ffe07a', 4.5, 1.3],
  jar: ['#ffe07a', 3.4, 1],
  torch: ['#ff9a3a', 4, 0.8],
  lantern: ['#ffc46a', 4.5, 0.9],
  ice1: ['#8fe3ff', 2.4, 0.2],
  brazier: ['#ff7a2a', 4.8, 1.3],
  embercrystal: ['#ff8a2e', 3, 0.9],
  fireflower: ['#ff9a3a', 1.8, 0.5],
  starcrystal1: ['#7ef0ff', 2.8, 0.5],
  starcrystal2: ['#ff9ae4', 2.6, 0.45],
  starcrystal3: ['#b48aff', 4, 0.6],
  starflower: ['#7ec8ff', 1.8, 0.35],
  spacelamp: ['#cfeaff', 4.4, 0.8],
};
export const pools = (list) =>
  list
    .filter((e) => SHINE[e.k])
    .map((e) => {
      const [c, reach, power] = SHINE[e.k];
      return [e.x, e.z, c, reach * Math.min(1.1, e.s), power];
    });

// ---------- where things stand ----------
const pick = (r, a) => {
  let t = 0;
  for (const e of a) t += e[1];
  let u = r() * t;
  for (const e of a) {
    u -= e[1];
    if (u <= 0) return e;
  }
  return a[0];
};
// The rules: tall things only at the back and the sides, thick groves with gaps between them, flowers in patches,
// and nothing above the shin where he runs and fights. S.solids gets a wall for everything he can bump into.
export function place(S, w, PT, r, n, o = {}) {
  const L = PLANTS[w],
    out = [],
    near = new Map(),
    key = (x, z) => x * 4096 + z;
  const put = (e, x, y, z, more = {}) => {
    const s = e[2] + r() * (e[3] - e[2]);
    out.push({ k: e[0], old: e[5], x, y, z, s, r: r() * 6.283, v: Math.floor(r() * 4), ...more });
    return s;
  };
  const crowded = (x, z, d) => {
    for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (near.has(key(x + i, z + j))) return true;
    return false;
  };
  const wall = (e, x, y, z, high) => {
    near.set(key(x, z), high);
    S.solids.push({ x, z, r: e[4], y0: y, y1: y + (high ? 2 : 0.9) });
  };
  const odds = new Map(), // how many finds each room still gets
    home = S.R[0].type === 'home';
  for (let z = S.z0; z < S.z0 + S.DZ; z++)
    for (let x = S.x0; x < S.x0 + S.WX; x++) {
      const i = S.idx(x, z),
        y = S.H[i];
      if (y === S.VOID || PT[i]) continue;
      if (o.keep?.(x, z)) {
        // on his own island flowers grow along the path. They are low, so he can build on top of them.
        if (home && (PT[i - 1] || PT[i + 1] || PT[i - S.WX] || PT[i + S.WX]) && r() < 0.62)
          for (let k = 0; k < 2; k++) put(pick(r, r() < 0.8 ? L.drift : L.low), x + r() * 0.8 - 0.4, y, z + r() * 0.8 - 0.4, { s: 0.68 });
        continue;
      }
      const rm = S.RM[i],
        far = rm === 900,
        q = far ? null : S.R[rm],
        grove = n(x * 0.24 + 60, z * 0.24 + 7),
        patch = n(x * 0.33 + 17, z * 0.33 + 90),
        u = r(),
        jx = x + r() * 0.7 - 0.35,
        jz = z + r() * 0.7 - 0.35;
      if (far) {
        if (S.isles.some((f) => f.mark && Math.hypot((x - f.cx) / 1.15, z - f.cz + 0.4) < 4.6)) continue;
        farIsland(L, put, r, grove, u, jx, y, jz, crowded(x, z, 1), () => near.set(key(x, z), true));
        continue;
      }
      const dx = (x - q.cx) / q.rx,
        dz = (z - q.cz) / q.rz,
        d = Math.hypot(dx, dz),
        lane = (l, side) => l != null && Math.abs(x - l) < 2.2 && side;
      if (lane(q.in, z > q.cz) || lane(q.in2, z > q.cz) || lane(q.out, z < q.cz) || lane(q.out2, z < q.cz)) {
        if (u < 0.08) put(pick(r, L.low), jx, y, jz, { s: 0.55 });
        continue;
      }
      if (rm === 0 && S.R.length > 1 && z > q.cz + 0.5 && Math.abs(x - q.cx) < 3.8) {
        // where he starts: only low things between him and the camera
        if (u < 0.14) put(pick(r, L.low), jx, y, jz, { s: 0.6 });
        continue;
      }
      if (Math.abs(x - q.cx) > q.rx + 1.5) {
        if (u < 0.4) put(pick(r, u < 0.2 ? L.drift : L.low), jx, y, jz);
        continue;
      } // the little islet with the golden snail
      const mark = q.type === 'menu' || q.type === 'home' ? S.isles.find((f) => f.mark) : null,
        view = mark && dz < -0.2 && Math.abs(x - q.cx - (mark.cx - q.cx) * Math.min(1, (q.cz - z) / (q.cz - mark.cz))) < 4.2;
      const jump = q.nook && (x - q.cx) * Math.sign(q.nook) > q.rx * 0.5 && Math.abs(z - q.nz) < 2.3; // keep his run-up to that islet free
      const back = z < q.cz - q.rz * 0.35 && d > 0.74,
        side = Math.abs(dx) > 0.72 && d > 0.8 && z < q.cz + 1,
        edge = d > 0.8;
      if (!jump && !view && (back || side) && !crowded(x, z, 1) && u < (grove > 0.4 ? 0.7 : 0.3)) {
        const e = pick(r, L.tall);
        put(e, x, y, z, { tall: 1 });
        wall(e, x, y, z, true);
        under(L, put, r, x, y, z);
        continue;
      }
      const left = odds.get(rm) ?? odds.set(rm, q.type === 'boss' || q.type === 'home' ? 3 : 2).get(rm);
      if (!jump && left > 0 && d > 0.7 && d < 0.95 && Math.abs(dx) > 0.45 && !crowded(x, z, 2) && u > 0.9) {
        const e = pick(r, L.odd);
        put(e, x, y, z, { r: r() * 1.6 - 0.8 + (dx > 0 ? -0.5 : 0.5) });
        wall(e, x, y, z, e[4] < 0.3);
        odds.set(rm, left - 1);
        continue;
      }
      if (!jump && d > 0.62 && !crowded(x, z, 1) && u < (edge ? (grove > 0.4 ? 0.36 : 0.22) : 0.05)) {
        const e = pick(r, L.mid);
        put(e, x, y, z);
        wall(e, x, y, z, false);
        if (r() < 0.7) put(pick(r, L.low), jx + 0.7, y, jz + 0.3);
        continue;
      }
      if (patch > 0.6 && d > 0.45 && u < 0.62) {
        const e = L.drift[Math.floor(n(x * 0.09, z * 0.09 + 30) * 2.99) % L.drift.length],
          c = 1 + Math.floor(r() * 2.6);
        for (let k = 0; k < c; k++) put(e, x + r() - 0.5, y, z + r() - 0.5);
        continue;
      }
      if (u < (edge ? 0.5 : d > 0.55 ? 0.2 : 0.06)) put(pick(r, L.low), jx, y, jz, d < 0.55 ? { s: 0.55 } : {});
    }
  if (home) rim(S, w, out);
  around(S, L, w, r, out, o);
  const soft = new Set([...L.low, ...L.drift].map((e) => e[0]));
  return out.filter((e) => !soft.has(e.k) || !onPlanks(S, e.x, e.z, 0.35));
}
// is this spot on the boards of a bridge, or so close that a plant would grow through them?
export function onPlanks(S, x, z, more = 0) {
  for (const g of S.G || []) {
    if (g.kind === 'jump' || z > g.za - 0.12 + more || z < g.zb + 0.12 - more) continue;
    for (const l of g.kind === 'fork' ? [g.lane - 5, g.lane + 5] : [g.lane]) if (Math.abs(x - l) < 1.5 + more) return true;
  }
  return false;
}
// lamps around his own island, or a garden fence where there are no lamps
const RIM = [null, 'torch', 'jarpost', 'lantern', 'brazier', 'spacelamp'];
function rim(S, w, out) {
  const k = RIM[w];
  for (const a of k ? [-2.2, -1.45, -0.8, 0.8, 1.45, 2.2] : [-1.02, -0.8, -0.58, -0.36, 0.36, 0.58, 0.8, 1.02]) {
    let d = 0.98;
    while (d > 0.8 && S.h(Math.sin(a) * 14 * d * 1.07, Math.cos(a) * 12 * d * 1.07) === S.VOID) d -= 0.02;
    const x = Math.sin(a) * 14 * d,
      z = Math.cos(a) * 12 * d;
    out.push({ k: k || 'fence', x, y: S.h(x, z), z, s: 1, r: k ? a : a * 1.1, v: 0 });
    S.solids.push({ x, z, r: k ? 0.3 : 0.9, y0: 0, y1: k ? 2 : 0.9 });
  }
}
// ferns and flowers gather at the foot of a tree
function under(L, put, r, x, y, z) {
  const c = 1 + Math.floor(r() * 3);
  for (let k = 0; k < c; k++) {
    const a = r() * 6.283;
    put(pick(r, r() < 0.65 ? L.low : L.drift), x + Math.cos(a) * 0.85, y, z + Math.sin(a) * 0.85);
  }
}
function farIsland(L, put, r, grove, u, x, y, z, crowded, took) {
  if (!crowded && u < 0.08 + grove * 0.42) {
    took();
    const big = r() < 0.8;
    put(pick(r, big ? L.tall : L.mid), x, y, z, { far: 1, tall: big ? 1 : 0 });
  } else if (u > 0.93) put(pick(r, L.mid), x, y, z, { far: 1 });
}
// what stands off the islands: hills on the horizon, rocks in the sea, stones that float
function around(S, L, w, r, out, o) {
  const add = (k, x, y, z, s, turn) => out.push({ k, x, y, z, s, r: turn, far: 1, v: 0 }),
    any = (a) => a[Math.floor(r() * a.length)];
  for (const f of S.isles)
    if (f.mark) out.push({ k: LAND[w][f.boss && LAND[w][1] ? 1 : 0], x: f.cx, y: f.y - 0.06, z: f.cz - 0.4, s: (f.small ? SMALL : LANDS)[w], r: f.turn, mark: 1, v: 0 });
    else if (f.rx > 5.5)
      for (let i = 0; i < 2; i++) add(any(L.hill), f.cx + (r() - 0.5) * f.rx * 0.9, f.y - 0.4, f.cz - f.rz * (0.25 + r() * 0.4), 0.7 + r() * 0.5, r() - 0.5);
  if (L.water)
    for (const q of S.R)
      for (let i = 0; i < 3; i++) {
        const s = i % 2 ? 1 : -1,
          x = q.cx + s * (q.rx + 7 + r() * 16),
          z = q.cz + (r() - 0.5) * 22;
        if (S.near(x, z, 5)) continue;
        add(any(L.water), x, S.W.sea.y - 1.1 - r() * 0.8, z, 0.5 + r() * 0.8, r() * 6.283);
      }
  if (L.air)
    for (const q of S.R)
      for (let i = 0; i < 3; i++) {
        const s = i % 2 ? 1 : -1,
          x = q.cx + s * (q.rx + 4 + r() * 7),
          z = q.cz - q.rz * r();
        if (!S.near(x, z, 2)) add(any(L.air), x, q.y - 1.5 + r() * 3.5, z, 0.7 + r() * 0.8, r() * 6.283);
      }
}

// ---------- kit materials in our light ----------
// Leaves go away one by one with distance, long before anyone could see them pop: every leaf card has a number (its rank), and shrinks to nothing
// when its tree is too far away for it. The ones that stay grow a little, so the crown keeps its shape.
// LOD: x = how much this quality step allows, y = up to how many metres a tree is complete, z = how many of the leaves throw a shadow.
export const LOD = { value: new T.Vector3(1, 21.5, 0.34) };
const leafShare = (d) => LOD.value.x * Math.min(1, Math.pow(LOD.value.y / Math.max(d, 0.1), 2)); // the same sum as in the shader
const WIND = `#include <begin_vertex>
  #ifdef MERGED
  vec3 rt = root; float isTall = color.a, wn = card.w * 32767.0, rk = floor((abs(wn) + 0.5) / 128.0) / 255.0, keeps = mod(floor((abs(wn) + 0.5) / 128.0), 2.0), beat = fract((abs(wn) + 0.5) / 128.0) * 6.2832; vec3 hang = card.xyz * 8.0;
  if (rk > 0.0) {
    #ifdef SHADE
    float share = uLod.x * (wn > 0.0 ? uLod.z : 1.0);
    #else
    float share = uLod.x * min(1.0, pow(uLod.y / max(distance(cameraPosition, rt), 0.1), 2.0));
    #endif
    transformed += hang * (1.0 - smoothstep(rk * 0.8, rk, share) * (wn > 0.0 && keeps < 0.5 ? min(1.5, pow(max(share, 0.05), -0.36)) : 1.0)); // fronds and whole plants keep their size
  }
  #else
  vec3 rt = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, hang = vec3(0.0); float isTall = 0.0, rk = 0.0, keeps = 0.0, beat = 0.0, wn = 0.0;
  #endif
  { // the wind: slow gusts cross the island and lean whole trees. Every leaf cloud nods to its own beat, and single leaves flutter when a gust comes by
  float wv = color.r, gust = textureLod(uNoise, rt.xz * 0.024 - vec2(uTime * 0.035, uTime * 0.014), 0.0).r - 0.38, me = fract(sin(dot(rt.xz, vec2(12.9898, 78.233))) * 4375.85) * 6.2832, blow = clamp(gust * 2.0 + 0.55, 0.15, 1.4);
  transformed.xz += wv * vec2(0.85, 0.4) * (gust * 0.62 + 0.045 * sin(uTime * 0.83 + me));
  if (beat > 0.0) transformed += wv * 0.05 * blow * vec3(sin(uTime * 1.21 + beat * 3.0 + me), 0.7 * sin(uTime * 1.63 + beat * 5.0 + me), cos(uTime * 1.03 + beat * 4.0 + me));
  else transformed.xz += wv * vec2(sin(uTime * 1.9 + position.x * 1.3 + position.y * 2.1 + rt.x), cos(uTime * 1.6 + position.z * 1.5 + rt.z)) * 0.045;
  #ifndef SHADE
  if (wn > 0.0 && rk > 0.0) transformed += normal * length(hang) * mix(0.07, 0.032, keeps) * blow * blow * sin(uTime * mix(2.1 + 1.7 * fract(rk * 7.3), 1.05 + 0.8 * fract(rk * 7.3), keeps) + rk * 61.0 + beat); // long fronds and petals swing slower than leaves
  #endif
  #ifdef MERGED
  vec2 off = rt.xz - uHero.xz; float dd = length(off) + 0.001, h = position.y - rt.y, push = (1.0 - smoothstep(0.25, 1.1, dd)) * step(abs(rt.y - uHero.y), 1.3) * min(1.0, wv * 5.0) * (1.0 - isTall);
  transformed.xz += off / dd * push * h * 0.9; transformed.y -= push * h * 0.35;
  if (uClear.w > 0.5 && isTall > 0.5 && rt.z > uClear.z + 0.6 && rt.z < uClear.z + 13.0 && abs(rt.x - uClear.x) < 7.5) transformed = vec3(rt.x, -99.0, rt.z);
  #endif
  }`;
// What stands between him and the camera never turns into a pattern of dots. Whole trees close to the camera sink away, single leaves in the
// line of sight shrink to nothing, and things lower than his chest simply stay. Only a trunk right in front of him may still thin out (vDots).
const NEAR = `
  #ifdef MERGED
  vDots = isTall > 0.5 ? (wn > 0.0 && rk > 0.0 && dot(hang, hang) > 0.0 ? 0.0 : 1.0) : 0.5;
  if (isTall > 0.5) {
    transformed = mix(transformed, rt - vec3(0.0, 0.2, 0.0), step(1.5, uSee) * smoothstep(4.2, 5.8, rt.z - uHero.z));
    if (vDots < 0.5) {
      vec3 cp = transformed + hang; float k = 0.0;
      vec3 a1 = uHero + vec3(0.0, 0.9, 0.0), ab = cameraPosition - a1, ap = cp - a1; float t1 = dot(ap, ab) / dot(ab, ab);
      if (t1 > 0.04 && t1 < 1.0) k = 1.0 - smoothstep(1.0 + keeps * 0.8, 1.7 + keeps * 0.9, length(ap - ab * t1)); // a palm crown is wide, so it opens earlier
      if (uTarget.y > -900.0) { ab = cameraPosition - uTarget; ap = cp - uTarget; t1 = dot(ap, ab) / dot(ab, ab); if (t1 > 0.04 && t1 < 1.0) k = max(k, 1.0 - smoothstep(1.7 + keeps * 0.6, 2.4 + keeps * 0.7, length(ap - ab * t1))); }
      transformed += hang * k * min(uSee, 1.0);
    }
  }
  #else
  vDots = 1.0;
  #endif`;
const HEADV = '#include <common>\nuniform float uCurve; attribute vec3 root; attribute vec4 card; uniform vec4 uClear; uniform vec3 uLod, uSunDir, uTarget; uniform float uSee; varying float vDots;\n';
// Leaves do not shade themselves leaf by leaf (that crawls when they move). The big shadow of a cloud above, or of the next tree, still falls on them.
const CALM = `#ifdef USE_SHADOWMAP
  worldPosition.xyz += uSunDir * (wn > 0.0 && rk > 0.0 ? 0.34 : 0.03);
  #endif
  #include <shadowmap_vertex>`;
// Light in the leaves: it wraps softly round a cloud, and shines through where the crown is thin, at the rim and on the side away from the sun.
const GLOW = `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  { vec3 sd = directLight.direction; float nl = dot(normal, sd), nv = clamp(dot(normal, geometryViewDir), 0.0, 1.0), open = smoothstep(0.25, 0.9, vColor.g);
    float wrap = max(0.0, (nl + 0.45) / 1.45) - max(0.0, nl), rim = (1.0 - nv) * (1.0 - nv), toward = pow(clamp(dot(-geometryViewDir, sd), 0.0, 1.0), 3.0), back = clamp(0.45 - nl * 0.75, 0.0, 1.0);
    reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * 0.3183 * open * (wrap * 0.55 + back * (0.10 + 0.95 * rim + 1.4 * toward) * vec3(1.18, 1.12, 0.45)); }
  #endif`;
const TONE = { value: new T.Vector2(1, 1) },
  TONES = [
    [1.32, 1],
    [1.2, 1],
    [1.25, 0.45],
    [1.18, 1],
    [1, 0.8],
    [1.15, 0.8],
  ]; // leaf light, strength of glowing plants
export const CLEAR = { value: new T.Vector4() },
  SOFT = { value: 0.02 }; // SOFT: leaf edges are cut hard when the picture has no smoothing
const GOLD = 'diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.35, 0.95, 0.3), vec3(1.0, 0.62, 0.08) * (0.35 + dot(diffuseColor.rgb, vec3(0.5))), 0.6);\n';
const LEAF = 'diffuseColor.rgb *= uTone.x;\n';
const worn = new Map();
export function wear(m, o = {}) {
  const { world = true, merged = false, gold = false } = o,
    key = m.uuid + world + merged + gold;
  if (worn.has(key)) return worn.get(key);
  const c = m.clone(),
    leaf = !!m.userData.leaf;
  c.userData = { ...m.userData, shared: true };
  c.defines = merged ? { MERGED: '' } : {};
  c.envMapIntensity = 1;
  c.vertexColors = true;
  dress(c, {
    world,
    leaf,
    rim: leaf ? 0.12 : world ? 0.3 : 0.7,
    first: (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n//paint');
      kit.patch(s, c);
      s.uniforms.uClear = CLEAR;
      s.uniforms.uSoft = SOFT;
      s.uniforms.uTone = TONE;
      s.uniforms.uLod = LOD;
      if (leaf) {
        s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', GLOW);
        if (merged) s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', CALM);
      }
      s.fragmentShader = s.fragmentShader
        .replace('//paint', '#include <color_fragment>')
        .replace('if (diffuseColor.a < 0.02) discard;', 'if (diffuseColor.a < uSoft) discard; diffuseColor.a *= 1.0 - 0.76 * fadeW; if (diffuseColor.a < uSoft) discard;') // a trunk in front of him turns to glass, not to dots
        .replace('#include <common>', '#include <common>\nuniform float uSoft; uniform vec2 uTone; varying float vDots; float fadeW = 0.0;');
      s.vertexShader = s.vertexShader.replace('#include <common>', HEADV);
    },
    extra: (V) => (V('#include <begin_vertex>', WIND + NEAR), V('#include <fog_vertex>', '{ ' + SINK + ' }\n#include <fog_vertex>')),
    paint: (gold ? GOLD : '') + (leaf ? LEAF : ''),
  });
  if (merged) {
    const was = c.onBeforeCompile;
    c.onBeforeCompile = (s) => {
      was(s);
      s.fragmentShader = s.fragmentShader
        .replace('float w = covers();', 'float w = covers() * (vDots > 0.75 ? 1.0 : vDots > 0.25 ? smoothstep(0.85, 1.3, vWP.y - uHero.y) : 0.0);')
        .replace('if (uSee > 1.5 && vWP.y', 'if (vDots > 0.25 && vDots < 0.75 && uSee > 1.5 && vWP.y');
      if (leaf) s.fragmentShader = s.fragmentShader.replace(/thin\(w\); \}/, 'fadeW = min(w, 1.0); }');
    };
  }
  if (leaf) {
    const was = c.onBeforeCompile;
    c.onBeforeCompile = (s) => {
      was(s);
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= uTone.y;');
    };
  }
  if (gold) {
    c.emissive = new T.Color(0.32, 0.17, 0.02);
    c.roughness = 0.42;
  }
  c.customProgramCacheKey = () => `kit${world}${merged}${leaf}${gold}`;
  worn.set(key, c);
  return c;
}
// the shadow of the same plant: it sways too, and goes away with it
function shade(m) {
  const key = m.uuid + 'shade';
  if (worn.has(key)) return worn.get(key);
  const d = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    map: m.userData.leaf ? m.map : null,
    alphaTest: m.alphaTest,
    side: T.DoubleSide,
    vertexColors: true,
  });
  d.defines = { MERGED: '', SHADE: '' };
  d.userData = { kit: m.userData.kit, shared: true };
  d.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uClear: CLEAR, uLod: LOD });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 root; attribute vec4 card; uniform vec4 uClear; uniform vec3 uHero, uLod; uniform float uTime; uniform sampler2D uNoise;')
      .replace('#include <begin_vertex>', WIND);
  };
  d.customProgramCacheKey = () => 'kitshade' + !!m.userData.leaf;
  worn.set(key, d);
  return d;
}

// ---------- many pieces in one mesh ----------
// list: { k, x, y, z, s, r, sx, sy, sz, tall }. Gives one { mat, geo, same } for each material. same: near and far use one mesh, its leaves thin out by themselves.
// With thin on, flowers, ferns and the rocks on far islands get a rank too, and leave whole.
export function merge(list, far = false, thin = false, only = null) {
  const by = new Map(),
    rank = (e, p) => (thin && !p.ranked && (!p.far || (e.far && e.tall != null)) ? (0.04 + 0.96 * hash(e.x, e.z)) * (p.far ? 0.35 : 1) : 0);
  for (const e of list) {
    const p = find(e.k);
    if (!p) continue;
    p.ranked ??= !!p.geo.attributes._card;
    const q = far && p.far ? p.far : p,
      ms = [q.mat].flat();
    ms.forEach((m, j) => {
      if (only && !only.has(m)) return;
      let b = by.get(m);
      if (!b) by.set(m, (b = { nv: 0, ni: 0, same: true, parts: [] }));
      const g = ms.length > 1 ? q.geo.groups[j] : { start: 0, count: q.geo.index.count },
        light = e.far && e.tall && p.ranked && ms.length === 1, // a tree on a far island never needs its last leaves
        geo = light ? lighter(q.geo) : q.geo,
        grp = light ? { start: 0, count: geo.index.count } : g;
      b.parts.push([geo, grp, e, rank(e, p)]);
      b.nv += geo.attributes.position.count;
      b.ni += grp.count;
      if (p.far) b.same = false;
    });
  }
  return [...by].map(([m, b]) => ({ mat: m, geo: weld(b), same: b.same }));
}
const RK = (w) => Math.floor((Math.abs(w) * 32767 + 0.5) / 128); // 0..255
// a copy of a tree without the leaves that go first, for places he only ever sees from afar
const lights = new WeakMap();
function lighter(g, most = 150) {
  let r = lights.get(g);
  if (r) return r;
  const w = g.attributes._card.array,
    ix = g.index.array,
    to = new Int32Array(w.length / 4).fill(-1),
    from = [],
    tri = [];
  for (let i = 0; i < ix.length; i += 3) {
    if (RK(w[ix[i] * 4 + 3]) >= most) continue;
    for (let j = 0; j < 3; j++) {
      const v = ix[i + j];
      if (to[v] < 0) to[v] = from.push(v) - 1;
      tri.push(to[v]);
    }
  }
  r = new T.BufferGeometry();
  for (const k in g.attributes) {
    const { array: a, itemSize: n } = g.attributes[k],
      o = new Float32Array(from.length * n);
    from.forEach((v, i) => o.set(a.subarray(v * n, v * n + n), i * n));
    r.setAttribute(k, new T.BufferAttribute(o, n));
  }
  r.setIndex(tri);
  lights.set(g, r);
  return r;
}
const hash = (a, b) => {
  const v = Math.sin(a * 91.7 + b * 47.3) * 9631.7;
  return v - Math.floor(v);
};
function weld({ nv, ni, parts }) {
  const P = new Float32Array(nv * 3),
    N = new Int8Array(nv * 4),
    UV = new Float32Array(nv * 2),
    C = new Uint8Array(nv * 4),
    RT = new Float32Array(nv * 3),
    CD = new Int16Array(nv * 4),
    I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni),
    box = new T.Box3(),
    upTo = new Uint32Array(257), // corners of everything with a rank below this
    H = 32767 / 8;
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  // first count how many triangles every rank has, then put them in that order
  for (const [g, grp, , rank] of parts) {
    const ix = g.index.array,
      w = g.attributes._card?.array;
    if (rank || !w) {
      upTo[(rank ? Math.max(1, Math.round(rank * 255)) : 0) + 1] += grp.count;
      continue;
    }
    for (let i = grp.start; i < grp.start + grp.count; i += 3) upTo[RK(w[ix[i] * 4 + 3]) + 1] += 3;
  }
  for (let i = 1; i < 257; i++) upTo[i] += upTo[i - 1];
  const at = upTo.slice();
  let v = 0;
  for (const [g, grp, e, rank] of parts) {
    const p = g.attributes.position.array,
      cnt = p.length / 3,
      n = g.attributes.normal.array,
      uv = g.attributes.uv.array,
      c = g.attributes.color.array,
      w = g.attributes._card?.array,
      cs = Math.cos(e.r || 0),
      sn = Math.sin(e.r || 0),
      s = e.s ?? 1,
      sx = s * (e.sx || 1),
      sy = s * (e.sy || 1),
      sz = s * (e.sz || 1),
      tall = e.tall ? 255 : 0,
      own = w && e.tall ? (hash(e.z, e.x) - 0.5) * 150 : 0, // no two trees have quite the same green
      whole = rank ? -(Math.max(1, Math.round(rank * 255)) * 128) : 0,
      idx = g.index.array;
    for (let i = 0; i < cnt; i++) {
      const a = i * 3,
        o = (v + i) * 3,
        q = (v + i) * 4,
        X = p[a] * sx,
        Z = p[a + 2] * sz,
        x = X * cs + Z * sn + e.x,
        y = p[a + 1] * sy + e.y,
        z = Z * cs - X * sn + e.z;
      P[o] = x;
      P[o + 1] = y;
      P[o + 2] = z;
      if (x < lo[0]) lo[0] = x;
      if (y < lo[1]) lo[1] = y;
      if (z < lo[2]) lo[2] = z;
      if (x > hi[0]) hi[0] = x;
      if (y > hi[1]) hi[1] = y;
      if (z > hi[2]) hi[2] = z;
      N[q] = (n[a] * cs + n[a + 2] * sn) * 127;
      N[q + 1] = n[a + 1] * 127;
      N[q + 2] = (n[a + 2] * cs - n[a] * sn) * 127;
      C[q] = c[a] * 255;
      C[q + 1] = c[a + 1] * 255;
      C[q + 2] = Math.max(0, Math.min(255, c[a + 2] * 255 + own));
      C[q + 3] = tall;
      RT[o] = e.x;
      RT[o + 1] = e.y;
      RT[o + 2] = e.z;
      if (whole) {
        CD[q] = (e.x - x) * H;
        CD[q + 1] = (e.y - y) * H;
        CD[q + 2] = (e.z - z) * H;
        CD[q + 3] = whole;
      } else if (w) {
        const hx = w[q - v * 4] * 4 * sx,
          hz = w[q - v * 4 + 2] * 4 * sz;
        CD[q] = (hx * cs + hz * sn) * H;
        CD[q + 1] = w[q - v * 4 + 1] * 4 * sy * H;
        CD[q + 2] = (hz * cs - hx * sn) * H;
        CD[q + 3] = Math.round(w[q - v * 4 + 3] * 32767);
      }
    }
    UV.set(uv, v * 2);
    for (let i = grp.start; i < grp.start + grp.count; i += 3) {
      const k = whole ? -whole / 128 : w ? RK(w[idx[i] * 4 + 3]) : 0,
        o = at[k];
      I[o] = idx[i] + v;
      I[o + 1] = idx[i + 1] + v;
      I[o + 2] = idx[i + 2] + v;
      at[k] = o + 3;
    }
    v += cnt;
  }
  const g = new T.BufferGeometry(),
    set = (k, a, size, norm) => g.setAttribute(k, new T.BufferAttribute(a, size, norm));
  set('position', P, 3);
  set('normal', N, 4, true);
  set('uv', UV, 2);
  set('color', C, 4, true);
  set('root', RT, 3);
  set('card', CD, 4, true);
  g.setIndex(new T.BufferAttribute(I, 1));
  g.boundingBox = box.set(new T.Vector3(...lo), new T.Vector3(...hi));
  g.boundingSphere = box.getBoundingSphere(new T.Sphere());
  g.userData.upTo = upTo;
  return g;
}
// draw only what this share of the leaves needs (a leaf is gone when the share falls to 0.8 of its rank)
const upTo = (g, share) => g.setDrawRange(0, g.userData.upTo[Math.max(1, Math.min(256, Math.ceil(share * 1.25 * 255) + 1))]);
// the same shape with a draw range of its own, for the shadow
function twin(g) {
  const t = new T.BufferGeometry();
  for (const k in g.attributes) t.setAttribute(k, g.attributes[k]);
  t.setIndex(g.index);
  t.boundingBox = g.boundingBox;
  t.boundingSphere = g.boundingSphere;
  t.userData = g.userData;
  return t;
}

// ---------- draw ----------
const STRIP = 12,
  CLOSE = 21; // scenery is cut into strips. Strips further than CLOSE from the camera use the light models.
export function draw(S, list) {
  const g = new T.Group(),
    by = new Map();
  S.strips = [];
  const left = [];
  for (const e of list) {
    if (!has(e.k)) {
      left.push(e);
      continue;
    }
    const k = e.mark ? 'mark' + e.z : e.far ? 'far' + Math.floor(e.z / 26) + (e.x < S.R[0].cx ? 'l' : 'r') : Math.floor(e.z / STRIP);
    (by.get(k) || by.set(k, []).get(k)).push(e);
  }
  for (const [k, a] of by) {
    const far = String(k).startsWith('far'),
      box = new T.Box3(),
      st = { near: [], far: [], all: [], cast: [], box, mark: String(k).startsWith('mark'), close: String(k).startsWith('mark') ? (S.R.length === 1 ? 64 : 36) : CLOSE };
    const add = (geo, m, into, throws) => {
      const x = new T.Mesh(geo, wear(m, { merged: true }));
      x.receiveShadow = true;
      x.visible = false;
      into.push(x);
      g.add(x);
      box.union(geo.boundingBox);
      if (!throws) return;
      const c = new T.Mesh(twin(geo), x.material);
      c.customDepthMaterial = shade(m);
      c.castShadow = true;
      c.visible = false;
      st.cast.push(c);
      g.add(c);
    };
    const two = new Set(); // materials with a full and a light version
    for (const { mat: m, geo, same } of merge(a, true, true)) add(geo, m, same || far ? st.all : st.far, !far), same || two.add(m);
    if (!far && two.size) for (const { mat: m, geo } of merge(a, false, true, two)) add(geo, m, st.near);
    S.strips.push(st);
  }
  if (left.length) blocks(S, left, g);
  return g;
}
// The block shapes from before, for pieces whose file did not come.
const SWAY = { tree: 0.012, palm: 0.02, pine: 0.008, flower: 0.14, bush: 0.03, coral: 0.05 },
  GLOWS = { glowcap: 0.9, crystal: 0.5 };
function blocks(S, list, g) {
  const M = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    p = new T.Vector3(),
    sc = new T.Vector3(),
    by = new Map(),
    W = S.W;
  for (const e of list)
    if (e.old) {
      const k = `${e.old}:${e.old === 'flower' ? e.v % W.flowers.length : 0}:${Math.floor(e.z / 18)}`;
      (by.get(k) || by.set(k, []).get(k)).push(e);
    }
  for (const [k, a] of by) {
    const [t, v] = k.split(':'),
      m = new T.InstancedMesh(PROPS[t](W.p, W.flowers[+v]).geo(), mat({ sway: SWAY[t] || 0, glow: GLOWS[t] || 0, rough: 0.85 }), a.length);
    a.forEach((e, i) => {
      q.setFromAxisAngle(up, e.r);
      M.compose(p.set(e.x, e.y, e.z), q, sc.setScalar(e.tall ? e.s * 1.25 : e.s));
      m.setMatrixAt(i, M);
    });
    m.castShadow = t !== 'flower' && !a[0].far;
    m.receiveShadow = true;
    m.computeBoundingSphere();
    g.add(m);
  }
}
// near, light or nothing: asked for every frame. cast(true) shows only the shadow shapes, for the shadow picture.
// Lighter steps draw fewer leaves and small plants, and use the light models closer by.
const SMALLS = [1, 0.75, 0.5, 0.3],
  NEARBY = [1, 0.72, 0, 0];
export function show(S, cam, frustum) {
  LOD.value.x = SMALLS[QUAL.level];
  SOFT.value = QUAL.level > 1 ? 0.5 : 0.02; // these steps have no smoothing inside a pixel, so a leaf edge is there or not
  for (const q of S.strips || []) {
    const close = q.close * (q.mark ? 1 : NEARBY[QUAL.level]), // the landmark is one thing only: it keeps its good shape on every step
      d = q.box.distanceToPoint(cam.position),
      on = frustum.intersectsBox(q.box) && d < 170,
      near = q.near.length > 0 && d < close,
      share = leafShare(d);
    for (const m of q.near) m.visible = on && near;
    for (const m of q.far) m.visible = on && !near;
    for (const m of q.all) m.visible = on;
    if (on) for (const a of [near ? q.near : q.far, q.all]) for (const m of a) upTo(m.geometry, share);
    q.d = d;
  }
}
export function cast(S, on) {
  for (const q of S.strips || [])
    for (const m of q.cast) {
      m.visible = on && q.d < (QUAL.level > 1 ? 24 : 30);
      if (m.visible) upTo(m.geometry, LOD.value.x);
    }
}

// ---------- loading ----------
// Some light models poke out past their full model by a hair, and the file format turns such a point over to the far side. Turn it back.
// (The cause is in art/kitlib.py: numbers above 32767. Harmless once that is fixed.)
function mend(name) {
  const p = kit.piece(name);
  if (!p.far) return;
  const lo = p.geo.boundingBox.min.toArray(),
    k = Math.max(...p.size.toArray()),
    at = p.far.geo.attributes.position,
    a = at.array;
  let n = 0;
  for (let i = 0; i < a.length; i++)
    if (a[i] < lo[i % 3] - k / 2) {
      a[i] += (k * 65536) / 32767;
      n++;
    }
  if (n) {
    p.far.geo.computeBoundingBox();
    p.far.geo.computeBoundingSphere();
  }
}
// Two files may use the same name for different things, so each file keeps its own list. 'land_rocket:rocket' names the file too.
const TOUCH = matchMedia('(pointer: coarse)').matches;
const own = new Map();
let here = '';
const find = (n) => {
  const [f, k] = n.split(':');
  return k ? own.get(f)?.get(k) : own.get(here)?.get(n) || own.get('shared')?.get(n);
};
export const has = (n) => !!find(n);
const loading = new Map(),
  mended = (f) => (k) => {
    if (k) {
      kit.names(f).forEach(mend);
      own.set(f, new Map(kit.names(f).map((n) => [n, kit.piece(n)])));
    }
    return k;
  },
  load = (f) => loading.get(f) || loading.set(f, loadKit(f).then(mended(f))).get(f);
export { load };
const file = (w) => 'w' + (w + 1),
  recent = [];
export function want(w, ready, keep = 2, menu = false) {
  if (TOUCH) keep = 1; // tablets have less room
  // asks for the models of a world. ready() when they are here
  const f = (here = file(w)),
    i = recent.indexOf(f);
  if (i >= 0) recent.splice(i, 1);
  recent.push(f);
  while (recent.length > keep) forget(recent.shift());
  TONE.value.set(...TONES[w]);
  const get = (q) =>
      load(q).then((k) => {
        if (!k) loading.delete(q);
        else if (q !== 'shared' && !recent.includes(f)) drop(q); // he has moved on while it was loading
        else if (here === f && q !== 'shared') ready();
      }),
    [mark, bossMark] = LAND[w].map((n) => n.split(':')[0]),
    now = [f, mark],
    soon = ['shared', ...(bossMark ? [bossMark] : [])];
  if (!menu) now.push(...soon.splice(0));
  for (const q of now) hold(get(q));
  // the map does not need crates and boss landmarks: they follow when the picture is there
  if (soon.length) Promise.all(now.map(load)).then(() => soon.forEach((q) => recent.includes(f) && get(q)));
  return kit.names(f).length > 0;
}
function forget(f) {
  for (const n of LAND[+f[1] - 1]) drop(n.split(':')[0]);
  drop(f);
}
function drop(f) {
  kit.drop(f);
  own.delete(f);
  loading.delete(f);
  for (const [k, m] of [...worn])
    if (m.userData.kit === f) {
      m.dispose();
      worn.delete(k);
    }
}
export function kitMB() {
  let b = 0;
  const seen = new Set();
  kit.eachMaterial((m) => {
    for (const k of ['map', 'normalMap', 'emissiveMap', 'roughnessMap']) {
      const i = m[k]?.image;
      if (i && !seen.has(m[k])) {
        seen.add(m[k]);
        b += i.width * i.height * 5.33;
      }
    }
  });
  return b / 1048576;
}
