// look.js: how the picture is made. The renderer, the light of each world, the sky, the sleepy dusk, and the finishing passes.
import * as T from '../vendor/three.module.min.js';
import { makeSky, skyTime, airNow } from './sky.js';
import { useRenderer, detail, picture, lightProbes, probe, ambient, noise, loading, whenFree, pictureMB } from './tex.js';

// ---------- numbers every shader shares ----------
// The big idea on screen: the Blah put the islands to sleep. Every monster he feeds throws a "splat"
// of sunlight and colour that grows across the world. uSplat = x, z, radius, glow.
export const NSPLAT = 6; // splats still growing. Finished ones are painted into uPaint, a little map of the island.
const blank = new T.DataTexture(new Uint8Array(4), 1, 1);
blank.needsUpdate = true;
const v3 = (x = 0, y = 0, z = 0) => ({ value: new T.Vector3(x, y, z) }),
  num = (value) => ({ value });
export const U = {
  uPaint: num(blank),
  uBox: num(new T.Vector4(0, 0, 1, 1)),
  uSea: num(1),
  uTarget: v3(0, -999, 0),
  uSee: num(1),
  uSplat: num(Array.from({ length: NSPLAT }, () => new T.Vector4(0, 0, -9, 0))),
  uTime: num(0),
  uDrain: num(0),
  uDrainTint: num(new T.Color(0.93, 0.93, 1.06)),
  uHero: v3(),
  uNoise: num(null),
  uKey: v3(0.3, 0.3, 0.3),
  uNight: num(new T.Vector4(1, 1, 1, 0)), // the colour of sleep: moonlight, and how much of it
  uKick: v3(0.8, 0.8, 0.8),
  uSpot: num(new T.Vector4(0, 0, 6, 0)), // boss light: x, z, size, how far it is on
  uSpotCol: v3(1, 0.8, 0.5),
  uFeet: num(Array.from({ length: 10 }, () => new T.Vector4(0, 0, 0, 0))), // where characters stand: x, z, size, how dark
  uPlain: num(1),
  uKeep: num(0.68), // how much colour is left when a world is asleep
  uRim: v3(0.3, 0.3, 0.3),
  uSunDir: v3(0, 1, 0),
  uSunCol: v3(1, 1, 1),
  uDuskSun: v3(0.2, 0.25, 0.4),
  uDuskAir: v3(0.6, 0.7, 0.95),
  uMist: v3(0.3, 0.35, 0.45),
  uHaze: v3(0.7, 0.8, 0.9),
  uShade: num(0),
  uAmbUp: v3(1, 1, 1),
  uAmbDn: v3(0.4, 0.4, 0.4),
  uSkyTop: v3(0.2, 0.4, 0.8),
  uSkyMid: v3(0.2, 0.5, 0.9),
  uDip: num(0.16),
  uBend: num(new T.Vector2(40, 0.0009)),
  uCurve: num(0), // in the sea worlds everything far away sinks a little, like the water: this much, from 40 steps on
  uGlowT: num(blank),
  uGlowBox: num(new T.Vector4(0, 0, 1, 1)),
};

// ---------- the light of each world ----------
// sun: where it stands. power: sun strength. air: strength of the light from the sky. haze, air0: colour and strength of far away. expo/sat/con: the grade.
export const LOOK = [
  {
    sun: [-10, 9.5, 6],
    sunCol: '#ffdfa8',
    power: 3.8,
    air: 0.62,
    haze: '#b5dcfb',
    air0: 1.35,
    far: [30, 92],
    top: '#3f86d8',
    sky: 0.95,
    rim: [0.5, 0.46, 0.34],
    expo: 1.0,
    sat: 1.12,
    con: 0.2,
    warm: [1.03, 1.0, 0.95],
    cool: [0.97, 1.0, 1.05],
    bloom: 0.5,
    shade: 0.4,
    shafts: 0.13,
    shaftCol: '#ffe9b0',
    dusk: { sun: [0.3, 0.52, 0.98], air: [0.3, 0.5, 0.86], mist: '#5f9ac4', sky: [0.42, 0.52, 0.72] },
  },
  {
    sun: [10, 10, 4],
    sunCol: '#ffe8bd',
    power: 3.6,
    air: 0.62,
    haze: '#c9e8f2',
    air0: 1.2,
    far: [34, 110],
    top: '#3c9ad6',
    sky: 1.0,
    rim: [0.45, 0.45, 0.38],
    expo: 0.95,
    sat: 1.12,
    con: 0.2,
    warm: [1.03, 1.0, 0.95],
    cool: [0.95, 1.01, 1.05],
    bloom: 0.5,
    shade: 0.3,
    shafts: 0,
    dusk: { sun: [0.42, 0.44, 0.92], air: [0.44, 0.46, 0.86], mist: '#7f86d4', sky: [0.44, 0.5, 0.86] },
  },
  {
    sun: [-9, 10, 4],
    sunCol: '#b4c6ff',
    power: 2.0,
    air: 0.4,
    haze: '#2f2c66',
    far: [26, 80],
    top: '#0d0b30',
    sky: 0.5,
    rim: [0.3, 0.5, 0.62],
    expo: 1.1,
    sat: 1.1,
    con: 0.2,
    warm: [1.03, 1.0, 0.98],
    cool: [0.95, 0.99, 1.08],
    bloom: 0.9,
    shade: 0.2,
    shafts: 0.4,
    shaftCol: '#86b4ff',
    stars: 1,
    dusk: { sun: [0.3, 0.32, 0.42], air: [0.6, 0.66, 0.82], mist: '#3d4070', sky: [0.6, 0.64, 0.8] },
  },
  {
    sun: [-10, 7, 3],
    sunCol: '#ffd6ac',
    power: 3.9,
    air: 0.66,
    haze: '#ecd3e0',
    air0: 1.25,
    far: [28, 88],
    top: '#6f7fc4',
    sky: 1.15,
    rim: [0.5, 0.42, 0.5],
    expo: 0.86,
    sat: 1.12,
    con: 0.2,
    warm: [1.05, 0.99, 0.95],
    cool: [0.93, 0.98, 1.08],
    bloom: 0.55,
    shade: 0.3,
    shafts: 0.3,
    shaftCol: '#ffd2b0',
    aurora: 1,
    dusk: { sun: [0.36, 0.52, 1.0], air: [0.3, 0.42, 0.82], mist: '#7f92d6', sky: [0.45, 0.5, 0.74] },
  },
  {
    sun: [-9, 8, 5],
    sunCol: '#ffd4b0',
    power: 3.3,
    air: 0.55,
    haze: '#7c3f58',
    far: [30, 95],
    top: '#4a2f78',
    sky: 0.85,
    rim: [0.55, 0.27, 0.14],
    expo: 1.0,
    sat: 1.06,
    con: 0.22,
    warm: [1.03, 0.99, 0.96],
    cool: [0.94, 0.97, 1.1],
    bloom: 0.5,
    shade: 0.3,
    shafts: 0,
    dusk: { sun: [0.34, 0.28, 0.38], air: [0.76, 0.68, 0.84], mist: '#50375e', sky: [0.45, 0.42, 0.6] },
  },
  {
    sun: [9, 10, 5],
    sunCol: '#fff0e6',
    power: 3.4,
    air: 0.42,
    haze: '#241c56',
    far: [40, 130],
    top: '#070618',
    sky: 1.0,
    rim: [0.45, 0.45, 0.8],
    expo: 1.0,
    sat: 1.08,
    con: 0.22,
    warm: [1.03, 1.0, 0.98],
    cool: [0.95, 0.98, 1.08],
    bloom: 0.75,
    shade: 0,
    shafts: 0,
    space: 1,
    dusk: { sun: [0.24, 0.26, 0.4], air: [0.56, 0.62, 0.86], mist: '#3a3a72', sky: [0.55, 0.58, 0.8] },
  },
];
// The toys (hero, monsters, pets) get a small light of their own, like actors on a stage. key: soft light from the front left.
// kick: a bright edge from behind, in a colour that stands out from the ground of that world.
const ACTORS = [
  { key: [0.34, 0.31, 0.26], kick: [0.95, 0.9, 0.66] },
  { key: [0.26, 0.27, 0.29], kick: [0.62, 0.86, 1.05] },
  { key: [0.54, 0.52, 0.5], kick: [0.24, 0.66, 0.72] },
  { key: [0.26, 0.23, 0.22], kick: [1.15, 0.68, 0.42] },
  { key: [0.38, 0.4, 0.47], kick: [0.8, 0.52, 0.22] },
  { key: [0.36, 0.35, 0.36], kick: [0.36, 0.7, 0.86] },
];
const NIGHT = [[0.6, 0.92, 1.3, 0.12], [0.8, 0.76, 1.34, 0.3], [0.7, 0.85, 1.2, 0.08], [0.7, 0.86, 1.34, 0.12], [1.0, 0.72, 0.8, 0.1], [0.8, 0.85, 1.25, 0.12]];
const lin = (h, k = 1) => {
  const c = new T.Color(h);
  return [c.r * k, c.g * k, c.b * k];
};

// ---------- haze ----------
// Every material in the game goes softly into the haze: with distance, and down below the islands.
T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec2 vFogDepth;\n#endif';
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = vec2(-mvPosition.z, dot(viewMatrix[1].xyz, mvPosition.xyz - viewMatrix[3].xyz));\n#endif';
T.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying vec2 vFogDepth; uniform float fogNear; uniform float fogFar;\n#endif';
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
 float fogFar1 = smoothstep(fogNear, fogFar, vFogDepth.x), fogLow = 0.88 * smoothstep(-3.2, -13.0, vFogDepth.y);
 gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - (1.0 - fogFar1) * (1.0 - fogLow));
#endif`;

// ---------- shader pieces ----------
// The Gold Islands. Not one gold for everything: GOLDK says what a thing is made of.
// 0 rocks, trunks, blocks: polished metal that mirrors the sky. 1 leaves and grass: golden foliage. 2 ground: a polished path between golden earth. 3 cliffs: rock with shining seams.
// Here and there a patch of green is left.
const METAL = `
  #ifndef GOLDK
  #define GOLDK 0
  #endif
  vec3 metal(vec3 N, vec3 V, float L){ vec3 R = (vec4(reflect(-V, N), 0.0) * viewMatrix).xyz, sun = normalize(vec3(-0.64, 0.6, 0.42)); float up = R.y;
    vec2 at = R.xz / (0.6 + max(0.0, up)); float puffy = texture2D(uNoise, at * 0.24 + vWP.xz * 0.03 + uTime * 0.002).r; // clouds pass in the mirror
    vec3 e = mix(vec3(0.3, 0.2, 0.16), vec3(1.35, 1.3, 1.1), smoothstep(-0.45, 0.05, up)); e = mix(e, mix(vec3(0.42, 0.4, 0.46), vec3(1.25, 1.25, 1.25), smoothstep(0.4, 0.6, puffy)), smoothstep(0.08, 0.45, up));
    return e * vec3(0.98, 0.52, 0.085) * (0.22 + 0.86 * smoothstep(0.0, 0.5, L)) + vec3(3.4, 2.7, 1.5) * pow(max(dot(R, sun), 0.0), 40.0) * smoothstep(0.05, 0.4, L); }
  vec3 goldLeaf(vec3 c, float lum, vec3 N, vec3 V){ float L = lum * (1.0 + 1.4 * step(uDrainTint.b, 0.35)); L = 0.85 * L / (0.4 + L); vec3 g;
    #if GOLDK == 1
      float up = dot(N, viewMatrix[1].xyz), raw = lum * (1.75 + 1.0 * step(uDrainTint.b, 0.35)), soft = raw / (0.6 + raw), lit = soft * (0.35 + 0.95 * soft) * mix(0.3, 1.12, smoothstep(-0.55, 0.75, up)); // the undersides are deep old gold
      g = mix(vec3(0.06, 0.016, 0.003), vec3(0.45, 0.175, 0.012), smoothstep(0.01, 0.13, lit)); g = mix(g, vec3(0.95, 0.52, 0.045), smoothstep(0.1, 0.34, lit)); g = mix(g, vec3(1.25, 0.86, 0.2), smoothstep(0.32, 0.8, lit));
      float bark = smoothstep(0.98, 0.9, c.g / max(c.r, 0.004)) * smoothstep(1.0, 1.15, c.g / max(c.b, 0.004)); g = mix(g, metal(N, V, L) * 0.7, bark * 0.85);
    #elif GOLDK == 2
      vec3 flatN = normalize(mix((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, N, 0.6 - 0.35 * pathV)); g = mix(vec3(0.2, 0.065, 0.008), vec3(0.86, 0.4, 0.035), smoothstep(0.04, 0.6, L)); vec2 hp = vWP.xz * 0.31; float h0 = texture2D(uNoise, hp).a; vec2 dent = vec2(texture2D(uNoise, hp + vec2(0.012, 0.0)).a, texture2D(uNoise, hp + vec2(0.0, 0.012)).a) - h0; // hammered by a goldsmith: a field of shallow dents
      vec3 hammered = normalize(flatN + mat3(viewMatrix) * vec3(-dent.x, 0.0, -dent.y) * 1.25); g = mix(g * 0.8, metal(hammered, V, L) * (0.72 + 0.35 * smoothstep(0.0, 0.3, h0)), 0.82);
      if (pathV > 0.01) { vec2 q = vWP.xz * vec2(1.25, 2.0); float row = floor(q.y); q.x += 0.5 * mod(row, 2.0); vec2 id = vec2(floor(q.x), row), f = (0.5 - abs(fract(q) - 0.5)) / vec2(1.25, 2.0); /* the yellow brick road: every brick lies a tiny bit crooked and catches its own light */
        float h1 = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5), h2 = fract(h1 * 57.31), d = min(f.x, f.y), w = fwidth(vWP.z) + fwidth(vWP.x); vec3 bn = normalize((viewMatrix * vec4((h1 - 0.5) * 0.3, 1.0, (h2 - 0.5) * 0.3, 0.0)).xyz + (N - flatN) * 0.35);
        vec3 brick = metal(bn, V, L) * (0.62 + 0.42 * h2); brick *= 1.0 + 0.4 * smoothstep(0.075, 0.05, d); brick = mix(vec3(0.2, 0.06, 0.008) * (0.3 + L), brick, smoothstep(0.018 - w * 0.5, 0.034 + w * 0.5, d)); g = mix(g, brick, pathV); }
    #elif GOLDK == 3
      float seam = texture2D(uNoise, vec2((vWP.x + vWP.z) * 0.045, vWP.y * 0.36)).g * 0.68 + texture2D(uNoise, vec2((vWP.x - vWP.z) * 0.17, vWP.y * 0.8)).r * 0.32, on = smoothstep(0.515, 0.55, seam);
      g = mix(c * vec3(0.72, 0.6, 0.62), metal(N, V, L + 0.12) * 1.1, on);
    #else
      g = metal(N, V, L);
    #endif
    #if GOLDK == 1 || GOLDK == 2
      float leaf = smoothstep(0.5, 0.56, texture2D(uNoise, vWP.xz * 0.05 + 0.3).g + (texture2D(uNoise, vWP.xz * 0.31).r - 0.5) * 0.2);
      #if GOLDK == 2
        leaf *= 1.0 - pathV;
      #endif
      g = mix(g, c * vec3(0.98, 1.0, 0.9), leaf * 0.95);
    #endif
    return g + vec3(1.0, 0.86, 0.5) * smoothstep(0.82, 0.94, texture2D(uNoise, vWP.xz * 0.8 + vWP.y * 0.6).b) * smoothstep(0.2, 0.9, sin(uTime * 1.7 + vWP.x * 3.1 + vWP.z * 2.3)) * 0.8; }`;
export const GLSL = {
  // how awake this spot is (0 asleep, 1 awake) and how close the wave of colour is
  awake: `uniform vec4 uSplat[${NSPLAT}]; uniform sampler2D uPaint; uniform vec4 uBox; uniform float uDrain;
  vec2 awake(vec2 p){ vec2 a = vec2(1.0 - uDrain, 0.0); if (uDrain > 0.0) { a.x = max(a.x, texture2D(uPaint, (p - uBox.xy) * uBox.zw).r); for (int i = 0; i < ${NSPLAT};
    i++) { float r = uSplat[i].z; if (r > 0.0) { float d = distance(p, uSplat[i].xy); a.x = max(a.x, 1.0 - smoothstep(r - 1.6, r, d));
    a.y = max(a.y, uSplat[i].w * smoothstep(r - 2.4, r - 0.5, d) * (1.0 - smoothstep(r - 0.5, r + 0.3, d))); } } } return a; }`,
  // slow cloud shadows
  shade: `uniform float uShade; uniform vec4 uSpot; float cloudShade(vec2 p){
    float dim = 1.0 - 0.42 * uSpot.w * smoothstep(0.95, 1.9, distance(p, uSpot.xy) / uSpot.z); return dim * (uShade > 0.0 ? 1.0 - uShade * smoothstep(0.5, 0.72, texture2D(uNoise, p * 0.011 + vec2(uTime * 0.006, uTime * 0.003)).r) : 1.0); }`,
  // see-through things that stand between the camera and the hero
  inWay: `uniform vec3 uHero, uTarget; uniform float uSee; float inWay(vec3 a, float rad){ vec3 ab = cameraPosition - a, ap = vWP - a;
    float t = dot(ap, ab) / dot(ab, ab); if (t < 0.05 || t > 1.0) return 0.0; return 1.0 - smoothstep(rad * 0.7, rad, length(ap - ab * t)); }
 float covers(){ return min(uSee, 1.0) * max(inWay(uHero + vec3(0.0, 0.9, 0.0), 1.15), uTarget.y > -900.0 ? inWay(uTarget, 1.9) : 0.0); }
 void thin(float w){ if (w > 0.01) { vec2 q = mod(gl_FragCoord.xy, 4.0); float b = mod(floor(q.x) * 5.0 + floor(q.y) * 7.0 + floor(q.x) * floor(q.y) * 2.0, 16.0) / 16.0;
   if (b < w * 0.74) discard; } }`,
  // pools of coloured light around glowing plants and crystals, painted into a small map
  pools: `uniform sampler2D uGlowT; uniform vec4 uGlowBox; uniform vec3 uSpotCol;
  vec3 lamps(vec2 p){ vec3 c = texture2D(uGlowT, (p - uGlowBox.xy) * uGlowBox.zw).rgb; return c * c * 5.0; }
  vec3 spot(vec2 p){ float d = distance(p, uSpot.xy) / uSpot.z; return uSpotCol * uSpot.w * (1.0 - smoothstep(0.55, 1.05, d)) * (1.0 - 0.45 * d); }
  vec3 pool(vec2 p){ return lamps(p) + spot(p); }`,
  // the soft dark spot under everyone's feet
  feet: `uniform vec4 uFeet[10]; float feet(vec2 p){ float k = 1.0; for (int i = 0; i < 10; i++) { vec4 f = uFeet[i]; if (f.z > 0.0) { vec2 d = p - f.xy; k *= 1.0 - f.w * exp(-dot(d, d) / (f.z * f.z)); } } return k; }`,
  // the actors' own light. Put in after the sun and the sky are added up.
  actor: `{ vec3 K = normalize((viewMatrix * vec4(-0.5, 0.6, 0.62, 0.0)).xyz), B = normalize((viewMatrix * vec4(-uSunDir.x * 0.7, 0.75, -0.75, 0.0)).xyz), V = normalize(vViewPosition);
    float up = dot(normal, viewMatrix[1].xyz) * 0.5 + 0.5, w = dot(normal, K) * 0.5 + 0.5, nv = clamp(dot(normal, V), 0.0, 1.0), e = pow(1.0 - nv, 2.6), dusk = 1.0 - vMood.x;
    reflectedLight.indirectDiffuse *= mix(0.55, 1.08, up); vec3 key = uKey * (1.0 + 0.5 * dusk);
    reflectedLight.directDiffuse += diffuseColor.rgb * key * w * w * 1.5; float g = 1.0 - material.roughness;
    reflectedLight.directSpecular += key * g * g * 2.6 * pow(max(dot(normal, normalize(K + V)), 0.0), 6.0 + 260.0 * g * g);
    actorEdge = uKick * e * smoothstep(-0.35, 0.75, dot(normal, B)) * (0.55 + 0.45 * vMood.x) * (diffuseColor.rgb * 0.75 + 0.25); }`,
  duskVars: `uniform vec4 uNight; uniform vec3 uDrainTint, uDuskSun, uDuskAir, uMist, uRim; uniform float uPlain, uKeep; ${METAL}`,
  // before the light is added up: asleep means a weak blue sun and a cool sky. K: awake 0..1, SH: cloud shadow
  duskLight: `{ float gold = 1.0 - step(0.6, uDrainTint.b); float k = max(K, gold); vec3 s = mix(uDuskSun, vec3(1.0), k) * SH, a = mix(uDuskAir, vec3(1.0), k);
    reflectedLight.directDiffuse *= s; reflectedLight.directSpecular *= s; reflectedLight.indirectDiffuse *= a; reflectedLight.indirectSpecular *= a; }`,
  // after: half the colour, a breath of mist near the ground, and the bright edge of the wave. A tint with little blue means the Gold Islands.
  duskOut: `{ float lum = dot(outgoingLight, vec3(0.3, 0.55, 0.15)); vec3 dull;
    if (uDrainTint.b < 0.6) dull = goldLeaf(outgoingLight, lum, normal, normalize(vViewPosition));
    else { dull = mix(vec3(lum), outgoingLight, uKeep); dull = mix(dull, uNight.rgb * lum * 1.12, uNight.a); float m = texture2D(uNoise, vWP.xz * 0.035 + vec2(uTime * 0.008, -uTime * 0.005)).r;
      dull = mix(dull, uMist, clamp(0.03 + 0.26 * smoothstep(0.4, 0.85, m) * smoothstep(2.2, -0.6, vWP.y - uHero.y) * smoothstep(-3.5, -0.4, vWP.y - uHero.y), 0.0, 0.5)); }
    outgoingLight = mix(dull, outgoingLight, K); float edge = EDGE; if (edge > 0.0) { float spark = texture2D(uNoise, vWP.xz * 0.9 + vWP.y * 0.4).b, line = pow(edge, 5.0);
      vec3 bow = 0.55 + 0.45 * cos(6.283 * (edge * 0.75 + vec3(0.02, 0.36, 0.66)));
      outgoingLight = mix(outgoingLight, outgoingLight * (0.6 + bow * 1.1) + bow * 0.16, min(1.0, edge * 1.3)); /* a rainbow runs behind a bright golden line, with glitter in it */
      outgoingLight += vec3(1.0, 0.76, 0.34) * (line * 1.5 + edge * 4.0 * smoothstep(0.7, 0.86, spark)); } }`,
  // the clear sky in a direction, by day and by night. uDip: the world curves away a little, so the horizon lies lower than straight ahead
  sky: `uniform vec3 uSkyTop, uSkyMid, uHaze; uniform float uDip;
  vec3 skyCol(vec3 d){ float e = max(0.0, asin(clamp(d.y, -1.0, 1.0)) + uDip); vec3 c = mix(uHaze, uSkyMid, 1.0 - exp(-e * 9.5)); return mix(c, uSkyTop, smoothstep(0.12, 0.95, e)); }`,
  sleepySky: `uniform vec3 uDuskSky; uniform float uSea; vec3 sleepy(vec3 c){ float k = clamp((uSea - 0.35) / 0.65, 0.0, 1.0);
    return mix(mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.6) * uDuskSky, c, k); }`,
};
export const UDuskSky = v3(0.5, 0.6, 0.8);
export const noPools = () => {
  U.uGlowT.value = blank;
};
export const VIEW = { kitMB: null };
export const QUAL = { level: 0 }; // 0 best .. 3 lightest

// ---------- the light that finds the boss ----------
function makeBeam() {
  const g = new T.CylinderGeometry(1.2, 6, 19, 28, 1, true).translate(0, 9.4, 0);
  const add = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    ...add,
    uniforms: U,
    vertexShader: `varying vec3 n, v; varying vec2 q; void main(){ q = uv; vec4 e = modelViewMatrix * vec4(position, 1.0); v = -e.xyz; n = normalMatrix * normal;
      gl_Position = projectionMatrix * e; }`,
    fragmentShader: `varying vec3 n, v; varying vec2 q; uniform vec3 uSpotCol; uniform vec4 uSpot; uniform float uTime; uniform sampler2D uNoise;
      void main(){ float f = abs(dot(normalize(n), normalize(v))), dust = texture2D(uNoise, vec2(q.x * 2.0 + uTime * 0.01, q.y * 0.7 + uTime * 0.02)).r;
      gl_FragColor = vec4(uSpotCol * uSpot.w * f * f * (0.35 + 0.65 * dust) * smoothstep(0.0, 0.25, q.y) * (0.25 + 0.75 * q.y) * 0.3, 0.0); }`,
  });
  const b = new T.Mesh(g, m);
  b.visible = false;
  b.renderOrder = 6;
  return b;
}
const SPOTS = [
  [1.5, 1.2, 0.72],
  [0.9, 0.78, 0.55],
  [0.75, 1.25, 1.35],
  [0.72, 0.62, 0.6],
  [1.6, 0.85, 0.4],
  [0.62, 0.47, 0.72],
];

// ---------- sun, sky light and haze for one world ----------
export function lightScene(scene, w, view) {
  const L = LOOK[w],
    g = new T.Group(),
    sun = new T.DirectionalLight(L.sunCol, L.power),
    dir = new T.Vector3(...L.sun).normalize(),
    base = new T.Color(L.haze).multiplyScalar(L.air0 || 1),
    dusk = base.clone().multiply(new T.Color(...L.dusk.sky));
  sun.castShadow = true;
  sun.shadow.mapSize.set(view.shadow, view.shadow);
  const c = sun.shadow.camera;
  c.left = c.bottom = -SPAN / 2;
  c.right = c.top = SPAN / 2;
  c.near = 1;
  c.far = 74;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.045;
  const sky = makeSky(L);
  g.add(sky, sun, sun.target);
  scene.fog = new T.Fog(L.haze, L.far[0], L.far[1]);
  scene.environment = view.envFor(w);
  scene.background = null;
  scene.add(g);
  U.uNoise.value = noise();
  U.uSunDir.value.copy(dir);
  const sc = new T.Color(L.sunCol);
  U.uSunCol.value.set(sc.r, sc.g, sc.b);
  U.uNight.value.set(...NIGHT[w]);
  U.uKeep.value = [1.0, 0.92, 0.94, 0.95, 0.98, 0.92][w];
  U.uKey.value.set(...ACTORS[w].key);
  U.uKick.value.set(...ACTORS[w].kick);
  U.uRim.value.set(...L.rim);
  U.uShade.value = L.shade;
  U.uDuskSun.value.set(...L.dusk.sun);
  U.uDuskAir.value.set(...L.dusk.air);
  UDuskSky.value.set(...L.dusk.sky);
  U.uMist.value.set(...lin(L.dusk.mist, 0.8));
  U.uDip.value = L.space ? 0 : 0.16;
  const A = ambient(w, L.air);
  U.uAmbUp.value.set(...A.up);
  U.uAmbDn.value.set(...A.dn);
  view.grade(L);
  // the shadow picture moves in whole steps of its own pixels, so edges never crawl when he walks
  const rt = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), dir).normalize(),
    up = new T.Vector3().crossVectors(dir, rt),
    p = new T.Vector3();
  const beam = makeBeam();
  g.add(beam);
  U.uSpot.value.set(0, 0, 6, 0);
  U.uSpotCol.value.set(...SPOTS[w]);
  let lastT = 0;
  // boss: where he stands, or nothing. The light swings to him and the rest of the arena goes dim.
  const swing = (boss) => {
    const S = U.uSpot.value,
      t = U.uTime.value,
      dt = Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    if (boss) {
      const k = S.w < 0.02 ? 1 : Math.min(1, dt * 4);
      S.x += (boss.x - S.x) * k;
      S.y += (boss.z - S.y) * k;
    }
    S.w += ((boss ? 1 : 0) - S.w) * Math.min(1, dt * 1.6);
    if (S.w < 0.004) S.w = 0;
    beam.visible = S.w > 0;
    beam.position.set(S.x, U.uHero.value.y - 0.2, S.y);
  };
  scene.userData.boom = (x, y, z, s) => view.boom(x, y, z, s);
  const follow = (q, boss) => {
    const star = scene.userData.star; // an egg on its nest has a light of its own
    if (star) U.uSpot.value.z = star.r;
    swing(boss || star);
    const px = SPAN / view.shadow,
      a = Math.round((q.x * rt.x + q.z * rt.z + q.y * rt.y) / px) * px,
      b = Math.round((q.x * up.x + q.y * up.y + (q.z - 3) * up.z) / px) * px,
      z = q.x * dir.x + q.y * dir.y + (q.z - 3) * dir.z;
    p.set(0, 0, 0).addScaledVector(rt, a).addScaledVector(up, b).addScaledVector(dir, z);
    sun.target.position.copy(p);
    sun.position.copy(p).addScaledVector(dir, 36);
    sun.target.updateMatrixWorld();
    const k = Math.max(0, Math.min(1, (U.uSea.value - 0.35) / 0.65));
    const low = skyTime(w, k);
    if (L.space) scene.fog.color.copy(dusk).lerp(base, k);
    else scene.fog.color.copy(airNow);
    if (L.space) U.uHaze.value.set(scene.fog.color.r, scene.fog.color.g, scene.fog.color.b);
    else U.uHaze.value.set(low.r, low.g, low.b);
  };
  follow(p);
  view.onRelight = () => {
    scene.environment = view.envFor(w);
    const B = ambient(w, L.air);
    U.uAmbUp.value.set(...B.up);
    U.uAmbDn.value.set(...B.dn);
  };
  return { g, sun, sky, dir, look: L, follow };
}
const TEST = typeof location !== 'undefined' && location.hash === '#test'; // tests step time by hand, so they never wait
const SPAN = 36; // the shadow picture covers this much ground

// ---------- contact shadows ----------
// Anyone made of the 'toy' material counts as a character. Sizes are measured once and remembered.
const known = new WeakMap();
const toys = []; // characters in the picture, for the lighter steps
export const SHINY = []; // where gems and hearts are right now, for their twinkles
function footprint(o) {
  let f = known.get(o);
  if (f !== undefined && f.n === o.children.length) return f;
  const m = o.isMesh && !Array.isArray(o.material) ? o.material : null;
  f = { n: o.children.length, r: 0, shiny: !!m && m.emissive && m.roughness <= 0.13 && !m.transparent && !m.userData.shared };
  o.traverse((c) => {
    if (!c.isMesh || c.material?.name !== 'toy') return;
    const g = c.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const s = g.boundingBox;
    f.r = Math.max(f.r, Math.min(s.max.x - s.min.x, 2.2) * 0.42, Math.min(s.max.z - s.min.z, 2.2) * 0.42);
  });
  known.set(o, f);
  return f;
}
export function findFeet(scene, ground) {
  const at = U.uHero.value,
    list = [];
  SHINY.length = toys.length = 0;
  for (const o of scene.children) {
    if (!o.visible || !(o.isGroup || o.isMesh) || o.isLight) continue;
    const p = o.position,
      d = Math.hypot(p.x - at.x, p.z - at.z);
    if (d > 26) continue;
    const f = footprint(o);
    if (QUAL.level > 1 && f.r > 0.12)
      o.traverse((c) => {
        if (c.isSkinnedMesh) toys.push(c), (c.userData.away = d);
      });
    if (f.shiny && d < 16) SHINY.push(p);
    const r = f.r * o.scale.x;
    if (r < 0.12) continue;
    const y = ground ? ground(p.x, p.z) : 0,
      up = p.y - y;
    if (up < -0.6 || up > 4) continue;
    list.push([d, p.x, p.z, r * (1 + up * 0.25), 0.62 / (1 + Math.max(0, up) * 1.6)]);
  }
  list.sort((a, b) => a[0] - b[0]);
  U.uFeet.value.forEach((v, i) => (list[i] ? v.set(list[i][1], list[i][2], list[i][3], list[i][4]) : v.set(0, 0, 0, 0)));
}

// ---------- the picture: scene, contact shading, glow, grade ----------
const VERT = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fragmentShader, uniforms) =>
  new T.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: 'varying vec2 u; ' + fragmentShader, depthTest: false, depthWrite: false });
const FILMIC = `vec3 filmic(vec3 x){ const float m = 0.22, l0 = 0.312, S0 = 0.532, C2 = 2.137;
  vec3 w0 = 1.0 - smoothstep(0.0, m, x), w2 = step(S0, x), w1 = 1.0 - w0 - w2; vec3 T = m * pow(x / m, vec3(1.22)), L = x, S = 1.0 - 0.468 * exp(-C2 * (x - S0));
  return T * w0 + L * w1 + S * w2; }`;
export class View {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    r.toneMapping = T.NoToneMapping;
    r.outputColorSpace = T.LinearSRGBColorSpace;
    r.info.autoReset = false;
    useRenderer(r);
    this.cam = new T.PerspectiveCamera(38, 1, 0.5, 220);
    this.q = 1;
    this.level = 0;
    this.maxDpr = matchMedia('(pointer: coarse)').matches ? 1.5 : 2;
    this.shadow = 2048;
    // the shadow picture uses its own light shapes: they are switched on only while it is drawn
    const sm = r.shadowMap, drawShadows = sm.render; sm.render = (lights, scene, cam) => {
      // On the lighter steps the shadows are drawn in every second picture, and only the characters close by get one. The soft spots under their feet stay.
      if (this.level && this.still === scene && (this.odd = !this.odd)) return;
      this.still = scene;
      const away = this.level > 1 ? toys.filter((o) => o.castShadow && (this.level > 2 || o.userData.away > 6)) : [];
      for (const o of away) o.castShadow = false;
      scene.userData.cast?.(true);
      drawShadows.call(sm, lights, scene, cam);
      scene.userData.cast?.(false);
      for (const o of away) o.castShadow = true;
    };
    this.fs = new T.Mesh(new T.PlaneGeometry(2, 2), null);
    this.fcam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fsc = new T.Scene();
    this.fsc.add(this.fs);
    this.fs.frustumCulled = false;
    this.makePasses();
    this.hasDepth = this.depthWorks();
    detail();
    this.pm = new T.PMREMGenerator(r);
    this.envs = new Map();
    lightProbes(() => {
      this.envs.clear();
      this.relight = true;
    });
    this.calm = 1;
    this.waitFrom = 0;
    whenFree(() => {
      this.freeAt = performance.now();
    });
    this.resize();
    // the shaders for the finishing touches can be built while the models are still loading
    this.pm.compileEquirectangularShader();
    for (const m of [this.mAO, this.mAOBlur, this.mBright, this.mBlur, this.mFinal, this.mSmooth]) {
      this.fs.material = m;
      r.setRenderTarget(m === this.mSmooth ? null : m === this.mFinal ? this.fin : this.b1);
      r.compile(this.fsc, this.fcam);
    }
    r.setRenderTarget(null);
    r.debug.checkShaderErrors = TEST; // asking for errors makes the browser stop and wait for every shader
  }
  makePasses() {
    const half = `c = min(c, vec3(8.0)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(1.0, 1.9, l);`;
    this.mBright = pass(
      `uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) {
        vec2 o = vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0); c += min(texture2D(t, u + o * px).rgb, vec3(8.0)); } c *= 0.25; ${half} gl_FragColor = vec4(c, 1.0); }`,
      { t: num(null), px: num(new T.Vector2()) },
    );
    this.mBlur = pass(
      `uniform sampler2D t; uniform vec2 d; void main(){ vec4 c = texture2D(t, u) * 0.227;
        c += (texture2D(t, u + d * 1.385) + texture2D(t, u - d * 1.385)) * 0.316;
        c += (texture2D(t, u + d * 3.231) + texture2D(t, u - d * 3.231)) * 0.0703; gl_FragColor = c; }`,
      { t: num(null), d: num(new T.Vector2()) },
    );
    // contact shading: looks at the depth around each point and darkens creases, at half size
    const Z = `uniform vec4 lens; float zAt(vec2 q){ float d = texture2D(z, q).r; return lens.z * lens.w / (lens.w - d * (lens.w - lens.z)); } vec3 at(vec2 q){
      float k = zAt(q); return vec3((q * 2.0 - 1.0) * lens.xy * k, -k); }`;
    this.mAO = pass(
      `uniform highp sampler2D z; uniform vec2 px; ${Z}
      void main(){ vec3 p = at(u); if (-p.z > 46.0) { gl_FragColor = vec4(1.0, -p.z, 0.0, 1.0); return;
        } vec3 r = at(u + vec2(px.x, 0.0)) - p, l = p - at(u - vec2(px.x, 0.0)), t = at(u + vec2(0.0, px.y)) - p, b = p - at(u - vec2(0.0, px.y));
        vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
      float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.283, s = 0.0; vec2 k = 0.62 / (lens.xy * -p.z) * 0.5;
      for (int i = 0; i < 10; i++) { float f = (float(i) + 0.5) / 10.0, w = a + float(i) * 2.4; vec3 v = at(u + vec2(cos(w), sin(w)) * k * sqrt(f)) - p;
        float d = dot(v, v); s += max(0.0, dot(v, n) - 0.02) / (d + 0.02) * smoothstep(0.75, 0.2, d); }
      gl_FragColor = vec4(clamp(1.0 - s * 0.17, 0.0, 1.0), -p.z, 0.0, 1.0); }`,
      { z: num(null), px: num(new T.Vector2()), lens: num(new T.Vector4()) },
    );
    this.mAOBlur = pass(
      `uniform sampler2D t; uniform vec2 d; void main(){ vec2 c = texture2D(t, u).rg; float s = c.r, w = 1.0; for (int i = 1; i < 4; i++) for (int j = -1; j < 2;
        j += 2) { vec2 q = texture2D(t, u + d * float(i * j)).rg; float k = max(0.0, 1.0 - abs(q.g - c.g) * 2.5); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`,
      { t: num(null), d: num(new T.Vector2()) },
    );
    // Smooth edges, as the very last step: after the colours are final, so a dark leaf against a bright sky has no steps.
    // It finds the direction of an edge, walks along it to both ends, and mixes in just enough of the other side. (The idea is FXAA by Timothy Lottes.)
    this.mSmooth = pass(
      `uniform sampler2D t; uniform vec2 px; float L(vec2 p){ return textureLod(t, p, 0.0).a; }
      void main(){ vec4 m = textureLod(t, u, 0.0); float N = L(u + vec2(0.0, px.y)), S = L(u - vec2(0.0, px.y)), E = L(u + vec2(px.x, 0.0)), W = L(u - vec2(px.x, 0.0)), hi = max(m.a, max(max(N, S), max(E, W))),
          lo = min(m.a, min(min(N, S), min(E, W))), range = hi - lo; vec3 c = m.rgb;
        if (range > max(0.035, hi * 0.1)) { float NE = L(u + px), SW = L(u - px), NW = L(u + vec2(-px.x, px.y)), SE = L(u + vec2(px.x, -px.y));
          float soft = clamp(abs((2.0 * (N + S + E + W) + NE + NW + SE + SW) / 12.0 - m.a) / range, 0.0, 1.0); soft = soft * soft * (3.0 - 2.0 * soft); soft = soft * soft * 0.6;
          bool flat1 = abs(N + S - 2.0 * m.a) * 2.0 + abs(NE + SE - 2.0 * E) + abs(NW + SW - 2.0 * W) >= abs(E + W - 2.0 * m.a) * 2.0 + abs(NE + NW - 2.0 * N) + abs(SE + SW - 2.0 * S);
          float a = flat1 ? N : E, b = flat1 ? S : W, ga = abs(a - m.a), gb = abs(b - m.a), stepTo = flat1 ? px.y : px.x, mid, g; if (ga >= gb) { mid = 0.5 * (a + m.a); g = ga; } else { stepTo = -stepTo; mid = 0.5 * (b + m.a); g = gb; }
          vec2 p = u, along = flat1 ? vec2(px.x, 0.0) : vec2(0.0, px.y); if (flat1) p.y += stepTo * 0.5; else p.x += stepTo * 0.5; g *= 0.25;
          vec2 q = p - along, w = p + along; float d1 = L(q) - mid, d2 = L(w) - mid; bool r1 = abs(d1) >= g, r2 = abs(d2) >= g; float leap = 1.5;
          for (int i = 0; i < 7; i++) { if (r1 && r2) break; if (!r1) { q -= along * leap; d1 = L(q) - mid; r1 = abs(d1) >= g; } if (!r2) { w += along * leap; d2 = L(w) - mid; r2 = abs(d2) >= g; } leap = i < 2 ? 2.0 : i < 4 ? 3.0 : 6.0; }
          float l1 = flat1 ? u.x - q.x : u.y - q.y, l2 = flat1 ? w.x - u.x : w.y - u.y, k = l1 < l2 ? d1 : d2, off = (k < 0.0) == (m.a - mid < 0.0) ? 0.0 : 0.5 - min(l1, l2) / (l1 + l2);
          off = max(off, soft); c = textureLod(t, flat1 ? u + vec2(0.0, off * stepTo) : u + vec2(off * stepTo, 0.0), 0.0).rgb; }
        gl_FragColor = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0, 1.0); }`,
      { t: num(null), px: num(new T.Vector2()) },
    );
    this.mFinal = pass(
      `uniform sampler2D t, b, b2, b3, ao; uniform float bs, sat, vig, hue, uTime, expo, con, useAO, calm, asp; uniform vec4 flash, wave; uniform vec3 warm, cool, haze; ${FILMIC}
      // a burp: the whole picture bulges in a ring that runs outwards. wave: place on the screen, how far it got, how strong
      float ringAt(){ vec2 d = (u - wave.xy) * vec2(asp, 1.0); float k = (length(d) - wave.z) * (6.5 - 2.5 * wave.z); return exp(-k * k) * wave.w; }
      vec2 bulge(){ if (wave.w <= 0.0) return u; vec2 d = (u - wave.xy) * vec2(asp, 1.0); return u - normalize(d + 1e-5) / vec2(asp, 1.0) * ringAt() * 0.034; }
      vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
      void main(){ vec2 here = bulge(), u = here; vec4 s0 = texture2D(t, u); vec3 c = s0.rgb; if (useAO > 0.0) { float a = texture2D(ao, u).r;
        c *= mix(vec3(1.0), mix(vec3(0.3, 0.28, 0.4) * a + a * vec3(0.7, 0.72, 0.6), vec3(1.0), a), (1.0 - clamp(s0.a, 0.0, 1.0)) * useAO); }
      if (wave.w > 0.0) c = c * (1.0 + 0.22 * ringAt()) + vec3(0.22, 0.42, 0.06) * ringAt() * 0.45;
      c += (texture2D(b, u).rgb * 0.5 + texture2D(b2, u).rgb * 0.4 + texture2D(b3, u).rgb * 0.45) * bs; c = max(c, 0.0) * expo; vec3 f = filmic(c);
        float m = max(c.r, max(c.g, c.b)); vec3 h = c * (filmic(vec3(m)).r / max(m, 1e-4)); c = mix(f, h, 0.35);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, sat), 0.0); c *= mix(mix(cool, warm, smoothstep(0.05, 0.6, l)), vec3(1.0), smoothstep(0.62, 0.95, l)); /* white stays white */
      if (hue > 0.0) { vec2 q = u - 0.5; float e = smoothstep(0.28, 0.72, length(q * vec2(1.0, 0.95)));
        vec3 rb = 0.5 + 0.5 * cos(6.283 * (atan(q.y, q.x) / 6.283 * 2.0 + uTime * 0.6 + vec3(0.0, 0.33, 0.67)));
        float ray = 0.5 + 0.5 * sin(atan(q.y, q.x) * 14.0 + uTime * 5.0); c = mix(c, c * (0.35 + rb * 1.9) + rb * 0.16, e * hue);
        c += rb * ray * smoothstep(0.36, 0.75, length(q)) * hue * 0.35; float an = atan(q.y, q.x) * 22.0, id = floor(an), go = fract(sin(id * 91.7) * 4375.5);
        float dash = fract(length(q) * 1.1 - uTime * (1.4 + go) + go * 7.0), thinLine = smoothstep(0.5, 0.0, abs(fract(an) - 0.5) * 6.0);
        c += vec3(1.0, 0.98, 0.9) * thinLine * step(0.55, go) * smoothstep(0.5, 0.95, dash) * smoothstep(0.34, 0.62, length(q * vec2(1.0, 1.1))) * hue * 0.45; /* speed lines at the rim, never in the middle */ }
      vec3 s = srgb(clamp(c, 0.0, 1.0)); s = mix(s, s * s * (3.0 - 2.0 * s), con); vec2 q = u - 0.5; s *= 1.0 - vig * dot(q, q) * 1.5; s = mix(s, haze, calm); s = mix(s, flash.rgb, flash.a);
      s = max(s, 0.0); gl_FragColor = vec4(s, dot(s, vec3(0.299, 0.587, 0.114))); }`,
      {
        t: num(null),
        b: num(null),
        b2: num(null),
        b3: num(null),
        ao: num(null),
        useAO: num(0),
        bs: num(0.75),
        sat: num(1.12),
        vig: num(0.1),
        expo: num(1),
        con: num(0.2),
        calm: num(0),
        warm: v3(1, 1, 1),
        cool: v3(1, 1, 1),
        haze: v3(0.8, 0.9, 1),
        flash: num(new T.Vector4(1, 1, 1, 0)),
        hue: num(0),
        asp: num(1),
        wave: num(new T.Vector4(0, 0, 0, 0)),
        uTime: U.uTime,
      },
    );
  }
  // A burp: x, y, z in the world, and how big it is (1 a monster, 3 a boss).
  boom(x, y, z, size) {
    this.hit = { at: new T.Vector3(x, y, z), t: U.uTime.value, size };
  }
  ripple(c) {
    const f = this.mFinal.uniforms,
      h = this.hit;
    f.asp.value = c.aspect;
    f.wave.value.w = 0;
    if (!h) return;
    const k = (U.uTime.value - h.t) / (0.5 + 0.22 * h.size);
    if (k >= 1 || k < 0) return void (this.hit = null);
    const p = h.at.clone().project(c);
    f.wave.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, k * (0.5 + 0.28 * h.size), Math.pow(1 - k, 1.4) * Math.min(1.25, 0.45 + 0.28 * h.size));
  }
  grade(L) {
    const u = this.mFinal.uniforms;
    u.expo.value = L.expo;
    u.sat.value = L.sat;
    u.con.value = L.con;
    u.bs.value = L.bloom;
    u.warm.value.set(...L.warm);
    u.cool.value.set(...L.cool);
    const c = new T.Color(L.haze);
    u.haze.value.set(...['r', 'g', 'b'].map((k) => Math.pow(c[k], 1 / 2.2)));
    this.waitFrom = performance.now();
  }
  envFor(w) {
    // light from the real sky, as a small blurred picture
    if (this.envs.has(w)) return this.envs.get(w);
    const p = probe(w, LOOK[w].air);
    let t;
    if (p) {
      t = this.pm.fromEquirectangular(p).texture;
      p.dispose();
      this.envs.set(w, t);
    } else t = this.plainEnv ||= this.pm.fromScene(gradientScene(), 0.04).texture;
    return t;
  }
  setLevel(k) {
    this.level = QUAL.level = k;
    this.shadow = k > 1 ? 1024 : 2048;
  }
  // Some tablets cannot hand us the depth of a smoothed picture. Try it once on a tiny one: without it there is simply no contact shading.
  depthWorks() {
    try {
      const r = this.r,
        a = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, samples: 4 }),
        b = new T.WebGLRenderTarget(8, 8),
        px = new Uint8Array(4);
      a.depthTexture = new T.DepthTexture(8, 8, T.UnsignedIntType);
      const m = new T.ShaderMaterial({
          vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }',
        }),
        q = pass('uniform highp sampler2D z; void main(){ gl_FragColor = vec4(texture2D(z, u).r); }', { z: num(a.depthTexture) });
      this.fs.material = m;
      r.setRenderTarget(a);
      r.clear();
      r.render(this.fsc, this.fcam);
      this.pass(q, b);
      r.readRenderTargetPixels(b, 4, 4, 1, 1, px);
      r.setRenderTarget(null);
      a.depthTexture.dispose();
      a.dispose();
      b.dispose();
      m.dispose();
      q.dispose();
      return Math.abs(px[0] - 128) < 4;
    } catch {
      return false;
    }
  }
  resize() {
    const w = Math.max(2, this.canvas.clientWidth || innerWidth),
      h = Math.max(2, this.canvas.clientHeight || innerHeight),
      d = Math.min(devicePixelRatio || 1, this.maxDpr) * this.q;
    if (w === this.w && h === this.h && d === this.d) return;
    this.w = w;
    this.h = h;
    this.d = d;
    this.r.setPixelRatio(d);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    const W = Math.round(w * d),
      H = Math.round(h * d),
      rt = (k) => this.small(k);
    for (const t of [this.rt, this.b1, this.b2, this.c1, this.c2, this.d1, this.d2, this.a1, this.a2, this.fin]) {
      t?.depthTexture?.dispose();
      t?.dispose();
    }
    this.rt = new T.WebGLRenderTarget(Math.max(2, W), Math.max(2, H), { type: T.HalfFloatType, samples: this.q < 0.8 ? 0 : this.q < 1 ? 2 : 4 });
    if (this.hasDepth) this.rt.depthTexture = new T.DepthTexture(W, H, T.UnsignedIntType);
    this.fin = new T.WebGLRenderTarget(Math.max(2, W), Math.max(2, H), { depthBuffer: false }); // the finished colours, before the edges are smoothed
    this.mSmooth.uniforms.px.value.set(1 / W, 1 / H);
    this.b1 = rt(4);
    this.b2 = rt(4);
    this.c1 = rt(8);
    this.c2 = rt(8);
    this.d1 = rt(16);
    this.d2 = rt(16);
    this.a1 = rt(this.level ? 3 : 2);
    this.a2 = rt(this.level ? 3 : 2);
    this.mBright.uniforms.px.value.set(1.5 / W, 1.5 / H);
  }
  small(k) {
    const { width: W, height: H } = this.rt;
    return new T.WebGLRenderTarget(Math.max(2, Math.round(W / k)), Math.max(2, Math.round(H / k)), { type: T.HalfFloatType, depthBuffer: false });
  }
  pass(m, to) {
    this.fs.material = m;
    this.r.setRenderTarget(to);
    this.r.render(this.fsc, this.fcam);
  }
  blur(m, from, a, b, k) {
    const u = m.uniforms;
    u.t.value = from.texture;
    u.d.value.set(k / from.width, 0);
    this.pass(m, b);
    u.t.value = b.texture;
    u.d.value.set(0, k / b.height);
    this.pass(m, a);
  }
  render(scene) {
    const r = this.r,
      c = this.cam,
      f = this.mFinal.uniforms;
    if (this.relight) {
      this.relight = false;
      this.onRelight?.();
    }
    c.updateMatrixWorld();
    scene.userData.cull?.(c);
    findFeet(scene, scene.userData.ground);
    this.paintMarks?.(scene);
    r.info.reset();
    U.uPlain.value = 0;
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 1);
    r.clear();
    r.render(scene, c);
    U.uPlain.value = 1;
    const ao = this.level < 2 && this.hasDepth;
    f.useAO.value = ao ? 1 : 0;
    if (ao) {
      const a = this.mAO.uniforms,
        ty = Math.tan((c.fov * Math.PI) / 360);
      a.z.value = this.rt.depthTexture;
      a.px.value.set(1 / this.rt.width, 1 / this.rt.height);
      a.lens.value.set(ty * c.aspect, ty, c.near, c.far);
      this.pass(this.mAO, this.a1);
      this.blur(this.mAOBlur, this.a1, this.a1, this.a2, 1);
    }
    this.mBright.uniforms.t.value = this.rt.texture;
    if (this.level > 2) {
      // the lightest step: one soft glow instead of three
      this.pass(this.mBright, this.c1);
      this.blur(this.mBlur, this.c1, this.c1, this.c2, 1.6);
    } else {
      this.pass(this.mBright, this.b1);
      this.blur(this.mBlur, this.b1, this.b1, this.b2, 1);
      this.blur(this.mBlur, this.b1, this.c1, this.c2, 1);
      this.blur(this.mBlur, this.c1, this.d1, this.d2, 1);
    }
    // while a new world is still loading its pictures, a soft haze lies over it. Never longer than 2.5 seconds, or 6.5 at the very first start.
    const now = performance.now(),
      wait = !TEST && this.busy() && now - this.waitFrom < (this.freeAt ? 2500 : 6500);
    this.calm = wait ? 1 : Math.max(0, Math.min(this.calm, 1 - (now - Math.max(this.freeAt || 0, this.waitFrom)) / 500));
    f.calm.value = this.calm * this.calm;
    this.ripple(c);
    f.t.value = this.rt.texture;
    const one = this.level > 2;
    f.b.value = (one ? this.c1 : this.b1).texture;
    f.b2.value = this.c1.texture;
    f.b3.value = (one ? this.c1 : this.d1).texture;
    f.ao.value = this.a1.texture;
    this.pass(this.mFinal, this.fin);
    this.mSmooth.uniforms.t.value = this.fin.texture;
    this.pass(this.mSmooth, null);
    this.holdOn();
  }
  busy() {
    return loading();
  }
  // ---------- getting a scene ready without freezing the page ----------
  // Shaders are built by the browser in the background, while pictures and models are still on their way. The scene is drawn when both are done.
  async warm(scene, first) {
    const t0 = performance.now(),
      cap = t0 + (first ? 15000 : 3500),
      late = () => performance.now() > cap,
      beat = () => new Promise((r) => setTimeout(r, 12));
    this.prepare(scene);
    while (this.busy() && !late()) await beat();
    if (this.relight) {
      this.relight = false;
      this.onRelight?.();
    }
    this.prepare(scene);
    while (!late() && !this.r.info.programs.every((p) => p.isReady())) await beat();
    this.waitFrom = -1e9; // it is all here: no haze needed
    this.calm = 0;
  }
  prepare(scene) {
    const r = this.r,
      had = new Set();
    r.setRenderTarget(this.rt);
    try {
      r.compile(scene, this.cam);
      scene.traverse((o) => {
        if (!o.castShadow || !o.isMesh) return;
        const m = Array.isArray(o.material) ? o.material[0] : o.material,
          side = m.shadowSide ?? [T.BackSide, T.FrontSide, T.DoubleSide][m.side],
          k = o.customDepthMaterial?.uuid || `${side}${!!o.isSkinnedMesh}${!!o.isInstancedMesh}`;
        if (had.has(k)) return;
        had.add(k);
        const d = o.customDepthMaterial || ((this.shapes ||= {})[side] ||= new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side })),
          keep = o.material,
          kids = o.children;
        o.material = d;
        o.children = [];
        r.compile(o, this.cam, scene);
        o.material = keep;
        o.children = kids;
      });
    } catch (e) {
      console.warn('shaders', e);
    }
    r.setRenderTarget(null);
    this.holdOn();
  }
  // Three throws a shader away when nothing uses it just now. Building it again costs more than keeping it.
  holdOn() {
    const all = this.r.info.programs;
    if (all.length === this.heldAt) return;
    for (const p of all)
      if (!p.held) {
        p.held = true;
        p.usedTimes++;
      }
    this.heldAt = all.length;
  }
  texMB() {
    return pictureMB() + (VIEW.kitMB?.() || 0) + (this.shadow * this.shadow * 8) / 1048576;
  }
}
const gradientScene = () => {
  const s = new T.Scene();
  s.add(
    new T.Mesh(
      new T.SphereGeometry(10, 16, 12),
      new T.ShaderMaterial({
        side: T.BackSide,
        vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 d; void main(){ float y = normalize(d).y; gl_FragColor = vec4(mix(vec3(0.35, 0.32, 0.28), vec3(0.6, 0.68, 0.82), smoothstep(-0.4, 0.6, y)), 1.0); }`,
      }),
    ),
  );
  return s;
};
