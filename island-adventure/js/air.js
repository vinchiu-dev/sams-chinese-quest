// air.js: everything small that flies. Dust, burp clouds, crumbs, sparks and drops, and the air of each world
// (pollen, fireflies, snow, embers, stardust). The game asks for "a bit of this colour"; this file picks what it should look like.
import * as T from '../vendor/three.module.min.js';
import { U, GLSL, QUAL, SHINY } from './look.js';
import { Burps } from './wow.js';

// ---------- one picture with all the small shapes ----------
const DOT = 0,
  PUFF = 1,
  SPARK = 2,
  FLAKE = 3,
  LEAF = 4,
  BUBBLE = 5,
  DROP = 6,
  PETAL = 7;
let sheet = null;
function shapes() {
  // 4 x 2 cells. Bright = light on it, see-through edges
  if (sheet) return sheet;
  const S = 128,
    c = document.createElement('canvas');
  c.width = S * 4;
  c.height = S * 2;
  const x = c.getContext('2d');
  const cell = (i, draw) => {
    x.save();
    x.beginPath();
    x.rect((i % 4) * S, (i >> 2) * S, S, S);
    x.clip();
    x.translate((i % 4) * S + S / 2, (i >> 2) * S + S / 2);
    draw();
    x.restore();
  };
  const ball = (px, py, r, stops) => {
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    for (const [at, col] of stops) g.addColorStop(at, col);
    x.fillStyle = g;
    x.beginPath();
    x.arc(px, py, r, 0, 7);
    x.fill();
  };
  cell(DOT, () =>
    ball(0, 0, 58, [
      [0, 'rgba(255,255,255,1)'],
      [0.16, 'rgba(255,255,255,.9)'],
      [0.4, 'rgba(255,255,255,.28)'],
      [1, 'rgba(255,255,255,0)'],
    ]),
  );
  cell(PUFF, () => {
    for (const [a, b, r, l] of [
      [0, 14, 34, 150],
      [-24, 10, 24, 165],
      [24, 12, 24, 160],
      [-14, -10, 27, 205],
      [13, -12, 28, 215],
      [0, -20, 24, 240],
      [-2, 0, 30, 220],
    ])
      ball(a, b, r, [
        [0, `rgba(${l},${l},${l},.85)`],
        [0.55, `rgba(${l},${l},${l},.55)`],
        [1, `rgba(${l},${l},${l},0)`],
      ]);
  });
  cell(SPARK, () => {
    ball(0, 0, 26, [
      [0, 'rgba(255,255,255,1)'],
      [0.35, 'rgba(255,255,255,.55)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    for (let i = 0; i < 4; i++) {
      x.save();
      x.rotate((i * Math.PI) / 2);
      const g = x.createLinearGradient(0, 0, 0, -58);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(-6.5, 0);
      x.quadraticCurveTo(-1.5, -18, 0, -58);
      x.quadraticCurveTo(1.5, -18, 6.5, 0);
      x.fill();
      x.restore();
    }
  });
  cell(FLAKE, () => {
    ball(0, 0, 46, [
      [0, 'rgba(255,255,255,.5)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    x.strokeStyle = 'rgba(255,255,255,.95)';
    x.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      x.save();
      x.rotate((i * Math.PI) / 3);
      x.lineWidth = 7;
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(0, -46);
      x.moveTo(0, -24);
      x.lineTo(-13, -37);
      x.moveTo(0, -24);
      x.lineTo(13, -37);
      x.stroke();
      x.restore();
    }
  });
  cell(LEAF, () => {
    x.fillStyle = '#eee';
    x.beginPath();
    x.moveTo(0, -52);
    x.bezierCurveTo(38, -24, 32, 26, 0, 50);
    x.bezierCurveTo(-32, 26, -38, -24, 0, -52);
    x.fill();
    x.fillStyle = 'rgba(150,150,150,.6)';
    x.beginPath();
    x.moveTo(0, -52);
    x.bezierCurveTo(38, -24, 32, 26, 0, 50);
    x.fill();
    x.strokeStyle = 'rgba(255,255,255,.9)';
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(0, -46);
    x.lineTo(0, 56);
    x.stroke();
  });
  cell(BUBBLE, () => {
    ball(0, 0, 52, [
      [0, 'rgba(255,255,255,.05)'],
      [0.7, 'rgba(255,255,255,.12)'],
      [0.9, 'rgba(255,255,255,.85)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ball(-18, -20, 15, [
      [0, 'rgba(255,255,255,1)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
  });
  cell(DROP, () => {
    ball(0, 6, 38, [
      [0, 'rgba(255,255,255,.95)'],
      [0.6, 'rgba(215,215,215,.85)'],
      [0.92, 'rgba(245,245,245,.6)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ball(-11, -6, 13, [
      [0, 'rgba(255,255,255,1)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
  });
  cell(PETAL, () => {
    x.fillStyle = '#f4f4f4';
    x.beginPath();
    x.moveTo(0, 44);
    x.bezierCurveTo(46, 10, 34, -46, 0, -34);
    x.bezierCurveTo(-34, -46, -46, 10, 0, 44);
    x.fill();
    x.fillStyle = 'rgba(190,190,190,.5)';
    x.beginPath();
    x.moveTo(0, 44);
    x.bezierCurveTo(30, 14, 24, -30, 0, -34);
    x.fill();
  });
  sheet = new T.CanvasTexture(c);
  sheet.colorSpace = T.SRGBColorSpace;
  sheet.flipY = false;
  sheet.anisotropy = 2;
  return sheet;
}

// ---------- drawing: flat cards that always face the camera ----------
// The result is "premultiplied": glow adds light, dust covers. One draw call does both.
const CARD = `attribute vec4 aP, aC, aS; uniform vec3 uAmbUp, uSunCol, uDuskAir; uniform float uTime; varying vec2 vQ; varying vec4 vC; varying float vAdd; ${GLSL.awake}
  void card(vec3 at, float size, float shape, float turn, float add, vec4 col){
    vec4 p = viewMatrix * vec4(at, 1.0); float px = size / max(0.1, -p.z), small = min(1.0, px / 0.0045); size *= max(1.0, 0.0045 / px);
      // tiny ones do not flicker: they keep a size and get fainter
    float c = cos(turn), s = sin(turn); vec2 q = position.xy; p.xy += mat2(c, s, -s, c) * q * size; gl_Position = projectionMatrix * p;
    vec4 nearer = projectionMatrix * vec4(p.xy, min(p.z + size * 0.9, -0.6), 1.0); gl_Position.z = nearer.z / nearer.w * gl_Position.w; // big soft ones are not cut off by the ground
    vQ = (vec2(mod(shape, 4.0), floor(shape * 0.25)) + vec2(q.x * 0.49 + 0.5, 0.5 - q.y * 0.49)) * vec2(0.25, 0.5); float k = awake(at.xz).x;
    vec3 light = mix(uDuskAir * 0.62, vec3(1.0), k) * (uAmbUp * 0.75 + uSunCol * 0.55); vC = vec4(col.rgb * mix(light, vec3(1.0), add), col.a * small * smoothstep(1.8, 5.0, -p.z)); /* nothing hangs right in front of the lens */ vAdd = add; }`;
const PAINT = `varying vec2 vQ; varying vec4 vC; varying float vAdd; uniform sampler2D uSheet; void main(){ vec4 t = texture2D(uSheet, vQ); float a = t.a * vC.a;
  if (a < 0.004) discard; gl_FragColor = vec4(vC.rgb * t.rgb * a, a * (1.0 - vAdd)); }`;
const cards = (main, extra = {}) =>
  new T.ShaderMaterial({
    uniforms: { ...U, uSheet: { value: shapes() }, ...extra },
    vertexShader: CARD + main,
    fragmentShader: PAINT,
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    side: T.DoubleSide,
  });
function quads(n, names) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const k of names) {
    const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    a.setUsage(T.DynamicDrawUsage);
    g.setAttribute(k, a);
  }
  g.boundingSphere = new T.Sphere(new T.Vector3(), 1e6);
  return g;
}

// ---------- what a request should look like ----------
const WHITE = new Set(['#fff', '#ffffff']),
  BURP = new Set(['#8dff3a', '#5fd41f', '#a8f25a', '#c9ff8a', '#8fe05a', '#eaffc8', '#6fd04a', '#b6ff6e', '#a8f56a']),
  WET = new Set(['#bdf3ff', '#8ff0ff', '#8fe8ff']),
  WOOD = new Set(['#c98a45', '#8f5a28', '#e0a860']),
  PARTY = ['#ff5a3c', '#ffb52e', '#2cc36b', '#2f9bff', '#8a5cff', '#ff6fb1'];
export const air = { path: '#caa070', sea: null }; // set for each world
// gives [shape or -1 for a real little crumb, size, strength, changes to how it flies]
function look(o, size, life) {
  const c = o.color;
  if (o.shape != null) return [o.shape, o.shape === PUFF ? 2.2 : 2.3, o.shape === PUFF ? 0.6 : 1, o.shape === PUFF ? { drag: 3, grow: 1.1, g: -0.8 } : o.shape === PETAL ? { drag: 1.7, g: 2.6 } : {}];
  if (o.glow) return size < 0.13 ? [DOT, 2.6, 1] : Math.random() < 0.55 ? [SPARK, 2.3, 1] : [DOT, 1.9, 1];
  if (BURP.has(c)) return [PUFF, 2.7, 0.8, { drag: 1.8, grow: 1.2, g: -0.7, glow: 0.3 }];
  if ((air.sea && (c === air.sea || WET.has(c))) || WET.has(c)) return [DROP, 0.85, 0.9];
  if (c === air.path && size < 0.3) return [PUFF, 2.5, 0.5, { drag: 3, grow: 1.1, g: -0.5, slow: 0.55 }];
  if (WHITE.has(c) && size < 0.24) return [PUFF, 2.0, 0.55, { drag: 2.6, grow: 0.9, g: -0.3, slow: 0.6 }];
  if (WOOD.has(c)) return [-1, 1.15, 1, { long: 1 }]; // splinters
  return [-1, 1.05, 1];
}
function crumbShape() {
  // a small pillow, a bit lumpy: a bite of a number block
  const g = new T.BoxGeometry(1, 1, 1, 2, 2, 2),
    p = g.attributes.position,
    n = g.attributes.normal,
    v = new T.Vector3(),
    d = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    d.copy(v).normalize();
    const l = 0.56 + 0.05 * Math.sin(v.x * 9 + v.y * 5 + v.z * 7);
    v.lerp(d.clone().multiplyScalar(l), 0.6);
    p.setXYZ(i, v.x, v.y, v.z);
    n.setXYZ(i, d.x, d.y, d.z);
  }
  g.deleteAttribute('uv');
  return g;
}
let crumbG = null,
  crumbM = null;
export class Particles {
  constructor(scene, n = 420) {
    this.n = n;
    this.p = Array.from({ length: n }, () => ({ life: 0 }));
    this.i = 0;
    this.scene = scene;
    scene.userData.parts = this;
    this.burps = new Burps(scene);
    this.c = new T.Color();
    this.d = new T.Object3D();
    crumbG ||= crumbShape();
    crumbG.userData.keep = true;
    crumbM ||= Particles.crumbMaterial?.() || new T.MeshStandardMaterial({ roughness: 0.4 });
    this.crumbs = new T.InstancedMesh(crumbG, crumbM, n);
    this.crumbs.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
    this.crumbs.frustumCulled = false;
    this.crumbs.count = 0;
    this.geo = quads(n, ['aP', 'aC', 'aS']);
    this.geo.instanceCount = 0;
    this.cards = new T.Mesh(this.geo, cards('void main(){ card(aP.xyz, aP.w, aS.x, aS.y, aS.z, aC); }'));
    this.cards.renderOrder = 5;
    this.cards.frustumCulled = false;
    scene.add(this.crumbs, this.cards);
  }
  // The game throws a handful of green bits out of a mouth: that is a burp. It gets its cloud, and the picture shakes with it.
  burp(x, y, z, o) {
    const now = U.uTime.value;
    if (now === this.burpAt) return;
    this.burpAt = now;
    const g = this.scene.userData.ground?.(x, z) ?? 0,
      boss = o.life === 2,
      size = boss ? 3 : Math.max(0.8, Math.min(2.4, (y - (g < -90 ? y - 1 : g)) / 1.15));
    this.burps.go(x, y, z - 0.3, boss ? 2.6 : size);
    this.scene.userData.boom?.(x, y, z, size);
  }
  add(x, y, z, vx, vy, vz, o = {}) {
    if ((o.grow === 0.5 && o.drag === 2.2) || (o.life === 2 && o.drag === 1)) this.burp(x, y, z, o);
    const size = o.size ?? 0.16,
      life = o.life ?? 0.8,
      [shape, big, strong, fly = {}] = look(o, size, life),
      slow = fly.slow ?? 1;
    let k = 0;
    while (this.p[this.i].life > 0 && k++ < 12) this.i = (this.i + 1) % this.n;
    const p = this.p[this.i];
    this.i = (this.i + 1) % this.n;
    this.c.set(o.color ?? '#fff');
    if (o.glow) this.c.multiplyScalar((o.bright ?? 1.7) * 1.15);
    Object.assign(p, {
      x,
      y,
      z,
      vx: vx * slow,
      vy: vy * slow,
      vz: vz * slow,
      life,
      max: life,
      size: size * big,
      g: fly.g ?? o.g ?? 14,
      rx: Math.random() * 6,
      ry: Math.random() * 6,
      spin: (Math.random() - 0.5) * (shape === PUFF ? 1.6 : 5),
      floor: o.floor ?? -99,
      drag: fly.drag ?? o.drag ?? 0,
      home: o.home || null,
      grow: fly.grow ?? o.grow ?? 0,
      long: fly.long || 0,
      shape,
      a: strong,
      add: o.glow ? 1 : fly.glow || 0,
      r: this.c.r,
      gr: this.c.g,
      b: this.c.b,
    });
  }
  // Boss beaten: it rains confetti.
  party(x, y, z) {
    const R = Math.random;
    for (let i = 0; i < 110; i++)
      this.add(x + (R() - 0.5) * 17, y + 6 + R() * 7, z + (R() - 0.4) * 13, (R() - 0.5) * 1.6, -0.6 - R(), (R() - 0.5) * 1.6, { color: PARTY[i % 6], size: 0.17 + R() * 0.14, life: 3 + R() * 1.4, shape: PETAL });
    this.scene.userData.boom?.(x, y, z, 3);
  }
  // A big moment gets more than bits: a flash, smoke or dust.
  extra(x, y, z, c, n) {
    const R = Math.random,
      flash = (color, size, life) => this.add(x, y, z, 0, 0, 0, { color, glow: 1, size, life, g: 0, shape: DOT }),
      cloud = (color, k, size, sp, life) => {
        for (let i = 0; i < k; i++) {
          const a = (i / k) * 6.283 + R();
          this.add(x + Math.cos(a) * 0.2, y + R() * 0.3, z + Math.sin(a) * 0.2, Math.cos(a) * sp, 0.6 + R() * 1.6, Math.sin(a) * sp, { color, size: size * (0.7 + R() * 0.6), life: life * (0.8 + R() * 0.5), shape: PUFF });
        }
      };
    if (c[0] === '#c98a45') {
      flash('#ffe9b0', 0.6, 0.14);
      cloud('#ead6b4', 7, 0.75, 3.2, 0.7);
    } else if (c[0] === '#ffc628' && c[1] === '#fff2b0' && n < 30) {
      flash('#ffe27a', 0.8, 0.2);
      for (let i = 0; i < 10; i++) this.add(x, y, z, (R() - 0.5) * 7, 3 + R() * 5, (R() - 0.5) * 7, { color: '#fff2b0', glow: 1, size: 0.22, life: 0.8, g: 6, shape: SPARK });
    } else if (c[0] === '#ffb52e' && c[1] === '#ff5a1f') {
      flash('#ffd890', 2, 0.18);
      cloud('#94868a', 8, 1.1, 3.8, 0.9);
      cloud('#ffb060', 6, 0.9, 2.4, 0.5);
    }
  }
  burst(x, y, z, colors, n = 16, o = {}) {
    const s = o.speed ?? 5;
    if (n === 60 && o.glow) this.party(x, y, z);
    if (Array.isArray(colors)) this.extra(x, y, z, colors, n);
    else if (colors === '#8ff0ff' && n === 3) {
      // a gem picked up
      this.add(x, y, z, 0, 0, 0, { color: '#9ff4ff', glow: 1, size: 0.32, life: 0.15, g: 0, shape: DOT });
      for (let i = 0; i < 5; i++) this.add(x, y, z, Math.cos(i * 1.257) * 2.6, 1 + Math.sin(i * 1.257) * 2.6, 0, { color: '#c8fbff', glow: 1, size: 0.17, life: 0.38, g: 0, drag: 3, shape: SPARK });
    }
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283,
        u = Math.random();
      this.add(x, y, z, Math.cos(a) * s * (0.3 + u * 0.7), (o.up ?? 5) * (0.4 + Math.random() * 0.8), Math.sin(a) * s * (0.3 + u * 0.7), {
        ...o,
        color: Array.isArray(colors) ? colors[i % colors.length] : colors,
        size: (o.size ?? 0.17) * (0.6 + Math.random() * 0.8),
        life: (o.life ?? 0.8) * (0.7 + Math.random() * 0.6),
      });
    }
  }
  // sparks dance along the front of the wave of colour
  wave(dt) {
    const ground = this.scene.userData.ground;
    if (!ground) return;
    for (const s of U.uSplat.value) {
      if (s.z <= 0.5 || s.w <= 0.06) continue;
      this.debt = (this.debt || 0) + dt * Math.min(170, 26 + s.z * 14);
      while (this.debt > 1) {
        this.debt--;
        const a = Math.random() * 6.283,
          x = s.x + Math.cos(a) * (s.z - 0.4),
          z = s.y + Math.sin(a) * (s.z - 0.4),
          y = ground(x, z);
        if (y < -90) continue;
        this.add(x, y + 0.1, z, Math.cos(a) * 1.2, 1.2 + Math.random() * 2.6, Math.sin(a) * 1.2, {
          color: ['#ffd76a', '#ffb0e0', '#9df0ff', '#fff2b0', '#b8ff9a'][Math.floor(Math.random() * 5)],
          glow: 1,
          size: 0.13 + Math.random() * 0.14,
          life: 0.7 + Math.random() * 0.6,
          g: 1.2,
        });
        // a really big wave (a whole island) throws petals and stars into the air behind it
        if (s.z > 9 && Math.random() < 0.5)
          this.add(x - Math.cos(a) * 1.5, y + 0.4, z - Math.sin(a) * 1.5, Math.random() - 0.5, 4 + Math.random() * 4, Math.random() - 0.5, {
            color: PARTY[Math.floor(Math.random() * 6)],
            size: 0.17 + Math.random() * 0.12,
            life: 2.2,
            shape: PETAL,
          });
      }
    }
  }
  // gems and hearts catch the light now and then
  twinkle(dt) {
    for (const q of SHINY)
      if (Math.random() < dt * 0.9)
        this.add(q.x + (Math.random() - 0.5) * 0.3, q.y + Math.random() * 0.3, q.z + 0.22, 0, 0.12, 0, {
          color: '#ffffff',
          glow: 1,
          size: 0.13 + Math.random() * 0.08,
          life: 0.45,
          g: 0,
        });
  }
  // Everything in the air is gone at once.
  clear() {
    for (const p of this.p) p.life = 0;
    this.burps.clear();
  }
  update(dt) {
    this.burps.update(dt);
    this.wave(dt);
    this.twinkle(dt);
    const P = this.geo.attributes.aP,
      C = this.geo.attributes.aC,
      S = this.geo.attributes.aS,
      col = this.crumbs.instanceColor;
    let a = 0,
      b = 0;
    for (const p of this.p) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      if (p.home) {
        const t = p.home(),
          f = 1 - Math.pow(p.life / p.max, 2);
        p.vx += (t.x - p.x) * f * 60 * dt;
        p.vy += (t.y - p.y) * f * 60 * dt;
        p.vz += (t.z - p.z) * f * 60 * dt;
        const d = 1 - 6 * f * dt;
        p.vx *= d;
        p.vy *= d;
        p.vz *= d;
      }
      p.vy -= p.g * dt;
      if (p.drag) {
        const d = Math.max(0, 1 - p.drag * dt);
        p.vx *= d;
        p.vy *= d;
        p.vz *= d;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < p.floor) {
        p.y = p.floor;
        p.vy = Math.abs(p.vy) * 0.45;
        p.vx *= 0.7;
        p.vz *= 0.7;
      }
      const k = p.life / p.max,
        grow = 1 + p.grow * (1 - k);
      p.rx += dt * p.spin;
      p.ry += dt * 6;
      if (p.shape < 0) {
        this.d.position.set(p.x, p.y, p.z);
        this.d.rotation.set(p.rx, p.ry, 0);
        const s = p.size * Math.min(1, k * 2.4) * grow;
        if (p.long) this.d.scale.set(s * 0.5, s * 0.32, s * 1.9);
        else this.d.scale.setScalar(s);
        this.d.updateMatrix();
        this.crumbs.setMatrixAt(b, this.d.matrix);
        col.setXYZ(b, p.r, p.gr, p.b);
        b++;
        continue;
      }
      const soft = p.shape === PUFF ? Math.min(1, (1 - k) * 9) * Math.min(1, k * 1.7) : Math.min(1, k * 2.4);
      P.setXYZW(a, p.x, p.y, p.z, p.size * grow * (p.shape === PUFF ? 0.62 + 0.38 * Math.min(1, (1 - k) * 5) : Math.min(1, k * 3)) * 0.5);
      C.setXYZW(a, p.r, p.gr, p.b, p.a * soft);
      S.setXYZW(a, p.shape, p.rx, p.add, 0);
      a++;
    }
    this.geo.instanceCount = a;
    this.cards.visible = a > 0;
    this.crumbs.count = b;
    this.crumbs.visible = b > 0;
    for (const q of [P, C, S]) {
      q.clearUpdateRanges();
      q.addUpdateRange(0, a * 4);
      if (a) q.needsUpdate = true;
    }
    if (b) {
      this.crumbs.instanceMatrix.needsUpdate = true;
      col.needsUpdate = true;
    }
  }
}

// ---------- the air of each world ----------
// [how many, shape, size, colours, speed x y z, sway, blink, glow, strength]. All of it moves inside the graphics chip.
const AIR = [
  [
    [90, DOT, 0.11, ['#fff3c0', '#ffffff', '#ffe6f2'], [0.35, 0.03, 0.12], 0.5, 0.3, 0.8, 0.8],
    [16, LEAF, 0.19, ['#a8d84e', '#e2c94a', '#86c63f'], [0.8, -0.45, 0.2], 1.1, 0, 0, 1],
    [14, PETAL, 0.13, ['#ffb7d0', '#ffffff'], [0.6, -0.35, 0.15], 0.9, 0, 0, 1],
  ],
  [
    [60, DOT, 0.09, ['#ffffff', '#fff6d8'], [0.6, 0.05, 0.1], 0.4, 0.6, 0.85, 0.7],
    [22, BUBBLE, 0.17, ['#d8fbff', '#ffffff'], [0.25, 0.35, 0.05], 0.5, 0, 0.4, 0.85],
  ],
  [
    [64, DOT, 0.26, ['#d8ff7a', '#fff08a', '#8ffff0'], [0.12, 0.05, 0.1], 1.6, 1, 1, 1.5],
    [70, DOT, 0.1, ['#8ff0ff', '#ffb0f0', '#c8a8ff'], [0.05, 0.22, 0.03], 0.6, 0.5, 1, 0.9],
  ],
  [
    [240, DOT, 0.105, ['#ffffff'], [-0.35, -1.15, 0.12], 0.7, 0, 0.25, 1],
    [70, FLAKE, 0.15, ['#ffffff', '#eaf6ff'], [-0.3, -0.8, 0.1], 0.9, 0, 0.3, 1],
  ],
  [
    [110, DOT, 0.15, ['#ff8a1f', '#ffc23f', '#ff5a1f'], [0.3, 1.15, 0.1], 0.7, 0.8, 1, 1.7],
    [40, DOT, 0.1, ['#8a7a7c', '#a59a98'], [0.25, -0.35, 0.1], 0.8, 0, 0, 0.6],
  ],
  [
    [90, DOT, 0.1, ['#cfeaff', '#ffd0f4', '#ffffff'], [0.06, 0.08, 0.02], 0.4, 1, 1, 1.1],
    [40, SPARK, 0.2, ['#9ff4ff', '#ffc4f2', '#fff0b8'], [0.04, 0.12, 0.02], 0.5, 1, 1, 1.1],
  ],
];
const DRIFT = `uniform vec3 uHero; uniform sampler2D uNoise; void main(){ const vec3 B = vec3(30.0, 11.0, 26.0); vec3 c = uHero + vec3(0.0, 4.2, -2.5);
  float r1 = fract(aP.w * 7.13), r2 = fract(aP.w * 31.7);
    vec3 p = aP.xyz * B + aS.xyz * uTime * (0.6 + 0.8 * r1); float s = aS.w;
      p += s * vec3(sin(uTime * (0.5 + r1) + r2 * 40.0), 0.45 * sin(uTime * (0.7 + r2) + r1 * 30.0), cos(uTime * (0.4 + r2) + r1 * 20.0));
      vec3 q = mod(p - c + B * 0.5, B) - B * 0.5; vec3 e = abs(q) / (B * 0.5);
    float edge = (1.0 - smoothstep(0.75, 1.0, max(e.x, max(e.y, e.z)))), kind = floor(aC.w), look = fract(aC.w);
      float shape = mod(kind, 8.0), blink = floor(kind / 8.0) / 8.0; float bl = mix(1.0, pow(0.5 + 0.5 * sin(uTime * (1.2 + 2.0 * r2) + r1 * 50.0), 2.0), blink);
    vec3 at = c + q; float wide = aA.x * (0.65 + 0.7 * r2), dz = max(0.1, -(viewMatrix * vec4(at, 1.0)).z); edge *= 1.0 - smoothstep(0.022, 0.042, wide / dz); // drifting things stay small: big soft balls close by fade away
      card(at, wide, shape, r1 * 6.3 + uTime * (r2 - 0.5) * (shape > 2.5 ? 2.2 : 0.0), aA.y, vec4(aC.rgb * (1.0 + aA.y * 0.9), aA.z * edge * bl)); }`;
export function airField(w) {
  const L = AIR[w],
    n = L.reduce((t, e) => t + e[0], 0),
    g = quads(n, ['aP', 'aC', 'aS', 'aA']),
    A = g.attributes,
    c = new T.Color();
  let i = 0;
  const order = Array.from({ length: n }, (_, k) => k).sort(() => Math.random() - 0.5); // mixed, so fewer at a lower quality still shows some of each
  for (const [many, shape, size, cols, v, sway, blink, glow, strong] of L)
    for (let k = 0; k < many; k++) {
      const j = order[i++];
      c.set(cols[k % cols.length]);
      A.aP.setXYZW(j, Math.random(), Math.random(), Math.random(), Math.random());
      A.aC.setXYZW(j, c.r, c.g, c.b, shape + Math.round(blink * 8) * 8 + 0.5);
      A.aS.setXYZW(j, v[0], v[1], v[2], sway);
      A.aA.setXYZW(j, size, glow, strong, 0);
    }
  const m = new T.Mesh(g, cards(DRIFT));
  m.material.vertexShader = 'attribute vec4 aA;\n' + m.material.vertexShader;
  m.renderOrder = 4;
  m.frustumCulled = false;
  m.userData.level = (k) => {
    g.instanceCount = Math.ceil(n * [1, 0.8, 0.55, 0.35][k]);
  };
  m.userData.level(QUAL.level);
  return m;
}
