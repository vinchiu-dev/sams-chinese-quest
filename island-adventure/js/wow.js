// wow.js: the big moments. The wobbly burp cloud, the rays behind an egg that is about to hatch.
import * as T from '../vendor/three.module.min.js';
import { U } from './look.js';

// ---------- the burp: a big ball of green jelly that grows out of the mouth, wobbles, and pops ----------
let ballG = null;
export class Burps {
  constructor(scene) {
    ballG ||= new T.IcosahedronGeometry(1, 5);
    ballG.userData.keep = true;
    this.all = [0, 1, 2].map(() => {
      const m = new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { uTime: U.uTime, uNoise: U.uNoise, uAge: { value: 2 }, uWild: { value: 0 }, uAmbUp: U.uAmbUp },
          vertexShader: `uniform float uTime, uAge; varying vec3 n, v, p; void main(){ vec3 q = position; float a = (1.0 - uAge * 0.6) * 0.2;
            q *= 1.0 + a * (sin(q.x * 3.1 + uTime * 13.0) * sin(q.y * 2.7 - uTime * 11.0) + 0.6 * sin(q.z * 4.3 + uTime * 15.0) + 0.4 * sin(q.y * 6.0 + uTime * 19.0));
            p = position; n = normalMatrix * normalize(mix(position, q, 0.5)); vec4 e = modelViewMatrix * vec4(q, 1.0); v = -e.xyz; gl_Position = projectionMatrix * e; }`,
          fragmentShader: `varying vec3 n, v, p; uniform float uTime, uAge, uWild; uniform vec3 uAmbUp; uniform sampler2D uNoise; void main(){ vec3 N = normalize(n), V = normalize(v); float d = clamp(dot(N, V), 0.0, 1.0), rim = pow(1.0 - d, 1.8);
            float s = texture2D(uNoise, p.xy * 0.22 + vec2(uTime * 0.25, -uTime * 0.18)).r * 0.6 + texture2D(uNoise, p.zy * 0.4 - uTime * 0.2).g * 0.4, gone = smoothstep(0.55, 1.0, uAge);
            if (s < gone * 0.95 - 0.02) discard; float edge = smoothstep(0.12, 0.0, s - gone * 0.95) * step(0.01, gone);
            vec3 c = mix(vec3(0.3, 0.72, 0.08), vec3(0.78, 1.15, 0.28), smoothstep(0.3, 0.7, s)); c = mix(c, 0.5 + 0.5 * cos(6.283 * (p.y * 0.35 + uTime * 0.7 + vec3(0.0, 0.33, 0.67))), uWild * 0.55);
            c = c * (0.55 + 0.5 * uAmbUp) + vec3(0.85, 1.0, 0.45) * rim * 0.75 + vec3(1.0) * pow(max(dot(N, normalize(vec3(-0.4, 0.75, 0.55))), 0.0), 38.0) * 1.3 + vec3(1.2, 1.3, 0.6) * edge;
            gl_FragColor = vec4(c, clamp(0.3 + rim * 0.6 + (s - 0.5) * 0.5 + edge, 0.0, 0.92) * (1.0 - smoothstep(0.85, 1.0, uAge))); }`,
        }),
        o = new T.Mesh(ballG, m);
      o.visible = false;
      o.renderOrder = 4;
      o.userData.t = 9;
      scene.add(o);
      return o;
    });
    this.i = 0;
  }
  go(x, y, z, size) {
    const o = this.all[(this.i = (this.i + 1) % 3)];
    Object.assign(o.userData, { t: 0, x, y, z, size, long: 0.72 + 0.22 * size });
    o.visible = true;
  }
  clear() {
    for (const o of this.all) {
      o.userData.t = 9;
      o.visible = false;
    }
  }
  update(dt) {
    for (const o of this.all) {
      const q = o.userData;
      if (q.t > 1) {
        o.visible = false;
        continue;
      }
      q.t += dt / q.long;
      const k = Math.min(1, q.t),
        // quick out of the mouth, a little too big, back, then slowly bigger
        g = k < 0.3 ? 1.18 * (1 - Math.pow(1 - k / 0.3, 3)) : 1.18 - 0.18 * Math.min(1, (k - 0.3) / 0.12) + (k > 0.42 ? (k - 0.42) * 0.5 : 0),
        r = q.size * 1.25 * g;
      o.position.set(q.x, q.y + r * 0.35 + k * 0.5, q.z + r * 0.75);
      o.scale.setScalar(Math.max(0.01, r));
      o.material.uniforms.uAge.value = k;
      if (q.t > 1) o.visible = false;
    }
  }
}

// ---------- slow turning rays of light behind the nest ----------
export function rays() {
  const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      uniforms: { uTime: U.uTime },
      vertexShader: 'varying vec2 q; void main(){ q = position.xy / 4.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 q; uniform float uTime; float fan(float a, float n){ return smoothstep(0.25, 0.75, 0.5 + 0.5 * cos(a * n)); }
        void main(){ float r = length(q), a = atan(q.y, q.x), s = fan(a + uTime * 0.22, 9.0) * 0.6 + fan(a - uTime * 0.15, 6.0) * 0.5, k = smoothstep(1.0, 0.12, r) * smoothstep(0.0, 0.16, r);
        vec3 c = 0.6 + 0.4 * cos(6.283 * (a / 6.283 + uTime * 0.05 + vec3(0.0, 0.33, 0.67))); gl_FragColor = vec4(mix(vec3(1.0, 0.85, 0.5), c, 0.45) * s * k * 0.38, 0.0); }`,
    }),
    o = new T.Mesh(new T.PlaneGeometry(9, 9), m);
  o.position.set(0, 1.1, -1.7);
  o.renderOrder = 1;
  return o;
}
