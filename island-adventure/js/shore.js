// shore.js: a map of the coast. For every spot of water: how far to the land, how far out it feels (soft), and how far to the nearest rock.
// Water, foam and lava read it. It is made once per island.
import * as T from '../vendor/three.module.min.js';
import { kit } from './kit.js';

const half = T.DataUtils.toHalfFloat;
// The rocks that stand in the water: the outline of each model, cut at the water line. Lines as [x, z, x, z]
export function rocks(S) {
  const out = [],
    y = S.W.sea.y + 0.1,
    cuts = new Map();
  for (const e of S.list || []) {
    if (!e.far || e.mark || e.tall || e.y > y - 0.3) continue;
    const at = Math.round(((y - e.y) / e.s) * 8) / 8,
      k = e.k + at;
    if (!cuts.has(k)) {
      const p = kit.piece?.(e.k),
        g = p?.geo,
        l = [];
      if (g) {
        const P = g.attributes.position.array, I = g.index.array, q = [0, 0, 0, 0];
        for (let i = 0; i < I.length; i += 3) {
          let n = 0;
          for (let c = 0; c < 3 && n < 2; c++) {
            const a = I[i + c] * 3, b = I[i + ((c + 1) % 3)] * 3, u = P[a + 1] - at, v = P[b + 1] - at;
            if (u < 0 === v < 0) continue;
            const f = u / (u - v);
            q[n * 2] = P[a] + (P[b] - P[a]) * f;
            q[n * 2 + 1] = P[a + 2] + (P[b + 2] - P[a + 2]) * f;
            n++;
          }
          if (n === 2) l.push(q[0], q[1], q[2], q[3]);
        }
      } else for (let i = 0; i < 12; i++) for (const j of [i, i + 1]) l.push(Math.sin(j * 0.5236) * 0.9, Math.cos(j * 0.5236) * 0.9);
      cuts.set(k, l);
    }
    const l = cuts.get(k), c = Math.cos(e.r || 0), s = Math.sin(e.r || 0), o = new Float32Array(l.length), box = [9e9, -9e9, 9e9, -9e9];
    for (let i = 0; i < l.length; i += 2) {
      const x = (o[i] = e.x + (l[i] * c + l[i + 1] * s) * e.s), z = (o[i + 1] = e.z + (l[i + 1] * c - l[i] * s) * e.s);
      box[0] = Math.min(box[0], x);
      box[1] = Math.max(box[1], x);
      box[2] = Math.min(box[2], z);
      box[3] = Math.max(box[3], z);
    }
    if (l.length) out.push({ l: o, box });
  }
  return out;
}

// Distances to the land, on a fine grid. The beach is shaped with it, and the water reads it.
export function coastField(S, { coast, land, gw, gh, R }) {
  const one = S.R.length === 1,
    // on the map and at home the rocks on the horizon belong to the picture too, so this map reaches further there
    mx = one ? Math.max(6, 78 - S.WX / 2) : 6,
    mz = one ? Math.max(6, 72 - S.DZ / 2) : 6,
    X0 = S.x0 - 0.5 - mx,
    Z0 = S.z0 - 0.5 - mz,
    W = S.WX + 2 * mx,
    D = S.DZ + 2 * mz,
    c = Math.max(0.25, Math.sqrt((W * D) / 330000)),
    w = Math.ceil(W / c),
    h = Math.ceil(D / c),
    n = w * h,
    px = new Float32Array(n).fill(1e6), // the nearest point of the coast, for every spot
    pz = new Float32Array(n).fill(1e6),
    d2 = new Float32Array(n).fill(1e12);
  const X = (i) => X0 + (i + 0.5) * c,
    Z = (j) => Z0 + (j + 0.5) * c;
  // start: the spots right next to the coast line look at the line itself
  for (const l of coast) {
    const m = l.length / 2;
    for (let q = 0; q < m; q++) {
      const ax = l[q * 2], az = l[q * 2 + 1], r = ((q + 1) % m) * 2, bx = l[r] - ax, bz = l[r + 1] - az, len = bx * bx + bz * bz || 1e-9;
      const i0 = Math.max(0, Math.floor((Math.min(ax, ax + bx) - X0) / c - 1.5)), i1 = Math.min(w - 1, Math.ceil((Math.max(ax, ax + bx) - X0) / c + 0.5));
      const j0 = Math.max(0, Math.floor((Math.min(az, az + bz) - Z0) / c - 1.5)), j1 = Math.min(h - 1, Math.ceil((Math.max(az, az + bz) - Z0) / c + 0.5));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const x = X(i) - ax, z = Z(j) - az, t = Math.max(0, Math.min(1, (x * bx + z * bz) / len)), u = x - bx * t, v = z - bz * t, e = u * u + v * v, k = j * w + i;
          if (e < d2[k]) (d2[k] = e), (px[k] = ax + bx * t), (pz[k] = az + bz * t);
        }
    }
  }
  // then every spot asks its neighbours for their nearest point, down and up once
  const ask = (k, o, x, z) => {
    const u = x - px[o], v = z - pz[o], e = u * u + v * v;
    if (e < d2[k]) (d2[k] = e), (px[k] = px[o]), (pz[k] = pz[o]);
  };
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = j * w + i, x = X(i), z = Z(j);
      if (i) ask(k, k - 1, x, z);
      if (j) ask(k, k - w, x, z), i && ask(k, k - w - 1, x, z), i < w - 1 && ask(k, k - w + 1, x, z);
    }
    for (let i = w - 2; i >= 0; i--) ask(j * w + i, j * w + i + 1, X(i), Z(j));
  }
  for (let j = h - 1; j >= 0; j--) {
    for (let i = w - 1; i >= 0; i--) {
      const k = j * w + i, x = X(i), z = Z(j);
      if (i < w - 1) ask(k, k + 1, x, z);
      if (j < h - 1) ask(k, k + w, x, z), i && ask(k, k + w - 1, x, z), i < w - 1 && ask(k, k + w + 1, x, z);
    }
    for (let i = 1; i < w; i++) ask(j * w + i, j * w + i - 1, X(i), Z(j));
  }
  const near = new Float32Array(n);
  const soft = new Float32Array(n);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i, a = Math.floor((X(i) - S.x0 + 0.5) * R), b = Math.floor((Z(j) - S.z0 + 0.5) * R), on = a >= 0 && b >= 0 && a < gw && b < gh && land[b * gw + a];
      near[k] = Math.sqrt(d2[k]) * (on ? -1 : 1);
      soft[k] = Math.max(0, Math.min(30, near[k]));
    }
  // the soft one has no creases half way between two islands
  const tmp = new Float32Array(n);
  let rad = Math.max(1, Math.round(1.5 / c));
  const box = (src, out, count, step, lines, jump) => {
    for (let q = 0; q < lines; q++) {
      const o = q * jump;
      let t = src[o] * (rad + 1);
      for (let i = 0; i < rad; i++) t += src[o + Math.min(count - 1, i) * step];
      for (let i = 0; i < count; i++) {
        t += src[o + Math.min(count - 1, i + rad) * step] - (i ? src[o + Math.max(0, i - rad - 1) * step] : src[o]);
        out[o + i * step] = t / (2 * rad + 1);
      }
    }
  };
  for (let q = 0; q < 3; q++) box(soft, tmp, w, 1, h, w), box(tmp, soft, h, w, w, 1);
  // round off the inner corners of the coast a little: sand fills them
  rad = 1;
  for (let q = 0; q < 3; q++) box(near, tmp, w, 1, h, w), box(tmp, near, h, w, w, 1);
  const at = (x, z) => {
    const i = Math.max(0, Math.min(w - 1.001, (x - X0) / c - 0.5)), j = Math.max(0, Math.min(h - 1.001, (z - Z0) / c - 0.5)), a = i | 0, b = j | 0, u = i - a, v = j - b, k = b * w + a;
    return (near[k] * (1 - u) + near[k + 1] * u) * (1 - v) + (near[k + w] * (1 - u) + near[k + w + 1] * u) * v;
  };
  return { near, soft, w, h, c, X0, Z0, at };
}

export function shoreMap(S) {
  const { near, soft, w, h, c, X0, Z0 } = S.look.field,
    n = w * h,
    X = (i) => X0 + (i + 0.5) * c,
    Z = (j) => Z0 + (j + 0.5) * c;
  const data = new Uint16Array(n * 4), t = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType);
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  const stamp = () => {
    const far = new Float32Array(n).fill(20);
    for (const { l, box } of rocks(S)) {
      const reach = 5, i0 = Math.max(0, Math.floor((box[0] - reach - X0) / c)), i1 = Math.min(w - 1, Math.ceil((box[1] + reach - X0) / c)), j0 = Math.max(0, Math.floor((box[2] - reach - Z0) / c)), j1 = Math.min(h - 1, Math.ceil((box[3] + reach - Z0) / c));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const x = X(i), z = Z(j), k = j * w + i;
          let d = 1e9, cross = 0;
          for (let q = 0; q < l.length; q += 4) {
            const ax = l[q], az = l[q + 1], bx = l[q + 2] - ax, bz = l[q + 3] - az, u = x - ax, v = z - az, t = Math.max(0, Math.min(1, (u * bx + v * bz) / (bx * bx + bz * bz || 1e-9))), a = u - bx * t, b = v - bz * t;
            d = Math.min(d, a * a + b * b);
            if (az > z !== l[q + 3] > z && x < ax + (bx * v) / bz) cross++;
          }
          far[k] = Math.min(far[k], cross & 1 ? -Math.sqrt(d) : Math.sqrt(d));
        }
    }
    for (let k = 0; k < n; k++) {
      data[k * 4] = half(near[k]);
      data[k * 4 + 1] = half(soft[k]);
      data[k * 4 + 2] = half(Math.max(-2, far[k]));
      data[k * 4 + 3] = 15360;
    }
    t.needsUpdate = true;
  };
  stamp();
  return { tex: t, box: new T.Vector4(X0, Z0, 1 / (w * c), 1 / (h * c)), stamp };
}
