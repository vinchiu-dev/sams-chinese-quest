// gfx.js: materials, blocks, particles and text-in-the-world. The renderer and the light live in look.js.
import * as T from '../vendor/three.module.min.js';
import { U, NSPLAT, GLSL, View } from './look.js';
import { detail } from './tex.js';
import { Particles } from './air.js';
export { T, U, NSPLAT, View };

// ---------- one material for every block, character and prop ----------
// world: it belongs to the island, so it can be asleep. Otherwise it keeps its colour and only the light around it changes.
const VHEAD = `uniform float uTime; uniform sampler2D uNoise; ${GLSL.awake} ${GLSL.shade} ${GLSL.pools} varying vec3 vWP; varying vec3 vMood; varying vec3 vPool; varying vec3 vSurf;\n#ifdef SURF\nattribute vec3 surf;\n#endif\n\n`;
const VBODY = `{ vec4 wpp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
wpp = instanceMatrix * wpp;
#endif
wpp = modelMatrix * wpp; vWP = wpp.xyz; vMood = vec3(awake(wpp.xz), cloudShade(wpp.xz)); 
#ifdef SURF
vSurf = surf;
#endif
vec3 lamp = lamps(wpp.xz) * exp(-max(0.0, transformed.y) * 0.7);
#ifdef WORLD
vPool = min(lamp, vec3(0.55)) + spot(wpp.xz) * 0.16; }
#else
vPool = min(lamp * 0.35, vec3(0.16)) + spot(wpp.xz) * 0.16; } // glowing flowers never wash out a number
#endif
`;
const FHEAD = `uniform float uTime; uniform sampler2D uNoise; uniform highp sampler2DArray uDetail; varying vec3 vWP; varying vec3 vMood; varying vec3 vPool; varying vec3 vSurf; ${GLSL.duskVars} ${GLSL.inWay} uniform vec3 uKey, uKick, uSunDir; vec3 actorEdge = vec3(0.0); float bumpH = 0.0;\n`;
const FCOLOR = `
#ifdef WORLD
{ float w = covers(); if (uSee > 1.5 && vWP.y > uHero.y + 1.1) w = max(w, 1.3 * smoothstep(4.2, 5.8, vWP.z - uHero.z)); /* while he plays, tall things close to the camera fade right out of the way */ thin(w); }
#endif
#ifdef SURF
{ vec3 q = texture(uDetail, vec3(vSurf.xy, max(0.0, floor(vSurf.z - 0.5)))).rgb * 2.0; float on = step(0.5, vSurf.z); diffuseColor.rgb *= mix(vec3(1.0), q, on); bumpH = dot(q, vec3(0.333)) * on; }
#endif
`;
const FBUMP = `
#ifdef SURF
{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec2 dh = vec2(dFdx(bumpH), dFdy(bumpH)) * 0.022; normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2)); }
#endif
`;
// a thin bright edge from the sky behind, so heroes and monsters stand out from the ground
const RIM = (k) => `{ float f = 1.0 - abs(dot(normal, normalize(vViewPosition))); outgoingLight += uRim * f * f * f * (0.3 + 0.7 * max(0.0, dot(normal, viewMatrix[1].xyz))) * ${k} * (0.35 + 0.65 * vMood.x); }`;
const plainAlpha = '\n#ifdef OPAQUE\ngl_FragColor.a = uPlain;\n#endif\n';
const cache = new Map();
// The Gold Islands. The three dark worlds need a lift, or gold turns to mud (a tint with little blue in it asks the shader for that).
export const goldTint = (w) => w === 2 || w === 4 || w === 5 ? U.uDrainTint.value.setRGB(2.0, 1.22, 0.24) : U.uDrainTint.value.setRGB(1.8, 1.16, 0.38);
const fill = (code, k, edge) => code.replaceAll('K', k).replaceAll('EDGE', edge);
export function mat(o = {}) {
  const key = JSON.stringify(o); if (cache.has(key)) return cache.get(key);
  const { world = true, sway = 0, glow = 0, rough = 0.8, ...rest } = o, surf = world || rough >= 0.7;
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: world ? rough : Math.min(rough, 0.72), metalness: 0, ...rest });
  if (glow) { m.emissive = new T.Color(1, 1, 1); m.emissiveIntensity = glow * 1.5; }
  m.defines = { ...(m.defines || {}) }; if (surf) m.defines.SURF = '';
  dress(m, { world, extra: (V, F) => {
    if (sway) V('#include <begin_vertex>', `#include <begin_vertex>
      { float ph = 0.0;
      #ifdef USE_INSTANCING
      ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.9;
      #endif
      float k = ${sway.toFixed(3)} * max(0.0, position.y); transformed.x += sin(uTime * 1.7 + ph) * k; transformed.z += cos(uTime * 1.3 + ph * 1.3) * k * 0.6; ${world ? `
      #ifdef USE_INSTANCING
      vec2 away = instanceMatrix[3].xz - uHero.xz; float dd = length(away); if (dd < 1.1 && position.y < 1.2) transformed.xz += normalize(away + 0.001) * (1.1 - dd) * position.y * 0.9;
      #endif` : ''}
      }`);
    if (glow) F('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb;');
  } });
  m.customProgramCacheKey = () => key; m.userData.shared = true;
  cache.set(key, m); return m;
}
// Teaches any standard material our light: sleepy dusk, the wave of colour, cloud shadows, light pools, the rim, and thinning out in front of the hero.
// extra(V, F) may add its own replacements. leaf: it has soft see-through edges, so its alpha means something.
export function dress(m, { world = true, extra = null, first = null, paint = '#include <color_fragment>\n', leaf = false, rim = world ? 0.4 : 1 }) {
  m.defines = { ...(m.defines || {}) }; if (world) m.defines.WORLD = ''; if (leaf) m.defines.GOLDK = 1;
  m.onBeforeCompile = (s) => {
    first?.(s); Object.assign(s.uniforms, U, { uDetail: { value: detail() } }); const v = [], f = [], V = (a, b) => v.push([a, b]), F = (a, b) => f.push([a, b]);
    V('#include <common>', '#include <common>\n uniform vec3 uHero;\n' + VHEAD); V('#include <project_vertex>', '#include <project_vertex>\n' + VBODY); extra?.(V, F);
    F('#include <common>', '#include <common>\n' + FHEAD); F('#include <color_fragment>', paint + FCOLOR); F('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FBUMP);
    F('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse += diffuseColor.rgb * vPool;\n' + (world ? '' : GLSL.actor) + GLSL.duskLight.replace('max(K, gold)', world ? 'max(vMood.x, gold)' : 'max(mix(1.0, vMood.x, 0.4), gold)').replace('* SH', '* vMood.z'));
    F('#include <opaque_fragment>', (world ? RIM(rim.toFixed(2)) : 'outgoingLight += actorEdge;') + (world ? GLSL.duskOut.replace('dull, outgoingLight, K', 'dull, outgoingLight, vMood.x').replace('EDGE', 'vMood.y') : '') + (leaf ? '\ngl_FragColor = vec4(outgoingLight, diffuseColor.a);\n' : '\n#include <opaque_fragment>' + plainAlpha));
    for (const [a, b] of v) s.vertexShader = s.vertexShader.replace(a, () => b); for (const [a, b] of f) s.fragmentShader = s.fragmentShader.replace(a, () => b);
  };
  return m;
}

// ---------- rounded boxes, merged into one mesh with colours baked in ----------
const rbCache = new Map();
function roundedBox(w, h, d, r, s) {
  const k = [w, h, d, r, s].map(v => v.toFixed(3)).join(); if (rbCache.has(k)) return rbCache.get(k);
  r = Math.min(r, w / 2, h / 2, d / 2); let g;
  if (r <= 0.025) g = new T.BoxGeometry(w, h, d).toNonIndexed(); else {
    const seg = s * 2 + 1; g = new T.BoxGeometry(1, 1, 1, seg, seg, seg).toNonIndexed();
    const p = g.attributes.position, n = g.attributes.normal, bx = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r), v = new T.Vector3(), q = new T.Vector3(), hs = 0.5 / seg;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); q.set(v.x + Math.sign(v.x) * hs, v.y + Math.sign(v.y) * hs, v.z + Math.sign(v.z) * hs).normalize(); p.setXYZ(i, bx.x * Math.sign(v.x) + q.x * r, bx.y * Math.sign(v.y) + q.y * r, bx.z * Math.sign(v.z) + q.z * r); n.setXYZ(i, q.x, q.y, q.z); }
  }
  g.deleteAttribute('uv'); rbCache.set(k, g); return g;
}
const C = new T.Color(), M4 = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), V1 = new T.Vector3(1, 1, 1), VP = new T.Vector3();
// Which colours are made of what. Wood, stone, leaves and grain get a real surface. 1 wood, 2 stone, 3 leaves, 4 grain (sand, snow).
export const SURF = new Map(); export const surfaces = (kind, ...colours) => { for (const c of colours) if (c) SURF.set(c, kind); };
surfaces(1, '#b97a42', '#a56a36', '#7a4d28', '#c98a45', '#8f5a28', '#8a5a35', '#a56c3e', '#5a3a24', '#c08348', '#b98a56', '#a57746', '#6b4a34', '#4a3a2c', '#3a2b33', '#443540', '#3a2d22');
surfaces(2, '#5b667d', '#7d8aa3', '#4a5468', '#8a93a8', '#9aa3b5', '#3f4f78', '#55689a', '#4a3a44'); surfaces(3, '#6fc24a'); surfaces(4, '#f2d592', '#f4f9ff', '#f7fbff');
export const plug = { mesh: null, geo: null }; // props.js puts a function here that swaps known block shapes for real models
export class VB { // voxel builder
  constructor() { this.pos = []; this.nor = []; this.col = []; this.sur = []; this.log = []; } // log: the plain list of boxes, for props.js
  box(w, h, d, x, y, z, color, o = {}) { this.log.push([w, h, d, x, y, z, color]);
    const g = roundedBox(w, h, d, o.r ?? 0.05, o.s ?? 1), p = g.attributes.position.array, n = g.attributes.normal.array;
    C.set(color); const r = C.r, gg = C.g, b = C.b, sh = o.shade ?? 0.10; // slightly darker at the bottom: soft fake shading
    const kind = SURF.get(color) || 0, sc = kind === 1 ? 0.8 : 0.55, long = w >= h && w >= d ? 0 : h >= d ? 1 : 2, ou = kind ? (x * 3.7 + y * 5.1 + z * 1.9) % 1 : 0, ov = kind ? (x * 1.3 + y * 2.3 + z * 4.7) % 1 : 0;
    for (let i = 0; i < p.length; i += 9) { // lay the surface on each side, with the wood grain along the long way
      if (!kind) { this.sur.push(0, 0, 0, 0, 0, 0, 0, 0, 0); continue; }
      const a = Math.abs(n[i] + n[i + 3] + n[i + 6]), c = Math.abs(n[i + 1] + n[i + 4] + n[i + 7]), e = Math.abs(n[i + 2] + n[i + 5] + n[i + 8]), ax = a > c && a > e ? 0 : c > e ? 1 : 2; let u = ax === 0 ? 2 : 0, v = ax === 1 ? 2 : 1; if (v === long) [u, v] = [v, u];
      for (let k = 0; k < 9; k += 3) this.sur.push(p[i + k + u] * sc + ou, p[i + k + v] * sc + ov, kind);
    }
    let P = p, N = n;
    if (o.rot) { E.set(o.rot[0], o.rot[1], o.rot[2]); M4.compose(VP.set(0, 0, 0), Q.setFromEuler(E), V1); const e = M4.elements; P = new Float32Array(p.length); N = new Float32Array(n.length); for (let i = 0; i < p.length; i += 3) { for (const [S, D] of [[p, P], [n, N]]) { const X = S[i], Y = S[i + 1], Z = S[i + 2]; D[i] = e[0] * X + e[4] * Y + e[8] * Z; D[i + 1] = e[1] * X + e[5] * Y + e[9] * Z; D[i + 2] = e[2] * X + e[6] * Y + e[10] * Z; } } }
    for (let i = 0; i < P.length; i += 3) { this.pos.push(P[i] + x, P[i + 1] + y, P[i + 2] + z); this.nor.push(N[i], N[i + 1], N[i + 2]); const k = 1 - sh * (0.5 - p[i + 1] / h); this.col.push(r * k, gg * k, b * k); }
    return this;
  }
  geo() { const nice = !this.plain && plug.geo?.(this.log); if (nice) return nice; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3)); g.setAttribute('surf', new T.Float32BufferAttribute(this.sur, 3)); g.computeBoundingSphere(); return g; }
  mesh(m, cast = true) { const nice = plug.mesh?.(this.log, m, cast); if (nice) return nice; const x = new T.Mesh(this.geo(), m || mat({ world: false })); x.castShadow = cast; x.receiveShadow = true; plug.late?.(this.log, m, cast, x); return x; }
}

// ---------- text in the world ----------
// The big letters have no pinyin tone marks, so a word with one is written in a rounded font that has them all.
export const TONES = /[\u00c0-\u00d6\u00d9-\u00f6\u00f9-\u01ff]/; const fam = (s) => TONES.test(s) ? "'Tone', 'Nunito', sans-serif" : "'Lilita One', 'Arial Black', sans-serif";
const txCache = new Map();
export function textTexture(text, o = {}) {
  const { size = 110, color = '#fff', stroke = '#1c2340', sw = 20, bg = null, pad = 26, font = fam(text), border = null, radius = 40 } = o;
  const k = text + '|' + [size, color, stroke, sw, bg, pad, border, radius].join(); if (txCache.has(k)) return txCache.get(k);
  const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = `${size}px ${font}`;
  const w = Math.ceil(x.measureText(text).width + pad * 2 + sw), h = Math.ceil(size * 1.16 + pad); c.width = Math.max(w, bg ? h : 8); c.height = h;
  x.font = `${size}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  if (bg) { x.fillStyle = border || stroke; rr(x, 2, 2, c.width - 4, c.height - 4, radius); x.fill(); x.fillStyle = bg; rr(x, 12, 12, c.width - 24, c.height - 24, radius - 9); x.fill(); }
  if (sw) { x.lineWidth = sw; x.strokeStyle = stroke; x.strokeText(text, c.width / 2, c.height * 0.53); }
  x.fillStyle = color; x.fillText(text, c.width / 2, c.height * 0.53);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.userData = { ar: c.width / c.height };
  txCache.set(k, t); if (txCache.size > 80) { const f = txCache.keys().next().value; const d = txCache.get(f); if (!d.userData.keep) { d.dispose(); txCache.delete(f); } }
  return t;
}
function rr(x, a, b, w, h, r) { r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
export function label(text, h = 0.8, o = {}) {
  const t = textTexture(text, o), s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: o.depth ?? false, fog: false }));
  s.renderOrder = 20; s.userData.h = h; s.scale.set(h * t.userData.ar, h, 1); s.userData.text = text; s.userData.o = o; return s;
}
export function setLabel(s, text, o) { if (s.userData.text === text && !o) return; const oo = o || s.userData.o; const t = textTexture(text, oo); s.material.map = t; s.userData.text = text; s.userData.o = oo; s.scale.set(s.userData.h * t.userData.ar, s.userData.h, 1); }
export function fitLabel(s, max) { const k = Math.min(1, max / s.scale.x); s.scale.multiplyScalar(k); return s; } // a long word gets smaller instead of covering its neighbour
let cubeG = null;
function softCube() { // a cube with round edges that keeps its picture on every side
  if (cubeG) return cubeG; const g = cubeG = new T.BoxGeometry(1, 1, 1, 6, 6, 6), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(), R = 0.13;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(Math.max(-0.5 + R, Math.min(0.5 - R, v.x)), Math.max(-0.5 + R, Math.min(0.5 - R, v.y)), Math.max(-0.5 + R, Math.min(0.5 - R, v.z))); v.sub(c); if (v.lengthSq() < 1e-8) continue; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, c.x + v.x * R, c.y + v.y * R, c.z + v.z * R); }
  g.userData.keep = true; return g;
}
const mixHex = (h, to, k) => '#' + new T.Color(h).lerp(new T.Color(to), k).getHexString();
export function numberCube(n, color = '#ffb52e', size = 0.72, ink = '#3a2205', big = 1) { // the block he throws
  const c = document.createElement('canvas'); c.width = c.height = 192; const x = c.getContext('2d'), s = String(n), g = x.createLinearGradient(0, 0, 0, 192); g.addColorStop(0, mixHex(color, '#ffffff', 0.22)); g.addColorStop(0.55, color); g.addColorStop(1, mixHex(color, '#000000', 0.14)); x.fillStyle = g; x.fillRect(0, 0, 192, 192);
  x.lineJoin = 'round'; x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 9; rr(x, 20, 20, 152, 152, 26); x.stroke(); x.strokeStyle = 'rgba(0,0,0,.10)'; x.lineWidth = 4; rr(x, 27, 27, 138, 138, 21); x.stroke();
  x.font = `${(s.length > 2 ? 80 : s.length > 1 ? 110 : 134) * big}px ${fam(s)}`; { const wide = x.measureText(s).width, room = big > 1 ? 176 : 148; if (wide > room) x.font = x.font.replace(/[\d.]+px/, (q) => `${Math.floor(parseFloat(q) * room / wide)}px`); } /* 70,016 has to fit, too */ x.textAlign = 'center'; x.textBaseline = 'middle'; if (big > 1) { x.lineWidth = 30; x.strokeStyle = '#1a2140'; x.strokeText(s, 96, 104); x.fillStyle = '#fff'; } else { x.fillStyle = 'rgba(255,255,255,.45)'; x.fillText(s, 96, 108); x.fillStyle = ink; } x.fillText(s, 96, 104);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  const k = big > 1 ? 0.3 : 0.4, mt = dress(new T.MeshStandardMaterial({ map: t, color: big > 1 ? '#c4c4c4' : '#ffffff', roughness: 0.34, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: k }), { world: false }); mt.customProgramCacheKey = () => 'numbercube';
  const m = new T.Mesh(softCube(), mt); m.scale.setScalar(size); const holder = new T.Group(); m.castShadow = true; holder.add(m); return holder;
}

// ---------- particles live in air.js. Crumbs use the same light as the characters ----------
Particles.crumbMaterial = () => { const m = dress(new T.MeshStandardMaterial({ roughness: 0.38 }), { world: false }); m.customProgramCacheKey = () => 'crumb'; m.userData.shared = true; return m; };
export { Particles };
// a glow that comes right in front of the lens fades away, it must never fill the picture
const nearFade = (m) => {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vNear;\nvoid main() {').replace('#include <fog_vertex>', '#include <fog_vertex>\n vNear = smoothstep(2.0, 6.5, -mvPosition.z);');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vNear;\nvoid main() {').replace('#include <tonemapping_fragment>', 'gl_FragColor.a *= vNear;\n#include <tonemapping_fragment>');
  };
  m.customProgramCacheKey = () => 'near';
  return m;
};
export function glowSprite(color, size, op = 0.8) { if (!glowSprite.t) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); glowSprite.t = new T.CanvasTexture(c); } const s = new T.Sprite(nearFade(new T.SpriteMaterial({ map: glowSprite.t, color, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, fog: false }))); s.scale.setScalar(size); return s; }
