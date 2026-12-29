// kit.js: the model kit. Loads one file per world (made by art/*.py) and hands out ready pieces.
// await loadKit('w1') -> the kit, or null if the file is missing or broken (then the caller draws its simple block version).
// kit.piece('tree1') -> { geo, mat, far: { geo, mat } | null, size: Vector3 }. mat is an array when a piece uses two materials.
// geo.attributes.color: r = how much it moves in the wind, g = baked shade, b = a random warm or cool tint.
import * as T from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

const HOME = new URL('../assets/kit/', import.meta.url);
const waiting = new Map(), loaded = new Map(), pieces = new Map(), mats = new Set();
const HUGE = 30000; // give up on a file after 30 seconds, so a loading screen never hangs

// ---------- materials ----------
// The shader words every kit material needs. A builder that sets its own onBeforeCompile calls kit.patch(shader, material) first.
const SHADE = `#ifdef USE_COLOR
  diffuseColor.rgb *= vColor.g * mix(vec3(0.90, 0.98, 1.05), vec3(1.10, 1.02, 0.95), vColor.b);
#endif`;
// leaves: deep inside and underneath a crown it gets dark, cool and rich, not grey. The tint runs from a blue green to a warm yellow green
const LEAVES = `#ifdef USE_COLOR
  { float lg = vColor.g; diffuseColor.rgb *= mix(mix(vec3(0.05, 0.13, 0.17), vec3(0.40, 0.60, 0.52), smoothstep(0.1, 0.55, lg)), vec3(1.0), smoothstep(0.35, 0.95, lg)) * mix(vec3(0.70, 0.94, 1.04), vec3(1.24, 1.05, 0.80), vColor.b); }
#endif`;
// a card seen from its thin side fades away. Then soft edges with multisampling (alphaToCoverage), and small sizes keep their full shape
const THIN = 'diffuseColor.a *= smoothstep(0.03, 0.22, abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition))));\n';
// far away the smaller versions of a leaf picture get thin and see-through: give them back what they lost
const FULL = '{ vec2 lp = vMapUv * vec2(textureSize(map, 0)); float lv = 0.5 * log2(max(max(dot(dFdx(lp), dFdx(lp)), dot(dFdy(lp), dFdy(lp))), 1.0)); diffuseColor.a = min(1.0, diffuseColor.a * (1.0 + lv * 0.22)); }\n';
const SOFT = 'diffuseColor.a = clamp((diffuseColor.a - alphaTest) / max(fwidth(diffuseColor.a), 0.0001) + 0.5, 0.0, 1.0); if (diffuseColor.a < 0.02) discard;';
function patch(s, m) {
  s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', m && m.userData.leaf ? LEAVES : SHADE);
  if (!m || !m.userData.leaf) return s;
  s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', (m.isMeshStandardMaterial ? FULL + THIN : FULL) + (m.alphaToCoverage ? SOFT : '#include <alphatest_fragment>'));
  // a leaf is lit by the soft shape of its tree on both sides, so do not turn the light over on its back
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  return s;
}
function dress(m, file) {
  m.name = `${file}:${m.name}`; m.userData.kit = file; m.userData.leaf = m.alphaTest > 0; m.userData.shared = true;
  if (m.isMeshStandardMaterial) m.envMapIntensity = 0.35;
  if (m.userData.leaf) { m.alphaToCoverage = true; m.shadowSide = T.DoubleSide; }
  for (const k of ['map', 'normalMap', 'emissiveMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = 4;
  if (m.vertexColors) { m.onBeforeCompile = (s) => patch(s, m); m.customProgramCacheKey = () => `kit${m.userData.leaf ? 1 : 0}`; }
  mats.add(m); return m;
}

// ---------- shapes ----------
const SIZE = { position: 3, normal: 3, uv: 2, color: 3, _card: 4 }, GET = ['getX', 'getY', 'getZ', 'getW'];
// the file keeps small whole numbers. The game gets plain floats in metres, so any code can mix them with its own shapes.
function plain(meshes) {
  let nv = 0, ni = 0; for (const m of meshes) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; }
  const out = new T.BufferGeometry(), v = new T.Vector3(), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  for (const k in SIZE) {
    if (k === '_card' && !meshes.some(m => m.geometry.attributes._card)) continue; // only plants have it: where a leaf hangs, when it goes away with distance, its beat in the wind
    const n = SIZE[k], a = new Float32Array(nv * n); let o = 0;
    for (const m of meshes) {
      const g = m.geometry.attributes[k], c = m.geometry.attributes.position.count;
      for (let i = 0; i < c; i++, o += n) {
        if (!g) { a.fill(k === 'color' ? 1 : 0, o, o + n); continue; }
        if (k === 'position') { v.fromBufferAttribute(g, i).applyMatrix4(m.matrixWorld).toArray(a, o); continue; }
        for (let j = 0; j < n; j++) a[o + j] = g[GET[j]](i);
      }
    }
    out.setAttribute(k, new T.BufferAttribute(a, n));
  }
  let at = 0, base = 0;
  meshes.forEach((m, j) => {
    const s = m.geometry.index; for (let i = 0; i < s.count; i++) idx[at + i] = s.getX(i) + base;
    if (meshes.length > 1) out.addGroup(at, s.count, j); at += s.count; base += m.geometry.attributes.position.count;
  });
  out.setIndex(new T.BufferAttribute(idx, 1)); out.computeBoundingBox(); out.computeBoundingSphere(); return out;
}
function unpack(file, gltf) {
  gltf.scene.updateMatrixWorld(true); const names = [], dressed = new Map(), all = {};
  const wear = (m) => { if (!dressed.has(m)) dressed.set(m, dress(m, file)); return dressed.get(m); };
  for (const node of gltf.scene.children) {
    const ms = []; node.traverse(o => { if (o.isMesh) ms.push(o); }); if (!ms.length) continue;
    const mat = ms.map(o => wear(o.material)), geo = plain(ms), one = { geo, mat: mat.length > 1 ? mat : mat[0] };
    for (const o of ms) o.geometry.dispose(); all[node.name] = { ...one, extras: node.userData };
  }
  for (const n in all) {
    if (n.endsWith('_far')) continue; const p = all[n], far = all[n + '_far'];
    pieces.set(n, { name: n, file, geo: p.geo, mat: p.mat, far: far ? { geo: far.geo, mat: far.mat } : null, size: p.geo.boundingBox.getSize(new T.Vector3()), extras: p.extras }); names.push(n);
  }
  return names;
}

// ---------- the kit ----------
export const kit = {
  names(file) { return file ? loaded.get(file) || [] : [...pieces.keys()]; },
  has(name) { return pieces.has(name); },
  piece(name) { return pieces.get(name) || null; },
  // one instanced mesh for many copies. o.far: use the light version, o.shadow: false = casts none
  instances(name, list, o = {}) {
    const p = pieces.get(name); if (!p || !list.length) return null;
    const q = o.far && p.far ? p.far : p, m = new T.InstancedMesh(q.geo, q.mat, list.length), d = new T.Object3D();
    list.forEach((e, i) => { d.position.set(e.x || 0, e.y || 0, e.z || 0); d.rotation.set(e.rx || 0, e.r || 0, e.rz || 0, 'YXZ'); d.scale.setScalar(e.s ?? 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
    m.castShadow = o.shadow !== false; m.receiveShadow = true; m.name = name; m.computeBoundingSphere(); m.boundingSphere.radius += 0.6; return m;
  },
  // a single, movable copy (a chest, a cannon, the bell). The shape and the paint are shared, so do not dispose them.
  mesh(name, o = {}) {
    const p = pieces.get(name); if (!p) return null; const q = o.far && p.far ? p.far : p, m = new T.Mesh(q.geo, q.mat);
    m.castShadow = o.shadow !== false; m.receiveShadow = true; m.name = name; return m;
  },
  // everything of a file in its place, as a group with named children (the classroom)
  room(file) {
    const g = new T.Group(); g.name = file; for (const n of kit.names(file)) { const m = kit.mesh(n), at = pieces.get(n).extras.at; if (at) m.position.fromArray(at); g.add(m); } return g;
  },
  eachMaterial(fn, file) { for (const m of mats) if (!file || m.userData.kit === file) fn(m); },
  patch,
  // free a world's shapes and pictures when he leaves it
  drop(file) {
    for (const [n, p] of [...pieces]) if (p.file === file) { p.geo.dispose(); p.far?.geo.dispose(); pieces.delete(n); }
    for (const m of [...mats]) if (m.userData.kit === file) { for (const k of ['map', 'normalMap', 'emissiveMap', 'roughnessMap', 'metalnessMap']) m[k]?.dispose(); m.dispose(); mats.delete(m); }
    loaded.delete(file); waiting.delete(file);
  },
};
export function loadKit(file) {
  if (waiting.has(file)) return waiting.get(file);
  const job = (async () => {
    try {
      const stop = new AbortController(), clock = setTimeout(() => stop.abort(), HUGE);
      const r = await fetch(new URL(file + '.glb', HOME), { signal: stop.signal }); if (!r.ok) throw new Error('missing ' + file);
      const buf = await r.arrayBuffer(); clearTimeout(clock);
      const gltf = await new GLTFLoader().parseAsync(buf, HOME.href); loaded.set(file, unpack(file, gltf)); return kit;
    } catch (e) { console.info('kit', file, String(e && e.message || e)); waiting.delete(file); return null; }
  })();
  waiting.set(file, job); return job;
}
