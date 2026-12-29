// world.js: the six worlds, and how each floating island gets built.
import { T, mat, surfaces } from './gfx.js';
import { lightScene, QUAL, VIEW, U, NSPLAT } from './look.js';
import { keepSets, askGround } from './tex.js';
import { buildGround, groundLevel, cull, FR } from './terrain.js';
import { place, draw, show, cast, pools, want, kitMB, CLEAR, LAND, load } from './scenery.js';
import './props.js';
import { paintMarks } from './marks.js';
import { life } from './life.js';
import { rays } from './wow.js';
import { View } from './look.js';
import { air, airField } from './air.js';
import { plantGrass, grassLevel } from './grass.js';
import { lightPools, under } from './sea.js';
import { skyScape, skyLevel } from './sky.js';
import { FOE_COL } from './models.js';
import { rng } from './math.js';

export const WORLDS = [
  { name: 'Sunny Stacks', boss: 'Big Burpo', top: ['#7ab546', '#86bf50', '#6da63e'], path: '#d3a26c', dirt: ['#a8703f', '#96623a'], stone: ['#98a0b3', '#878fa3'], sky: { top: '#2f8fea', mid: '#a9ddff', low: '#e6f6ff', sun: '#fff0c0', sunDir: [0.5, 0.42, -0.8] }, fog: ['#bfe6ff', 34, 90], light: ['#fff0cf', 3.3], hemi: ['#cfeaff', '#8fbf6a', 1.55], sun: [-7, 15, 9], p: { wood: '#8a5a35', leaf: '#4fae3f', leaf2: '#67c44b', fruit: '#ff4d4d', blade: '#5cb83c', blade2: '#8fe05a', rock: '#a49d92', rock2: '#8f897f' }, tall: ['tree', 'tree', 'rock'], low: ['bush', 'rock', 'flower', 'flower', 'grass', 'grass', 'grass'], flowers: ['#ff6f91', '#ffffff', '#ffb52e', '#b48aff'], clouds: '#ffffff', horn: 0, critters: ['bunny', 'chick', 'pig', 'fox'] },
  { name: 'Splash Cove', boss: 'Captain Gulpbeard', top: ['#ecd3a0', '#f0dcb0', '#e2c78f'], path: '#cfac79', dirt: ['#c79b63', '#b98c56'], stone: ['#b99f7c', '#a58c6c'], sky: { top: '#1c86dd', mid: '#8fe0f5', low: '#d9fbff', sun: '#fff3c8', sunDir: [-0.5, 0.4, -0.8] }, fog: ['#a5e8f5', 36, 95], light: ['#fff2d2', 3.4], hemi: ['#d5f6ff', '#e8cf97', 1.6], sun: [7, 15, 9], sea: { a: '#2fc4c9', b: '#0a5f94', foam: '#ffffff', y: -0.75 }, p: { leaf: '#3cb04a', leaf2: '#5fcb52', cor: '#ff7a9c', blade: '#8cc63f', blade2: '#c2e86b', rock: '#c9b08c', rock2: '#ad9470', berry: '#ffb52e' }, tall: ['palm', 'palm', 'rock'], low: ['coral', 'rock', 'grass', 'flower', 'coral'], flowers: ['#ff6fa0', '#ffd23f', '#ffffff'], horn: 2, critters: ['crab', 'turtle', 'octo', 'pig'] },
  { name: 'Glow Grove', boss: 'Gloopzilla', top: ['#2f6f62', '#387c6e', '#286155'], path: '#7d749a', dirt: ['#56526e', '#4a4660'], stone: ['#584f86', '#494275'], sky: { top: '#150f3d', mid: '#3d2a78', low: '#6a3f9a', sun: '#c9b6ff', sunDir: [0.3, 0.45, -0.8], stars: 1 }, fog: ['#4b3589', 28, 80], light: ['#b9c0ff', 2.3], hemi: ['#a58cff', '#2f8f78', 1.5], sun: [-6, 15, 8], p: { cap: '#e0507e', dot: '#ffe9f2', wood: '#5a4668', leaf: '#2b8f7a', leaf2: '#3fb894', blade: '#35b48e', blade2: '#6ff0c0', rock: '#625f7e', rock2: '#524f6c', glowc: '#5ff0d0', glowc2: '#c48aff', berry: '#7ef0ff' }, tall: ['shroom', 'shroom', 'tree'], low: ['glowcap', 'glowcap', 'bush', 'grass', 'grass', 'rock'], flowers: ['#7ef0ff', '#ff8fe0'], clouds: '#7a5fc0', night: 1, horn: 2, critters: ['owl', 'frog', 'hedge', 'fox'] },
  { name: 'Frosty Peaks', boss: 'The Abominable Snack-Man', top: ['#e9f1fa', '#f4f8ff', '#dde8f4'], path: '#abd2ea', dirt: ['#8ba6c9', '#7d98bd'], stone: ['#7f9cc4', '#6d8ab4'], sky: { top: '#1d2f6f', mid: '#7d86d8', low: '#ffc6cf', sun: '#ffd9c0', sunDir: [0.5, 0.18, -0.8], stars: 0.5, aurora: 1 }, fog: ['#b9b6ec', 32, 88], light: ['#ffe3d0', 2.7], hemi: ['#b7c8ff', '#c9dcf5', 1.5], sun: [-8, 13, 8], p: { leaf: '#2f7f6d', leaf2: '#3a937c', snow: 1, cry: '#8fe3ff', cry2: '#c8f4ff', rock: '#9db6d8', rock2: '#86a2c9', blade: '#a8cbe8', blade2: '#d8ecfb', berry: '#ff5f7e' }, tall: ['pine', 'pine', 'crystal'], low: ['rock', 'crystal', 'grass', 'grass'], flowers: ['#9fd4ff', '#ffffff'], clouds: '#ffe9f2', snow: 1, horn: 3, critters: ['penguin', 'bear', 'yeti', 'bunny'] },
  { name: 'Ember Forge', boss: 'Sir Scorch-a-Lot', top: ['#544f66', '#5f5973', '#49455a'], path: '#a8715a', dirt: ['#443c52', '#3a3348'], stone: ['#383050', '#302945'], sky: { top: '#2b0f22', mid: '#8a2f2a', low: '#ff8a3c', sun: '#ffb070', sunDir: [0.2, 0.12, -0.9], stars: 0.25 }, fog: ['#80405a', 30, 84], light: ['#ffd8b4', 2.8], hemi: ['#b48ad0', '#8a4a40', 1.5], sun: [-7, 13, 8], sea: { a: '#ff7a1a', b: '#d42a10', foam: '#ffe27a', y: -0.95, lava: 1 }, p: { cry: '#ff8a2e', cry2: '#ffc35a', rock: '#5f5470', rock2: '#4e455f', blade: '#a8573a', blade2: '#e07a3f', leaf: '#8a4a3a', leaf2: '#b05c3e', berry: '#ffd23f' }, tall: ['deadtree', 'crystal', 'rock'], low: ['rock', 'crystal', 'grass', 'rock'], flowers: ['#ffb52e', '#ff5a3c'], embers: 1, horn: 4, critters: ['dragon', 'lava', 'phoenix', 'fox'] },
  { name: 'Starfall Station', boss: 'King Zilch', top: ['#a9abc6', '#b5b7d2', '#9a9cb8'], path: '#c4bdd6', dirt: ['#4d4b70', '#434162'], stone: ['#3f3488', '#352b78'], sky: { top: '#070720', mid: '#1f1450', low: '#5a2a80', sun: '#ff9ae0', sunDir: [-0.4, 0.3, -0.8], stars: 1.6, disc: 0.7 }, fog: ['#2f1d68', 32, 92], light: ['#ffe0ff', 2.8], hemi: ['#a99aff', '#7a5fe0', 1.6], sun: [7, 14, 8], p: { cry: '#7ef0ff', cry2: '#ff9ae4', rock: '#6f6d92', rock2: '#5d5b80', blade: '#c48aff', blade2: '#ff9ae4', leaf: '#c04fd0', leaf2: '#e06ae0', wood: '#5a49b0', fruit: '#7ef0ff', cap: '#39c5ff', dot: '#fff', berry: '#7ef0ff' }, tall: ['crystal', 'tree', 'shroom'], low: ['crystal', 'glowcap', 'grass', 'rock'], flowers: ['#7ef0ff', '#ffd23f'], clouds: '#5a45b0', night: 1, planets: 1, horn: 1, critters: ['alien', 'robo', 'unicorn', 'octo'] },
];
export const foeCol = (w) => FOE_COL[w % FOE_COL.length];

const VOID = -99;
function noise2(seed) { const p = new Uint8Array(512), r = rng(seed); for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 256; i++) p[i + 256] = p[i]; const f = t => t * t * (3 - 2 * t); return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), a = f(x - X), b = f(y - Y), h = (i, j) => p[(p[(X + i) & 255] + Y + j) & 511] / 255; return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b; }; }

// rooms: [{type, r}], gaps between them: 'math' | 'jump' | 'open'
const FAR_MENU = [[-25, -30, 5.5, 4, -7], [-11, -44, 5, 3.6, -7], [4, -56, 6.5, 4.4, -8], [22, -40, 5, 3.8, -8], [40, -34, 5.5, 4, -7], [-44, -38, 6, 4.4, -8]],
  FAR_HOME = [[-30, -36, 6, 4.4, -6], [-9, -50, 5, 3.6, -7], [16, -46, 6, 4.4, -7], [36, -34, 5, 4, -6]];
export function buildStage(scene, w, rooms, gaps, seed, o = {}) {
  const r = rng(seed), W = WORLDS[w], n = noise2(seed + 5), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  let cx = 0, cz = 0, y = 0; const R = [], G = [];
  rooms.forEach((q, i) => {
    const rad = q.r || 8, rx = rad + (q.rx || 0), rz = rad * (q.zs || 0.86);
    if (i) {
      const P = R[i - 1], len = gaps[i - 1].len || 7; cx = P.cx + (o.straight ? 0 : ri(-5, 5)); const lane = Math.round((P.cx + cx) / 2); cz = P.cz - Math.round(P.rz) - len - Math.round(rz) - 1; if (P.rise) y += P.rise;
      const za = P.cz - Math.round(P.rz), zb = cz + Math.round(rz); G.push({ ...gaps[i - 1], i: i - 1, lane, za, zb, y, len: za - zb - 1 }); const fk = gaps[i - 1].kind === 'fork' ? 5 : 0; P.out = lane - fk; q.in = lane - fk; if (fk) { P.out2 = lane + fk; q.in2 = lane + fk; } /* a fork has two ways across */
    }
    R.push({ ...q, id: i, cx, cz, rx, rz, y, in: q.in, in2: q.in2, out: null });
  });
  // side islets and backdrop islands
  const extra = []; for (const q of R) if (q.nook) { const s = q.nook > 0 ? 1 : -1; extra.push({ cx: q.cx + s * (Math.round(q.rx) + 5), cz: q.cz + ri(-2, 1), rx: 2.6, rz: 2.4, y: q.y + 0, nook: 1, of: q.id, s }); q.nx = extra[extra.length - 1].cx; q.nz = extra[extra.length - 1].cz; }
  const isle = (q, s, gap, rx, rz, z, drop) => extra.push({ cx: q.cx + s * (Math.round(q.rx) + gap + rx), cz: q.cz + z, rx, rz, y: q.y - (W.sea ? 0 : drop), far: 1 });
  if (!o.noFar) R.forEach((q, i) => { const b = i % 2 ? 1 : -1; for (const s of [-1, 1]) isle(q, s, ri(8, 12), ri(4, 6), ri(3, 5), ri(-8, 5), ri(4, 7)); isle(q, b, ri(22, 27), ri(8, 11), ri(6, 8), ri(-14, -2), ri(9, 12)); }); // small islands close by, big ones further out and lower
  // title and map: little islands far behind, standing on the horizon. [left or right, how far behind, how wide, how deep, higher or lower]
  if (!o.noFar && R.length === 1) for (const [x, z, rx, rz, y] of R[0].type === 'home' ? FAR_HOME : FAR_MENU) extra.push({ cx: R[0].cx + x, cz: R[0].cz + z, rx, rz, y: R[0].y + (W.sea ? 0 : y), far: 1 });
  // the landmark: on its own islet at the back, as close to the middle of the picture as it can stand without touching a room or a bridge
  const landmark = (q) => {
    if (q.type === 'menu') return extra.push({ cx: q.cx + 5, cz: q.cz - Math.round(q.rz) - 7, rx: 5, rz: 4.2, y: q.y - (W.sea ? 0 : w ? 2 : 3), far: 1, mark: 1, small: 1, turn: -0.3 }); // title and map: a little lower and smaller, so the whole of it fits in the picture
    const RX = 6.4, RZ = 5.2; let best = null;
    for (let z = q.cz - q.rz - 3; z > q.cz - q.rz - 15; z -= 1) for (let x = -16; x <= 16; x += 1) {
      const X = Math.round(q.cx + x), Z = Math.round(z), hit = R.some(p => Math.hypot((X - p.cx) / (p.rx + RX + 2.2), (Z - p.cz) / (p.rz + RZ + 2.2)) < 1) || G.some(g => Z - RZ < g.za + 2 && Z + RZ > g.zb - 2 && Math.abs(X - g.lane) < RX + (g.kind === 'fork' ? 9 : 4)) || extra.some(e => e.nook && Math.hypot(X - e.cx, Z - e.cz) < RX + 5);
      const cost = Math.abs(x) + (q.cz - Z) * 0.55; if (!hit && (!best || cost < best.cost)) best = { cost, X, Z };
    }
    if (best) extra.push({ cx: best.X, cz: best.Z, rx: RX, rz: RZ, y: q.y - (W.sea ? 0 : 1), far: 1, mark: 1, boss: q.type === 'boss', turn: Math.atan2(q.cx - best.X, 14) });
  };
  if (!o.noFar) R.forEach((q, i) => { if (i === 1 || q.type === 'boss' || q.type === 'menu' || q.type === 'home') landmark(q); });
  const all = [...R, ...extra], x0 = Math.floor(Math.min(...all.map(q => q.cx - q.rx))) - 4, x1 = Math.ceil(Math.max(...all.map(q => q.cx + q.rx))) + 4, z0 = Math.floor(Math.min(...all.map(q => q.cz - q.rz))) - 4, z1 = Math.ceil(Math.max(...all.map(q => q.cz + q.rz))) + 4, WX = x1 - x0 + 1, DZ = z1 - z0 + 1;
  const H = new Int16Array(WX * DZ).fill(VOID), RM = new Int16Array(WX * DZ).fill(-1), PT = new Uint8Array(WX * DZ), DE = new Float32Array(WX * DZ), NO = new Uint8Array(WX * DZ), idx = (x, z) => (z - z0) * WX + (x - x0), inb = (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
  const mk = R.length === 1 && R[0].type === 'menu' && extra.find(q => q.small), sight = (x, z) => mk && z < R[0].cz && Math.abs(x - mk.cx * Math.min(1, (R[0].cz - z) / (R[0].cz - mk.cz))) < 4.6; // keep the ground low where he looks at it
  all.forEach((q, qi) => {
    const show = q.type === 'menu' && !q.flat, pad = show ? 4 : 1; // title and map: nobody walks there, so the island may have bays and capes, and no straight sides
    for (let z = Math.floor(q.cz - q.rz) - pad; z <= Math.ceil(q.cz + q.rz) + pad; z++) for (let x = Math.floor(q.cx - q.rx) - pad; x <= Math.ceil(q.cx + q.rx) + pad; x++) {
      if (!inb(x, z)) continue; const dx = (x - q.cx) / q.rx, dz = (z - q.cz) / q.rz, d = Math.sqrt(dx * dx + dz * dz) / (show ? 1.13 : 1) + (n(x * 0.33, z * 0.33) - 0.5) * (show ? 0.3 : 0.42) + (show ? (n(x * 0.15 + 31, z * 0.15 + 12) - 0.5) * 0.4 : 0);
      const ap = (a, b, e) => b != null && x >= Math.min(a, b) - 1 && x <= Math.max(a, b) + 1 && e <= Math.round(q.rz) - 2, inLane = (z >= q.cz && ap(q.in, q.in2, z - q.cz)) || (z <= q.cz && ap(q.out, q.out2, q.cz - z)) || /* solid ground between the two ways, so nobody cuts a corner and falls */ (q.in2 != null && Math.abs(x - q.in2) <= 1 && z >= q.cz && z <= q.cz + Math.round(q.rz)) || (q.out2 != null && Math.abs(x - q.out2) <= 1 && z <= q.cz && z >= q.cz - Math.round(q.rz)) || (q.in != null && Math.abs(x - q.in) <= 1 && z >= q.cz && z <= q.cz + Math.round(q.rz)) || (q.out != null && Math.abs(x - q.out) <= 1 && z <= q.cz && z >= q.cz - Math.round(q.rz));
      if (qi < R.length && !q.far && !show && (z > q.cz + Math.round(q.rz) || z < q.cz - Math.round(q.rz))) continue;
      if (d < 1 || inLane) { let h = q.y; if (!q.far && !q.nook && !q.flat && !inLane && d > 0.72 && z < q.cz + 1 && !sight(x, z)) { const k = n(x * 0.21 + 40, z * 0.21 + 9); if (k > 0.52) h += 1; if (k > 0.68 && d > 0.8) h += 1; } if (q.far) h += n(x * 0.3, z * 0.3) > 0.55 ? 1 : 0; const i = idx(x, z); H[i] = h; NO[i] = q.mark || 0; RM[i] = qi < R.length ? qi : q.nook ? q.of : 900; DE[i] = 2 + Math.max(0, 1 - d) * (q.far ? 5 : 7) + n(x * 0.5, z * 0.5) * 2.4; if (!q.far && !q.nook) { const lx = q.in != null && z > q.cz ? q.in + (q.cx - q.in) * (1 - (z - q.cz) / q.rz) : q.out != null ? q.out + (q.cx - q.out) * (1 - (q.cz - z) / q.rz) : q.cx; const l2 = z > q.cz ? q.in2 : q.out2, lx2 = l2 != null ? l2 + (q.cx - l2) * (1 - Math.abs(z - q.cz) / q.rz) : lx; if (Math.min(Math.abs(x - lx), Math.abs(x - lx2)) < 1.15 + (n(x * 0.7, z * 0.7) - 0.5) && (z > q.cz ? q.in != null : q.out != null)) PT[i] = 1; } }
    }
  });
  if (R.length === 1 && R[0].type === 'home') for (let z = -12; z <= 12; z++) for (let x = -14; x <= 14; x++) { // his own island: a path around his building place, and one up to its door
    const k = n(x * 0.7, z * 0.7) - 0.5, ring = Math.abs(Math.hypot(x / 8.4, z / 6.7) - 1 + (n(x * 0.16 + 5, z * 0.16) - 0.5) * 0.24) * 7.2 + k, up = z > 0 && z < 7 ? Math.abs(x) + k : 9;
    if (inb(x, z) && H[idx(x, z)] > VOID && Math.min(ring, up) < 0.72) PT[idx(x, z)] = 1;
  }
  const S = { W, w, R, G, isles: extra.filter(q => q.far), x0, z0, WX, DZ, H, RM, idx, inb, group: new T.Group(), solids: [], seed, r, VOID };
  S.h = (x, z) => { const X = Math.round(x), Z = Math.round(z); return inb(X, Z) && !NO[idx(X, Z)] ? H[idx(X, Z)] : VOID; }; // nobody can stand on the landmark's islet, so nobody gets stuck there
  S.near = (x, z, d) => { for (let b = -d; b <= d; b += d / 2) for (let a = -d; a <= d; a += d / 2) if (S.h(x + a, z + b) > VOID) return true; return false; }; // is there land close by?
  S.roomAt = (x, z) => { const X = Math.round(x), Z = Math.round(z); return inb(X, Z) ? RM[idx(X, Z)] : -1; };
  const free = (g) => g.traverse(c => { if (!c.geometry?.userData.keep) c.geometry?.dispose(); if (c.isInstancedMesh) c.dispose(); });
  S.rebuild = () => {
    free(S.group); S.group.clear(); S.solids.length = 0; S.shafts = S.puffs = null; CLEAR.value.w = 0; S.group.add(buildGround(S, w, PT, n)); S.list = place(S, w, PT, rng(seed + 77), n, o); S.redress();
    lightPools(S, pools(S.list)); S.group.add(plantGrass(S, w, rng(seed + 99), o), under(S, w, rng(seed + 78)), skyScape(S, w));
    S.setLevel = (k) => { grassLevel(S, k); groundLevel(S, k); skyLevel(S, k); scene.userData.air?.userData.level(k); if (S.shafts) S.shafts.visible = k < 2; if (S.puffs) S.puffs.visible = k < 3; }; S.setLevel(QUAL.level);
  };
  S.redress = () => { if (S.trees) { free(S.trees); S.group.remove(S.trees); } S.group.add(S.trees = draw(S, S.list)); }; // the same places, drawn again when the model files arrive
  want(w, () => { if (S.list && S.group.parent) S.redress(); }, R.length > 1 ? 1 : 2, R[0].type === 'menu'); // while he plays, only this world stays in memory
  VIEW.kitMB = kitMB; keepSets(R.length > 1 ? 1 : 2);
  if (plan(rooms)) { /* rooms with holes get meshed once, after the holes are cut */ } else S.rebuild(); scene.add(S.group); if (o.noFar) { scene.userData.star = { x: 0, z: 0, r: 2.6 }; scene.add(rays()); } let hello = R.length === 1 && R[0].type === 'menu' && R[0].r < 9; const alive = o.noFar ? null : life(S, w, scene); scene.userData.cull = (cam) => { alive?.(cam); if (hello) { hello = false; welcome(); } if (S.seen) { cull(S, cam); show(S, cam, FR); } }; scene.userData.ground = S.h; scene.userData.cast = (on) => cast(S, on); return S;
}

// A world he has not played yet still looks inviting on the map: the colour is already there in the middle, with a golden edge, and only the rim is asleep.
function welcome() {
  if (!(U.uDrain.value > 0) || U.uDrainTint.value.b < 0.6) return;
  U.uDrain.value = 0.55; U.uSea.value = 0.55; U.uSplat.value[NSPLAT - 1].set(0, 0.6, 8.2, 0.5);
}
// Asks for everything the first picture needs, so it all comes in side by side while the page is still starting up.
export function early(w) { askGround(w); for (const f of ['w' + (w + 1), LAND[w][0].split(':')[0]]) load(f); }
View.prototype.paintMarks = paintMarks;
const plan = (rooms) => rooms.some(q => q.type === 'parkour' || q.type === 'stones');
// the win picture: take away anything tall between him and the camera
export function clearView(S, x, z) { CLEAR.value.set(x + 1.5, 0, z, 1); }

export function lightWorld(scene, W, view) { const w = WORLDS.indexOf(W), f = airField(w); air.path = W.path; air.sea = W.sea && !W.sea.lava ? W.sea.a : null; scene.add(f); scene.userData.air = f; return lightScene(scene, w, view); }
// what the colours of each world are made of: 1 wood, 2 stone, 3 leaves, 4 grain
WORLDS.forEach((W, w) => { surfaces(2, W.p.rock, W.p.rock2, ...W.dirt); surfaces(3, W.p.leaf, W.p.leaf2); surfaces([3, 4, 3, 4, 2, 2][w], ...W.top); if (W.p.wood) surfaces(1, W.p.wood); });

// what a stage is made of. Every stage mixes fights, running, building and one special room.
// The special days: five islands you only see on Today.
export const DAYPLAN = {
  cup: () => [[{ type: 'start', r: 5 }, { type: 'soccer', r: 8, cup: 1 }, { type: 'soccer', r: 8, cup: 2 }, { type: 'soccer', r: 8, cup: 3 }, { type: 'end', r: 5 }], ['open', 'jump', 'jump', 'open']],
  rematch: () => [[{ type: 'start', r: 5 }, { type: 'arena', waves: [2], r: 8, power: 1, loose: 1 }, { type: 'boss', r: 11, flat: 1 }, { type: 'end', r: 5 }], ['jump', 'open', 'open']],
  climb: () => [[{ type: 'start', r: 5 }, { type: 'parkour', r: 7, zs: 2.1 }, { type: 'stones', r: 8 }, { type: 'parkour', r: 7, zs: 2.1 }, { type: 'stones', r: 8 }, { type: 'end', r: 5 }], ['open', 'open', 'open', 'open', 'open']],
  party: () => [[{ type: 'start', r: 5 }, { type: 'arena', waves: [2], r: 9, party: 3, flat: 1 }, { type: 'end', r: 5 }], ['jump', 'open']],
  hunt: () => [[{ type: 'start', r: 5 }, { type: 'arena', waves: [1, 2, 1], r: 9, hide: 1, loose: 1, flat: 1 }, { type: 'arena', waves: [1, 2, 1], r: 9, hide: 1, loose: 1, flat: 1 }, { type: 'end', r: 5 }], ['open', 'jump', 'open']],
};
export function planStage(w, i, r, o = {}) {
  const puzzles = ['soccer', 'mine', 'vault', 'stones'], pz = o.puzzle || puzzles[(w + i) % 4], pz2 = o.puzzle || puzzles[(w + i + 2) % 4], tier = w * 5 + i + (o.gold ? 10 : 0); let rooms, gaps; const plan = DAYPLAN[o.daily?.plan];
  if (plan) { [rooms, gaps] = plan(); }
  else if (i === 5) { rooms = [{ type: 'start', r: 5 }, { type: 'arena', waves: [3, 3], r: 8, nook: r() < 0.5 ? 1 : -1, power: 1 }, { type: pz, r: 8, power: 0 }, { type: 'parkour', r: 7, zs: 1.7 }, { type: 'boss', r: 11, flat: 1 }, { type: 'end', r: 5 }]; gaps = ['math', 'jump', 'open', 'open', 'open']; }
  else if (tier === 1) { rooms = [{ type: 'start', r: 6 }, { type: 'arena', waves: [1, 2, 2], r: 7, tut: 1 }, { type: 'arena', waves: [3, 3], r: 8, power: 1, nook: 1 }, { type: 'soccer', r: 8 }, { type: 'end', r: 5 }]; gaps = ['open', 'math', 'jump', 'open']; }
  else {
    const T1 = [{ type: 'start', r: 5 }, { type: 'arena', waves: [3, 2], r: 8, power: 1 }, { type: pz, r: 8 }, { type: 'arena', waves: [3, 3], r: 8, power: 1, nook: 1 }, { type: 'end', r: 5 }], T2 = [{ type: 'start', r: 5 }, { type: 'arena', waves: [3, 3], r: 8, nook: -1, power: 1 }, { type: 'parkour', r: 7, zs: 2.1 }, { type: pz, r: 8 }, { type: 'arena', waves: [3, 4], r: 9, power: 1 }, { type: 'end', r: 5 }], T3 = [{ type: 'start', r: 5 }, { type: pz2, r: 8 }, { type: 'arena', waves: [3, 3], r: 8, power: 1 }, { type: 'parkour', r: 7, zs: 2.1 }, { type: 'arena', waves: [4, 3], r: 9, nook: 1 }, { type: 'end', r: 5 }];
    const T4 = [{ type: 'start', r: 5 }, { type: 'arena', waves: [3, 3], r: 9, power: 1 }, { type: 'arena', waves: [3, 3], r: 9, nook: 1 }, { type: pz, r: 8 }, { type: 'end', r: 5 }], L = o.layout ?? (w * 2 + i + (o.gold ? 2 : 0)) % 4; /* four island shapes, never the same shape with the same puzzle twice in a row */
    rooms = [T1, T2, T3, T4][L]; gaps = [['open', 'math', 'jump', 'open'], ['math', 'jump', 'open', 'math', 'open'], ['open', 'math', 'open', 'jump', 'open'], ['jump', 'fork', 'math', 'open']][L];
  }
  for (const q of rooms) if (['soccer', 'mine', 'vault'].includes(q.type)) q.flat = 1;
  if (o.endless) { if (o.floor % 5 === 0) { rooms = [{ type: 'start', r: 5 }, { type: 'boss', r: 11, flat: 1 }, { type: 'end', r: 5 }]; gaps = ['jump', 'open']; } else { rooms = [{ type: 'start', r: 5 }, { type: 'arena', waves: o.floor % 2 ? [2, 3] : [3, 2], r: 8, power: 1 }, { type: pz, r: 8, flat: 1 }, { type: 'end', r: 5 }]; gaps = [r() < 0.5 ? 'jump' : 'open', r() < 0.5 ? 'math' : 'jump', 'open']; } }
  // from the second island on, half of the fights have the numbers lying on the ground
  if (o.gold) for (const q of rooms) if (q.waves) q.waves = q.waves.map((n, k) => k ? n : n + 1); /* Gold Islands: one more to start each fight. The danger is what feels gold, not the length */
  if (tier > 1 && !plan) { const ar = rooms.filter(q => q.type === 'arena'); ar.forEach((q, k) => { if (ar.length === 1 || k === (tier % 2) || (tier > 3 && r() < 0.6)) q.loose = 1; }); if (tier > 2 && (!o.endless || o.floor % 3 === 2) && ar.length) { const q = ar.at(-1); q.rush = 1; q.waves = q.waves.map((n, k) => k === q.waves.length - 1 && n > 2 ? n - 1 : n); } }
  return { rooms: rooms.map(q => ({ ...q })), gaps: gaps.map(k => ({ kind: k, len: k === 'open' ? 4 : k === 'jump' ? 8 : k === 'fork' ? 9 : 7 })) };
}

// ---------- who stands where on the title and the maps ----------
// Finds a free spot for a figure, as close as possible to the wished one: level ground in a whole circle around it, no tree or rock, nobody else, and nobody right in front of it.
export function stand(S, o, x, z, room = 0) {
  const q = S.R[0],
    all = (S.standing ||= []),
    size = new T.Box3().setFromObject(o),
    r = room || Math.max(0.45, Math.max(size.max.x - size.min.x, size.max.z - size.min.z) * 0.46),
    level = (a, b) => {
      if (S.h(a, b) !== q.y) return false;
      for (const k of [r * 0.6, r + 0.55]) for (let i = 0; i < 16; i++) if (S.h(a + Math.sin(i * 0.3927) * k, b + Math.cos(i * 0.3927) * k) !== q.y) return false;
      return true;
    },
    free = (a, b) => level(a, b) && !S.solids.some((e) => (e.y1 ?? 9) > q.y && Math.hypot(e.x - a, e.z - b) < (e.r || 0.5) + r) && !all.some((e) => Math.hypot(e.x - a, e.z - b) < e.r + r + 0.08),
    hidden = (a, b) => all.some((e) => Math.abs(e.x - a) < (e.r + r) * 0.62 && Math.abs(e.z - b) < 3.4);
  let best = null;
  for (let d = 0; d < 7 && !(best && best.cost < d); d += 0.25)
    for (let i = 0; i < (d ? 28 : 1); i++) {
      const a = x + Math.sin(i * 0.2244) * d,
        b = z + Math.cos(i * 0.2244) * d;
      if (b > 3.4 || Math.abs(a) > 6 || !free(a, b)) continue;
      const cost = d + Math.max(0, z - b) * 0.35 + (hidden(a, b) ? 2.5 : 0);
      if (!best || cost < best.cost) best = { cost, x: a, z: b };
    }
  const at = best || { x, z };
  all.push({ x: at.x, z: at.z, r, ok: !!best });
  o.position.set(at.x, q.y, at.z);
  return o;
}
