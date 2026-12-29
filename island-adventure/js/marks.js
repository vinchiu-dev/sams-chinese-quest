// marks.js: everything that is painted on the ground for a moment. The ring under the monster he looks at, danger zones, shock waves, hot tiles.
// The game makes them as flat discs, rings and rectangles in one colour. Here they get soft edges, moving stripes and light. Size, place, colour and strength stay the game's own.
import * as T from '../vendor/three.module.min.js';
import { U } from './look.js';

const HOT = '#ff5a1f'; // the tile that heats up
const HEAD = `varying vec3 vM; uniform float uTime; uniform sampler2D uNoise; uniform vec4 uM; uniform vec3 uGlowUp;
  float band(float x, float a, float b, float s){ return smoothstep(a - s, a + s, x) * (1.0 - smoothstep(b - s, b + s, x)); }\n`;
// each gives c (colour, may be brighter than white) and k (how much of it)
const RING = `float r = length(vM.xz) / uM.y, w = atan(vM.x, vM.z), line = band(r, uM.x / uM.y, 1.0, 0.025), run = 0.5 + 0.5 * sin(w * 6.0 - uTime * 2.4);
  float mid = 0.5 * (uM.x / uM.y + 1.0), halo = exp(-(r - mid) * (r - mid) * 34.6); c = diffuse * (0.95 + line * (0.35 + 0.75 * smoothstep(0.55, 0.95, run)));
  c += vec3(1.0, 0.95, 0.8) * line * smoothstep(0.8, 1.0, run) * 0.5; k = max(line, halo * 0.42 + 0.1 * (1.0 - smoothstep(0.6, 1.0, r)));`;
const DISC = `float r = length(vM.xz) / uM.y, m = r * uM.y, rim = band(r, 0.9, 0.985, 0.02), wave = 0.5 + 0.5 * sin(m * 6.5 + uTime * 6.0), inn = 1.0 - smoothstep(0.96, 1.0, r);
  c = diffuse * (0.75 + 0.45 * wave) + vec3(1.0, 0.45, 0.15) * rim * 1.1; k = inn * (0.3 + 0.35 * wave * smoothstep(0.1, 0.7, r)) + rim * 1.5 + 0.25 * exp(-(r - 0.95) * (r - 0.95) * 123.0);`;
const FIELD = `vec2 h = uM.xy * 0.5, p = vM.xz, a = abs(p) - h + 0.34; float sd = length(max(a, 0.0)) + min(max(a.x, a.y), 0.0) - 0.34, inn = 1.0 - smoothstep(-0.05, 0.0, sd), rim = band(sd, -0.13, -0.05, 0.022);
  float s = fract((p.x + p.y) * 0.62 - uTime * 0.55), bar = smoothstep(0.0, 0.08, s) * (1.0 - smoothstep(0.5, 0.58, s));
  c = diffuse * (0.75 + 0.35 * bar) + vec3(1.0, 0.45, 0.15) * rim * 1.1; k = inn * (0.1 + 0.42 * bar) + rim * 1.5;`;
const TILE = `vec2 h = uM.xy * 0.5, p = vM.xz, a = abs(p) - h + 0.3; float sd = length(max(a, 0.0)) + min(max(a.x, a.y), 0.0) - 0.3, inn = 1.0 - smoothstep(-0.05, 0.0, sd), rim = band(sd, -0.17, -0.05, 0.025);
  float n = texture2D(uNoise, p * 0.16 + vec2(0.0, uTime * 0.05)).r, v = texture2D(uNoise, p * 0.34 - uTime * 0.03).a, crack = smoothstep(0.16, 0.02, v), hot = smoothstep(0.1, 0.8, opacity);
  c = mix(diffuse * 0.55, vec3(1.9, 0.9, 0.28), clamp(crack * (0.5 + hot) + (n - 0.35) * hot, 0.0, 1.0)) * (0.8 + 0.9 * hot) + vec3(1.0, 0.5, 0.15) * rim * (0.6 + hot); k = inn * (0.75 + 0.6 * crack) + rim * 1.3;`;
const WAVE = `float t = clamp(vM.y / uM.z + 0.5, 0.0, 1.0), w = atan(vM.x, vM.z), n = texture2D(uNoise, vec2(w * 0.64, t * 0.22 - uTime * 0.35)).r, f = 1.0 - smoothstep(0.25 + 0.6 * n, 0.45 + 0.75 * n, t);
  c = mix(vec3(1.7, 1.5, 1.0), diffuse * 1.3, smoothstep(0.0, 0.45, t)); k = f * (0.55 + 0.6 * (1.0 - t)) + smoothstep(0.22, 0.0, t);`;
const KINDS = { RingGeometry: RING, CircleGeometry: DISC, PlaneGeometry: FIELD, CylinderGeometry: WAVE };

const wide = new Map(); // rings need room for their glow, so they are drawn on a bigger disc
function disc(r) {
  const k = r.toFixed(2);
  if (!wide.has(k)) {
    const g = new T.CircleGeometry(r * 1.4, 48).rotateX(-Math.PI / 2);
    g.userData.keep = true;
    wide.set(k, g);
  }
  return wide.get(k);
}
function paint(o) {
  if (o.isMesh && !Array.isArray(o.material) && !o.material.userData.mark) gem(o);
  const g = o.geometry,
    m = o.material,
    q = g?.parameters;
  let body = KINDS[g?.type];
  if (!body || !q || !m?.isMeshBasicMaterial || !m.transparent || m.map || m.userData.mark) return;
  if (g.type === 'CylinderGeometry' && !q.openEnded) return;
  if (g.type === 'PlaneGeometry' && '#' + m.color.getHexString() === HOT) body = TILE;
  const size = new T.Vector4(q.innerRadius ?? q.width ?? 0, q.outerRadius ?? q.radius ?? q.height ?? 1, q.height ?? 1, 0);
  if (g.type === 'RingGeometry') o.geometry = disc(size.y);
  m.userData.mark = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime;
    s.uniforms.uNoise = U.uNoise;
    s.uniforms.uM = { value: size };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vM = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <opaque_fragment>', `{ vec3 c; float k; ${body}\n outgoingLight = c; diffuseColor.a = clamp(opacity * k, 0.0, 1.0); }\n#include <opaque_fragment>`);
  };
  const kind = g.type + (body === TILE ? 'hot' : '');
  m.customProgramCacheKey = () => 'mark-' + kind;
  m.needsUpdate = true;
}
// Gems: every cut face catches the light in its own way, the rim is bright, and now and then a face flashes.
function gem(o) {
  const m = o.material;
  if (!m.isMeshStandardMaterial || !m.vertexColors || m.userData.shared || m.roughness > 0.13 || o.geometry.attributes.position.count !== 144) return;
  m.userData.mark = true;
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n uniform float uTime;').replace(
      '#include <opaque_fragment>',
      `{ vec3 v = normalize(vViewPosition); float d = clamp(dot(normal, v), 0.0, 1.0), rim = pow(1.0 - d, 2.0), id = dot(floor(normal * 3.0 + 0.5), vec3(0.31, 0.57, 0.83));
        float flash = smoothstep(0.86, 1.0, sin(uTime * 2.1 + id * 21.0)) * smoothstep(0.35, 0.9, d); vec3 deep = diffuse * vec3(0.2, 0.42, 0.75);
        outgoingLight = mix(deep, outgoingLight * 1.35 + diffuse * 0.22, smoothstep(0.1, 0.95, d * vColor.g)) + mix(diffuse, vec3(1.0), 0.55) * rim * 0.75 + vec3(1.0) * flash * 0.9; }
      #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => 'gem';
  m.needsUpdate = true;
}
const met = new WeakMap();
// looks at every new thing once, before it is drawn for the first time
export function paintMarks(scene) {
  for (const o of scene.children) {
    if (met.get(o) === o.children.length) continue;
    met.set(o, o.children.length);
    o.traverse(paint);
  }
}
