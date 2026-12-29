// toybox.js: shapes for the toys the game builds out of a few boxes. Same places, same sizes and colours, but made like real toys.
import * as T from '../vendor/three.module.min.js';
import { VB, SURF, mat } from './gfx.js';

const M = new T.Matrix4(),
  N3 = new T.Matrix3(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  P = new T.Vector3(),
  S = new T.Vector3(),
  V = new T.Vector3(),
  C = new T.Color();
export const tone = (hex, to, k) => '#' + new T.Color(hex).lerp(new T.Color(to), k).getHexString();
const light = (c, k = 0.35) => tone(c, '#ffffff', k),
  dark = (c, k = 0.35) => tone(c, '#1a1030', k);

// The box builder, plus any other shape.
export class Toy extends VB {
  plain = true; // already a toy: do not look it up again
  add(geo, color, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo,
      p = g.attributes.position,
      n = g.attributes.normal,
      kind = SURF.get(color) || 0;
    M.compose(P.set(o.x || 0, o.y || 0, o.z || 0), Q.setFromEuler(E.set(...(o.rot || [0, 0, 0]))), S.set(o.sx || 1, o.sy || 1, o.sz || 1));
    N3.getNormalMatrix(M);
    C.set(color);
    for (let i = 0; i < p.count; i++) {
      V.fromBufferAttribute(p, i).applyMatrix4(M);
      const [x, y, z] = [V.x, V.y, V.z];
      this.pos.push(x, y, z);
      V.fromBufferAttribute(n, i).applyMatrix3(N3).normalize();
      this.nor.push(V.x, V.y, V.z);
      this.col.push(C.r, C.g, C.b);
      const a = Math.abs(V.x),
        b = Math.abs(V.y),
        c = Math.abs(V.z);
      this.sur.push((a > b && a > c ? z : x) * 0.55, (b > a && b > c ? z : y) * 0.55, kind);
    }
    return this;
  }
  peg(r, h, x, y, z, color, side = 0) {
    // a round button: 0 looks up, 1 to the front, 2 to the right, 3 to the back, 4 to the left
    const rot = [[0, 0, 0], [Math.PI / 2, 0, 0], [0, 0, -Math.PI / 2], [-Math.PI / 2, 0, 0], [0, 0, Math.PI / 2]][side];
    return this.add(button(r, h), color, { x, y, z, rot });
  }
}
const made = new Map();
const once = (k, f) => made.get(k) || made.set(k, f()).get(k);
const button = (r, h) =>
  once(`b${r.toFixed(3)},${h.toFixed(3)}`, () =>
    new T.LatheGeometry(
      [
        [r, 0],
        [r, h * 0.6],
        [r * 0.86, h],
        [0, h],
      ].map(([a, b]) => new T.Vector2(a, b)),
      14,
    ).toNonIndexed(),
  );
const ball = (d = 10) => once('s' + d, () => new T.SphereGeometry(1, d, Math.ceil(d * 0.7)).toNonIndexed());
const star = () =>
  once('star', () => {
    const s = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2,
        r = i % 2 ? 0.48 : 1;
      s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
    }
    return new T.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1, curveSegments: 1 });
  });
const SIDES = [
  [0, 1, 0],
  [1, 0, Math.PI / 2],
  [0, -1, Math.PI],
  [-1, 0, -Math.PI / 2],
];
const around = (f) => SIDES.forEach(([x, z, r], i) => f(x, z, r, i + 1));
// a frame along all twelve edges of a block
function frame(t, c, w = 0.12, o = 0.5) {
  const L = o * 2,
    e = o - w / 2;
  for (const a of [-e, e])
    for (const b of [-e, e]) {
      t.box(w, L, w, a, 0.5, b, c, { r: 0.02 });
      t.box(L, w, w, 0, 0.5 + a, b, c, { r: 0.02 });
      t.box(w, w, L, a, 0.5 + b, 0, c, { r: 0.02 });
    }
  return t;
}
const body = (c, r = 0.1) => new Toy().box(0.96, 0.96, 0.96, 0, 0.5, 0, c, { r, s: 2 });
const letters = {
  T: [
    [0.2, 0.05, 0, 0.1, 0],
    [0.06, 0.24, 0, 0, 0],
  ],
  N: [
    [0.05, 0.25, -0.075, 0, 0],
    [0.05, 0.25, 0.075, 0, 0],
    [0.05, 0.25, 0, 0, 0.58],
  ],
};

// ---------- the blocks he builds his island with ----------
const BLOCK = {
  '#6fc24a': (c) => {
    const t = new Toy().box(0.95, 0.72, 0.95, 0, 0.36, 0, '#a9713f', { r: 0.06 }).box(1, 0.32, 1, 0, 0.83, 0, c, { r: 0.1, s: 2 });
    around((x, z, r) => [-0.32, -0.02, 0.3].forEach((k, i) => t.box(0.2, 0.2 + i * 0.05, 0.07, x * 0.465 + z * k, 0.66 - i * 0.02, z * 0.465 - x * k, c, { r: 0.02, rot: [0, r, 0] })));
    return t;
  },
  '#c08348': (c) => {
    const t = new Toy();
    for (let i = 0; i < 4; i++) t.box(0.92, 0.225, 0.92, 0, 0.125 + i * 0.25, 0, i % 2 ? c : '#a57746', { r: 0.035 });
    for (const a of [-0.43, 0.43]) for (const b of [-0.43, 0.43]) t.box(0.14, 1, 0.14, a, 0.5, b, '#8f5a28', { r: 0.02 });
    return t;
  },
  '#9aa3b5': (c) =>
    new Toy()
      .box(0.48, 0.48, 0.98, -0.25, 0.25, 0, c, { r: 0.06 })
      .box(0.48, 0.48, 0.98, 0.25, 0.25, 0, '#8a93a8', { r: 0.06 })
      .box(0.98, 0.48, 0.48, 0, 0.75, 0.25, '#8a93a8', { r: 0.06 })
      .box(0.98, 0.48, 0.48, 0, 0.75, -0.25, c, { r: 0.06 }),
  '#f2d592': (c) => body(c).box(1, 0.1, 1, 0, 0.3, 0, '#dcb56a', { r: 0.04 }).box(0.99, 0.07, 0.99, 0, 0.62, 0, '#e8c680', { r: 0.03 }),
  '#ff7a9c': (c) => {
    const t = body(c, 0.14);
    for (const [x, y, z, s] of [[0.42, 0.7, 0.3, 0.13], [-0.4, 0.35, 0.36, 0.15], [0.2, 0.95, -0.1, 0.13], [-0.25, 0.94, 0.25, 0.1], [0.42, 0.3, -0.25, 0.14], [-0.44, 0.75, -0.2, 0.12], [0.1, 0.4, 0.46, 0.1]])
      t.add(ball(8), light(c, 0.45), { x, y, z, sx: s, sy: s, sz: s });
    return t;
  },
  '#a8ecff': (c) => frame(new Toy().box(0.92, 0.92, 0.92, 0, 0.5, 0, c, { r: 0.05 }), '#f4fdff', 0.09),
  '#8fdcff': (c) => frame(new Toy().box(0.92, 0.92, 0.92, 0, 0.5, 0, c, { r: 0.12, s: 2 }), '#d8f6ff', 0.07),
  '#5ff0d0': (c) => {
    const t = frame(body(c), '#1f8f86', 0.11);
    around((x, z, r, i) => t.peg(0.2, 0.05, x * 0.47, 0.5, z * 0.47, '#eafff8', i));
    return t.peg(0.2, 0.05, 0, 0.97, 0, '#eafff8');
  },
  '#e0507e': (c) => {
    const t = body(c, 0.16);
    around((x, z, r, i) => t.peg(0.16, 0.04, x * 0.47 + z * 0.14, 0.62, z * 0.47 - x * 0.14, '#fff4e6', i).peg(0.09, 0.04, x * 0.47 - z * 0.2, 0.34, z * 0.47 + x * 0.2, '#fff4e6', i));
    return t.peg(0.18, 0.04, 0.12, 0.97, 0.1, '#fff4e6').peg(0.1, 0.04, -0.22, 0.97, -0.2, '#fff4e6');
  },
  '#f4f9ff': (c) => new Toy().box(0.95, 0.6, 0.95, 0, 0.3, 0, '#dbe9ff', { r: 0.08 }).box(1, 0.5, 1, 0, 0.74, 0, c, { r: 0.18, s: 2 }),
  '#ff7a1a': (c) => {
    const t = frame(body(c, 0.05), '#46302e', 0.15);
    around((x, z, r) => t.box(0.75, 0.09, 0.06, x * 0.475, 0.5, z * 0.475, '#46302e', { r: 0.02, rot: [0, r, 0.6] }));
    return t;
  },
  '#4a3a44': (c) => frame(body(c, 0.06), '#6d5a78', 0.13),
  '#9d8aff': (c) => {
    const t = frame(body(c), '#5f49c9', 0.1);
    around((x, z, r) => t.add(star(), '#fff3a8', { x: x * 0.47, y: 0.5, z: z * 0.47, rot: [0, r, 0], sx: 0.24, sy: 0.24, sz: 0.3 }));
    return t;
  },
  '#ff9ae4': (c) => body(c, 0.16).box(1, 0.2, 1, 0, 0.5, 0, '#ffffff', { r: 0.05 }).box(0.2, 1, 1, 0, 0.5, 0, '#ffd3f3', { r: 0.05 }),
  '#ffc628': (c) => {
    const t = frame(body(c), '#e29a12', 0.12);
    around((x, z, r) => t.add(star(), '#fff6c9', { x: x * 0.47, y: 0.5, z: z * 0.47, rot: [0, r, 0], sx: 0.25, sy: 0.25, sz: 0.3 }));
    return t;
  },
  '#ff5f9e': (c) => {
    const t = body(c, 0.12).peg(0.4, 0.07, 0, 0.95, 0, '#ffd0e4').peg(0.22, 0.03, 0, 1.01, 0, '#ff8fbd');
    around((x, z, r) => t.box(0.3, 0.09, 0.05, x * 0.48 + z * 0.1, 0.5, z * 0.48 - x * 0.1, '#fff', { r: 0.02, rot: [0, r, -0.75] }).box(0.3, 0.09, 0.05, x * 0.48 - z * 0.1, 0.5, z * 0.48 + x * 0.1, '#fff', { r: 0.02, rot: [0, r, 0.75] }));
    return t;
  },
  '#ff3b3b': (c) => {
    const t = new Toy();
    for (const a of [-0.33, 0, 0.33]) for (const b of [-0.33, 0, 0.33]) if (a || b) t.add(once('stick', () => new T.CylinderGeometry(0.165, 0.165, 0.96, 10).toNonIndexed()), c, { x: a, y: 0.5, z: b }).peg(0.12, 0.03, a, 0.98, b, '#ffd9a8');
    t.box(1.02, 0.36, 1.02, 0, 0.5, 0, '#ffffff', { r: 0.05 });
    around((x, z, r) => {
      ['T', 'N', 'T'].forEach((l, i) => {
        for (const [w, h, dx, dy, tilt] of letters[l]) {
          const k = (i - 1) * 0.27 + dx;
          t.box(w, h, 0.03, x * 0.515 + z * k, 0.5 + dy, z * 0.515 - x * k, '#2a1a2e', { r: 0, rot: [0, r, tilt] });
        }
      });
    });
    return t.box(0.07, 0.3, 0.07, 0, 1.08, 0, '#4a3a2c', { r: 0.02, rot: [0, 0, 0.25] }).add(ball(8), '#ffd23f', { x: -0.06, y: 1.25, z: 0, sx: 0.08, sy: 0.08, sz: 0.08 });
  },
};
export const homeBlock = (c) => (BLOCK[c] ? BLOCK[c](c).geo() : null);

// ---------- one block of the wall he counts ----------
export const wallBlock = (s, c) =>
  once(`wall${s.toFixed(3)}${c}`, () => {
    const k = s * 0.95,
      g = new Toy()
        .box(k, k, k, 0, 0, 0, c, { r: s * 0.13, s: 2 })
        .box(k * 0.72, k * 0.72, 0.04, 0, 0, k * 0.49, light(c, 0.22), { r: 0.02 })
        .peg(k * 0.2, s * 0.09, 0, 0, k * 0.5, '#ffffff', 1)
        .geo();
    g.userData.keep = true;
    return g;
  });

// ---------- a plank of the number bridge: each unit is a board with two pegs, so he can count them ----------
export function plank(list) {
  const t = new Toy();
  for (const [w, h, d, x, y, z, c] of list) {
    t.box(w, h, d, x, y, z, c, { r: Math.min(0.07, d * 0.25), s: 2 });
    const r = Math.min(0.1, d * 0.26);
    for (const e of [-1, 1]) t.peg(r, 0.05, x + e * w * 0.43, y + h / 2 - 0.005, z, light(c, 0.6));
  }
  return t.geo();
}

// ---------- the vault: a round golden door in a stone arch, with treasure behind it ----------
export function vaultFrame() {
  const s = new T.Shape(),
    w = 2.35,
    h = 3.5;
  s.moveTo(-w, 0);
  s.lineTo(w, 0);
  s.lineTo(w, h - 1.2);
  s.bezierCurveTo(w, h - 0.3, w - 0.7, h, 0, h + 0.12);
  s.bezierCurveTo(-w + 0.7, h, -w, h - 0.3, -w, h - 1.2);
  const o = new T.Path();
  o.absarc(0, 1.5, 1.4, 0, Math.PI * 2, true);
  s.holes.push(o);
  const t = new Toy().add(new T.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 26 }), '#7d8aa3', { z: -0.78 });
  t.box(5.1, 0.34, 1.3, 0, 0.17, -0.42, '#5b667d', { r: 0.08 }).box(3.1, 3, 0.1, 0, 1.55, -0.78, '#151a30', { r: 0.02 });
  t.add(new T.TorusGeometry(1.47, 0.1, 8, 36), '#ffc628', { y: 1.5, z: 0.02 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    t.peg(0.09, 0.08, Math.sin(a) * 1.86, 1.5 + Math.cos(a) * 1.72, -0.02, '#c9d3e6', 1);
  }
  // the treasure
  for (const [x, y, z, r] of [[-0.6, 0.5, -0.5, 0.2], [0.1, 0.46, -0.45, -0.15], [0.7, 0.52, -0.55, 0.3], [-0.25, 0.72, -0.55, -0.3], [0.4, 0.74, -0.5, 0.12], [0.05, 0.95, -0.55, 0.05]]) t.box(0.56, 0.22, 0.3, x, y, z, '#ffd23f', { r: 0.05, rot: [0, r, 0] });
  t.add(ball(8), '#ff5f8a', { x: -0.7, y: 0.85, z: -0.4, sx: 0.13, sy: 0.13, sz: 0.13 }).add(ball(8), '#5fd8ff', { x: 0.75, y: 0.86, z: -0.4, sx: 0.15, sy: 0.15, sz: 0.15 });
  return t.geo();
}
export function vaultDoor() {
  const t = new Toy(),
    at = (geo, c, o = {}) => t.add(geo, c, { x: 1.5, y: 0.05, ...o });
  at(new T.LatheGeometry([[0, -0.2], [1.3, -0.2], [1.36, -0.12], [1.36, 0.1], [1.28, 0.2], [1.08, 0.2], [1.02, 0.13], [0.62, 0.13], [0.56, 0.2], [0, 0.22]].map(([a, b]) => new T.Vector2(a, b)), 44), '#ffc628', { rot: [Math.PI / 2, 0, 0], z: 0 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    t.peg(0.075, 0.09, 1.5 + Math.sin(a) * 1.18, 0.05 + Math.cos(a) * 1.18, 0.18, '#fff1b8', 1);
  }
  at(new T.TorusGeometry(0.5, 0.075, 8, 28), '#c8322b', { z: 0.42 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    t.box(0.09, 0.5, 0.09, 1.5 + Math.sin(a) * 0.25, 0.05 + Math.cos(a) * 0.25, 0.42, '#e9edf7', { r: 0.03, rot: [0, 0, -a] });
  }
  at(ball(12), '#ffffff', { z: 0.42, sx: 0.15, sy: 0.15, sz: 0.12 });
  t.box(0.24, 0.5, 0.3, 0.06, 0.75, 0, '#c9d3e6', { r: 0.06 }).box(0.24, 0.5, 0.3, 0.06, -0.65, 0, '#c9d3e6', { r: 0.06 });
  return t.geo();
}

// ---------- the mushroom he can bounce on ----------
export function bounceCap() {
  const line = (a) => a.map(([x, y]) => new T.Vector2(x, y)),
    t = new Toy().add(new T.LatheGeometry(line([[0.42, 0], [0.34, 0.2], [0.3, 0.45], [0.36, 0.62]]), 16), '#ffe9d0');
  t.add(new T.LatheGeometry(line([[0.34, 0.6], [0.7, 0.5], [0.96, 0.5]]), 26), '#ffd3dc').add(new T.LatheGeometry(line([[0.96, 0.5], [1.03, 0.62], [0.97, 0.8], [0.74, 0.97], [0.4, 1.05], [0, 1.07]]), 28), '#ff4f7f');
  for (const [a, r, s] of [[0.4, 0.62, 0.17], [1.7, 0.7, 0.13], [2.9, 0.58, 0.18], [4.2, 0.72, 0.13], [5.3, 0.6, 0.16], [0, 0, 0.2]]) {
    const y = r ? 1.0 - Math.max(0, r - 0.45) * 0.35 : 1.055;
    t.add(ball(10), '#fff4f0', { x: Math.sin(a) * r, y, z: Math.cos(a) * r, sx: s, sy: 0.05, sz: s, rot: [Math.cos(a) * r * 0.5, 0, -Math.sin(a) * r * 0.5] });
  }
  return t.geo();
}

// ---------- slime balls ----------
export function slime(c) {
  const t = new Toy().add(once('slime', () => {
    const g = new T.IcosahedronGeometry(0.36, 3),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      V.fromBufferAttribute(p, i);
      V.multiplyScalar(1 + 0.05 * Math.sin(V.x * 11 + 1) * Math.sin(V.y * 9) + 0.05 * Math.sin(V.z * 12));
      p.setXYZ(i, V.x, V.y, V.z);
    }
    g.computeVertexNormals();
    return g;
  }), c);
  t.add(ball(8), light(c, 0.75), { x: -0.14, y: 0.17, z: 0.24, sx: 0.09, sy: 0.07, sz: 0.05 }).add(ball(6), light(c, 0.75), { x: 0.02, y: 0.25, z: 0.21, sx: 0.04, sy: 0.035, sz: 0.03 });
  for (const [x, y, z, s] of [[0.25, -0.1, 0.24, 0.07], [-0.3, -0.12, 0.12, 0.09], [0.1, 0.3, -0.2, 0.08], [0.3, 0.16, -0.1, 0.06]]) t.add(ball(6), dark(c, 0.12), { x, y, z, sx: s, sy: s, sz: s });
  return t.geo();
}
export function spikes() {
  const t = new Toy(),
    cone = new T.ConeGeometry(0.13, 0.3, 8).toNonIndexed();
  for (const [x, y, z, rot] of [[0.42, 0, 0, [0, 0, -Math.PI / 2]], [-0.42, 0, 0, [0, 0, Math.PI / 2]], [0, 0.42, 0, [0, 0, 0]], [0, -0.42, 0, [Math.PI, 0, 0]], [0, 0, 0.42, [Math.PI / 2, 0, 0]], [0, 0, -0.42, [-Math.PI / 2, 0, 0]]]) t.add(cone, '#ff2f45', { x, y, z, rot });
  return t.geo();
}
export const gloss = (o) => mat({ world: false, rough: 0.32, ...o });
// ---------- the big snowball of the snow boss: packed snow with lumps and blue hollows. A lost mitten sticks in it, so you see it roll ----------
export function snowball(r = 1) {
  return once('snowball' + r, () => {
    const g = new T.IcosahedronGeometry(r, 9),
      p = g.attributes.position,
      d = new T.Vector3(),
      hi = [];
    const lump = (v) => {
      let h = 0;
      for (const [f, a, o] of [[2.1, 0.05, 0], [4.7, 0.032, 2.3], [9.3, 0.016, 4.1]]) h += a * Math.sin(v.x * f + o + 1.3 * Math.sin(v.y * f * 0.8 + o)) * Math.sin(v.y * f * 1.1 - o + 1.1 * Math.sin(v.z * f * 0.7)) * Math.sin(v.z * f + 2 * o) * 2.2;
      return h;
    };
    for (let i = 0; i < p.count; i++) {
      d.fromBufferAttribute(p, i).normalize();
      const h = lump(d);
      hi.push(h);
      p.setXYZ(i, d.x * r * (0.97 + h), d.y * r * (0.97 + h), d.z * r * (0.97 + h));
    }
    // smooth normals from the lumps themselves, since every triangle has its own points
    const n = g.attributes.normal,
      a = new T.Vector3(),
      b = new T.Vector3(),
      q = new T.Vector3(),
      at = (v, out) => out.copy(v).normalize().multiplyScalar(0.97 + lump(q.copy(v).normalize()));
    for (let i = 0; i < p.count; i++) {
      d.fromBufferAttribute(p, i).normalize();
      const u = new T.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(),
        w = new T.Vector3().crossVectors(d, u),
        o = at(d, new T.Vector3());
      at(a.copy(d).addScaledVector(u, 0.02), a).sub(o);
      at(b.copy(d).addScaledVector(w, 0.02), b).sub(o);
      a.cross(b).normalize();
      n.setXYZ(i, a.x, a.y, a.z);
    }
    const t = new Toy().add(g, '#ffffff'),
      hollow = new T.Color('#8fb0e0'),
      snow = new T.Color('#e6eefa');
    for (let i = 0; i < p.count; i++) {
      C.copy(hollow).lerp(snow, Math.min(1, Math.max(0, 0.55 + hi[i] * 9)));
      t.col.splice(i * 3, 3, C.r, C.g, C.b);
    }
    // the mitten, two pebbles and a twig
    t.box(0.34, 0.42, 0.16, 0.36, 0.42, 0.86, '#ff4a3a', { r: 0.075, rot: [-0.42, 0.36, -0.3] }).box(0.13, 0.2, 0.13, 0.6, 0.42, 0.78, '#ff4a3a', { r: 0.06, rot: [-0.4, 0.5, -0.95] }).box(0.36, 0.13, 0.19, 0.27, 0.19, 0.95, '#ffffff', { r: 0.05, rot: [-0.2, 0.32, -0.3] });
    t.add(new T.SphereGeometry(0.11, 10, 8), '#5d6880', { x: -0.62, y: -0.3, z: 0.7, sz: 0.7 }).add(new T.SphereGeometry(0.08, 10, 8), '#5d6880', { x: -0.3, y: -0.72, z: -0.62 });
    t.add(new T.CylinderGeometry(0.03, 0.045, 0.7, 7), '#7a4d28', { x: -0.72, y: 0.66, z: -0.2, rot: [0.2, 0, 0.75] });
    const all = t.geo();
    all.userData.keep = true;
    return all;
  });
}
