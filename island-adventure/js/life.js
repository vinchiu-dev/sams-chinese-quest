// life.js: what moves far away. Birds and a balloon over the clouds, a friendly whale, fish, glowing jellyfish, bursts in the lava, falling stars.
// Nothing here can be touched, nothing comes near the path, and nothing hides a number. Only one or two of them are out at a time.
import * as T from '../vendor/three.module.min.js';
import { U, QUAL } from './look.js';
import { mat } from './gfx.js';
import { Toy } from './toybox.js';

const R = Math.random,
  rnd = (a, b) => a + R() * (b - a),
  ease = (k) => k * k * (3 - 2 * k),
  clamp = (k) => Math.max(0, Math.min(1, k));
const once = new Map(),
  keep = (k, f) => {
    if (!once.has(k)) {
      const g = f();
      g.userData.keep = g.userData.shared = true;
      once.set(k, g);
    }
    return once.get(k);
  };
// is there no island within r of this spot?
function open(S, x, z, r) {
  for (let b = -r; b <= r; b += Math.max(1, r / 3))
    for (let a = -r; a <= r; a += Math.max(1, r / 3)) {
      const X = Math.round(x + a),
        Z = Math.round(z + b);
      if (S.inb(X, Z) && S.H[S.idx(X, Z)] > S.VOID) return false;
    }
  return true;
}
const P = new T.Vector3();
function seen(cam, x, y, z, m = 0.92) {
  P.set(x, y, z).project(cam);
  return P.z < 1 && Math.abs(P.x) < m && P.y > -0.72 && P.y < 0.88;
}
// is there an island (with its trees) between the camera and this spot?
function hidden(S, cam, x, y, z) {
  const c = cam.position;
  for (let k = 0.35; k < 0.97; k += 0.045) {
    const X = Math.round(c.x + (x - c.x) * k),
      Z = Math.round(c.z + (z - c.z) * k);
    if (!S.inb(X, Z)) continue;
    const h = S.H[S.idx(X, Z)];
    if (h > S.VOID && c.y + (y - c.y) * k < h + 1.6) return true;
  }
  return false;
}
// a free spot he can see. up: how high, r: how much room it needs
function spot(S, cam, y, r, near = 5, far = 24) {
  const h = U.uHero.value;
  for (let i = 0; i < 60; i++) {
    const a = rnd(-2.6, 2.6),
      d = rnd(near, far),
      x = h.x + Math.sin(a) * d * 1.2,
      z = h.z - Math.cos(a) * d + 3;
    if (seen(cam, x, y, z) && open(S, x, z, r) && !hidden(S, cam, x, y, z)) return [x, z];
  }
  return null;
}
const solid = (geo, o = {}) => new T.Mesh(geo, mat({ world: false, rough: 0.55, ...o }));

// ---------- birds: seven in a V, they flap a few times and then glide. Small gulls with a round body, a beak and bent wings ----------
const birdShape = () => {
  const at = [],
    no = [],
    kd = [], // 0 body, 1 beak, 2 wing
    ix = [];
  const tube = (rows, kind, n = 9) => {
    const base = at.length / 3;
    rows.forEach(([z, r, y]) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        at.push(Math.sin(a) * r, y + Math.cos(a) * r, z);
        no.push(Math.sin(a), Math.cos(a), 0);
        kd.push(kind);
      }
    });
    for (let j = 0; j < rows.length - 1; j++)
      for (let i = 0; i < n; i++) {
        const p = base + j * n + i,
          q = base + j * n + ((i + 1) % n);
        ix.push(p, q, p + n, q, q + n, p + n);
      }
  };
  tube([[-0.5, 0.004, 0.03], [-0.36, 0.05, 0.02], [-0.16, 0.105, 0], [0.06, 0.13, 0], [0.22, 0.11, 0.02], [0.31, 0.088, 0.05], [0.4, 0.096, 0.07], [0.48, 0.07, 0.07], [0.52, 0.004, 0.06]], 0);
  tube([[0.48, 0.034, 0.055], [0.62, 0.003, 0.03]], 1, 5);
  const sheet = (rows) => {
    const base = at.length / 3;
    rows.forEach(([x, y, z0, z1]) => {
      at.push(x, y, z0, x, y, z1);
      no.push(0, 1, 0, 0, 1, 0);
      kd.push(2, 2);
    });
    for (let j = 0; j < rows.length - 1; j++) ix.push(base + j * 2, base + j * 2 + 1, base + j * 2 + 2, base + j * 2 + 1, base + j * 2 + 3, base + j * 2 + 2);
  };
  // how far out, how high, front edge, back edge
  for (const s of [-1, 1]) sheet([[0.05, 0.05, 0.17, -0.15], [0.2, 0.075, 0.2, -0.14], [0.36, 0.09, 0.23, -0.1], [0.52, 0.09, 0.22, -0.07], [0.68, 0.08, 0.14, -0.1], [0.84, 0.06, 0.02, -0.14], [0.96, 0.04, -0.11, -0.2], [1.04, 0.03, -0.22, -0.23]].map(([x, ...q]) => [s * x, ...q]));
  const t = at.length / 3; // the tail
  at.push(-0.03, 0.03, -0.38, 0.03, 0.03, -0.38, -0.12, 0.03, -0.66, 0, 0.03, -0.7, 0.12, 0.03, -0.66);
  for (let i = 0; i < 5; i++) no.push(0, 1, 0), kd.push(0);
  ix.push(t, t + 2, t + 3, t, t + 3, t + 1, t + 1, t + 3, t + 4);
  return { at, no, kd, ix };
};
function birds(S, body, tip) {
  const n = 7,
    g = new T.InstancedBufferGeometry(),
    B = birdShape(),
    A = [];
  g.setAttribute('position', new T.Float32BufferAttribute(B.at, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(B.no, 3));
  g.setAttribute('kd', new T.Float32BufferAttribute(B.kd, 1));
  g.setIndex(B.ix);
  for (let i = 0; i < n; i++) {
    const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
    A.push(k * 1.2 + rnd(-0.25, 0.25), rnd(-0.35, 0.35), -Math.abs(k) * 1.1 + rnd(-0.3, 0.3), R() * 6);
  }
  g.setAttribute('iO', new T.InstancedBufferAttribute(new Float32Array(A), 4));
  g.instanceCount = n;
  const m = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { uTime: U.uTime, uAmbUp: U.uAmbUp, uSunCol: U.uSunCol, uSunDir: U.uSunDir, uHaze: U.uHaze, uC: { value: new T.Color(body) }, uT: { value: new T.Color(tip) } },
    vertexShader: `attribute vec4 iO; attribute float kd; uniform float uTime; varying float o, k; varying vec3 N, W; void main(){ vec3 p = position, q = normal; float a = abs(p.x), s = sign(p.x), f = uTime * 6.5 + iO.w; k = kd;
      float go = 0.2 + 0.8 * smoothstep(-0.2, 0.4, sin(uTime * 0.7 + iO.w * 0.3)), w = sin(f) * 0.55 * go + 0.12; o = a;
      if (kd > 1.5) { float b = sin(f - 0.9) * 0.6 * go; p.y += a * w + max(0.0, a - 0.5) * b; p.x = s * a * cos(w * 0.8); q = normalize(vec3(-s * (w + step(0.5, a) * b), 1.0, 0.0)); }
      p.y -= sin(f) * 0.06 * go; vec4 at = modelMatrix * vec4(p * 0.72 + iO.xyz, 1.0); W = at.xyz; N = mat3(modelMatrix) * q; gl_Position = projectionMatrix * viewMatrix * at; }`,
    fragmentShader: `varying float o, k; varying vec3 N, W; uniform vec3 uC, uT, uAmbUp, uSunCol, uSunDir, uHaze; void main(){ vec3 n = normalize(N), v = cameraPosition - W; float d = length(v); if (k > 1.5 && dot(n, v) < 0.0) n = -n;
      vec3 c = k > 1.5 ? mix(uC * vec3(0.86, 0.91, 0.98), uT, smoothstep(0.74, 0.86, o)) : k > 0.5 ? vec3(1.0, 0.42, 0.08) : uC;
      c *= uAmbUp * (0.62 + 0.38 * n.y) + uSunCol * 0.5 * max(dot(n, uSunDir), 0.0); gl_FragColor = vec4(mix(c, uHaze, clamp((d - 18.0) / 90.0, 0.0, 0.5)), 1.0); }`,
  });
  const b = new T.Mesh(g, m);
  b.frustumCulled = false;
  return cross(S, b, { y: S.one ? 9 : -5.5, speed: 4.4, rest: [4, 11], room: 2.6, turn: true, wave: 0.5, back: [32, 46] });
}
// Flies across the picture along a line where there is no island. On the map that is far behind; while he plays it is a gap between the islands.
function gap(S, cam, y, room) {
  const q = spot(S, cam, y, room, 5, 26);
  if (!q) return null;
  let best = null;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI,
      dx = Math.sin(a),
      dz = Math.cos(a),
      reach = (s) => {
        let k = 0;
        while (k < 26 && open(S, q[0] + dx * (k + 2) * s, q[1] + dz * (k + 2) * s, room)) k += 2;
        return k;
      },
      f = reach(1),
      b = reach(-1);
    if (!best || f + b > best.len) best = { len: f + b, x: q[0] - dx * b, z: q[1] - dz * b, dx, dz };
  }
  if (best.len < 15) return null;
  if (R() < 0.5) best = { len: best.len, x: best.x + best.dx * best.len, z: best.z + best.dz * best.len, dx: -best.dx, dz: -best.dz };
  return best;
}
function cross(S, o, { y, speed, rest, room, turn, wave = 0, first = 1.5, back = [22, 32] }) {
  const big = o.scale.x;
  let t = first,
    L = null,
    at = 0;
  o.visible = false;
  return {
    o,
    tick(dt, cam) {
      if (!L) {
        if ((t -= dt) > 0) return;
        t = 0.7;
        const d = R() < 0.5 ? -1 : 1;
        L = S.one ? { len: back[1] * 3, x: S.R[0].cx - d * back[1] * 1.5, z: S.R[0].cz - rnd(...back), dx: d, dz: 0 } : gap(S, cam, y, room);
        if (!L) return;
        at = first === 0 && S.one ? 20 : 0;
        first = 1;
        o.visible = true;
        if (turn) o.rotation.y = Math.atan2(L.dx, L.dz);
      }
      at += speed * dt;
      const e = clamp(Math.min(at, L.len - at) / Math.min(2.4, speed));
      o.position.set(L.x + L.dx * at, y + Math.sin(U.uTime.value * 0.8) * wave - (1 - e) * 1.5, L.z + L.dz * at);
      o.scale.setScalar(big * Math.max(0.01, e));
      if (at > L.len) {
        o.visible = false;
        L = null;
        t = rnd(...rest);
      }
    },
  };
}
// ---------- a balloon: sewn panels that puff out between their tapes, ropes, a basket of woven cane and a burner ----------
function balloon(S) {
  const g = keep('balloon', () => {
    const t = new Toy(),
      line = new T.CatmullRomCurve3([[0, 2.06], [0.42, 2.0], [0.92, 1.76], [1.28, 1.34], [1.43, 0.78], [1.36, 0.12], [1.08, -0.56], [0.7, -1.1], [0.4, -1.42]].map(([r, y]) => new T.Vector3(r, y, 0)), false, 'centripetal'),
      col = ['#ff5a3c', '#fff6e0', '#ffb52e', '#fff6e0', '#2f9bff', '#fff6e0', '#ff6fb1', '#fff6e0'],
      N = 16, // panels
      UP = 26,
      ACROSS = 5,
      rows = line.getPoints(UP);
    for (let i = 0; i < N; i++) {
      const at = [],
        ix = [];
      for (let v = 0; v <= UP; v++) {
        for (let u = 0; u <= ACROSS; u++) {
          const w = u / ACROSS,
            a = ((i + w) / N) * Math.PI * 2,
            puff = 1 + 0.055 * Math.sin(w * Math.PI) ** 0.75 * Math.sin(Math.min(1, v / 5) * Math.PI * 0.5),
            r = rows[v].x * puff;
          at.push(Math.sin(a) * r, rows[v].y, Math.cos(a) * r);
          if (v < UP && u < ACROSS) {
            const q = v * (ACROSS + 1) + u;
            ix.push(q, q + ACROSS + 1, q + 1, q + 1, q + ACROSS + 1, q + ACROSS + 2);
          }
        }
      }
      const p = new T.BufferGeometry();
      p.setAttribute('position', new T.Float32BufferAttribute(at, 3));
      p.setIndex(ix);
      p.computeVertexNormals();
      t.add(p, col[(i >> 1) % 8]);
    }
    t.add(new T.TorusGeometry(0.41, 0.035, 6, 28), '#e8543a', { y: -1.42, rot: [Math.PI / 2, 0, 0] });
    // the ropes, from the mouth down to the four corners
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2,
        p = new T.Vector3(Math.sin(a) * 0.4, -1.42, Math.cos(a) * 0.4),
        e = new T.Vector3(Math.sign(p.x) * 0.25, -2.0, Math.sign(p.z) * 0.25);
      t.add(new T.TubeGeometry(new T.LineCurve3(p, e), 1, 0.011, 5), '#e9dcb8');
    }
    // the basket: rings of cane with a soft leather rim, a little sandbag on each side
    for (let i = 0; i < 6; i++) t.box(0.56 + i * 0.012, 0.085, 0.56 + i * 0.012, 0, -2.42 + i * 0.076, 0, i % 2 ? '#c98d4e' : '#a86c34', { r: 0.035 });
    t.box(0.7, 0.085, 0.7, 0, -1.965, 0, '#7a4326', { r: 0.04 });
    for (const [x, z] of [[0.33, 0], [-0.33, 0], [0, 0.33], [0, -0.33]]) t.add(new T.SphereGeometry(0.075, 10, 8), '#f1e2c0', { x, y: -2.16, z, sy: 1.35 });
    t.add(new T.CylinderGeometry(0.07, 0.09, 0.14, 10), '#9aa7b8', { y: -1.7 });
    t.add(new T.SphereGeometry(0.06, 8, 8), '#ffd05a', { y: -1.57, sy: 2 });
    return t.geo();
  });
  const o = solid(g, { rough: 0.62 });
  o.scale.setScalar(S.one ? 0.95 : 1.1);
  return cross(S, o, { y: S.one ? 1.2 : -4.6, back: [13, 17], speed: 0.85, rest: [18, 40], room: 2.2, wave: 0.35, first: 0 });
}

// ---------- the whale: his back, then a big slow tail, then a splash ----------
function whale(S) {
  const blue = '#4a7fc0',
    pale = '#cfe6f7',
    tail = keep('tail', () => {
      const s = new T.Shape();
      s.moveTo(0, 0);
      s.bezierCurveTo(0.5, 0.05, 1.3, 0.35, 2.05, 1.15);
      s.bezierCurveTo(1.5, 1.2, 0.7, 1.25, 0, 0.78);
      s.bezierCurveTo(-0.7, 1.25, -1.5, 1.2, -2.05, 1.15);
      s.bezierCurveTo(-1.3, 0.35, -0.5, 0.05, 0, 0);
      const t = new Toy();
      t.add(new T.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 3, curveSegments: 10 }), blue, { y: 1.75, z: -0.1, rot: [0.25, 0, 0] });
      t.add(new T.LatheGeometry([[1.0, -1.4], [0.82, -0.4], [0.5, 0.8], [0.27, 1.7], [0.24, 2.1], [0, 2.3]].map(([a, b]) => new T.Vector2(a, b)), 18), blue, { sz: 0.8 });
      t.add(new T.LatheGeometry([[0.8, -1.4], [0.66, -0.4], [0.4, 0.8], [0.2, 1.7]].map(([a, b]) => new T.Vector2(a, b)), 14), pale, { z: 0.16, sz: 0.8 });
      return t.geo();
    }),
    back = keep('back', () => {
      const t = new Toy().add(new T.SphereGeometry(1, 22, 14), blue, { sx: 1.5, sy: 1.05, sz: 2.9 }).add(new T.SphereGeometry(1, 22, 14), pale, { y: -0.28, sx: 1.42, sy: 0.92, sz: 2.8 });
      for (const s of [-1, 1]) t.add(new T.SphereGeometry(0.15, 10, 8), '#ffffff', { x: s * 1.0, y: 0.42, z: 1.85 }).add(new T.SphereGeometry(0.09, 8, 6), '#16203a', { x: s * 1.1, y: 0.43, z: 1.93 });
      return t.geo();
    });
  const g = new T.Group(),
    a = solid(back, { rough: 0.3 }),
    b = solid(tail, { rough: 0.3 });
  g.add(a, b);
  g.visible = false;
  let t = 5,
    k = -1,
    puffed = 0,
    slap = 0;
  return {
    o: g,
    tick(dt, cam, parts) {
      const y = S.seaY + 0.12; // where the waves are
      if (k < 0) {
        if ((t -= dt) > 0) return;
        t = 1.2;
        const q = S.one ? [S.R[0].cx - rnd(8.5, 11), S.R[0].cz - rnd(8.5, 12)] : spot(S, cam, y, 2.4, 6, 27);
        if (!q) return;
        g.scale.setScalar(S.one ? 1.25 : 0.8);
        g.position.set(q[0], y, q[1]);
        g.rotation.y = rnd(-0.7, 0.7);
        g.visible = true;
        k = puffed = slap = 0;
      }
      k += dt / 7.5;
      // first the back rolls over the water
      const r = clamp(k / 0.42);
      a.position.set(0, -1.5 + Math.sin(r * Math.PI) * 1.28, 1.6 + r * 1.8);
      a.rotation.x = 0.35 - r * 0.8;
      a.visible = r < 1;
      if (r > 0.42 && !puffed) {
        puffed = 1;
        for (let i = 0; i < 16; i++) parts?.add(g.position.x, y + 0.9, g.position.z + 2.4, rnd(-0.7, 0.7), rnd(4, 7.5), rnd(-0.7, 0.7), { color: '#fff', size: 0.2, life: 0.9, g: 9, shape: i % 2 ? 1 : 6 });
      }
      // then the tail comes up, waves, and goes down
      const u = clamp((k - 0.34) / 0.2),
        d = clamp((k - 0.78) / 0.12);
      b.position.set(0, -3.6 + ease(u) * 3.9 - ease(d) * 4.6, -0.4);
      b.rotation.set(-0.5 + ease(u) * 0.75 + d * 0.9, 0, Math.sin(k * 22) * 0.12 * u * (1 - d));
      b.visible = u > 0 && d < 1;
      if (d > 0.35 && !slap) {
        slap = 1;
        for (let i = 0; i < 26; i++) {
          const e = R() * 6.28;
          parts?.add(g.position.x + Math.cos(e) * 0.8, y + 0.1, g.position.z + Math.sin(e) * 0.5, Math.cos(e) * rnd(1, 3.6), rnd(2.5, 6.5), Math.sin(e) * rnd(1, 3), { color: '#fff', size: rnd(0.14, 0.32), life: 0.9, g: 13, shape: i % 3 ? 6 : 1 });
        }
      }
      // the water itself draws the foam around him
      for (let i = 0; i < 2; i++) {
        const q = S.stir?.[i],
          tail = !i && r >= 1, // first around his back, then a collar around the tail
          f = i ? clamp((k - 0.83) / 0.17) : (k * (tail ? 7 : 2.4)) % 1,
          z = (i || tail ? -0.4 : a.position.z) * g.scale.z;
        q?.set(g.position.x + Math.sin(g.rotation.y) * z, g.position.z + Math.cos(g.rotation.y) * z, (tail ? 0.75 + f * 0.7 : 1.4 + f * (i ? 3.4 : 2.2)) * g.scale.x, (1 - f) * (i ? (k > 0.83 ? 1.3 : 0) : r < 1 ? 1.15 : u > 0.3 && d < 0.5 ? 1.2 : 0));
      }
      if (k >= 1) {
        for (let i = 0; i < 2; i++) if (S.stir) S.stir[i].w = 0;
        g.visible = false;
        k = -1;
        t = rnd(14, 26);
      }
    },
  };
}
// a fish that jumps out of the water and back in
function jumper(S) {
  const g = keep('fish', () => {
      const t = new Toy().add(new T.SphereGeometry(1, 14, 10), '#ff8a3c', { sx: 0.17, sy: 0.26, sz: 0.42 }).box(0.36, 0.05, 0.1, 0, 0.02, 0.1, '#fff4e0', { r: 0.02, rot: [0, 0, 1.57] });
      t.add(new T.ConeGeometry(0.24, 0.3, 4).toNonIndexed(), '#ffb52e', { z: -0.5, sx: 0.25, rot: [Math.PI / 2, 0, 0] }).add(new T.ConeGeometry(0.14, 0.22, 4).toNonIndexed(), '#ffb52e', { y: 0.3, z: -0.04, sx: 0.25 });
      for (const s of [-1, 1]) t.add(new T.SphereGeometry(0.06, 8, 6), '#ffffff', { x: s * 0.13, y: 0.06, z: 0.27 }).add(new T.SphereGeometry(0.035, 6, 5), '#16203a', { x: s * 0.17, y: 0.06, z: 0.29 });
      return t.geo();
    }),
    o = solid(g, { rough: 0.3 });
  o.visible = false;
  let t = 2,
    k = -1,
    yaw = 0;
  const from = new T.Vector3();
  const splash = (parts) => {
    for (let i = 0; i < 9; i++) parts?.add(o.position.x, S.seaY + 0.15, o.position.z, rnd(-1.6, 1.6), rnd(1.5, 3.6), rnd(-1.6, 1.6), { color: '#fff', size: rnd(0.08, 0.17), life: 0.6, g: 13, shape: 6 });
  };
  let wet = 9; // seconds since the last splash
  return {
    o,
    tick(dt, cam, parts) {
      if (S.stir) S.stir[2].z = 0.2 + wet * 0.85, (S.stir[2].w = Math.max(0, 1 - wet / 1.3)), (wet += dt);
      if (k < 0) {
        if ((t -= dt) > 0) return;
        t = 0.6;
        const q = spot(S, cam, S.seaY, 2, 5, 18);
        if (!q) return;
        from.set(q[0], S.seaY, q[1]);
        yaw = rnd(-2.2, 2.2);
        k = 0;
        o.visible = true;
        o.position.copy(from);
        S.stir?.[2].set(from.x, from.z, 0.2, 1);
        wet = 0;
        splash(parts);
      }
      k += dt / 0.95;
      o.position.set(from.x + Math.sin(yaw) * k * 2, S.seaY - 0.25 + Math.sin(k * Math.PI) * 1.5, from.z + Math.cos(yaw) * k * 2);
      o.rotation.set((k - 0.5) * 2.2, yaw, Math.sin(k * 24) * 0.14, 'YXZ');
      if (k >= 1) {
        S.stir?.[2].set(o.position.x, o.position.z, 0.2, 1);
        wet = 0;
        splash(parts);
        o.visible = false;
        k = -1;
        t = R() < 0.3 ? 0.25 : rnd(2.5, 7);
      }
    },
  };
}
// a school of fish just under the water: dark little shapes that turn together
function school() {
  const n = 26,
    g = new T.InstancedBufferGeometry(),
    A = new Float32Array(n * 4);
  g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0.5, 0.17, 0, 0.12, -0.17, 0, 0.12, 0.17, 0, 0.12, 0, 0, -0.34, -0.17, 0, 0.12, 0, 0, -0.26, 0.17, 0, -0.55, -0.17, 0, -0.55], 3));
  for (let i = 0; i < n; i++) A.set([(i % 2 ? 1 : -1) * R() * 2.4, rnd(-3, 3), 0.7 + R() * 0.6, R()], i * 4);
  g.setAttribute('iO', new T.InstancedBufferAttribute(A, 4));
  g.instanceCount = n;
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { uTime: U.uTime, uHero: U.uHero, uY: { value: 0 } },
    vertexShader: `attribute vec4 iO; uniform float uTime, uY; uniform vec3 uHero; varying float e; vec2 way(float t){ return vec2(t * 0.9 + sin(t * 0.21) * 5.0, sin(t * 0.17) * 7.0 + t * 0.25); }
      void main(){ float g = step(0.5, iO.w), t = uTime + g * 37.0 + iO.y * 0.12; vec2 c = way(t), d = normalize(way(t + 0.1) - c), s = vec2(-d.y, d.x); vec3 p = position * iO.z * 0.8;
        p.x += sin(uTime * 9.0 + iO.w * 40.0 - p.z * 3.0) * 0.07 * (0.6 - p.z); c += s * iO.x + d * iO.y + vec2(g * 17.0, g * 21.0); vec2 B = vec2(44.0, 38.0), h = uHero.xz + vec2(0.0, -6.0);
        c = h + mod(c - h + B * 0.5, B) - B * 0.5; vec2 q = c + d * p.z + s * p.x, f = abs(c - h) / (B * 0.5); e = 1.0 - smoothstep(0.75, 1.0, max(f.x, f.y));
        gl_Position = projectionMatrix * viewMatrix * vec4(q.x, uY + 0.03, q.y, 1.0); }`,
    fragmentShader: 'varying float e; void main(){ gl_FragColor = vec4(0.01, 0.09, 0.2, 0.34 * e); }',
  });
  const o = new T.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 1;
  return { o, tick(dt, cam, parts, S) { m.uniforms.uY.value = S.seaY + 0.13; } };
}

// ---------- jellyfish that glow, slowly rising out of the deep ----------
function jellies(S) {
  const n = 7,
    g = new T.InstancedBufferGeometry(),
    t = new Toy().add(new T.LatheGeometry([[0, 0.72], [0.4, 0.64], [0.74, 0.38], [0.9, 0.02], [0.84, -0.12], [0.6, -0.02], [0, 0.12]].map(([a, b]) => new T.Vector2(a, b)), 20), '#ffffff');
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283,
      r = i % 2 ? 0.42 : 0.66,
      L = i % 2 ? 2.3 : 1.5;
    for (let k = 0; k < 6; k++) t.box(0.07 * (1 - k / 8), L / 6, 0.03, Math.sin(a) * r, -0.1 - ((k + 0.5) * L) / 6, Math.cos(a) * r, '#ffffff', { r: 0, rot: [0, a, 0] });
  }
  const b = t.geo();
  g.setAttribute('position', b.attributes.position);
  g.setAttribute('normal', b.attributes.normal);
  const A = new T.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4),
    C = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  g.setAttribute('iP', A);
  g.setAttribute('iC', C);
  g.instanceCount = n;
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    uniforms: { uTime: U.uTime },
    vertexShader: `attribute vec4 iP; attribute vec3 iC; uniform float uTime; varying vec3 c; varying float f; void main(){ float ph = iP.w * 40.0, b = sin(uTime * 1.7 + ph), k = fract(iP.w * 7.0) * 0.7 + 0.8;
      vec3 p = position; float low = max(0.0, -p.y); p.xz *= 1.0 + 0.16 * b * smoothstep(0.5, -0.1, p.y) * step(-0.15, p.y) + low * 0.05 * b; p.y *= 1.0 - 0.1 * b;
      p.xz += vec2(sin(uTime * 1.3 + ph + low * 2.2), cos(uTime * 1.1 + ph + low * 1.9)) * low * 0.16; vec4 v = modelViewMatrix * vec4(p * k + iP.xyz, 1.0);
      vec3 n = normalize(normalMatrix * normal); float r = 1.0 - abs(dot(n, normalize(-v.xyz))); f = (0.18 + 1.1 * r * r) * smoothstep(2.4, 0.2, low) * smoothstep(-13.0, -8.0, iP.y) * smoothstep(-1.6, -3.6, iP.y);
      c = iC; gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'varying vec3 c; varying float f; void main(){ gl_FragColor = vec4(c * f, 0.0); }',
  });
  const o = new T.Mesh(g, m),
    col = ['#5fe8ff', '#ff8ae6', '#a98cff', '#7dffc8'],
    c = new T.Color();
  o.frustumCulled = false;
  o.renderOrder = 2;
  const J = Array.from({ length: n }, (_, i) => ({ y: -99, x: 0, z: 0, w: R(), v: rnd(0.35, 0.6), wait: i * 0.4 }));
  J.forEach((q, i) => C.setXYZ(i, ...c.set(col[i % 4]).toArray()));
  return {
    o,
    tick(dt, cam) {
      const h = U.uHero.value;
      J.forEach((q, i) => {
        const gone = q.y < -90 || q.y > -1.6 || Math.abs(q.x - h.x) > 30 || q.z - h.z > 12 || q.z - h.z < -34;
        if (gone) {
          q.y = -99;
          if ((q.wait -= dt) < 0) {
            q.wait = 0.8;
            const s = spot(S, cam, -5, 1.6, 6, 26);
            if (s) [q.x, q.z, q.y] = [s[0], s[1], rnd(-12, -6)];
          }
        } else q.y += q.v * dt;
        A.setXYZW(i, q.x, q.y, q.z, q.w);
      });
      A.needsUpdate = true;
    },
  };
}

// ---------- footprints: they follow him over sand and snow and slowly fill up again ----------
function tracks(S, deep) {
  if (S.R[0].type === 'menu') return { o: new T.Group(), tick() {} };
  const n = 40,
    g = new T.InstancedBufferGeometry(),
    A = new T.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4), // x, y, z, which way
    B = new T.InstancedBufferAttribute(new Float32Array(n).fill(-99), 1); // when
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  g.setAttribute('iP', A);
  g.setAttribute('iT', B);
  g.instanceCount = n;
  const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.DstColorFactor, // makes the ground itself darker or lighter, so it fits day and night
      blendDst: T.ZeroFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
      uniforms: { uTime: U.uTime, uSunDir: U.uSunDir, uDeep: { value: new T.Vector3(...deep) } },
      vertexShader: `attribute vec4 iP; attribute float iT; uniform float uTime; uniform vec3 uSunDir; varying vec2 q, l; varying float k; void main(){ float c = cos(iP.w), s = sin(iP.w), age = uTime - iT; q = position.xz * vec2(0.19, 0.27);
        k = smoothstep(11.0, 5.0, age) * smoothstep(0.0, 0.12, age); l = normalize(vec2(uSunDir.x * c - uSunDir.z * s, uSunDir.x * s + uSunDir.z * c)); vec3 p = vec3(iP.x + q.x * c + q.y * s, iP.y + 0.012, iP.z + q.y * c - q.x * s);
        gl_Position = k > 0.0 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      // a shallow dent: dark on the side near the sun, a small bright rim of pushed-up sand on the other
      fragmentShader: `varying vec2 q, l; varying float k; uniform vec3 uDeep; float dent(vec2 p){ float a = length((p - vec2(0.0, 0.055)) * vec2(1.0, 0.72)) - 0.078, b = length((p + vec2(0.0, 0.105)) * vec2(1.0, 0.92)) - 0.062; return min(a, b); }
        void main(){ float d = dent(q), e = dent(q + l * 0.03), in1 = smoothstep(0.012, -0.014, d), rim = smoothstep(0.045, 0.012, d) * (1.0 - in1), side = clamp((d - e) * 26.0, -1.0, 1.0);
          float dk = in1 * (0.42 + 0.50 * max(side, 0.0)) + rim * max(side, 0.0) * 0.25, lt = (rim * 0.34 + in1 * 0.10) * max(-side, 0.0) + rim * 0.06; vec3 c = mix(vec3(1.0), uDeep, clamp(dk, 0.0, 1.0)) + lt; gl_FragColor = vec4(mix(vec3(1.0), c, k), 1.0); }`,
    }),
    o = new T.Mesh(g, m),
    last = new T.Vector2(1e6, 0);
  o.frustumCulled = false;
  let at = 0;
  return {
    o,
    tick() {
      const h = U.uHero.value,
        dx = h.x - last.x,
        dz = h.z - last.y,
        d = Math.hypot(dx, dz);
      if (d < 0.46) return;
      last.set(h.x, h.z);
      const y = S.h(h.x, h.z);
      if (d > 2 || Math.abs(h.y - y) > 0.07) return; // in the air, or he was carried somewhere else
      const a = Math.atan2(dx, dz),
        f = at % 2 ? 0.13 : -0.13,
        x = h.x + Math.cos(a) * f,
        z = h.z - Math.sin(a) * f;
      if (S.h(x, z) !== y) return;
      A.setXYZW(at, x, y, z, a);
      B.setX(at, U.uTime.value);
      A.needsUpdate = B.needsUpdate = true;
      at = (at + 1) % n;
    },
  };
}

// ---------- the lava bursts: the crust glows and opens, a small fountain of sparks jumps up, and it closes again ----------
function bursts(S) {
  const n = 3,
    each = 26,
    LEN = 2.8, // seconds from the first glow to cold again
    B = Array.from({ length: n }, (_, i) => ({ t: -1 - i * 1.4, on: false, x: 0, z: 0, r: 1 })),
    at = Array.from({ length: n }, () => new T.Vector4(0, 0, 1, -9)),
    g = new T.InstancedBufferGeometry(),
    A = new Float32Array(n * each * 4);
  g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < n * each; i++) A.set([R(), R(), R(), i % n], i * 4);
  g.setAttribute('iO', new T.InstancedBufferAttribute(A, 4));
  g.instanceCount = n * each;
  // Every spark flies its own arc and drags a short bright tail
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    uniforms: { uB: { value: at }, uY: { value: 0 } },
    vertexShader: `attribute vec4 iO; uniform vec4 uB[${n}]; uniform float uY; varying vec2 q; varying float heat;
      vec3 fly(vec4 b, vec3 v, float t){ return vec3(b.x, uY, b.y) + v * (1.0 - exp(-0.7 * t)) / 0.7 - vec3(0.0, 3.6 * t * t, 0.0); }
      void main(){ vec4 b = uB[int(iO.w + 0.5)]; float born = 0.45 + 0.75 * iO.x * iO.x, t = b.w - born, life = 0.55 + 0.6 * iO.y, a = (iO.z * 17.0 + iO.x * 5.0) * 6.2831853, out1 = 0.25 + 1.9 * fract(iO.y * 13.7) * fract(iO.x * 7.3);
        vec3 v = vec3(cos(a) * out1, (2.4 + 3.4 * fract(iO.z * 5.1)) * (0.7 + 0.4 * b.z), sin(a) * out1), p = fly(b, v, t), o = fly(b, v, max(0.0, t - 0.055)); q = position.xy; heat = 1.0 - t / life;
        vec4 P = projectionMatrix * viewMatrix * vec4(p, 1.0), O = projectionMatrix * viewMatrix * vec4(o, 1.0); vec2 d = P.xy / P.w - O.xy / O.w; d = d / (length(d) + 1e-5); vec4 c = mix(O, P, position.x);
        c.xy += (vec2(-d.y, d.x) * position.y * vec2(0.72, 1.0) + d * (position.x - 0.5) * 0.6) * (0.07 + 0.05 * iO.y); gl_Position = t > 0.0 && t < life && b.w > 0.0 ? c : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying vec2 q; varying float heat; void main(){ float w = 1.0 - abs(q.y), k = w * w * smoothstep(0.0, 0.9, q.x) * smoothstep(1.0, 0.86, q.x);
      gl_FragColor = vec4(mix(vec3(1.6, 0.2, 0.02), vec3(3.2, 1.35, 0.26), heat * w) * k * smoothstep(0.0, 0.3, heat) * 1.6, 0.0); }`,
  });
  const o = new T.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 3;
  return {
    o,
    tick(dt, cam) {
      m.uniforms.uY.value = S.seaY + 0.02;
      B.forEach((b, i) => {
        const h = S.hot?.[i];
        if (!h) return;
        b.t += dt;
        if (!b.on) {
          h.w = 0;
          if (b.t < 0) return;
          const q = S.one ? [S.R[0].cx + rnd(-1, 1) * 16, S.R[0].cz - rnd(6, 16)] : spot(S, cam, S.seaY, 1.5, 4, 22);
          if (!q || !open(S, q[0], q[1], 1.5)) return void (b.t = -0.6);
          Object.assign(b, { on: true, t: 0, x: q[0], z: q[1], r: rnd(0.45, 0.85) });
          h.set(b.x, b.z, b.r, 0);
        }
        // it warms up, bursts for a moment, and cools down slowly
        const k = b.t / LEN;
        h.w = ease(clamp(k / 0.2)) * Math.pow(1 - clamp((k - 0.3) / 0.7), 1.6);
        at[i].set(b.x, b.z, b.r, b.t);
        if (k >= 1) (Object.assign(b, { on: false, t: -rnd(0.6, 3.5) }), (at[i].w = -9));
      });
      o.visible = B.some((b) => b.on);
    },
  };
}

// ---------- falling stars ----------
function meteors(S) {
  const n = 7,
    g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iO', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 2 }, () => R())), 2));
  g.instanceCount = n;
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    side: T.DoubleSide,
    uniforms: { uTime: U.uTime, uHero: U.uHero, uHigh: { value: S.one ? 1 : 0 } },
    vertexShader: `attribute vec2 iO; uniform float uTime, uHigh; uniform vec3 uHero; varying vec2 q; varying float a; varying vec3 c; float h(float x){ return fract(sin(x * 127.1) * 43758.5); }
      void main(){ float T = 5.0 + iO.x * 7.0, t = uTime / T + iO.y, k = fract(t) * T / 1.15, id = floor(t) + iO.x * 91.0, s = h(id) < 0.5 ? -1.0 : 1.0; q = position.xy; a = smoothstep(0.0, 0.2, k) * smoothstep(1.0, 0.6, k);
        vec3 dir = normalize(vec3(s, -0.42 - 0.3 * h(id + 3.0), 0.12)), o = uHero + mix(vec3((h(id + 1.0) - 0.5) * 34.0, -6.0 - 12.0 * h(id + 2.0), -4.0 - 26.0 * h(id + 4.0)), vec3((h(id + 1.0) - 0.5) * 34.0, 0.5 + 5.0 * h(id + 2.0), -14.0 - 4.0 * h(id + 4.0)), uHigh);
        vec3 p = o + dir * (k * 22.0 - 11.0); vec4 A = projectionMatrix * viewMatrix * vec4(p, 1.0), B = projectionMatrix * viewMatrix * vec4(p - dir * (7.0 + 5.0 * h(id + 5.0)), 1.0);
        vec2 d = normalize(A.xy / A.w - B.xy / B.w + 1e-5); vec4 v = mix(B, A, position.x); v.xy += vec2(-d.y, d.x) * position.y * v.w * (0.0075 + 0.003 * uHigh); c = mix(vec3(0.6, 0.85, 1.3), vec3(1.3, 0.75, 1.2), h(id + 6.0)) * (1.0 + 0.7 * uHigh);
        gl_Position = k < 1.0 ? v : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying vec2 q; varying float a; varying vec3 c; void main(){ float w = 1.0 - abs(q.y), t = q.x * q.x; float core = w * w * w * t, head = exp(-(1.0 - q.x) * (1.0 - q.x) * 676.0) * w;
      if (a * (core + head) < 0.02) discard; gl_FragColor = vec4((c * core * 1.4 + vec3(1.0) * core * t + vec3(1.6) * head) * a, 0.0); }`,
  });
  m.depthWrite = !!S.one; // on the map this keeps them sharp in front of the soft background
  const o = new T.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 2;
  return { o, tick() {} };
}

const WHO = [
  (S) => [balloon(S), birds(S, '#fffaf2', '#56648e')],
  (S) => [whale(S), jumper(S), school(), tracks(S, [0.46, 0.38, 0.33])],
  (S) => [jellies(S)],
  (S) => [birds(S, '#f6f9ff', '#4f5a8c'), tracks(S, [0.45, 0.55, 0.74])],
  (S) => [bursts(S)],
  (S) => [meteors(S)],
];
export function life(S, w, scene) {
  S.one = S.R.length === 1;
  if (S.one && S.R[0].type !== 'menu' && w !== 5) S.one = false;
  const all = WHO[w](S);
  for (const q of all) scene.add(q.o);
  let last = U.uTime.value;
  return (cam) => {
    const t = U.uTime.value,
      dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    if (!cam || S.seaY === undefined && S.W.sea) return;
    const lite = QUAL.level > 2;
    all.forEach((q, i) => {
      if (lite && i) q.o.visible = false;
      else q.tick(dt, cam, scene.userData.parts, S);
    });
  };
}
