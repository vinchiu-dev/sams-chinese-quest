// tex.js: pictures for the 3D world. Everything starts as a plain colour, so nothing waits and a missing file never breaks the game.
import * as T from '../vendor/three.module.min.js';

const SIZE = 1024,
  SHAPE = 512,
  LAYERS = ['a', 'b', 'p', 'c']; // ground, second ground, path, cliff
let busy = 0,
  renderer = null,
  onFree = null;
export const loading = () => busy > 0;
export const useRenderer = (r) => {
  renderer = r;
};
export const gpu = () => renderer;
export const whenFree = (f) => {
  onFree = f;
};
const begin = () => {
    busy++;
  },
  finish = () => {
    busy--;
    if (!busy) onFree?.();
  };

// Something else that is still loading (a model file): the picture counts as busy until it is done.
export function hold(p) {
  begin();
  p.catch(() => {}).then(finish);
}

// Pictures asked for ahead of time wait here for whoever needs them.
const asked = new Map(),
  layers = (w) => [...LAYERS.map((n) => `assets/tex/w${w}/${n}.webp`), ...LAYERS.map((n) => `assets/tex/w${w}/${n}n.jpg`)];
export const askGround = (w) => {
  for (const u of layers(w)) asked.set(u, image(u));
};
// A picture, or null when it is missing or takes too long.
function image(url) {
  if (asked.has(url)) {
    const p = asked.get(url);
    asked.delete(url);
    return p;
  }
  return new Promise((done) => {
    const i = new Image(),
      t = setTimeout(() => done(null), 25000),
      end = (v) => {
        clearTimeout(t);
        done(v);
      };
    i.onload = () =>
      i.decode
        ? i.decode().then(
            () => end(i),
            () => end(i),
          )
        : end(i);
    i.onerror = () => end(null);
    i.src = url;
  });
}

// ---------- the ground of one world: four pictures in one texture, so a shader needs only two slots ----------
const sets = new Map();
let most = 2; // how many worlds keep their ground pictures
export const keepSets = (n) => {
  most = n;
  trim();
};
function trim() {
  while (sets.size > most) {
    const [k, old] = sets.entries().next().value;
    old.gone = true;
    old.alb.dispose();
    old.nrm.dispose();
    sets.delete(k);
  }
}
function flat(size, colours, srgb) {
  const px = new Uint8Array(size * size * 4 * colours.length);
  const u32 = new Uint32Array(px.buffer);
  colours.forEach((c, i) => u32.fill(((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0, i * size * size, (i + 1) * size * size));
  const t = new T.DataArrayTexture(px, size, size, colours.length);
  t.format = T.RGBAFormat;
  t.type = T.UnsignedByteType;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.onUpdate = () => {
    t.image.data = null;
    t.onUpdate = null;
  };
  t.needsUpdate = true;
  return t;
}
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function groundSet(w, tones) {
  // tones: the four average colours, used until the pictures arrive
  if (sets.has(w)) {
    const s = sets.get(w);
    sets.delete(w);
    sets.set(w, s);
    return s;
  }
  const s = {
    w,
    alb: flat(SIZE, tones.map(hex), true),
    nrm: flat(
      SHAPE,
      tones.map(() => [128, 128, 128]),
      false,
    ),
    mb: ((SIZE * SIZE + SHAPE * SHAPE) * 16 * 1.333) / 1048576,
  };
  sets.set(w, s);
  trim();
  begin();
  Promise.all(layers(w).map(image))
    .then((im) => {
      if (!s.gone) {
        fill(s.alb, im.slice(0, 4), SIZE);
        fill(s.nrm, im.slice(4), SHAPE);
      }
    })
    .catch((e) => console.warn('ground pictures', e))
    .then(finish);
  return s;
}
const src = new T.Texture(),
  at = new T.Vector3(),
  area = new T.Box3();
function fill(t, images, size) {
  const ok = images.map((m, i) => [m, i]).filter(([m]) => m && m.width === size);
  if (!ok.length || !renderer) return;
  renderer.initTexture(t);
  area.min.set(0, 0, 0);
  area.max.set(size - 1, size - 1, 0);
  ok.forEach(([m, i], k) => {
    t.generateMipmaps = k === ok.length - 1;
    src.image = m;
    renderer.copyTextureToTexture3D(area, at.set(0, 0, i), src, t);
  });
  src.image = null;
  t.generateMipmaps = true;
}

// ---------- surfaces for blocks and props: wood, stone, leaves, grain. They only make the colour underneath lighter or darker ----------
let det = null;
export function detail() {
  if (det) return det;
  det = flat(
    SHAPE,
    LAYERS.map(() => [128, 128, 128]),
    false,
  );
  begin();
  Promise.all(['wood', 'stone', 'leaf', 'grain'].map((n) => image(`assets/tex/m/${n}.webp`)))
    .then((im) => fill(det, im, SHAPE))
    .catch((e) => console.warn('surfaces', e))
    .then(finish);
  return det;
}

// ---------- one ordinary picture ----------
const pics = new Map();
export function picture(url, o = {}) {
  if (pics.has(url)) return pics.get(url);
  const c = document.createElement('canvas');
  c.width = c.height = 2;
  const x = c.getContext('2d');
  x.fillStyle = o.tone || '#888';
  x.fillRect(0, 0, 2, 2);
  const t = new T.Texture(c);
  t.wrapS = o.wrapS || T.RepeatWrapping;
  t.wrapT = o.wrapT || T.RepeatWrapping;
  t.colorSpace = o.srgb ? T.SRGBColorSpace : T.NoColorSpace;
  t.anisotropy = o.aniso || 1;
  t.flipY = o.flipY ?? true;
  t.needsUpdate = true;
  pics.set(url, t);
  begin();
  image(url)
    .then((m) => {
      if (m) {
        t.dispose();
        t.image = m;
        t.needsUpdate = true;
        t.userData.ok = true;
      }
    })
    .then(finish);
  return t;
}

// ---------- light probes: 64 x 32 pictures of the light around each world ----------
let probes = null,
  probesAsked = false;
export function lightProbes(done) {
  if (probesAsked) return;
  probesAsked = true;
  begin();
  fetch('assets/sky/light.bin')
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((b) => {
      if (b && b.byteLength === 64 * 32 * 4 * 6) {
        probes = new Uint8Array(b);
        done();
      }
    })
    .catch(() => {})
    .then(finish);
}
// The light pictures come from real skies. Where our own sky has another colour the light follows it: [colour from above, how much], [from below, how much].
const LAMP = { 4: [[0.8, 0.78, 1.55], 0.8, [2.0, 0.8, 0.34], 0.6] };
function decoded(w, power) {
  const f = new Float32Array(64 * 32 * 3),
    o = w * 64 * 32 * 4,
    L = LAMP[w];
  for (let y = 0; y < 32; y++) {
    const e = Math.sin((0.5 - (y + 0.5) / 32) * Math.PI),
      k = L ? Math.min(1, Math.abs(e) * 3) * (e > 0 ? L[1] : L[3]) : 0,
      to = L && (e > 0 ? L[0] : L[2]);
    for (let x = 0; x < 64; x++) {
      const i = y * 64 + x,
        s = Math.pow(2, probes[o + i * 4 + 3] - 136) * power,
        v = [0, 1, 2].map((c) => probes[o + i * 4 + c] * s),
        g = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11;
      for (let c = 0; c < 3; c++) f[i * 3 + c] = k ? v[c] + (g * to[c] - v[c]) * k : v[c];
    }
  }
  return f;
}
export function probe(w, power) {
  // 4x bigger with soft in-between values, as half floats
  if (!probes) return null;
  const W = 64,
    H = 32,
    K = 4,
    f = decoded(w, power);
  const w2 = W * K,
    h2 = H * K,
    px = new Uint16Array(w2 * h2 * 4),
    one = T.DataUtils.toHalfFloat(1);
  for (let y = 0; y < h2; y++)
    for (let x = 0; x < w2; x++) {
      const fx = (x + 0.5) / K - 0.5,
        fy = Math.max(0, Math.min(H - 1.001, (y + 0.5) / K - 0.5)),
        x0 = Math.floor(fx),
        y0 = Math.floor(fy),
        a = fx - x0,
        b = fy - y0,
        X0 = (x0 + W) % W,
        X1 = (x0 + 1) % W,
        d = ((h2 - 1 - y) * w2 + x) * 4;
      for (let c = 0; c < 3; c++)
        px[d + c] = T.DataUtils.toHalfFloat(
          (f[(y0 * W + X0) * 3 + c] * (1 - a) + f[(y0 * W + X1) * 3 + c] * a) * (1 - b) + (f[(y0 * W + W + X0) * 3 + c] * (1 - a) + f[(y0 * W + W + X1) * 3 + c] * a) * b,
        );
      px[d + 3] = one;
    }
  const t = new T.DataTexture(px, w2, h2, T.RGBAFormat, T.HalfFloatType);
  t.mapping = T.EquirectangularReflectionMapping;
  t.magFilter = t.minFilter = T.LinearFilter;
  t.colorSpace = T.LinearSRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
// the average light coming from above and from below, for the cheap grass shader
export function ambient(w, power) {
  const up = [0, 0, 0],
    dn = [0, 0, 0];
  if (!probes) return { up: [power, power, power], dn: [power * 0.4, power * 0.4, power * 0.4] };
  let a = 0;
  const f = decoded(w, power);
  for (let y = 0; y < 32; y++) {
    const e = (0.5 - (y + 0.5) / 32) * Math.PI,
      k = Math.abs(Math.sin(e)) * Math.cos(e);
    if (e > 0) a += k * 64;
    for (let x = 0; x < 64; x++) for (let c = 0; c < 3; c++) (e > 0 ? up : dn)[c] += f[(y * 64 + x) * 3 + c] * k;
  }
  return { up: up.map((v) => v / a), dn: dn.map((v) => v / a) };
}

// ---------- pictures the game draws itself: soft noise that repeats, a puff of cloud ----------
const lattice = (s) => {
  let v = s;
  const p = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) {
    v = (v * 1664525 + 1013904223) >>> 0;
    p[i] = v / 4294967296;
  }
  return p;
};
function tileNoise(N, freq, octaves, seed, gain = 0.5) {
  const L = lattice(seed),
    out = new Float32Array(N * N);
  let amp = 1,
    sum = 0;
  for (let o = 0; o < octaves; o++) {
    const F = freq << o;
    sum += amp;
    for (let y = 0; y < N; y++) {
      const v = (y / N) * F,
        y0 = v | 0,
        b = v - y0,
        sb = b * b * b * (b * (b * 6 - 15) + 10),
        r0 = (y0 % F) * 251 + o * 7919,
        r1 = ((y0 + 1) % F) * 251 + o * 7919;
      for (let x = 0; x < N; x++) {
        const u = (x / N) * F,
          x0 = u | 0,
          a = u - x0,
          sa = a * a * a * (a * (a * 6 - 15) + 10),
          X0 = x0 % F,
          X1 = (x0 + 1) % F,
          g = (r, X) => L[(r + X * 17) & 65535];
        out[y * N + x] += amp * ((g(r0, X0) * (1 - sa) + g(r0, X1) * sa) * (1 - sb) + (g(r1, X0) * (1 - sa) + g(r1, X1) * sa) * sb);
      }
    }
    amp *= gain;
  }
  let lo = 9,
    hi = -9;
  for (const v of out) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}
function cells(N, F, seed) {
  // distance to the nearest of many scattered points: cracks and light webs
  const L = lattice(seed),
    out = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = (x / N) * F,
        v = (y / N) * F,
        X = u | 0,
        Y = v | 0;
      let a = 9,
        b = 9;
      for (let j = -1; j < 2; j++)
        for (let i = -1; i < 2; i++) {
          const k = ((Y + j + F) % F) * F + ((X + i + F) % F),
            d = Math.hypot(X + i + L[k * 2] - u, Y + j + L[k * 2 + 1] - v);
          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) b = d;
        }
      out[y * N + x] = Math.min(1, b - a);
    }
  return out;
}
const pack = (N, ...ch) => {
  const px = new Uint8Array(N * N * 4);
  ch.forEach((c, k) => {
    for (let i = 0; i < N * N; i++) px[i * 4 + k] = Math.max(0, Math.min(255, c[i] * 255));
  });
  const t = new T.DataTexture(px, N, N);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 2;
  t.needsUpdate = true;
  return t;
};
let noiseT = null,
  puffT = null,
  noiseR = null;
// r: big soft shapes, g: middle, b: fine, a: cracks
export function noise() {
  if (!noiseT) {
    noiseR = tileNoise(256, 4, 6, 11);
    noiseT = pack(256, noiseR, tileNoise(256, 8, 4, 23), tileNoise(256, 32, 3, 37), cells(256, 9, 5));
  }
  return noiseT;
}
let cloudT = null;
export function cloudTops() {
  // the tops of clouds seen from above: many round heaps on soft hills
  if (cloudT) return cloudT;
  noise();
  const N = 256,
    h = new Float32Array(N * N);
  let hi = 0;
  [
    [5, 0.5, 3],
    [11, 0.3, 9],
    [23, 0.17, 15],
    [47, 0.08, 21],
  ].forEach(([F, amp, seed]) => {
    const L = lattice(seed);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const w = noiseR[y * N + x] * 0.12,
          u = (x / N + w) * F,
          v = (y / N + w) * F,
          X = Math.floor(u),
          Y = Math.floor(v);
        let a = 1;
        for (let j = -1; j < 2; j++)
          for (let i = -1; i < 2; i++) {
            const k = ((Y + j + F) % F) * F + ((X + i + F) % F);
            a = Math.min(a, Math.hypot(X + i + L[k * 2] - u, Y + j + L[k * 2 + 1] - v));
          }
        h[y * N + x] += amp * Math.sqrt(Math.max(0, 1 - a * a));
      }
  });
  for (let i = 0; i < h.length; i++) {
    h[i] *= 0.35 + 0.9 * noiseR[i];
    hi = Math.max(hi, h[i]);
  }
  cloudT = pack(
    N,
    h.map((v) => v / hi),
  );
  return cloudT;
}
export function puff() {
  // four soft clouds in one picture. rgb: light on it, a: how thick
  if (puffT) return puffT;
  noise();
  const N = 128,
    S = 256,
    px = new Uint8Array(S * S * 4);
  for (let q = 0; q < 4; q++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const n = (X, Y) => noiseR[((Y + q * 61) & 255) * 256 + ((X + q * 97) & 255)],
          d = (X, Y) => {
            const a = (X - 64) / 60,
              b = (Y - 70) / 40,
              r = Math.hypot(a, b);
            return Math.max(0, 1 - r) * 1.5 - (1 - n(X, Y)) * 0.95;
          },
          v = Math.max(0, d(x, y)),
          l = Math.max(0, Math.min(1, 0.62 + (v - Math.max(0, d(x - 7, y - 10))) * 1.7));
        const i = (((q >> 1) * N + y) * S + (q & 1) * N + x) * 4;
        px[i] = px[i + 1] = px[i + 2] = l * 255;
        px[i + 3] = Math.min(1, v * 3.2) * 255;
      }
  puffT = new T.DataTexture(px, S, S);
  puffT.flipY = false;
  puffT.magFilter = T.LinearFilter;
  puffT.minFilter = T.LinearMipmapLinearFilter;
  puffT.generateMipmaps = true;
  puffT.needsUpdate = true;
  return puffT;
}
// how much graphics memory the pictures use, in MB
export function pictureMB() {
  let m = 0;
  for (const s of sets.values()) m += s.mb;
  for (const t of pics.values()) {
    const i = t.image;
    m += ((i?.width || 0) * (i?.height || 0) * 4 * (t.generateMipmaps ? 1.333 : 1)) / 1048576;
  }
  return m + (det ? 5.3 : 0) + 0.8;
}
