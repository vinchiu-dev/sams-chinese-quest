// models.js: every character and prop, built from rounded blocks.
// Characters are sculpted with the kit in skin.js: one mesh each, hung on plain Groups that the anim functions turn.
import { T, VB, mat, label, glowSprite, U } from './gfx.js';
import { sculpt, solid, frozen, skinMat, group, show, spring, near, lerp, clamp, sstep, onHull, loop, star, oval, dome } from './skin.js';
const TAU = 6.28319,
  sin = Math.sin,
  cos = Math.cos;

// ---------- the hero ----------
export const SKINS = ['#ffd9b8', '#f2b98c', '#d1915f', '#9a6238', '#6b4226', '#8be0a4'];
export const HAIRS = ['#5a3418', '#2a1c14', '#f0c04a', '#d2602a', '#8a8f9c', '#3fb6ff', '#ff5fa2'];
export const SHIRTS = ['#ff5a3c', '#2f8cff', '#22b573', '#8a4dff', '#ffb52e', '#20293f', '#ff6fb1'];
export const HATS = {
  none: { name: 'No hat', cost: 0 },
  cap: { name: 'Red cap', cost: 0 },
  pot: { name: 'Cooking pot', cost: 40 },
  party: { name: 'Party hat', cost: 60 },
  beetle: { name: 'Beetle helmet', cost: 90 },
  chef: { name: 'Chef hat', cost: 110 },
  shark: { name: 'Shark hat', cost: 140 },
  crown: { name: 'Gold crown', cost: 200 },
  ninja: { name: 'Ninja mask', cost: 160 },
  wizard: { name: 'Wizard hat', cost: 180 },
  robot: { name: 'Robot head', cost: 240 },
  dino: { name: 'Dino hood', cost: 260 },
  astro: { name: 'Space helmet', cost: 320 },
  toilet: { name: 'Toilet on head', cost: 150 },
  star: { name: 'Star hat', cost: null },
};

// ---------- hats ----------
// Every hat is drawn round its own spot: y = 0 is just above the hair, and his square head is about 0.96 wide.
const BOXY = 4.6; // how square things on his head are
const ringOf = (c, rows, t, r, col, o = {}) =>
  c.tube(
    Array.from({ length: 21 }, (_, i) => onHull(rows, o.e ?? BOXY, t, (i / 20) * TAU, o.off ?? 0)),
    r,
    col,
    { seg: 6, steps: 32, occ: false, ...o },
  );
const cup = (w, d, h, lo = -0.05) => [
  { y: lo, w, d },
  { y: lo + h * 0.4, w: w * 0.99, d: d * 0.99 },
  { y: lo + h * 0.75, w: w * 0.9, d: d * 0.9 },
  { y: lo + h * 0.95, w: w * 0.6, d: d * 0.6 },
  { y: lo + h, w: 0.02, d: 0.02 },
]; // a soft square dome
const bead = (c, x, y, z, r, col, k = 'gloss', o = {}) => c.ball(r, r, r, x, y, z, col, { k, b: 2, occ: false, ...o });
const starPad = (c, x, y, z, r, col, o = {}) => c.pad(star(5, r, r * 0.52), o.deep ?? 0.05, x, y, z, col, { k: 'gloss', bev: 0.015, bs: 1, puff: 0.012, occ: false, ...o });
const bigEye = (c, x, y, z, r, o = {}) =>
  c
    .ball(r, r, r * 0.7, x, y, z, '#ffffff', { k: 'eye', b: 2, ...o })
    .ball(r * 0.55, r * 0.62, r * 0.25, x, y - r * 0.05, z + r * 0.56, '#171c2e', { k: 'ink', b: 2, occ: false, ao: 0 })
    .ball(r * 0.18, r * 0.18, r * 0.1, x + r * 0.2, y + r * 0.22, z + r * 0.78, '#ffffff', { k: 'shine', b: 1, occ: false, ao: 0 });
const HAT = {
  cap(c) {
    const R = cup(0.525, 0.512, 0.37);
    c.hull(R, 0, 0, 0, '#ee3b30', { k: 'cloth', e: BOXY, seg: 28, steps: 9 });
    ringOf(c, R, 0.02, 0.022, '#b8231c', { k: 'cloth', off: -0.004 });
    for (const a of [0, 0.785, 1.571, 2.356])
      c.tube([0.06, 0.3, 0.55, 0.78, 1].map((t) => onHull(R, BOXY, t, a, 0.002)).concat([0.78, 0.55, 0.3, 0.06].map((t) => onHull(R, BOXY, t, a + Math.PI, 0.002))), 0.009, '#c42820', {
        k: 'cloth',
        seg: 4,
        steps: 24,
        occ: false,
      });
    c.box(0.86, 0.05, 0.5, 0, -0.02, 0.62, '#d92f25', {
      k: 'cloth',
      r: 0.025,
      b: 2,
      n: 6,
      rot: [0.1, 0, 0],
      c2: '#a11d16',
      warp: (v) => {
        const e = v[0] / 0.43;
        if (v[2] > 0) v[2] -= 0.2 * e * e * e * e;
        v[1] -= 0.06 * e * e;
      },
    });
    c.pad(oval(0.17, 0.14, 18, 2.6), 0.03, 0, 0.12, 0.5, '#ffffff', { k: 'cloth', bev: 0.012, rot: [-0.12, 0, 0], occ: false });
    starPad(c, 0, 0.118, 0.523, 0.1, '#ffc628', { k: 'cloth', deep: 0.03, rot: [-0.12, 0, 0] });
    c.ball(0.05, 0.03, 0.05, 0, 0.318, 0, '#ffffff', { k: 'cloth', b: 2 });
  },
  pot(c) {
    c.spin(
      [
        [0.5, -0.06],
        [0.52, -0.05],
        [0.525, 0.3],
        [0.5, 0.39],
        [0.44, 0.42],
        [0.001, 0.43],
      ],
      0,
      0,
      0,
      '#9fabbe',
      { k: 'metal', seg: 30 },
    )
      .ring(0.53, 0.032, 0, -0.045, 0, '#c6d0de', { k: 'metal', seg: 32 })
      .ring(0.526, 0.014, 0, 0.25, 0, '#c6d0de', { k: 'metal', seg: 32, occ: false });
    c.tube(
      [
        [0.5, 0.2, 0],
        [0.66, 0.23, 0],
        [0.74, 0.24, 0],
      ],
      0.035,
      '#c6d0de',
      { k: 'metal', seg: 8, steps: 3 },
    )
      .tube(
        [
          [0.74, 0.24, 0],
          [1.05, 0.28, 0],
        ],
        [0.055, 0.065],
        '#6b4128',
        { k: 'wood', seg: 10, steps: 2, flat: [1, 0.75] },
      )
      .ring(0.02, 0.012, 1.05, 0.28, 0, '#c6d0de', { k: 'metal', rot: [0, 0, 1.5], seg: 10, sides: 4, occ: false });
    for (const z of [-0.05, 0.05]) bead(c, 0.535, 0.21, z, 0.02, '#e3e9f2', 'metal');
    c.tube(
      [
        [-0.3, 0.435, 0.1],
        [-0.12, 0.44, 0.22],
        [0.06, 0.436, 0.2],
      ],
      [0.02, 0.028, 0.012],
      '#7d8799',
      { k: 'metal', seg: 5, steps: 6, flat: [1, 0.3], occ: false },
    );
  },
  party(c) {
    const col = ['#ff4d8d', '#ffd23f', '#39c5ff'];
    for (let i = 0; i < 6; i++) {
      const a = 0.36 - i * 0.055,
        b = 0.36 - (i + 1) * 0.055;
      c.spin(
        [
          [a, i * 0.175 - 0.02],
          [b + 0.004, (i + 1) * 0.175 - 0.02],
        ],
        0,
        0,
        0,
        col[i % 3],
        { k: 'gloss', seg: 24, rough: 0.42 },
      );
    }
    c.ring(0.365, 0.03, 0, -0.01, 0, '#ffffff', { k: 'wool', seg: 24 });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        y = 0.08 + i * 0.09,
        r = 0.345 - y * 0.315;
      starPad(c, sin(a) * r, y, cos(a) * r, 0.045, '#ffffff', { rot: [-0.3, a, 0], deep: 0.02 });
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        q = i < 1 ? 0 : 0.075;
      c.ball(0.085, 0.085, 0.085, sin(a) * q, 1.07 + cos(a * 1.7) * 0.06, cos(a) * q, i % 2 ? '#ffffff' : '#fff0a8', { k: 'wool', b: 1 });
    }
  },
  beetle(c) {
    const R = cup(0.51, 0.5, 0.44, -0.04);
    c.hull(R, 0, 0, 0, '#2f9e62', { k: 'gloss', e: 3.2, seg: 26, steps: 8 });
    c.hull(
      [
        { y: -0.075, w: 0.535, d: 0.525 },
        { y: 0.055, w: 0.535, d: 0.525 },
      ],
      0,
      0,
      0,
      '#dd9f34',
      { k: 'gold', e: 3.2, thick: 0.03, seg: 28, steps: 3 },
    );
    for (const a of [0, 1.5708])
      c.tube([0.15, 0.4, 0.65, 0.85, 1].map((t) => onHull(R, 3.2, t, a, 0.004)).concat([0.85, 0.65, 0.4, 0.15].map((t) => onHull(R, 3.2, t, a + Math.PI, 0.004))), 0.035, '#dd9f34', {
        k: 'gold',
        seg: 6,
        steps: 20,
        flat: [1.2, 0.5],
      });
    for (let i = 0; i < 12; i++)
      bead(
        c,
        ...onHull(
          [
            { y: -0.01, w: 0.535, d: 0.525 },
            { y: 0, w: 0.535, d: 0.525 },
          ],
          3.2,
          0,
          (i / 12) * TAU + 0.26,
        ),
        0.026,
        '#ffe9b0',
        'gold',
        { b: 1 },
      );
    c.box(0.13, 0.26, 0.06, 0, -0.13, 0.52, '#dd9f34', { k: 'gold', r: 0.028, taper: [1.25, 1] });
    for (const s of [-1, 1]) {
      c.tube(
        [
          [s * 0.46, 0.14, 0],
          [s * 0.66, 0.17, 0],
          [s * 0.82, 0.34, 0],
          [s * 0.8, 0.62, 0.02],
        ],
        [0.12, 0.115, 0.085, 0.012],
        '#3a2b4a',
        { k: 'horn', seg: 14, steps: 10, c2: '#1f1830' },
      ).ring(0.125, 0.03, s * 0.53, 0.145, 0, '#dd9f34', { k: 'gold', rot: [0, 0, 1.45], seg: 18, sides: 6 });
    }
  },
  chef(c) {
    c.hull(
      [
        { y: -0.05, w: 0.515, d: 0.505 },
        { y: 0.24, w: 0.48, d: 0.48 },
      ],
      0,
      0,
      0,
      '#ffffff',
      { k: 'cloth', e: 3, seg: 28, steps: 3 },
    );
    for (let i = 0; i < 14; i++) {
      const p = onHull(
        [
          { y: 0.1, w: 0.512, d: 0.502 },
          { y: 0.1, w: 0.512, d: 0.502 },
        ],
        3,
        0,
        (i / 14) * TAU,
      );
      c.tube(
        [
          [p[0], -0.03, p[2]],
          [p[0] * 0.945, 0.23, p[2] * 0.96],
        ],
        0.014,
        '#e8ecf4',
        { k: 'cloth', seg: 4, steps: 1, occ: false },
      );
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      c.ball(0.3, 0.26, 0.3, sin(a) * 0.35, 0.47, cos(a) * 0.35, '#ffffff', { k: 'cloth', b: 3 });
    }
    c.ball(0.42, 0.24, 0.42, 0, 0.6, 0, '#ffffff', { k: 'cloth' });
  },
  shark(c) {
    const R = [
      { y: -0.1, w: 0.52, d: 0.52, z: 0.03 },
      { y: 0.1, w: 0.55, d: 0.58, z: 0.05 },
      { y: 0.3, w: 0.52, d: 0.6, z: 0.08 },
      { y: 0.45, w: 0.36, d: 0.46, z: 0.06 },
      { y: 0.5, w: 0.03, d: 0.03 },
    ];
    c.hull(R, 0, 0, 0, '#5b93bd', {
      k: 'hide',
      e: 2.9,
      seg: 30,
      steps: 10,
      tint: (p, k) => {
        const f = sstep(0.1, 0.0, p[1]);
        k[0] = lerp(k[0], 0.75, f);
        k[1] = lerp(k[1], 0.85, f);
        k[2] = lerp(k[2], 0.95, f);
      },
    });
    ringOf(c, R, 0.04, 0.035, '#ff8fa0', { k: 'gum', e: 2.9 });
    c.pad(
      loop(
        [
          [-0.2, 0],
          [0.16, 0],
          [0.1, 0.22],
          [-0.06, 0.42],
          [-0.16, 0.4],
          [-0.08, 0.2],
        ]
          .reverse()
          .map((p) => p),
        20,
      ).reverse(),
      0.12,
      0,
      0.42,
      -0.06,
      '#4a7fa8',
      { k: 'hide', bev: 0.05, rot: [0, -1.5708, 0] },
    );
    for (const s of [-1, 1])
      c.pad(
        loop(
          [
            [0, -0.08],
            [0.3, -0.12],
            [0.36, -0.04],
            [0.02, 0.1],
          ],
          14,
        ),
        0.07,
        s * 0.5,
        0.06,
        -0.12,
        '#4a7fa8',
        { k: 'hide', bev: 0.03, flip: s < 0, rot: [0.5, s * 0.5, 0] },
      );
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.27,
        p = onHull(R, 2.9, 0.03, a, 0.0);
      c.tube(
        [
          [p[0], 0.0, p[2]],
          [p[0], -0.14 - (i % 2 ? 0.02 : 0), p[2] + 0.01],
        ],
        [0.055, 0.008],
        '#ffffff',
        { k: 'tooth', seg: 7, steps: 2, occ: false },
      );
    }
    for (const s of [-1, 1]) {
      bigEye(c, s * 0.4, 0.27, 0.45, 0.115);
      c.ball(0.02, 0.014, 0.02, s * 0.1, 0.3, 0.66, '#33536e', { b: 1, occ: false });
      for (const y of [0, 1, 2])
        c.tube(
          [
            [s * 0.555, 0.28 - y * 0.01, -0.06 - y * 0.09],
            [s * 0.565, 0.12, -0.08 - y * 0.09],
          ],
          0.012,
          '#3e6d92',
          { k: 'hide', seg: 5, steps: 2, occ: false },
        );
    }
  },
  crown(c) {
    const G = '#ffc834';
    c.hull(
      [
        { y: -0.05, w: 0.515, d: 0.505 },
        { y: 0.2, w: 0.52, d: 0.51 },
      ],
      0,
      0,
      0,
      G,
      { k: 'gold', e: 3.4, thick: 0.05, seg: 32, steps: 3 },
    );
    c.hull(cup(0.44, 0.44, 0.34, 0), 0, 0, 0, '#c4204a', { k: 'plush', e: 3, seg: 22, steps: 6 });
    for (const y of [-0.045, 0.16])
      ringOf(
        c,
        [
          { y, w: 0.52, d: 0.51 },
          { y, w: 0.52, d: 0.51 },
        ],
        0,
        0.028,
        '#ffdf76',
        { k: 'gold', e: 3.4 },
      );
    const P = [
      { y: 0, w: 0.508, d: 0.498 },
      { y: 0, w: 0.508, d: 0.498 },
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU,
        p = onHull(P, 3.4, 0, a),
        h = i % 2 ? 0.2 : 0.3;
      c.pad(
        [
          [-0.11, 0],
          [0.11, 0],
          [0.035, h],
          [-0.035, h],
        ],
        0.055,
        p[0],
        0.17,
        p[2],
        G,
        { k: 'gold', bev: 0.02, rot: [0, i % 2 ? a : a, 0] },
      );
      bead(c, p[0], 0.2 + h, p[2], i % 2 ? 0.045 : 0.055, i % 2 ? '#ffffff' : '#ffe48a', i % 2 ? 'gloss' : 'gold');
      const g = ['#ff3b6b', '#38c8ff', '#4be08a', '#a45bff'][i % 4],
        q = onHull(P, 3.4, 0, a, 0.012);
      c.ball(0.055, 0.055, 0.03, q[0], 0.06, q[2], g, { k: 'gloss', b: 2, rot: [0, a, 0], occ: false, rough: 0.08, glow: 0.12 });
    }
  },
  ninja(c) {
    const R = cup(0.525, 0.512, 0.37, -0.08);
    c.hull(R, 0, 0, 0, '#262d44', { k: 'cloth', e: BOXY, seg: 26, steps: 8 });
    c.hull(
      [
        { y: -0.14, w: 0.535, d: 0.52 },
        { y: 0.02, w: 0.54, d: 0.525 },
      ],
      0,
      0,
      0,
      '#ee3b30',
      { k: 'cloth', e: BOXY, thick: 0.03, seg: 28, steps: 2 },
    );
    c.box(0.36, 0.13, 0.03, 0, -0.06, 0.53, '#c3ccda', { k: 'metal', r: 0.02, b: 2 });
    starPad(c, 0, -0.06, 0.55, 0.05, '#4a5468', { k: 'metal', deep: 0.02 });
    for (const x of [-0.15, 0.15]) bead(c, x, -0.06, 0.547, 0.014, '#eef2f8', 'metal', { b: 1 });
    c.ball(0.09, 0.08, 0.07, 0.12, -0.06, -0.53, '#d32a20', { k: 'cloth' });
    for (const [x, y, z] of [
      [0.36, -0.34, -0.72],
      [0.1, -0.46, -0.76],
    ])
      c.tube(
        [
          [0.12, -0.06, -0.54],
          [x * 0.7, y * 0.5, -0.66],
          [x, y, z],
        ],
        [0.05, 0.075, 0.06],
        '#ee3b30',
        { k: 'cloth', seg: 7, steps: 7, flat: [1, 0.25], cap: 1 },
      );
  },
  wizard(c) {
    c.spin(
      [
        [0.02, -0.03],
        [0.62, -0.055],
        [0.7, -0.02],
        [0.7, 0.0],
        [0.6, 0.02],
        [0.4, 0.035],
        [0.02, 0.04],
      ],
      0,
      0,
      0,
      '#5038c4',
      {
        k: 'cloth',
        seg: 32,
        warp: (v) => {
          const a = Math.atan2(v[0], v[2]),
            r = Math.hypot(v[0], v[2]);
          if (r > 0.45) v[1] += sin(a * 3 + 0.6) * 0.045 * (r - 0.45) * 4;
        },
      },
    );
    c.tube(
      [
        [0, 0.0, 0],
        [0.02, 0.3, -0.03],
        [0.03, 0.62, -0.08],
        [0.12, 0.94, -0.16],
        [0.32, 1.14, -0.14],
      ],
      [0.44, 0.33, 0.21, 0.11, 0.02],
      '#5f48dc',
      { k: 'cloth', seg: 20, steps: 14, cap: 1, up: [0, 0, 1] },
    );
    c.ring(0.405, 0.055, 0.0, 0.08, -0.01, '#ffc834', { k: 'gold', seg: 28, sides: 6, tall: 1.3 })
      .box(0.2, 0.17, 0.05, 0, 0.085, 0.45, '#ffe48a', { k: 'gold', r: 0.035 })
      .box(0.11, 0.08, 0.06, 0, 0.085, 0.452, '#5038c4', { k: 'cloth', r: 0.02, b: 1, occ: false });
    for (const [a, y, r, q] of [
      [0.5, 0.33, 0.345, 0.075],
      [-0.55, 0.45, 0.3, 0.055],
      [0.15, 0.62, 0.225, 0.05],
      [2.6, 0.4, 0.33, 0.07],
      [3.9, 0.55, 0.3, 0.05],
      [1.7, 0.45, 0.3, 0.06],
    ])
      starPad(c, 0.02 + sin(a) * r, y, -0.05 + cos(a) * r, q, '#ffe066', { k: 'cloth', rot: [-0.35, a, 0.2], deep: 0.025, glow: 0.12 });
    c.ball(0.05, 0.05, 0.05, 0.35, 1.13, -0.14, '#ffe066', { k: 'gold', b: 2 });
  },
  robot(c) {
    c.box(1.08, 0.4, 1.04, 0, 0.12, 0, '#c2cddd', { k: 'metal', r: 0.11, b: 3 })
      .box(1.1, 0.07, 1.06, 0, 0.0, 0, '#8794ab', { k: 'metal', r: 0.03 })
      .spin(
        [
          [0.17, 0],
          [0.16, 0.05],
          [0.08, 0.08],
          [0.001, 0.09],
        ],
        0,
        0.31,
        0,
        '#8794ab',
        { k: 'metal', seg: 18 },
      )
      .tube(
        [
          [0, 0.38, 0],
          [0, 0.62, 0],
        ],
        0.028,
        '#dfe6f1',
        { k: 'metal', seg: 8, steps: 1 },
      )
      .ring(0.05, 0.018, 0, 0.52, 0, '#dfe6f1', { k: 'metal', seg: 14, sides: 5 })
      .ball(0.105, 0.105, 0.105, 0, 0.7, 0, '#ff4338', { k: 'gloss', glow: 0.45 });
    for (const s of [-1, 1]) {
      c.spin(
        [
          [0.18, 0],
          [0.18, 0.06],
          [0.13, 0.09],
          [0.13, 0.12],
          [0.001, 0.13],
        ],
        s * 0.52,
        0.0,
        0,
        '#6b7890',
        { k: 'metal', seg: 20, rot: [0, 0, -s * 1.5708] },
      ).ball(0.05, 0.05, 0.05, s * 0.65, 0, 0, '#ffcf3f', { k: 'gloss', b: 2, glow: 0.3 });
      for (const z of [-0.36, 0.36]) bead(c, s * 0.42, 0.29, z, 0.03, '#e8eef7', 'metal', { b: 1 });
    }
    c.box(0.44, 0.13, 0.04, 0, 0.17, 0.52, '#1d2740', { k: 'gloss', r: 0.03 });
    for (let i = 0; i < 4; i++) c.box(0.06, 0.06, 0.02, (i - 1.5) * 0.095, 0.17, 0.542, ['#ff5f6d', '#ffcf3f', '#5fe08a', '#39c5ff'][i], { k: 'shine', r: 0.015, b: 1, glow: 0.6, occ: false });
  },
  dino(c) {
    const R = cup(0.55, 0.56, 0.52, -0.08);
    c.hull(R, 0, 0, 0.0, '#55c86f', { k: 'scale', e: 3, seg: 28, steps: 9 });
    c.box(0.88, 0.17, 0.34, 0, 0.05, 0.58, '#63d47d', { k: 'scale', r: 0.08, b: 3 });
    for (const s of [-1, 1]) c.box(0.12, 0.62, 0.86, s * 0.52, -0.28, -0.06, '#55c86f', { k: 'scale', r: 0.055, b: 2 });
    c.box(1.08, 0.72, 0.14, 0, -0.3, -0.5, '#55c86f', { k: 'scale', r: 0.065, b: 2 });
    for (let i = 0; i < 6; i++) {
      const a = [0.62, 0.95, 1.35, 1.8, 2.25, 2.65][i],
        h = [0.13, 0.18, 0.21, 0.2, 0.17, 0.13][i],
        y = 0.06 + sin(a) * 0.36,
        z = cos(a) * 0.52;
      c.tube(
        [
          [0, y - 0.03, z],
          [0, y + sin(a) * h, z + cos(a) * h * 0.8 - 0.03],
        ],
        [0.12, 0.02],
        '#ffb52e',
        { k: 'horn', seg: 8, steps: 2, flat: [0.55, 1], up: [1, 0, 0.01] },
      );
    }
    for (const s of [-1, 1]) {
      bigEye(c, s * 0.29, 0.37, 0.36, 0.13);
      c.ball(0.03, 0.024, 0.02, s * 0.12, 0.13, 0.735, '#2c8a48', { b: 1, occ: false });
    }
    for (let i = 0; i < 7; i++)
      c.tube(
        [
          [(i - 3) * 0.12, -0.01, 0.7 - Math.abs(i - 3) * 0.012],
          [(i - 3) * 0.12, -0.085, 0.71 - Math.abs(i - 3) * 0.012],
        ],
        [0.04, 0.012],
        '#ffffff',
        { k: 'tooth', seg: 6, steps: 1, occ: false },
      );
  },
  astro(c) {
    const W = '#f7f9fd';
    c.hull(
      [
        { y: -0.84, w: 0.5, d: 0.47 },
        { y: -0.72, w: 0.6, d: 0.57 },
        { y: -0.2, w: 0.64, d: 0.61, z: -0.01 },
        { y: 0.14, w: 0.6, d: 0.57, z: -0.01 },
        { y: 0.34, w: 0.42, d: 0.4, z: -0.01 },
        { y: 0.4, w: 0.02, d: 0.02 },
      ],
      0,
      0,
      0,
      W,
      {
        k: 'gloss',
        e: 3,
        seg: 30,
        steps: 14,
        rough: 0.35,
        thick: 0.05,
        open: (t) => {
          const y = -0.84 + t * 1.24,
            k = 1 - Math.pow(Math.abs((y + 0.37) / 0.44), 3);
          return k > 0 ? 0.92 * Math.pow(k, 0.33) : 0;
        },
      },
    );
    const rim = loop(
      [
        [-0.43, -0.74],
        [0, -0.82],
        [0.43, -0.74],
        [0.51, -0.36],
        [0.43, 0.0],
        [0, 0.07],
        [-0.43, 0.0],
        [-0.51, -0.36],
      ],
      30,
    ).map(([x, y]) => [x, y, 0.55 - x * x * 0.55]);
    c.tube([...rim, rim[0]], 0.035, '#ffc834', { k: 'gold', seg: 7, steps: 40, occ: false });
    for (const s of [-1, 1])
      c.spin(
        [
          [0.15, 0],
          [0.15, 0.05],
          [0.1, 0.08],
          [0.001, 0.09],
        ],
        s * 0.61,
        -0.24,
        0,
        '#ff7a2e',
        { k: 'gloss', seg: 18, rot: [0, 0, -s * 1.5708] },
      );
    c.tube(
      [
        [0.63, -0.18, -0.02],
        [0.72, 0.12, -0.04],
        [0.74, 0.36, -0.05],
      ],
      [0.018, 0.014, 0.012],
      '#c3ccda',
      { k: 'metal', seg: 6, steps: 5, occ: false },
    );
    bead(c, 0.742, 0.4, -0.05, 0.045, '#ff4338', 'gloss', { glow: 0.5 });
    starPad(c, 0, 0.27, 0.47, 0.085, '#2f8cff', { rot: [-0.75, 0, 0], deep: 0.03 });
    c.box(0.6, 0.12, 0.05, 0, 0.17, 0.5, '#2f8cff', { k: 'gloss', r: 0.02, rot: [-0.5, 0, 0], occ: false });
  },
  toilet(c) {
    const W = '#ffffff',
      o = { k: 'gloss', rough: 0.16 };
    c.spin(
      [
        [0.3, -0.03],
        [0.28, 0.04],
        [0.22, 0.12],
        [0.24, 0.2],
      ],
      0,
      0,
      0,
      W,
      { ...o, seg: 24 },
    );
    c.spin(
      [
        [0.2, 0.14],
        [0.36, 0.24],
        [0.45, 0.4],
        [0.46, 0.46],
        [0.36, 0.46],
        [0.33, 0.42],
        [0.3, 0.38],
        [0.001, 0.375],
      ],
      0,
      0,
      0.08,
      W,
      {
        ...o,
        seg: 28,
        warp: (v) => {
          if (v[2] > 0) v[2] *= 1.14;
        },
      },
    ).spin(
      [
        [0.3, 0.405],
        [0.001, 0.41],
      ],
      0,
      0,
      0.08,
      '#58bdff',
      {
        k: 'eye',
        seg: 24,
        warp: (v) => {
          if (v[2] > 0) v[2] *= 1.14;
        },
        occ: false,
      },
    );
    c.ring(0.4, 0.05, 0, 0.475, 0.08, '#fdf3dc', {
      ...o,
      seg: 28,
      tall: 0.55,
      warp: (v) => {
        if (v[2] > 0) v[2] *= 1.14;
      },
    })
      .box(0.86, 0.6, 0.27, 0, 0.72, -0.47, W, { ...o, r: 0.07, b: 3 })
      .box(0.92, 0.09, 0.33, 0, 1.05, -0.47, W, { ...o, r: 0.04 })
      .tube(
        [
          [0.28, 0.9, -0.33],
          [0.3, 0.9, -0.29],
          [0.4, 0.88, -0.285],
        ],
        0.022,
        '#c3ccda',
        { k: 'metal', seg: 7, steps: 4, occ: false },
      );
    c.ball(0.05, 0.045, 0.07, -0.08, 0.435, 0.18, '#ffcf3f', { k: 'gloss', b: 2, occ: false })
      .ball(0.035, 0.035, 0.035, -0.08, 0.485, 0.22, '#ffcf3f', { k: 'gloss', b: 2, occ: false })
      .ball(0.02, 0.01, 0.02, -0.08, 0.48, 0.262, '#ff8a2e', { b: 1, occ: false }); // a rubber duck, of course
  },
  star(c) {
    const R = cup(0.525, 0.512, 0.37);
    c.hull(R, 0, 0, 0, '#2f3f78', { k: 'knit', e: BOXY, seg: 26, steps: 8 });
    c.hull(
      [
        { y: -0.08, w: 0.545, d: 0.53 },
        { y: 0.08, w: 0.545, d: 0.53 },
      ],
      0,
      0,
      0,
      '#ffcf3f',
      { k: 'knit', e: BOXY, thick: 0.04, seg: 28, steps: 2 },
    );
    c.pad(star(5, 0.5, 0.27), 0.2, 0, 0.66, 0.06, '#ffcf3f', { k: 'gold', bev: 0.07, bs: 2, puff: 0.05, rings: [0.35, 0.7], glow: 0.16 }).pad(star(5, 0.27, 0.15), 0.05, 0, 0.66, 0.2, '#fff2b0', {
      k: 'gold',
      bev: 0.02,
      bs: 1,
      puff: 0.02,
      glow: 0.2,
      occ: false,
    });
    for (const s of [-1, 1]) c.ball(0.03, 0.045, 0.015, s * 0.085, 0.68, 0.238, '#5a3a12', { k: 'ink', b: 1, occ: false, ao: 0 });
    c.tube(
      [
        [-0.06, 0.6, 0.236],
        [0, 0.575, 0.24],
        [0.06, 0.6, 0.236],
      ],
      0.011,
      '#5a3a12',
      { k: 'ink', seg: 5, steps: 5, occ: false, ao: 0 },
    );
  },
};
export function makeHat(id) {
  return HAT[id] ? solid('hat-' + id, (c) => HAT[id](c), { ground: false }) : new T.Group();
}

// ---------- pill eyes, for the hero, the pets and Dot ----------
// dark, glassy, with a lit crescent at the bottom and two highlights
function pillEye(c, w, h, iris = '#7a4a2a', o = {}) {
  c.pad(oval(w * 0.5, h * 0.5, o.n || 12, 2.7), w * 0.34, 0, 0, 0, o.col || '#141726', { k: 'ink', bev: w * 0.15, bs: 2, puff: w * 0.06, occ: false, ao: 0.25, grad: 0 });
  c.pad(oval(w * 0.36, h * 0.26, 12, 2.3), w * 0.05, 0, -h * 0.17, w * 0.215, iris, {
    k: 'ink',
    bev: w * 0.02,
    bs: 1,
    occ: false,
    ao: 0,
    grad: 0,
    tint: (p, k) => {
      const f = 0.12 + 1.25 * clamp(0.5 - p[1] / (h * 0.5), 0, 1);
      k[0] *= f;
      k[1] *= f;
      k[2] *= f;
    },
  });
  c.ball(w * 0.19, h * 0.16, w * 0.07, w * 0.16, h * 0.2, w * 0.21, '#ffffff', { k: 'shine', b: 2, occ: false, ao: 0, grad: 0 }).ball(
    w * 0.09,
    w * 0.09,
    w * 0.05,
    -w * 0.2,
    -h * 0.2,
    w * 0.235,
    '#ffffff',
    { k: 'shine', glow: 0.5, b: 1, occ: false, ao: 0, grad: 0 },
  );
}
export function blink(eyes, t, off) {
  const b = (t + off) % 3.4,
    c = (t + off) % 10.2,
    s = b < 0.12 || (c > 0.22 && c < 0.34) ? 0.1 : 1;
  for (const e of eyes) e.scale.y = s;
}

// ---------- the hero ----------
const mul = (c, k) => new T.Color(c).multiplyScalar(k),
  mix = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k);
const blush =
  (x, y, r, pink, k = 0.75) =>
  (p, c) => {
    if (p[2] < 0) return;
    const d = (1 - sstep(0, r, Math.hypot(Math.abs(p[0]) - x, (p[1] - y) * 1.2))) * k;
    for (let i = 0; i < 3; i++) c[i] = lerp(c[i], pink[i], d);
  }; // rosy cheeks, painted into the head itself
export function makeHero(look = {}) {
  const gold = look.gold,
    L = {
      hat: look.hat || 'cap',
      long: !!look.long,
      sam: !!look.sam, // Dec 29: Vin asked for a hero who looks like Sam (short straight bangs, tarantula shirt, gray pants, red shoes, a big grin)
      gold: !!gold,
      skin: gold ? '#ffd65a' : (look.skin ?? SKINS[0]),
      hair: gold ? '#f0a820' : (look.hair ?? HAIRS[0]),
      shirt: gold ? '#ffb81f' : (look.shirt ?? SHIRTS[0]),
      dark: gold ? '#d89410' : look.sam ? '#a3a8b4' : '#34457d',
      shoe: gold ? '#d89410' : look.sam ? '#e2352e' : '',
    },
    root = new T.Group(),
    rig = {},
    B = (n, p, x, y, z) => (rig[n] = group(p, x, y, z));
  const body = B('body', root, 0, 0, 0),
    chest = B('chest', body, 0, 0.72, 0),
    head = B('head', body, 0, 0.98, 0);
  B('pack', chest, 0, 0.02, -0.21);
  B('hat', head, 0, L.hat === 'toilet' ? 0.9 : 0.86, 0);
  B('tuft', head, 0, 0.86, 0.1);
  for (const [t, s] of [
    ['L', -1],
    ['R', 1],
  ]) {
    B('a' + t, body, s * 0.41, 0.94, 0);
    B('f' + t, rig['a' + t], 0, -0.2, 0);
    B('l' + t, body, s * 0.16, 0.42, 0);
    B('s' + t, rig['l' + t], 0, -0.2, 0);
    B('e' + t, head, s * 0.21, 0.42, 0.452);
    B('b' + t, head, s * 0.21, 0.6, 0.46);
  }
  for (const m of ['smile', 'open', 'grin']) B(m, head, 0, 0, 0.452);
  sculpt(root, rig, 'hero' + JSON.stringify(L), (c) => heroClay(c, L), {
    form: 'hero' + L.hat + L.long + L.sam,
    pose: (r) => {
      r.aL.rotation.z = -0.9;
      r.aR.rotation.z = 0.9;
    },
    reach: 1.9,
  });
  const hold = group(body, 0, 1.0, 0.6),
    mouth = { smile: rig.smile, open: rig.open, grin: rig.grin };
  show(rig.open, false);
  show(rig.grin, L.sam);
  show(rig.smile, !L.sam);
  root.userData = { sam: L.sam, rig, body, head, chest, aL: rig.aL, aR: rig.aR, lL: rig.lL, lR: rig.lR, eyes: [rig.eL, rig.eR], hat: rig.hat, hold, mouth, brow: [rig.bL, rig.bR] };
  root.clone = () => frozen(root);
  return root; // the rainbow ghosts are still copies of him
}
function heroClay(c, L) {
  if (L.gold) c.only = 'gold';
  const lip = '#8f3a30',
    sk = { k: 'skin' },
    cl = { k: 'cloth' },
    pink = mul(L.skin, 1).lerp(new T.Color('#ff5a4a'), 0.5).toArray();
  // trunk: trousers, belt, shirt
  c.on('chest')
    .box(0.62, 0.52, 0.42, 0, 0.03, 0, L.shirt, { ...cl, r: 0.13, b: 2, n: 2, puff: [0.015, 0, 0.03], taper: [0.93, 0.96] })
    .hull(
      [
        { y: -0.235, w: 0.325, d: 0.225 },
        { y: -0.17, w: 0.33, d: 0.232 },
      ],
      0,
      0,
      0,
      mul(L.shirt, 0.82),
      { ...cl, e: 4, thick: 0.02, seg: 24, steps: 2 },
    );
  c.box(0.6, 0.2, 0.41, 0, -0.27, 0, L.dark, { k: L.sam ? 'cloth' : 'denim', r: 0.09, b: 2 })
    .hull(
      [
        { y: -0.29, w: 0.318, d: 0.222 },
        { y: -0.205, w: 0.318, d: 0.222 },
      ],
      0,
      0,
      0,
      '#7a4a28',
      { k: 'leather', e: 4, thick: 0.03, seg: 24, steps: 2 },
    )
    .box(0.17, 0.14, 0.05, 0, -0.247, 0.232, '#ffd23f', { k: 'gold', r: 0.03 })
    .box(0.09, 0.065, 0.055, 0, -0.247, 0.234, '#7a4a28', { k: 'leather', r: 0.015, b: 1, occ: false });
  c.ring(0.17, 0.035, 0, 0.29, 0.0, mul(L.shirt, 0.82), { k: 'knit', seg: 20, sides: 6 });
  if (L.sam) tarantula(c, 0, 0.045, 0.247, L.gold);
  else c.pad(oval(0.125, 0.115, 16, 3.4), 0.025, 0, 0.07, 0.232, '#fffaf0', {
    ...cl,
    bev: 0.01,
    bs: 1,
    occ: false,
    rot: [-0.04, 0, 0],
  });
  if (!L.sam) starPad(c, 0, 0.068, 0.25, 0.083, '#ffc628', { k: 'cloth', deep: 0.025, rot: [-0.04, 0, 0] });
  // backpack: straps you can see from the front, bedroll on top, treasure poking out
  for (const s of [-1, 1])
    c.tube(
      [
        [s * 0.19, 0.27, -0.16],
        [s * 0.215, 0.315, 0.0],
        [s * 0.215, 0.24, 0.185],
        [s * 0.225, 0.03, 0.245],
        [s * 0.26, -0.13, 0.17],
        [s * 0.28, -0.15, -0.1],
      ],
      0.036,
      '#8a5226',
      { k: 'leather', seg: 6, steps: 16, flat: [1.2, 0.5], occ: false },
    ).box(0.09, 0.055, 0.03, s * 0.222, 0.09, 0.248, '#e0e6f0', { k: 'metal', r: 0.012, b: 1, occ: false });
  c.on('pack')
    .box(0.52, 0.5, 0.27, 0, 0, -0.12, '#b3713a', { k: 'leather', r: 0.1, b: 2, n: 2, puff: 0.012 })
    .box(0.5, 0.2, 0.3, 0, 0.16, -0.125, '#9a5c2b', { k: 'leather', r: 0.085, b: 1 })
    .box(0.32, 0.2, 0.09, 0, -0.1, -0.265, '#9a5c2b', { k: 'leather', r: 0.04, b: 1 })
    .box(0.33, 0.05, 0.1, 0, -0.03, -0.266, '#7d4820', { k: 'leather', r: 0.02, b: 1 });
  c.tube(
    [
      [-0.27, 0.3, -0.13],
      [0.27, 0.3, -0.13],
    ],
    0.082,
    '#3fa7d6',
    { k: 'knit', seg: 12, steps: 2, cap: 1 },
  );
  for (const s of [-1, 1])
    c.ring(0.086, 0.016, s * 0.13, 0.3, -0.13, '#7d4820', { k: 'leather', rot: [0, 0, 1.5708], seg: 14, sides: 5, occ: false })
      .tube(
        [
          [s * 0.13, 0.22, -0.27],
          [s * 0.13, 0.06, -0.29],
        ],
        0.02,
        '#6b3c18',
        { k: 'leather', seg: 5, steps: 1, flat: [1.3, 0.6], occ: false },
      )
      .box(0.055, 0.045, 0.02, s * 0.13, 0.055, -0.302, '#ffd23f', { k: 'gold', r: 0.01, b: 1, occ: false });
  c.box(0.15, 0.15, 0.15, 0.17, 0.42, -0.12, '#ffb52e', { k: 'gloss', r: 0.035, b: 1, rot: [0.2, 0.5, 0.2] }).box(0.13, 0.13, 0.13, -0.02, 0.43, -0.13, '#39c5ff', {
    k: 'gloss',
    r: 0.03,
    b: 1,
    rot: [-0.2, 0.3, -0.25],
  });
  // head
  c.on('head')
    .box(0.96, 0.84, 0.88, 0, 0.42, 0, L.skin, { ...sk, r: 0.2, b: 3, n: 5, puff: [0.012, 0, 0.012], grad: 0.06, tint: blush(0.315, -0.155, 0.17, pink) })
    .tube(
      [
        [0, -0.08, 0],
        [0, 0.06, 0],
      ],
      0.16,
      mul(L.skin, 0.92),
      { ...sk, seg: 12, steps: 1, cap: 0 },
    );
  c.ball(0.068, 0.052, 0.05, 0, 0.315, 0.452, mix(L.skin, '#ff7a5c', 0.22), { ...sk, b: 2, rough: 0.42 });
  for (const s of [-1, 1]) {
    c.pad(
      loop(
        [
          [-0.02, -0.11],
          [0.08, -0.1],
          [0.12, 0.02],
          [0.06, 0.12],
          [-0.03, 0.1],
        ],
        14,
      ),
      0.11,
      s * 0.48,
      0.37,
      -0.01,
      L.skin,
      { ...sk, bev: 0.05, bs: 2, flip: s < 0, rot: [0, -s * 0.35, 0] },
    ).ball(0.028, 0.055, 0.02, s * 0.545, 0.375, 0.045, mix(L.skin, '#e8604a', 0.35), { ...sk, b: 1, occ: false, rot: [0, s * 0.6, 0] });
  }
  if (L.hat !== 'astro' && L.hat !== 'dino') hairClay(c, L);
  // face
  for (const t of ['L', 'R']) {
    c.on('e' + t);
    pillEye(c, 0.17, 0.245, L.sam ? '#4f2f1c' : '#8a5a34', { n: 18 });
  }
  for (const [t, s] of [
    ['L', -1],
    ['R', 1],
  ])
    c.on('b' + t).tube(
      [
        [-s * 0.105, -0.012, 0],
        [-s * 0.02, 0.018, 0.014],
        [s * 0.11, -0.004, -0.012],
      ],
      [0.026, 0.034, 0.02],
      mul(L.hair, 0.82),
      { k: 'hair', seg: 7, steps: 5, flat: [1, 0.75], occ: false, ao: 0.3 },
    );
  const f = { occ: false, ao: 0, grad: 0 };
  c.on('smile').tube(
    [
      [-0.115, 0.178, 0],
      [-0.06, 0.137, 0.004],
      [0, 0.124, 0.006],
      [0.06, 0.137, 0.004],
      [0.115, 0.178, 0],
    ],
    [0.016, 0.021, 0.022, 0.021, 0.016],
    lip,
    { k: 'gum', seg: 7, steps: 10, ...f },
  );
  c.on('open')
    .pad(oval(0.09, 0.095, 14, 2.3), 0.04, 0, 0.142, 0, lip, { k: 'gum', bev: 0.018, ...f })
    .pad(oval(0.072, 0.077, 14, 2.3), 0.012, 0, 0.142, 0.018, '#4a1220', { k: 'gum', bev: 0.004, bs: 1, ...f })
    .pad(oval(0.05, 0.03, 12), 0.016, 0, 0.096, 0.022, '#ff7f8f', { k: 'tongue', bev: 0.007, bs: 1, ...f })
    .box(0.085, 0.026, 0.016, 0, 0.2, 0.024, '#ffffff', { k: 'tooth', r: 0.007, b: 1, ...f });
  const D = loop(
    [
      [-0.17, 0.225],
      [0, 0.205],
      [0.17, 0.225],
      [0.15, 0.12],
      [0.07, 0.055],
      [-0.07, 0.055],
      [-0.15, 0.12],
    ].reverse(),
    18,
  );
  c.on('grin')
    .pad(D, 0.045, 0, 0, 0, lip, { k: 'gum', bev: 0.02, ...f })
    .pad(
      D.map(([x, y]) => [x * 0.9, 0.145 + (y - 0.145) * 0.86]),
      0.012,
      0,
      0,
      0.019,
      '#4a1220',
      { k: 'gum', bev: 0.004, bs: 1, ...f },
    )
    .pad(oval(0.085, 0.034, 14), 0.018, 0, 0.09, 0.024, '#ff7f8f', { k: 'tongue', bev: 0.008, bs: 1, ...f });
  for (let i = 0; i < 5; i++) c.box(0.054, 0.045, 0.018, (i - 2) * 0.054, 0.192 + Math.abs(i - 2) * 0.005, 0.026, '#ffffff', { k: 'tooth', r: 0.011, b: 1, ...f });
  // arms and legs
  for (const [t, s] of [
    ['L', -1],
    ['R', 1],
  ]) {
    c.on('a' + t)
      .box(0.25, 0.27, 0.27, 0, -0.07, 0, L.shirt, { ...cl, r: 0.11, b: 2 })
      .hull(
        [
          { y: -0.215, w: 0.128, d: 0.138 },
          { y: -0.165, w: 0.13, d: 0.14 },
        ],
        0,
        0,
        0,
        mul(L.shirt, 0.82),
        { ...cl, e: 3, thick: 0.025, seg: 16, steps: 2 },
      )
      .box(0.185, 0.18, 0.19, 0, -0.18, 0, L.skin, { ...sk, r: 0.08, b: 1 });
    c.on('f' + t)
      .box(0.185, 0.2, 0.19, 0, -0.04, 0, L.skin, { ...sk, r: 0.075, b: 1 })
      .box(0.225, 0.2, 0.235, 0, -0.2, 0.01, L.skin, { ...sk, r: 0.09, b: 2 })
      .tube(
        [
          [-s * 0.07, -0.15, 0.07],
          [-s * 0.1, -0.19, 0.13],
        ],
        [0.05, 0.043],
        L.skin,
        { ...sk, seg: 8, steps: 1 },
      );
    c.on('l' + t).box(0.27, 0.32, 0.3, 0, -0.1, 0, L.dark, { k: 'denim', r: 0.1, b: 1 });
    c.on('s' + t)
      .hull(
        [
          { y: -0.085, w: 0.143, d: 0.155 },
          { y: 0.0, w: 0.146, d: 0.158 },
        ],
        0,
        0,
        0,
        mix(L.dark, '#ffffff', 0.28),
        { k: 'denim', e: 3.4, thick: 0.03, seg: 18, steps: 2 },
      )
      .box(0.29, 0.17, 0.4, 0, -0.11, 0.055, L.shoe || '#ffffff', { k: 'smooth', r: 0.08, b: 2, rough: 0.4 })
      .box(0.305, 0.062, 0.425, 0, -0.187, 0.057, L.gold ? L.dark : L.sam ? '#24252e' : mix(L.shirt, '#ffffff', 0.05), { k: 'rubber', r: 0.026, b: 1 })
      .box(0.25, 0.1, 0.12, 0, -0.142, 0.222, L.gold ? L.dark : L.shoe || '#eef1f7', { k: 'rubber', r: 0.045, b: 1, occ: false });
    for (const z of [0.07, 0.12, 0.17]) c.box(0.15, 0.022, 0.026, 0, -0.022 - (z - 0.07) * 0.42, z, L.gold ? L.dark : L.sam ? '#24252e' : mix(L.shirt, '#ffffff', 0.05), { r: 0.01, b: 1, occ: false });
    c.tube(
      [
        [s * 0.146, -0.13, -0.04],
        [s * 0.15, -0.08, 0.05],
        [s * 0.146, -0.14, 0.1],
      ],
      0.012,
      L.gold ? L.dark : L.sam ? '#24252e' : L.shirt,
      { seg: 4, steps: 5, occ: false },
    );
  }
  c.on('hat');
  if (HAT[L.hat]) HAT[L.hat](c);
  c.only = null;
}
// the spider on Sam's shirt: a round orange one with red knees
function tarantula(c, x, y, z, gold) {
  const o = { k: 'cloth', occ: false, ao: 0 },
    A = gold ? '#fff0b0' : '#ff9a2e',
    K = gold ? '#ffe07a' : '#e8402f';
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const a = 0.95 - i * 0.62, // front legs up, back legs down
        kx = x + s * 0.082,
        ky = y + 0.03 + Math.sin(a) * 0.075 + 0.022,
        ex = x + s * (0.135 - Math.abs(i - 1.5) * 0.012),
        ey = y + 0.018 + Math.sin(a) * 0.15 - 0.012;
      c.tube([[x + s * 0.02, y + 0.03, z], [kx, ky, z + 0.008], [ex, ey, z - 0.004]], [0.013, 0.015, 0.009], i % 2 ? A : K, { ...o, seg: 6, steps: 6 });
    }
  c.ball(0.052, 0.06, 0.026, x, y - 0.03, z, A, { ...o, b: 2 }).ball(0.036, 0.036, 0.026, x, y + 0.052, z + 0.003, K, { ...o, b: 2 });
  for (const s of [-1, 1]) c.ball(0.009, 0.009, 0.007, x + s * 0.014, y + 0.066, z + 0.028, '#fffaf0', { ...o, b: 1 });
}
function hairClay(c, L) {
  // big soft clumps, like toy hair. Under a hat it keeps low
  const h = { k: 'hair', grad: 0.2 },
    H = L.hair,
    bare = L.hat === 'none' || L.hat === 'party' || L.hat === 'toilet',
    lock = (pts, r, o = {}) => c.tube(pts, r, H, { ...h, seg: 8, steps: 5, flat: [1, 0.7], ...o });
  if (bare) c.box(1.0, 0.3, 0.93, 0, 0.8, -0.015, H, { ...h, r: L.sam ? 0.15 : 0.14, b: L.sam ? 3 : 2, n: L.sam ? 5 : 3, puff: [0, L.sam ? 0.11 : 0.05, 0] });
  else c.box(0.985, 0.2, 0.91, 0, 0.74, -0.015, H, { ...h, r: 0.095, b: 1 });
  c.box(0.98, 0.5, 0.24, 0, 0.6, -0.36, H, { ...h, r: 0.11, b: 2 });
  for (const s of [-1, 1]) {
    lock(
      [
        [s * 0.47, 0.76, 0.13],
        [s * 0.49, 0.62, 0.13],
        [s * 0.482, L.sam ? 0.55 : 0.47, 0.11],
      ],
      [0.1, 0.095, 0.035],
      { flat: [0.5, 1.1], up: [0, 0, 1] },
    );
    lock(
      [
        [s * 0.47, 0.76, -0.16],
        [s * 0.495, 0.56, -0.19],
        [s * 0.48, L.sam ? 0.47 : 0.36, -0.22],
      ],
      [0.15, 0.15, 0.05],
      { flat: [0.45, 1.15], up: [0, 0, 1] },
    );
  }
  if (!L.long)
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.25;
      lock(
        [
          [x, 0.55, -0.42],
          [x * 1.04, L.sam ? 0.42 : 0.34, -0.48],
          [x * 1.06 + (i % 2 ? 0.04 : -0.04), L.sam ? 0.3 : 0.2, -0.45],
        ],
        [0.16, 0.14, 0.045],
      );
    }
  if (L.sam) {
    // straight and short: a smooth top, and bangs cut a little unevenly across the forehead
    const top = bare ? 0.88 : 0.77;
    [0.655, 0.615, 0.64, 0.6, 0.635, 0.61, 0.65, 0.675].forEach((y, i) => {
      const x = (i - 3.5) * 0.121;
      lock([[x * 0.94, top, 0.36], [x, 0.76, 0.462], [x * 1.01 - 0.012, y + 0.02, 0.476]], [0.075, 0.08, 0.034], { flat: [1.05, 0.5] });
    });
    return;
  }
  // fringe, swept to one side
  for (const [x, dx, y, r] of [
    [-0.33, -0.09, 0.6, 0.125],
    [-0.11, -0.1, 0.63, 0.135],
    [0.12, -0.05, 0.64, 0.135],
    [0.33, 0.04, 0.59, 0.12],
  ])
    lock(
      [
        [x + 0.05, bare ? 0.82 : 0.75, 0.37],
        [x + 0.03, 0.72, 0.462],
        [x + dx, y, 0.468],
      ],
      [r, r * 0.98, 0.035],
      { flat: [1.05, 0.5] },
    );
  if (L.long) {
    c.box(1.0, 0.74, 0.24, 0, 0.3, -0.4, H, { ...h, r: 0.11, b: 2, n: 3 });
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.27;
      lock(
        [
          [x, 0.1, -0.42],
          [x * 1.05, -0.08, -0.47],
          [x * 1.1, -0.18, -0.4],
        ],
        [0.16, 0.13, 0.03],
      );
    }
    for (const s of [-1, 1])
      (lock(
        [
          [s * 0.47, 0.62, 0.12],
          [s * 0.52, 0.34, 0.1],
          [s * 0.5, 0.08, 0.12],
          [s * 0.46, -0.06, 0.18],
        ],
        [0.09, 0.1, 0.09, 0.02],
      ),
        lock(
          [
            [s * 0.48, 0.5, -0.16],
            [s * 0.53, 0.22, -0.16],
            [s * 0.5, -0.08, -0.12],
          ],
          [0.13, 0.13, 0.03],
        ));
  }
  if (L.hat !== 'none') return;
  c.on('tuft');
  for (const [p, r] of [
    [
      [
        [-0.02, 0.02, -0.06],
        [0.05, 0.17, -0.06],
        [0.22, 0.24, -0.02],
      ],
      0.14,
    ],
    [
      [
        [-0.16, 0.02, -0.08],
        [-0.16, 0.14, -0.1],
        [-0.02, 0.24, -0.1],
      ],
      0.12,
    ],
    [
      [
        [0.14, 0.0, -0.16],
        [0.24, 0.12, -0.2],
        [0.38, 0.13, -0.18],
      ],
      0.12,
    ],
    [
      [
        [-0.04, 0.0, -0.3],
        [-0.1, 0.12, -0.38],
        [-0.02, 0.2, -0.46],
      ],
      0.12,
    ],
  ])
    lock(p, [r, r * 0.8, 0.02]);
  c.on('head');
}
// one place for how a two-legged thing moves
export function animHero(h, s, t, dt) {
  const u = h.userData,
    r = u.rig,
    run = s.speed,
    ph = s.phase,
    k = Math.min(1, run),
    q18 = Math.min(1, dt * 18),
    S = Math.sin(ph),
    S2 = Math.sin(ph * 2),
    L = (o, v, w = q18) => {
      o.rotation.x += (v - o.rotation.x) * w;
    },
    z = (o, v) => {
      o.rotation.z += (v - o.rotation.z) * Math.min(1, dt * 20);
    };
  const still = k < 0.1 && !s.air && !s.carry && !s.cheer && !(s.throwT > 0) && !(s.spin > 0),
    win = s.cheer && !s.air ? 1 : 0,
    pump = Math.sin(t * 11);
  // arms
  if (s.spin > 0) {
    u.aL.rotation.z = -1.5;
    u.aR.rotation.z = 1.5;
    L(r.fL, 0, 1);
    L(r.fR, 0, 1);
  } else {
    z(u.aL, win ? -0.85 : s.air ? -0.7 : s.carry ? -0.42 : -0.14 - k * 0.12);
    z(u.aR, win ? 0.85 : s.air ? 0.7 : s.carry ? 0.42 : 0.14 + k * 0.12);
  }
  if (s.throwT > 0) {
    const q = 1 - s.throwT / 0.32;
    u.aR.rotation.x = -2.9 + q * 3.6;
    r.fR.rotation.x = -0.9 * (1 - q);
    L(u.aL, 0.7);
    L(r.fL, -0.8);
  } else if (s.carry) {
    L(u.aL, -2.9 + S2 * 0.05 * k);
    L(u.aR, -2.9 + S2 * 0.05 * k);
    L(r.fL, -0.1);
    L(r.fR, -0.1);
  } else if (s.air) {
    L(u.aL, -2.3);
    L(u.aR, -2.3);
    L(r.fL, -0.35);
    L(r.fR, -0.35);
  } else if (win) {
    L(u.aL, -2.75 + pump * 0.25);
    L(u.aR, -2.75 - pump * 0.25);
    L(r.fL, -0.5 - pump * 0.4);
    L(r.fR, -0.5 + pump * 0.4);
  } else {
    const fid = still ? Math.max(0, Math.sin(t * 0.45 + 1) - 0.9) * 10 : 0;
    L(u.aL, S * 1.15 * k - k * 0.15 + fid * -0.3);
    L(u.aR, -S * 1.15 * k - k * 0.15 + (still ? Math.sin(t * 1.2) * 0.03 : 0));
    L(r.fL, -0.14 - k * 1.05 - Math.max(0, S) * 0.25 * k - fid * 1.1);
    L(r.fR, -0.14 - k * 1.05 - Math.max(0, -S) * 0.25 * k);
  }
  // legs: a real push off the ground
  if (s.air) {
    L(u.lL, -0.75);
    L(u.lR, 0.45);
    L(r.sL, 0.5);
    L(r.sR, 0.35);
  } else {
    L(u.lL, -S * 1.05 * k);
    L(u.lR, S * 1.05 * k);
    L(r.sL, Math.max(0, -Math.cos(ph)) * 0.8 * k);
    L(r.sR, Math.max(0, Math.cos(ph)) * 0.8 * k);
  }
  // trunk
  const kn = s.knock || 0,
    hop = win ? Math.abs(Math.sin(t * 7)) * 0.13 : 0,
    breath = Math.sin(t * 2.4),
    wy = spring(u, 'sq', s.squash || 0, dt, 420, 20);
  u.body.position.y = s.air ? 0 : Math.abs(S) * 0.1 * k + hop + (still ? breath * 0.006 : 0);
  u.body.rotation.x = k * 0.15 - kn * 0.5 + (s.air ? 0.06 : 0);
  u.body.rotation.z = -S * 0.035 * k;
  u.chest.rotation.y = S * 0.22 * k;
  u.chest.scale.set(1 + breath * 0.008, 1 + breath * 0.012, 1 + breath * 0.02);
  {
    const e = Math.max(-0.3, Math.min(0.4, wy)),
      hp = hop * 0.5;
    u.body.scale.set(1 + e * 0.5 - hp * 0.3, 1 - e + hp * 0.4, 1 + e * 0.5 - hp * 0.3);
  }
  // face
  const m = s.cheer || s.wild ? 'grin' : s.throwT > 0 || s.air || kn > 0.1 || s.sad || s.scare ? 'open' : u.sam ? 'grin' : 'smile';
  for (const q in u.mouth) show(u.mouth[q], q === m);
  u.brow.forEach((b, i) => {
    b.position.y = near(b.position.y, 0.6 + (m === 'open' ? 0.05 : m === 'grin' ? (u.sam ? 0.02 : 0.06) : 0) + (still && i ? Math.max(0, Math.sin(t * 0.7) - 0.8) * 0.16 : 0), dt, 22);
    b.rotation.z = near(b.rotation.z, (i ? 1 : -1) * (s.sad ? -0.35 : s.spin > 0 || s.wild ? 0.3 : s.scare ? -0.3 : -0.08), dt, 22);
  });
  // he looks at the hungry monster, or glances about when nothing is going on
  let yaw = 0,
    pit = 0;
  const T0 = U.uTarget?.value;
  if (still && T0 && T0.y > -900) {
    yaw = Math.atan2(T0.x - h.position.x, T0.z - h.position.z) - h.rotation.y;
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    yaw = Math.abs(yaw) > 2.2 ? 0 : clamp(yaw, -0.8, 0.8);
    pit = -0.08;
  } else if (still) yaw = clamp(Math.sin(t * 0.5) * Math.sin(t * 0.83 + 1) * 1.6, -0.45, 0.45);
  if (s.look) {
    yaw = s.look.x;
    pit = -(s.look.y || 0);
  }
  u.head.rotation.y = near(u.head.rotation.y, yaw - S * 0.1 * k, dt, 8);
  u.head.rotation.x = near(u.head.rotation.x, pit - k * 0.1 + breath * 0.02 + (s.sad ? 0.22 : s.air ? -0.12 : win ? -0.15 + pump * 0.06 : 0), dt, 14);
  u.head.rotation.z = S * 0.04 * k + (win ? Math.sin(t * 5.5) * 0.1 : still ? Math.sin(t * 0.63) * 0.03 : 0);
  const ex = clamp((yaw - u.head.rotation.y) * 0.05 + yaw * 0.012, -0.03, 0.03);
  u.eyes.forEach((e, i) => {
    e.position.x = (i ? 0.21 : -0.21) + ex;
  });
  blink(u.eyes, t, 0);
  if (win) for (const e of u.eyes) e.scale.y *= 0.82;
  // hair, hat and backpack lag behind
  const wh = u.body.position.y + (h.position.y || 0),
    vy = clamp((wh - (u.wy ?? wh)) / Math.max(dt, 0.001), -9, 9);
  u.wy = wh;
  const flop = spring(u, 'flop', clamp(-vy * 0.05, -0.5, 0.5), dt, 190, 10);
  r.pack.rotation.x = flop * 0.5 - k * 0.06;
  r.pack.position.y = 0.02 + flop * 0.05;
  r.pack.rotation.z = S * 0.06 * k;
  r.hat.position.y = (u.hatY ??= r.hat.position.y) + Math.max(0, flop) * 0.09;
  r.hat.rotation.x = flop * 0.14;
  r.tuft.rotation.x = flop * 0.7 - k * 0.25 + Math.sin(t * 2) * 0.03;
  r.tuft.rotation.z = Math.sin(t * 1.4) * 0.04;
}

// ---------- critters: friends you free, and pets that follow you ----------
export const PETS = {
  bunny: { n: 'Hopscotch', kind: 'Bunny', w: 0, rar: 0, perk: 'jump', c: '#f7f3ee', b: '#ffd6de', ear: 'long', tail: 'puff', nose: '#ff8fa8' },
  chick: { n: 'Nugget', kind: 'Chick', w: 0, rar: 0, perk: 'gems', c: '#ffd84a', b: '#fff0a0', ear: 'tuft', beak: '#ff8a2e', wings: 1, feet: '#ff8a2e' },
  pig: { n: 'Sir Oinks', kind: 'Pig', w: 0, rar: 0, perk: 'heart', c: '#ffa9bd', b: '#ffc9d6', ear: 'flop', snout: '#ff7f9e', tail: 'curl' },
  fox: { n: 'Ziggy', kind: 'Fox', w: 0, rar: 1, perk: 'speed', c: '#ff7d2e', b: '#fff2e2', ear: 'point', tail: 'bush', muzzle: '#fff2e2' },
  crab: { n: 'Pinchy', kind: 'Crab', w: 1, rar: 0, perk: 'magnet', c: '#ff5a48', b: '#ffb09a', ear: 'stalk', claws: 1, wide: 1 },
  turtle: { n: 'Shelldon', kind: 'Turtle', w: 1, rar: 0, perk: 'shield', c: '#7bd06a', b: '#e8e0a0', ear: 'none', shell: '#8a6a3a' },
  octo: { n: 'Inky', kind: 'Octopus', w: 1, rar: 1, perk: 'orbit', c: '#a66bff', b: '#d9bcff', ear: 'none', legs8: 1 },
  owl: { n: 'Professor Hoot', kind: 'Owl', w: 2, rar: 0, perk: 'hint', c: '#9a7148', b: '#ead2ac', ear: 'point', beak: '#ffb52e', wings: 1, bigeye: 1 },
  frog: { n: 'Burpee', kind: 'Frog', w: 2, rar: 0, perk: 'jump', c: '#5fd04e', b: '#d8f7a8', ear: 'none', topeye: 1, wide: 1 },
  hedge: { n: 'Spike', kind: 'Hedgehog', w: 2, rar: 1, perk: 'smash', c: '#e8c79a', b: '#fff0d8', ear: 'round', spikes: '#6b4a34', nose: '#2a1c14' },
  penguin: { n: 'Waddles', kind: 'Penguin', w: 3, rar: 0, perk: 'speed', c: '#26324f', b: '#ffffff', ear: 'none', beak: '#ff9a2e', wings: 1, feet: '#ff9a2e' },
  bear: { n: 'Blizzard', kind: 'Polar bear', w: 3, rar: 0, perk: 'heart', c: '#f3f8ff', b: '#ffffff', ear: 'round', muzzle: '#dfe8f5', nose: '#26324f', tail: 'puff' },
  yeti: { n: 'Tiny Yeti', kind: 'Yeti', w: 3, rar: 1, perk: 'smash', c: '#bfe6ff', b: '#eaf7ff', ear: 'horn', mane: '#dff3ff' },
  dragon: { n: 'Toast', kind: 'Baby dragon', w: 4, rar: 1, perk: 'smash', c: '#ff4f3c', b: '#ffd06a', ear: 'horn', wings: 2, tail: 'spade', spine: '#ffb52e' },
  lava: { n: 'Magmo', kind: 'Lava pup', w: 4, rar: 0, perk: 'shield', c: '#4a3a44', b: '#ff8a2e', ear: 'point', tail: 'flame', glow: 1 },
  phoenix: { n: 'Blaze', kind: 'Phoenix', w: 4, rar: 2, perk: 'heart', c: '#ff8a1f', b: '#ffe066', ear: 'tuft', beak: '#ffd23f', wings: 2, tail: 'flame', glow: 1 },
  alien: { n: 'Zorp', kind: 'Alien', w: 5, rar: 0, perk: 'magnet', c: '#6bf0b4', b: '#c8ffe6', ear: 'antenna', eye3: 1 },
  robo: { n: 'Beep Boop', kind: 'Robot', w: 5, rar: 1, perk: 'hint', c: '#b8c6dc', b: '#39c5ff', ear: 'antenna', bolt: 1 },
  unicorn: { n: 'Sparkle Tooth', kind: 'Unicorn', w: 5, rar: 2, perk: 'gems', c: '#ffffff', b: '#ffe3f6', ear: 'uni', tail: 'rainbow', mane: '#ff7ad1' },
  trex: { n: 'King Chompers', kind: 'Golden T-rex', w: 5, rar: 3, perk: 'orbit', c: '#ffc928', b: '#fff0a8', ear: 'none', jaw: 1, tail: 'thick', spine: '#ff8a2e' },
  cosmo: { n: 'Cosmo', kind: 'Space cat', w: 99, rar: 3, day: 1, perk: 'magnet', c: '#5a4bc0', b: '#ffd0f0', ear: 'point', tail: 'rainbow', nose: '#ff8fc0', muzzle: '#8f80ea', glow: 1 },
};
export const RARITY = [
  { n: 'Common', c: '#5bbf6a' },
  { n: 'Rare', c: '#3aa0ff' },
  { n: 'Epic', c: '#a45bff' },
  { n: 'Legendary', c: '#ffb01f' },
];
export const PERKS = {
  jump: 'Extra jump in the air',
  gems: 'Finds more gems',
  heart: 'One more heart',
  speed: 'Run faster',
  magnet: 'Pulls gems to you',
  shield: 'Bubble blocks a hit',
  orbit: 'Guard blocks circle you',
  hint: 'Hints glow sooner',
  smash: 'Bigger smash',
};
// Pets are soft toys: plush all over, big glassy eyes, and one thing each that makes you say "that one!"
const FUR = { crab: 'gloss', turtle: 'scale', octo: 'smooth', frog: 'smooth', dragon: 'scale', trex: 'scale', robo: 'metal', alien: 'smooth', lava: 'leather' };
export function makeCritter(id, happy, gold) {
  const q = PETS[id],
    p = gold ? { ...q, c: '#ffc21a', b: '#fff0a8', ...(q.shell ? { shell: '#e08a00' } : {}), ...(q.spikes ? { spikes: '#fff3c0' } : {}) } : q,
    root = new T.Group(),
    rig = {},
    B = (k, o, x, y, z) => (rig[k] = group(o, x, y, z)),
    W = p.wide ? 0.78 : 0.6;
  const body = B('body', root, 0, 0, 0),
    head = B('head', body, 0, 0.6, 0.12),
    feet = p.legs8 ? [] : [-1, 1].map((s, i) => B('f' + i, body, s * 0.17, 0.16, 0.02)),
    hands = [-1, 1].map((s, i) => B('h' + i, body, s * W * 0.47, 0.5, 0.16)),
    wings = p.wings ? [-1, 1].map((s, i) => B('w' + i, body, (s * W) / 2, p.wings > 1 ? 0.62 : 0.58, -0.04)) : [],
    tail = B('tail', body, 0, 0.42, -0.32),
    ears = [-1, 1].map((s, i) => B('a' + i, head, s * 0.2, 0.52, 0));
  const ey = p.jaw ? 0.44 : p.topeye ? 0.64 : p.ear === 'stalk' ? 0.8 : 0.33,
    ez = p.topeye ? 0.235 : p.ear === 'stalk' ? 0.21 : p.bigeye ? 0.345 : 0.305,
    ex = p.ear === 'stalk' || p.topeye ? 0.21 : p.bigeye ? 0.165 : 0.165,
    eyes = [-1, 1].map((s, i) => B('e' + i, head, s * ex, ey, ez));
  if (p.eye3) eyes.push(B('e2', head, 0, 0.47, 0.3));
  if (p.legs8) for (let i = 0; i < 8; i++) B('l' + i, body, Math.sin(((i + 0.5) / 8) * TAU) * 0.27, 0.2, Math.cos(((i + 0.5) / 8) * TAU) * 0.27);
  sculpt(
    root,
    rig,
    'pet' + id + (happy ? 1 : 0) + (gold ? 'g' : ''),
    (c) => {
      if (gold) c.only = 'gold';
      petClay(c, id, p, W, happy);
      c.only = null;
    },
    {
      fine: 1,
      lod: happy ? 1 : 0,
      form: 'pet' + id + (happy ? 1 : 0),
      reach: 1.8,
      pose: (r) => {
        r.h0.rotation.z = -0.8;
        r.h1.rotation.z = 0.8;
      },
    },
  );
  root.userData = { rig, body, head, feet, wings, tail, eyes, ears, id, gold, big: p.ear === 'long' || p.ear === 'flop' ? 1 : 0.35 };
  return root;
}
function petClay(c, id, p, W, happy) {
  const k = { k: FUR[id] || 'plush' },
    S = [-1, 1],
    dk = mul(p.c, 0.76),
    hw = p.wide ? 0.82 : 0.7,
    h2 = (s) => (s < 0 ? 0 : 1),
    glow = p.glow ? { glow: 0.1 } : {},
    bare = { k: k.k === 'plush' ? 'plush' : 'skin' };
  // body and tummy
  c.on('body')
    .box(W, 0.5, 0.58, 0, 0.36, 0, p.c, { ...k, ...glow, r: 0.2, b: 3, n: 1, puff: [0.03, 0, 0.03], grad: 0.24, taper: [0.86, 0.88] })
    .ball(W * 0.36, 0.2, 0.09, 0, 0.34, 0.262, p.b, { ...bare, b: 3, occ: false, grad: 0.08 })
    .ball(0.23, 0.13, 0.22, 0, 0.6, 0.06, p.c, { ...k, b: 2, occ: false });
  if (p.shell) {
    const g = [
      [0.5, -0.02],
      [0.54, 0.05],
      [0.5, 0.2],
      [0.38, 0.35],
      [0.2, 0.44],
      [0.001, 0.47],
    ];
    c.spin(g, 0, 0.34, -0.14, p.shell, { k: 'leather', seg: 22 })
      .ring(0.53, 0.05, 0, 0.36, -0.14, mul(p.shell, 1.25), { k: 'leather', seg: 26, sides: 6 })
      .pad(oval(0.13, 0.13, 6, 2), 0.05, 0, 0.8, -0.14, '#c39a5c', { k: 'leather', bev: 0.02, rot: [-1.5708, 0, 0], occ: false });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.5;
      c.pad(oval(0.115, 0.1, 6, 2), 0.05, Math.sin(a) * 0.36, 0.64, -0.14 + Math.cos(a) * 0.36, i % 2 ? '#c39a5c' : '#a98549', { k: 'leather', bev: 0.02, rot: [-0.85, a, 0], occ: false });
    }
  }
  if (p.spikes)
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4,
        y = 0.24 + (i / 30) * 0.44,
        r = 0.33 * Math.sqrt(Math.max(0.12, 1 - Math.pow((y - 0.4) / 0.36, 2))),
        x = Math.sin(a),
        z = Math.cos(a);
      if (z > 0.35) continue;
      c.tube(
        [
          [x * r * 0.7, y, z * r * 0.7 - 0.04],
          [x * (r + 0.13), y + 0.1, z * (r + 0.13) - 0.08],
        ],
        [0.062, 0.006],
        p.spikes,
        { k: 'hair', seg: 6, steps: 1, cap: 1, c2: mul(p.spikes, 1.5) },
      );
    }
  if (p.legs8)
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU,
        x = Math.sin(a),
        z = Math.cos(a);
      c.on('l' + i).tube(
        [
          [0, 0.06, 0],
          [x * 0.12, -0.1, z * 0.12],
          [x * 0.24, -0.13, z * 0.24],
          [x * 0.32, -0.05, z * 0.32],
        ],
        [0.1, 0.085, 0.06, 0.025],
        p.c,
        { ...k, seg: 8, steps: 6 },
      );
      for (const t of [0.13, 0.22]) c.ball(0.022, 0.014, 0.022, x * t, -0.18 + t * 0.1, z * t, p.b, { k: 'skin', b: 1, occ: false });
    }
  // stubby arms, unless there are claws or wings
  if (!p.wings && !p.legs8)
    S.forEach((s) => {
      c.on('h' + h2(s));
      if (p.claws)
        c.tube(
          [
            [0, -0.08, 0],
            [s * 0.13, -0.1, 0.1],
          ],
          [0.07, 0.06],
          dk,
          { ...k, seg: 8, steps: 1 },
        )
          .ball(0.16, 0.13, 0.17, s * 0.2, -0.06, 0.24, p.c, { ...k, b: 3 })
          .tube(
            [
              [s * 0.13, 0.0, 0.32],
              [s * 0.1, 0.05, 0.43],
              [s * 0.18, 0.05, 0.5],
            ],
            [0.08, 0.06, 0.015],
            p.c,
            { ...k, seg: 8, steps: 4 },
          )
          .tube(
            [
              [s * 0.27, -0.04, 0.32],
              [s * 0.31, 0.0, 0.42],
              [s * 0.23, 0.02, 0.48],
            ],
            [0.075, 0.055, 0.015],
            '#ff7a64',
            { ...k, seg: 8, steps: 4 },
          );
      else
        c.tube(
          [
            [0, 0, 0],
            [s * 0.05, -0.12, 0.05],
          ],
          [0.082, 0.088],
          id === 'lava' ? dk : p.c,
          { ...k, ...glow, seg: 9, steps: 2, cap: 2 },
        );
    });
  c.on('head');
  headShape(c, id, p, hw, k, bare, glow, dk, happy);
  earShape(c, id, p, hw, k, dk);
  // paws
  if (!p.legs8)
    S.forEach((s, i) => {
      c.on('f' + i);
      if (p.beak) {
        c.ball(0.1, 0.05, 0.13, 0, -0.1, 0.06, p.feet || '#ffb52e', { k: 'gloss', b: 2 });
        for (const x of [-0.06, 0, 0.06]) c.ball(0.036, 0.034, 0.06, x, -0.11, 0.17, p.feet || '#ffb52e', { k: 'gloss', b: 1, occ: false });
      } else {
        c.box(0.2, 0.16, 0.27, 0, -0.07, 0.04, p.feet || dk, { ...k, r: 0.075, b: 2 });
        for (const x of [-0.05, 0, 0.05]) c.ball(0.026, 0.022, 0.016, x, -0.075, 0.172, p.claws ? dk : id === 'dragon' || id === 'trex' ? '#fff2d6' : p.b, { k: 'skin', b: 1, occ: false });
      }
    });
  // wings
  if (p.wings)
    S.forEach((s, i) => {
      c.on('w' + i);
      if (p.wings > 1) {
        const web = id === 'dragon';
        for (let j = 0; j < (web ? 3 : 4); j++) {
          const a = web ? 0.95 - j * 0.42 : 1.05 - j * 0.34,
            l = (web ? 0.62 : 0.68) - j * 0.07;
          c.tube(
            [
              [0, 0, -j * 0.05],
              [s * Math.cos(a) * l * 0.55, Math.sin(a) * l * 0.62 + 0.04, -j * 0.06],
              [s * Math.cos(a) * l, Math.sin(a) * l, -j * 0.05 - 0.04],
            ],
            web ? [0.035, 0.03, 0.012] : [0.05, 0.1, 0.015],
            web ? dk : [p.c, '#ffb52e', p.b, '#ffd23f'][j],
            { k: web ? 'horn' : 'plush', seg: 7, steps: 6, flat: web ? [1, 1] : [1, 0.35], occ: false },
          );
          if (web && j < 2) {
            const b = a - 0.42,
              L = l - 0.07;
            c.pad(
              loop(
                [
                  [0, 0],
                  [Math.cos(b) * L, Math.sin(b) * L],
                  [Math.cos((a + b) / 2) * l * 0.72, Math.sin((a + b) / 2) * l * 0.72],
                  [Math.cos(a) * l, Math.sin(a) * l],
                ],
                14,
              ),
              0.03,
              0,
              0,
              -j * 0.05 - 0.02,
              p.b,
              { k: 'skin', bev: 0.012, bs: 1, flip: s < 0, occ: false },
            );
          }
        }
      } else
        for (let j = 0; j < 3; j++)
          c.tube(
            [
              [s * 0.0, 0.06, 0.04 - j * 0.07],
              [s * 0.07, -0.12, 0.03 - j * 0.09],
              [s * 0.05, -0.27 + j * 0.05, 0.0 - j * 0.1],
            ],
            [0.07, 0.085, 0.03],
            j === 1 ? mul(p.c, 0.88) : dk,
            { ...k, seg: 8, steps: 4, flat: [0.55, 1.1], up: [0, 0, 1] },
          );
    });
  tailShape(c, id, p, k, dk);
}
function headShape(c, id, p, hw, k, bare, glow, dk, happy) {
  if (id === 'unicorn') p = { ...p, muzzle: '#ffe3f0', nose: '#ff9fc0' };
  const S = [-1, 1],
    ink = '#4a1626',
    f = { occ: false, ao: 0, grad: 0 };
  c.box(hw, 0.58, 0.6, 0, 0.28, 0, p.c, {
    ...k,
    ...glow,
    r: 0.2,
    b: 3,
    n: p.beak || p.jaw ? 1 : 4,
    puff: [0.015, 0.015, 0.02],
    grad: 0.12,
    tint: p.beak || p.jaw || p.bolt || id === 'crab' ? null : blush(hw * 0.38, -0.12, 0.11, id === 'lava' ? [1, 0.3, 0.05] : [1, 0.32, 0.34], 0.55),
  });
  let my = 0.1,
    mz = 0.312;
  if (p.jaw) {
    // the golden T-rex and his giant chompers
    c.box(0.62, 0.3, 0.7, 0, 0.24, 0.42, p.c, { ...k, r: 0.12, b: 3 })
      .box(0.56, 0.14, 0.58, 0, -0.03, 0.36, p.c, { ...k, r: 0.06, b: 2 })
      .box(0.5, 0.07, 0.54, 0, 0.065, 0.38, '#8a2030', { k: 'gum', r: 0.02, b: 1, occ: false });
    for (let i = 0; i < 5; i++) c.box(0.085, 0.13, 0.08, (i - 2) * 0.112, 0.075, 0.71 - Math.abs(i - 2) * 0.012, '#ffffff', { k: 'tooth', r: 0.028, b: 1, taper: [1.4, 1.2], occ: false });
    for (const s of S) {
      for (const z of [0.3, 0.48]) c.box(0.07, 0.1, 0.085, s * 0.275, 0.075, z, '#ffffff', { k: 'tooth', r: 0.025, b: 1, taper: [1.3, 1.3], occ: false });
      c.ball(0.028, 0.022, 0.02, s * 0.1, 0.35, 0.755, dk, { b: 1, occ: false }).ball(0.12, 0.1, 0.12, s * 0.17, 0.5, 0.2, p.c, { ...k, b: 2 });
    }
    return;
  }
  if (p.beak) c.ball(0.135, 0.075, 0.15, 0, 0.205, 0.36, p.beak, { k: 'gloss', b: 3 }).ball(0.105, 0.05, 0.11, 0, 0.145, 0.335, mul(p.beak, 0.8), { k: 'gloss', b: 2 });
  else if (p.snout) {
    c.ball(0.17, 0.12, 0.1, 0, 0.21, 0.33, p.snout, { k: 'skin', b: 3 });
    for (const s of S) c.ball(0.026, 0.04, 0.014, s * 0.06, 0.215, 0.424, '#a93f60', { b: 1, occ: false });
    my = 0.045;
  } else if (p.muzzle) {
    for (const s of S) c.ball(0.125, 0.1, 0.1, s * 0.075, 0.165, 0.315, p.muzzle, { ...bare, b: 3 });
    c.ball(0.06, 0.042, 0.04, 0, 0.245, 0.405, p.nose || '#1f2436', { k: 'gloss', b: 2, occ: false }).ball(0.016, 0.008, 0.008, -0.015, 0.27, 0.436, '#ffffff', { k: 'shine', b: 1, ...f });
    my = 0.13;
    mz = 0.405;
  } else if (p.topeye) {
    c.tube(
      happy
        ? [
            [-0.26, 0.24, 0.27],
            [-0.12, 0.155, 0.325],
            [0, 0.135, 0.333],
            [0.12, 0.155, 0.325],
            [0.26, 0.24, 0.27],
          ]
        : [
            [-0.26, 0.2, 0.275],
            [-0.12, 0.165, 0.325],
            [0, 0.16, 0.332],
            [0.12, 0.165, 0.325],
            [0.26, 0.2, 0.275],
          ],
      0.017,
      '#256a1e',
      { k: 'gum', seg: 6, steps: 12, ...f },
    );
    for (const s of S) c.ball(0.016, 0.012, 0.01, s * 0.05, 0.27, 0.318, '#256a1e', { b: 1, ...f }).ball(0.15, 0.14, 0.13, s * 0.21, 0.6, 0.12, p.c, { ...k, b: 3 });
    if (happy) c.ball(0.08, 0.045, 0.02, 0, 0.115, 0.318, '#ff7f98', { k: 'tongue', b: 2, ...f });
    return;
  } else if (!p.bolt)
    c.ball(0.05, 0.036, 0.032, 0, 0.225, 0.325, p.nose || '#4a3040', { k: 'gloss', b: 2, occ: false }).ball(0.013, 0.007, 0.007, -0.012, 0.247, 0.35, '#ffffff', { k: 'shine', b: 1, ...f });
  if (id === 'penguin') {
    for (const s of S) c.ball(0.17, 0.2, 0.05, s * 0.14, 0.3, 0.262, '#ffffff', { ...bare, b: 3, occ: false });
  }
  if (p.bigeye) for (const s of S) c.pad(oval(0.155, 0.165, 18, 2.2), 0.05, s * 0.155, 0.33, 0.305, '#fff3da', { k: 'plush', bev: 0.02, occ: false });
  if (p.bolt)
    c.box(0.56, 0.32, 0.06, 0, 0.32, 0.3, '#14213c', { k: 'gloss', r: 0.028, b: 2, rough: 0.1 }).box(0.24, 0.05, 0.03, 0, 0.09, 0.315, '#39c5ff', {
      k: 'shine',
      r: 0.012,
      b: 1,
      glow: 0.5,
      occ: false,
    });
  if (p.beak || p.bolt) return;
  if (happy) {
    c.pad(
      loop(
        [
          [-0.115, 0.03],
          [0, 0.012],
          [0.115, 0.03],
          [0.085, -0.055],
          [0, -0.09],
          [-0.085, -0.055],
        ].reverse(),
        18,
      ),
      0.03,
      0,
      my,
      mz,
      ink,
      { k: 'gum', bev: 0.01, bs: 1, ...f },
    ).ball(0.055, 0.03, 0.012, 0, my - 0.052, mz + 0.014, '#ff8fa8', { k: 'tongue', b: 2, ...f });
    if (id === 'bunny') for (const s of S) c.box(0.045, 0.055, 0.016, s * 0.024, my - 0.008, mz + 0.017, '#ffffff', { k: 'tooth', r: 0.01, b: 1, ...f });
  } else
    c.tube(
      [
        [-0.085, my + 0.022, mz - 0.004],
        [-0.045, my - 0.012, mz + 0.006],
        [0, my + 0.012, mz + 0.008],
        [0.045, my - 0.012, mz + 0.006],
        [0.085, my + 0.022, mz - 0.004],
      ],
      0.0125,
      ink,
      { k: 'gum', seg: 5, steps: 14, ...f },
    );
}
function earShape(c, id, p, hw, k, dk) {
  const S = [-1, 1],
    pink = '#ffb3bd';
  S.forEach((s, i) => {
    c.on('a' + i);
    const E = (pts, d, col, o = {}) => c.pad(loop(pts, o.n || 16), d, 0, o.y || 0, o.z || 0, col, { ...k, bev: d * 0.45, bs: 2, flip: s < 0, rot: o.rot || [0, 0, 0], ...o });
    if (p.ear === 'long')
      E(
        [
          [-0.08, -0.02],
          [0.08, -0.02],
          [0.12, 0.28],
          [0.06, 0.6],
          [-0.05, 0.6],
          [-0.1, 0.28],
        ],
        0.11,
        p.c,
        { rot: [-0.08, 0, 0] },
      ).pad(
        loop(
          [
            [-0.045, 0.06],
            [0.045, 0.06],
            [0.07, 0.28],
            [0.03, 0.5],
            [-0.025, 0.5],
            [-0.055, 0.28],
          ],
          14,
        ),
        0.03,
        0,
        0,
        0.052,
        pink,
        { k: 'skin', bev: 0.012, bs: 1, flip: s < 0, rot: [-0.08, 0, 0], occ: false },
      );
    if (p.ear === 'point')
      E(
        [
          [-0.12, -0.04],
          [0.14, -0.06],
          [0.1, 0.2],
          [0.04, 0.3],
          [-0.06, 0.18],
        ],
        0.11,
        p.c,
        { rot: [0, s * 0.2, 0] },
      )
        .pad(
          loop(
            [
              [-0.06, 0.0],
              [0.08, -0.02],
              [0.05, 0.14],
              [0.02, 0.2],
              [-0.03, 0.12],
            ],
            12,
          ),
          0.03,
          0,
          0,
          0.052,
          id === 'owl' ? p.b : id === 'lava' ? '#ff8a2e' : id === 'fox' ? '#fff2e2' : pink,
          { k: 'skin', bev: 0.012, bs: 1, flip: s < 0, rot: [0, s * 0.2, 0], occ: false },
        )
        .tube(
          [
            [s * 0.03, 0.2, 0],
            [s * 0.045, 0.31, 0],
          ],
          [0.062, 0.012],
          dk,
          { ...k, seg: 7, steps: 1, occ: false },
        );
    if (p.ear === 'round')
      c.ball(0.125, 0.125, 0.075, s * 0.075, 0.06, -0.02, p.c, { ...k, b: 3 }).ball(0.07, 0.07, 0.03, s * 0.08, 0.055, 0.045, id === 'bear' ? '#cfdcf0' : pink, { k: 'skin', b: 2, occ: false });
    if (p.ear === 'flop')
      E(
        [
          [-0.08, 0],
          [0.1, 0.02],
          [0.16, -0.14],
          [0.08, -0.26],
          [-0.04, -0.2],
        ].reverse(),
        0.08,
        dk,
        { y: 0.05, z: 0.1, rot: [-0.35, s * 0.3, s * 0.3], k: 'skin' },
      );
    if (p.ear === 'horn') {
      c.tube(
        [
          [0, -0.03, 0],
          [s * 0.06, 0.12, 0],
          [s * 0.06, 0.25, -0.05],
        ],
        [0.075, 0.06, 0.012],
        '#fff0c9',
        { k: 'horn', seg: 9, steps: 5, c2: '#e8c07a' },
      );
      if (id === 'dragon' || id === 'yeti') c.ball(0.05, 0.1, 0.07, s * 0.16, -0.12, 0, dk, { ...k, b: 2, rot: [0, 0, -s * 0.7] });
    }
    if (p.ear === 'antenna')
      c.tube(
        [
          [0, -0.03, 0],
          [s * 0.02, 0.14, 0],
          [s * 0.07, 0.3, 0.02],
        ],
        [0.028, 0.022, 0.02],
        dk,
        { ...k, seg: 6, steps: 5 },
      ).ball(0.075, 0.075, 0.075, s * 0.08, 0.35, 0.02, id === 'robo' ? '#ff5a4a' : '#ffe066', { k: 'gloss', b: 2, glow: 0.4 });
    if (p.ear === 'stalk')
      c.on('head')
        .tube(
          [
            [s * 0.19, 0.48, 0.08],
            [s * 0.21, 0.68, 0.1],
          ],
          [0.055, 0.045],
          p.c,
          { ...k, seg: 8, steps: 1 },
        )
        .ball(0.12, 0.13, 0.11, s * 0.21, 0.79, 0.12, '#ffffff', { k: 'eye', b: 3 });
    if (p.ear === 'uni')
      E(
        [
          [-0.07, -0.04],
          [0.08, -0.04],
          [0.07, 0.12],
          [0.02, 0.19],
          [-0.05, 0.11],
        ],
        0.08,
        p.c,
        { rot: [0, s * 0.3, 0] },
      );
  });
  c.on('head');
  if (p.ear === 'tuft')
    for (const [x, z, h, bx] of [
      [0, 0, 0.2, 0.03],
      [0.07, -0.04, 0.15, 0.1],
      [-0.07, -0.03, 0.14, -0.09],
    ])
      c.tube(
        [
          [x, 0.52, z],
          [x + bx * 0.4, 0.54 + h * 0.6, z],
          [x + bx, 0.54 + h, z - 0.03],
        ],
        [0.06, 0.05, 0.008],
        id === 'phoenix' ? ['#ff5a1f', '#ffd23f', '#ffb52e'][x ? (x > 0 ? 1 : 2) : 0] : mul(p.c, 0.95),
        { k: 'plush', seg: 7, steps: 4, ...(id === 'phoenix' ? { glow: 0.35 } : {}) },
      );
  if (p.spikes)
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4 + 3.14,
        y = 0.12 + i * 0.025,
        x = Math.sin(a),
        z = Math.cos(a);
      if (z > 0.1) continue;
      c.tube(
        [
          [x * 0.26, y, z * 0.24],
          [x * 0.43, y + 0.09, z * 0.42 - 0.04],
        ],
        [0.066, 0.006],
        p.spikes,
        { k: 'hair', seg: 6, steps: 1, cap: 1, c2: mul(p.spikes, 1.5) },
      );
    }
  if (p.ear === 'uni') {
    for (const [x, y, z, q] of [
      [-0.1, 0.4, 0.33, '#ff7ad1'],
      [0.1, 0.42, 0.33, '#39c5ff'],
      [0.19, 0.46, 0.28, '#8a5cff'],
      [-0.19, 0.46, 0.28, '#ffb52e'],
    ])
      c.tube(
        [
          [x * 0.4, 0.58, 0.12],
          [x * 0.9, 0.55, 0.26],
          [x * 1.2, y, z],
        ],
        [0.06, 0.06, 0.01],
        q,
        { k: 'hair', seg: 7, steps: 4 },
      );
    c.tube(
      [
        [0, 0.54, 0.17],
        [0, 0.76, 0.21],
        [0, 1.0, 0.26],
      ],
      [0.085, 0.055, 0.008],
      '#ffe27a',
      { k: 'gold', seg: 10, steps: 6 },
    );
    for (let i = 0; i < 4; i++) c.ring(0.078 - i * 0.017, 0.012, 0, 0.6 + i * 0.09, 0.182 + i * 0.018, '#fff6d0', { k: 'gold', rot: [0.2, 0, 0.25], seg: 12, sides: 4, occ: false });
  }
  if (p.mane) {
    const uni = p.ear === 'uni',
      col = ['#ff7ad1', '#ffb52e', '#39c5ff', '#8a5cff', '#5fe08a'],
      n = uni ? 9 : 12;
    for (let i = 0; i < n; i++) {
      if (uni) {
        const y = 0.62 - i * 0.085,
          z = 0.1 - i * 0.11 + i * i * 0.0068;
        c.tube(
          [
            [0, y, z],
            [i % 2 ? 0.09 : -0.09, y - 0.02, z - 0.1],
            [i % 2 ? 0.15 : -0.15, y - 0.16, z - 0.1],
          ],
          [0.085, 0.08, 0.012],
          col[i % 5],
          { k: 'hair', seg: 7, steps: 4 },
        );
      } else {
        const a = (i / n) * TAU,
          x = Math.sin(a),
          y = Math.cos(a);
        c.tube(
          [
            [x * 0.26, 0.28 + y * 0.2, 0.0],
            [x * 0.38, 0.28 + y * 0.32, 0.04],
            [x * 0.46, 0.26 + y * 0.38, 0.0],
          ],
          [0.13, 0.11, 0.015],
          i % 2 ? p.mane : '#ffffff',
          { k: 'plush', seg: 7, steps: 4 },
        );
      }
    }
  }
  if (p.spine)
    for (let i = 0; i < 4; i++)
      c.tube(
        [
          [0, 0.54 - i * i * 0.012, 0.14 - i * 0.14],
          [0, 0.7 - i * i * 0.016 - (i === 0 ? 0.04 : 0), 0.08 - i * 0.16],
        ],
        [0.075, 0.008],
        p.spine,
        { k: 'horn', seg: 7, steps: 1, flat: [0.6, 1], up: [1, 0, 0.01] },
      );
  if (id === 'lava')
    for (const [x, y, z, r] of [
      [0.2, 0.5, 0.2, 0.05],
      [-0.1, 0.56, 0.12, 0.06],
      [-0.27, 0.45, 0.16, 0.04],
      [0.33, 0.3, 0.05, 0.05],
      [-0.34, 0.2, 0.0, 0.055],
    ])
      c.ball(r, r * 0.6, r, x, y, z, '#ff7a1a', { k: 'glow', b: 1, glow: 0.6, occ: false });
  if (id === 'cosmo')
    for (const [x, y, z, r] of [
      [0.24, 0.5, 0.2, 0.05],
      [-0.2, 0.55, 0.1, 0.04],
      [0.02, 0.575, 0.2, 0.05],
    ])
      starPad(c, x, y, z, r, '#ffe066', { rot: [-1.2, 0, x], deep: 0.02, glow: 0.3 });
  // eyes sit on their own bones, so they can blink
  const [w, h] = p.bigeye ? [0.15, 0.17] : p.eye3 ? [0.12, 0.15] : p.ear === 'stalk' ? [0.095, 0.12] : [0.125, 0.165],
    iris = { frog: '#8a6a1a', owl: '#c8791a', alien: '#1a8a6a', robo: '#39c5ff', dragon: '#c8791a', cosmo: '#d06ae0', lava: '#ff7a1a', bunny: '#a0506a' }[id] || '#6a4326';
  c.on('e0');
  pillEye(c, w, h, iris, p.bolt ? { col: '#0d3a5a' } : {});
  c.on('e1');
  pillEye(c, w, h, iris, p.bolt ? { col: '#0d3a5a' } : {});
  if (p.eye3) {
    c.on('e2');
    pillEye(c, w, h, iris);
  }
}
function tailShape(c, id, p, k, dk) {
  c.on('tail');
  if (p.tail === 'puff') for (let i = 0; i < 5; i++) c.ball(0.085, 0.085, 0.085, Math.sin(i * 1.26) * 0.055, Math.cos(i * 1.26) * 0.055, -0.03, '#ffffff', { k: 'wool', b: 2 });
  if (p.tail === 'bush')
    c.tube(
      [
        [0, -0.08, 0.06],
        [0, -0.02, -0.12],
        [0, 0.12, -0.28],
        [0, 0.32, -0.34],
      ],
      [0.08, 0.15, 0.17, 0.09],
      p.c,
      { ...k, seg: 10, steps: 8 },
    ).tube(
      [
        [0, 0.24, -0.34],
        [0, 0.36, -0.35],
        [0, 0.47, -0.31],
      ],
      [0.125, 0.09, 0.012],
      '#fff2e2',
      { ...k, seg: 10, steps: 4 },
    );
  if (p.tail === 'curl')
    c.tube(
      [
        [0, 0, 0.02],
        [0.05, 0.03, -0.06],
        [0, 0.09, -0.1],
        [-0.05, 0.05, -0.12],
        [0, 0.0, -0.16],
        [0.03, 0.05, -0.2],
      ],
      [0.035, 0.032, 0.03, 0.028, 0.025, 0.012],
      p.snout,
      { k: 'skin', seg: 7, steps: 16 },
    );
  if (p.tail === 'spade')
    c.tube(
      [
        [0, -0.12, 0.08],
        [0, -0.14, -0.14],
        [0, -0.04, -0.32],
        [0, 0.12, -0.38],
      ],
      [0.15, 0.11, 0.075, 0.045],
      p.c,
      { ...k, seg: 10, steps: 8 },
    ).pad(
      loop(
        [
          [-0.03, -0.04],
          [0.03, -0.04],
          [0.13, 0.04],
          [0, 0.2],
          [-0.13, 0.04],
        ],
        14,
      ),
      0.07,
      0,
      0.16,
      -0.39,
      p.spine,
      { k: 'horn', bev: 0.03, rot: [-0.2, 0, 0] },
    );
  if (p.tail === 'thick')
    c.tube(
      [
        [0, -0.14, 0.14],
        [0, -0.2, -0.16],
        [0, -0.16, -0.4],
        [0.03, 0.0, -0.58],
      ],
      [0.23, 0.17, 0.1, 0.03],
      p.c,
      { ...k, seg: 11, steps: 8 },
    );
  if (p.tail === 'flame')
    for (const [q, r, y, h, g] of [
      ['#ff4a1a', 0.13, 0, 0.3, 0.4],
      ['#ff8a1f', 0.115, 0.05, 0.38, 0.6],
      ['#ffc628', 0.085, 0.14, 0.38, 0.85],
      ['#fff0a0', 0.05, 0.24, 0.32, 1],
    ])
      c.tube(
        [
          [0, y - 0.06, 0.02],
          [0, y + h * 0.35, -0.1],
          [0.02, y + h * 0.7, -0.16],
          [0, y + h, -0.13],
        ],
        [r * 0.7, r, r * 0.6, 0.008],
        q,
        { k: 'flame', glow: g, seg: 8, steps: 6, occ: false },
      );
  if (p.tail === 'rainbow')
    ['#ff5f6d', '#ffb52e', '#5fe08a', '#39c5ff', '#a45bff'].forEach((q, i) => {
      const x = (i - 2) * 0.045;
      c.tube(
        [
          [x * 0.4, 0, 0.03],
          [x * 1.4, 0.08, -0.12],
          [x * 2, -0.06, -0.24],
          [x * 2.6, -0.24, -0.24],
        ],
        [0.035, 0.05, 0.05, 0.01],
        q,
        { k: 'hair', seg: 7, steps: 7 },
      );
    });
}
export function animCritter(c, t, moving, off = 0) {
  const u = c.userData,
    r = u.rig,
    dt = clamp(t - (u.lt ?? t), 0, 0.1),
    q = t * (moving ? 11 : 3) + off;
  u.lt = t;
  const mv = (u.mv = near(u.mv ?? (moving ? 1 : 0), moving ? 1 : 0, dt, 12)),
    hop = Math.abs(sin(q)),
    y = lerp(Math.abs(sin((t * 3 + off) * 0.7)) * 0.02, hop * 0.28, mv),
    vy = cos(q) * Math.sign(sin(q)) * mv;
  u.body.position.y = y;
  u.body.rotation.z = sin(q) * 0.06 * mv;
  u.body.rotation.x = -vy * 0.1;
  const sq = (0.22 - hop) * 0.36 * mv,
    br = sin(t * 2.7 + off) * 0.014 * (1 - mv);
  u.body.scale.set(1 + Math.max(sq, -0.09) * 0.6 - br * 0.4, 1 - Math.max(sq, -0.09) + br, 1 + Math.max(sq, -0.09) * 0.6 + br * 0.4);
  // look about, tilt the head, tap a foot
  const peek = clamp(sin(t * 0.9 + off) * 1.4, -1, 1) * 0.34,
    tilt = sin(t * 1.3 + off * 2) * 0.08;
  u.head.rotation.y = near(u.head.rotation.y, moving ? 0 : peek, dt || 0.016, 7);
  u.head.rotation.z = near(u.head.rotation.z, moving ? 0 : tilt, dt || 0.016, 7);
  u.head.rotation.x = vy * 0.12 + (moving ? -0.05 : sin(t * 1.9 + off) * 0.03);
  u.feet.forEach((f, i) => {
    f.rotation.x = moving ? sin(q + i * 3.14) * 0.9 : 0;
    f.position.z = 0.02 + (i ? 1 : -1) * sin(q) * 0.07 * mv;
  });
  r.h0.rotation.set(-0.35 + sin(q) * 0.8 * mv, 0, -0.25 - hop * 0.7 * mv);
  r.h1.rotation.set(-0.35 - sin(q) * 0.8 * mv, 0, 0.25 + hop * 0.7 * mv);
  if (r.l0) for (let i = 0; i < 8; i++) r['l' + i].rotation.set(sin(t * (moving ? 11 : 2.4) + i * 1.6 + off) * (0.1 + 0.25 * mv), 0, cos(t * (moving ? 11 : 2.4) + i * 1.6 + off) * (0.08 + 0.2 * mv));
  u.wings.forEach((w, i) => {
    w.rotation.z = (i ? 1 : -1) * (moving ? 0.4 + sin(t * 22) * 0.6 : 0.1 + sin(t * 2) * 0.08);
  });
  const flop = dt ? spring(u, 'ear', clamp(-vy * 0.8, -0.8, 0.8), dt, 150, 8) : 0,
    tw = sin(t * 0.8 + off) > 0.93 ? sin(t * 38) * 0.14 : 0;
  u.ears.forEach((e, i) => {
    e.rotation.x = flop * u.big * 0.9;
    e.rotation.z = (i ? -1 : 1) * (flop * u.big * 0.5 + (i ? tw : 0));
  });
  u.tail.rotation.y = sin(t * (moving ? 14 : 5) + off) * 0.35;
  u.tail.rotation.x = flop * 0.4;
  blink(u.eyes, t, off * 1.7);
}

// ---------- the monsters ----------
// Gulpers are walking mouths. Feed one exactly the right number and it BURPS and turns back into a critter.
export const FOE_COL = [
  ['#8a5cff', '#b697ff', '#ffe066'],
  ['#ff6a4d', '#ff9d85', '#7ef0ff'],
  ['#2fb48a', '#79e0bd', '#ffd23f'],
  ['#3f9bff', '#8ec6ff', '#ff8fc0'],
  ['#ff8a1f', '#ffc06a', '#8a5cff'],
  ['#e14fc0', '#ff9ae4', '#7ef0ff'],
];

const lipZ = (x, d, z, e = 3.4, w = 0.66) => z + d * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / w), e)), 1 / e); // how far forward the lip is at x
const GUM = '#e2607e',
  THROAT = [0.3, 0.02, 0.07],
  TOOTH = '#fffaf0';
const LOW = [
  { y: 0.17, w: 0.02, d: 0.02 },
  { y: 0.18, w: 0.46, d: 0.38 },
  { y: 0.28, w: 0.63, d: 0.53, z: 0.01 },
  { y: 0.5, w: 0.7, d: 0.605, z: 0.02 },
  { y: 0.68, w: 0.685, d: 0.58, z: 0.01 },
  { y: 0.785, w: 0.655, d: 0.55 },
  { y: 0.8, w: 0.6, d: 0.5 },
  { y: 0.775, w: 0.52, d: 0.43 },
  { y: 0.76, w: 0.02, d: 0.02 },
];
const TOP = [
  { y: 0.03, w: 0.02, d: 0.02, z: 0.52 },
  { y: 0.02, w: 0.54, d: 0.45, z: 0.52 },
  { y: 0.0, w: 0.62, d: 0.53, z: 0.52 },
  { y: 0.03, w: 0.67, d: 0.575, z: 0.52 },
  { y: 0.24, w: 0.7, d: 0.6, z: 0.53 },
  { y: 0.43, w: 0.66, d: 0.555, z: 0.52 },
  { y: 0.54, w: 0.5, d: 0.42, z: 0.51 },
  { y: 0.575, w: 0.02, d: 0.02, z: 0.51 },
];
// o: col, size, horn, eyes, lite (the crowd version), hide (what the skin is made of), extra(c) and bones for the bosses
export function makeGulper(o = {}) {
  const col = o.col || FOE_COL[0],
    s = o.size || 1,
    n = o.eyes || 2,
    root = new T.Group(),
    rig = {},
    B = (k, p, x, y, z) => (rig[k] = group(p, x, y, z)),
    lite = !!o.lite,
    body = B('body', root, 0, 0, 0),
    top = B('top', body, 0, 0.8, -0.5);
  B('tongue', body, 0, 0.84, 0.08);
  B('belly', body, 0, 0.45, 0.0);
  B('crest', top, 0, 0.5, 0.38);
  B('tail', body, 0, 0.34, -0.5);
  const eyes = [],
    brow = [],
    sz = n === 1 ? 0.56 : n === 3 ? 0.36 : 0.44;
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : (i - (n - 1) / 2) * 0.46,
      e = B('e' + i, top, x, 0.38 + (n === 3 && i === 1 ? 0.12 : 0), 1.06),
      pu = B('p' + i, e, 0, -0.02, 0);
    B('u' + i, e, 0, sz * 0.53, 0);
    B('w' + i, e, 0, -sz * 0.53, 0);
    e.userData.pu = pu;
    eyes.push(e);
  }
  if (n < 3) for (const q of n === 1 ? [0] : [-1, 1]) brow.push(B('b' + q, top, q * 0.24, o.browY || 0.38 + sz * (n === 1 ? 0.54 : 0.6), o.browZ || 1.13));
  const arms = [-1, 1].map((q) => {
      const a = B(q < 0 ? 'aL' : 'aR', body, q * 0.66, 0.68, 0.08);
      B(q < 0 ? 'hL' : 'hR', a, q * 0.13, -0.3, 0.02);
      return a;
    }),
    feet = [-1, 1].map((q) => B(q < 0 ? 'fL' : 'fR', body, q * 0.32, 0.2, 0.04));
  for (const q of [-1, 1]) B(q < 0 ? 'cL' : 'cR', body, q * 0.55, 0.76, 0.2);
  for (const k in o.bones || {}) {
    const [p, x, y, z, big, turn] = o.bones[k],
      q = B(k, rig[p], x, y, z);
    if (big) q.scale.setScalar(big);
    if (turn) q.rotation.y = turn;
  }
  const look = [o.horn || 0, n, lite, o.hide || '', o.tag || ''].join(),
    form = 'gulp' + look;
  sculpt(
    root,
    rig,
    form + col.join(),
    (c) => {
      gulperClay(c, { ...o, col, n, sz, lite });
      o.extra?.(c, col);
    },
    {
      form,
      lod: lite ? 1 : 0,
      pose: (r) => {
        r.top.rotation.x = -0.6;
        r.aL.rotation.z = -1;
        r.aR.rotation.z = 1;
      },
      reach: 1.9,
    },
  );
  root.scale.setScalar(s);
  root.userData = { rig, body, top, tongue: rig.tongue, eyes, brow, arms, feet, open: 0, s, sz, kind: 'gulper' };
  return root;
}
function gulperClay(c, o) {
  const [col, l, ac] = o.col,
    k = { k: o.hide || 'hide' },
    dk = mul(col, 0.7),
    lite = o.lite,
    S = [-1, 1],
    tooth = (x, y, z, w, h, up, turn = 0) =>
      c.box(w, h, 0.1, x, y, z, TOOTH, {
        k: 'tooth',
        r: Math.min(w, h) * 0.4,
        b: !lite && h > 0.21 ? 2 : 1,
        occ: false,
        ao: 0.35,
        c2: up ? undefined : '#f1dfb8',
        rot: [up ? 0.06 : -0.04, turn, 0],
        taper: up ? [1.28, 1.1] : [0.76, 0.85],
      });
  // bottom half, with the inside of the mouth
  c.on('body').hull(LOW, 0, 0, 0, col, {
    ...k,
    e: 3.4,
    seg: 28,
    steps: 12,
    grad: 0.26,
    tint: (p, q, m) => {
      if (m[1] > 0.45 && p[1] > 0.74 && Math.abs(p[0]) < 0.585 && Math.abs(p[2]) < 0.49) for (let i = 0; i < 3; i++) q[i] = THROAT[i];
    },
  });
  c.box(1.08, 0.62, 0.2, 0, 1.0, -0.38, '#5a1330', { k: 'gum', r: 0.08, b: 1, occ: false, ao: 0.7 }).box(1.02, 0.46, 0.12, 0, 0.96, -0.47, col, { ...k, r: 0.06, b: 1, occ: false });
  for (const s of S) c.ball(0.09, 0.16, 0.3, s * 0.5, 0.83, -0.16, '#a82c55', { k: 'gum', b: lite ? 1 : 2, occ: false, ao: 0.6 });
  if (!lite)
    c.tube(
      Array.from({ length: 13 }, (_, i) => {
        const x = (i / 12 - 0.5) * 1.12;
        return [x, 0.785, lipZ(x, 0.47, 0)];
      }),
      0.05,
      GUM,
      { k: 'gum', seg: 6, steps: 18, occ: false, ao: 0.5 },
    );
  for (const [x, h] of lite
    ? [
        [-0.44, 0.2],
        [0.44, 0.2],
        [-0.23, 0.15],
        [0.23, 0.15],
      ]
    : [
        [-0.45, 0.22],
        [0.45, 0.22],
        [-0.25, 0.17],
        [0.25, 0.17],
        [-0.565, 0.13],
        [0.565, 0.13],
      ])
    tooth(x, 0.83 + h * 0.18, lipZ(x, 0.47, 0) + 0.01, Math.abs(x) > 0.5 ? 0.12 : 0.155, h, false, x * 1.1);
  // round tummy with soft folds
  c.on('belly').hull(
    LOW.slice(1, 6).map((r) => ({ ...r, y: r.y - 0.45 })),
    0,
    0,
    0,
    l,
    {
      k: o.hide === 'plush' ? 'plush' : 'skin',
      e: 3.4,
      off: 0.016,
      thick: lite ? 0 : 0.03,
      span: (t) => 0.8 * Math.pow(Math.max(0, 1 - Math.pow((t - 0.5) / 0.5, 2)), 0.42),
      seg: 14,
      steps: 10,
      occ: false,
      grad: 0.16,
      tint: lite
        ? null
        : (p, q) => {
            const f = Math.pow(Math.abs(cos(p[1] * 20)), 10) * 0.3;
            q[0] *= 1 - f;
            q[1] *= 1 - f;
            q[2] *= 1 - f;
          },
    },
  );
  // tongue: two soft halves
  c.on('tongue').box(0.52, 0.11, 0.68, 0, 0, 0.04, '#ff6d8c', {
    k: 'tongue',
    r: 0.052,
    b: 1,
    n: 4,
    occ: false,
    ao: 0.25,
    warp: (v) => {
      v[1] += 0.02 - 0.05 * Math.exp(-v[0] * v[0] * 220);
      v[0] *= 1 - 0.34 * Math.pow(Math.max(0, v[2] / 0.34), 3);
      v[1] -= 0.03 * Math.pow(Math.max(0, v[2] / 0.34), 4);
    },
  });
  // top half
  c.on('top').hull(TOP, 0, 0, 0, col, {
    ...k,
    e: 3.4,
    seg: 28,
    steps: 12,
    tint: (p, q, m) => {
      if (m[1] < -0.5 && p[1] < 0.08 && Math.abs(p[0]) < 0.585 && Math.abs(p[2] - 0.52) < 0.49) for (let i = 0; i < 3; i++) q[i] = THROAT[i] * 1.35;
    },
  });
  if (!lite)
    c.tube(
      Array.from({ length: 13 }, (_, i) => {
        const x = (i / 12 - 0.5) * 1.14;
        return [x, 0.0, lipZ(x, 0.485, 0.52)];
      }),
      0.05,
      GUM,
      { k: 'gum', seg: 6, steps: 18, occ: false, ao: 0.5 },
    );
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.205,
      can = i === 0 || i === 5;
    tooth(x, can ? -0.085 : -0.05, lipZ(x, 0.485, 0.52) + 0.015, 0.15, can ? 0.25 : [0, 0.15, 0.18, 0.17, 0.15][i], true, x * 1.0);
  }
  for (const s of S)
    c.ball(0.05, 0.034, 0.03, s * 0.09, 0.115, 1.125, dk, { ...k, b: lite ? 1 : 2, occ: false }).ball(0.022, 0.016, 0.012, s * 0.092, 0.108, 1.152, mul(col, 0.3), { b: 1, occ: false, ao: 0 });
  if (!o.bald)
    for (const [x, y, z, r] of lite
      ? [
          [-0.42, 0.51, 0.2, 0.1],
          [0.36, 0.545, 0.1, 0.09],
        ]
      : [
          [-0.42, 0.515, 0.22, 0.105],
          [0.34, 0.555, 0.12, 0.09],
          [0.08, 0.57, 0.3, 0.06],
          [-0.6, 0.38, 0.1, 0.075],
          [0.63, 0.36, 0.3, 0.085],
          [0.645, 0.24, 0.02, 0.055],
          [-0.655, 0.2, 0.42, 0.06],
        ]) {
      const side = Math.abs(x) > 0.55;
      c.ball(side ? r * 0.35 : r, side ? r : r * 0.35, r, x, y, z, l, { ...k, b: !lite && r > 0.08 ? 2 : 1, occ: false, rot: [0, 0, side ? -Math.sign(x) * 0.25 : -x * 0.5] });
    }
  if (!lite) c.ball(0.05, 0.1, 0.05, 0, -0.03, 0.2, '#ff7f98', { k: 'gum', b: 1, occ: false, ao: 0.2 }); // the dangly bit you only see in a burp
  hornClay(c, o, k, dk, ac, l);
  // eyes
  const iris = mix(ac, '#5a3214', 0.35),
    sz = o.sz;
  for (let i = 0; i < o.n; i++) {
    c.on('e' + i).box(sz, sz * 1.06, 0.36, 0, 0, -0.06, '#ffffff', { k: 'eye', r: 0.15, b: 2, ao: 0.5, grad: 0.05 });
    if (!lite) c.pad(oval(sz * 0.575, sz * 0.605, 18, 3.4), 0.2, 0, 0, -0.1, dk, { ...k, bev: 0.07, bs: 1, occ: false });
    c.on('p' + i).pad(oval(sz * 0.25, sz * 0.29, lite ? 12 : 18, 2.4), 0.05, 0, 0, 0.12, '#171426', { k: 'ink', bev: 0.02, bs: 1, puff: 0.012, occ: false, ao: 0, grad: 0 });
    if (!lite)
      c.pad(oval(sz * 0.205, sz * 0.24, 18, 2.3), 0.012, 0, 0, 0.152, iris, {
        k: 'ink',
        bev: 0.004,
        bs: 1,
        occ: false,
        ao: 0,
        grad: 0,
        tint: (p, q) => {
          const f = 0.5 + 0.9 * clamp(0.5 - p[1] / (sz * 0.5), 0, 1);
          q[0] *= f;
          q[1] *= f;
          q[2] *= f;
        },
      })
        .pad(oval(sz * 0.135, sz * 0.165, 14, 2.3), 0.012, 0, 0, 0.16, '#0d0a18', { k: 'ink', bev: 0.004, bs: 1, occ: false, ao: 0, grad: 0 })
        .ball(sz * 0.04, sz * 0.04, 0.015, -sz * 0.11, -sz * 0.13, 0.166, '#ffffff', { k: 'shine', glow: 0.5, b: 1, occ: false, ao: 0 });
    c.ball(sz * 0.085, sz * 0.095, 0.022, sz * 0.09, sz * 0.12, lite ? 0.148 : 0.165, '#ffffff', { k: 'shine', b: lite ? 1 : 2, occ: false, ao: 0 });
    c.on('u' + i).box(sz * 1.09, sz * 1.14, 0.41, 0, -sz * 0.57, -0.055, col, {
      ...k,
      r: 0.16,
      b: 2,
      n: 1,
      occ: false,
      ao: 0,
      tint: (p, q) => {
        const f = sstep(-sz * 0.4, -sz * 0.56, p[1]) * 0.45;
        q[0] *= 1 - f;
        q[1] *= 1 - f;
        q[2] *= 1 - f;
      },
    });
    if (!lite) c.on('w' + i).box(sz * 1.08, sz * 1.1, 0.4, 0, sz * 0.55, -0.055, col, { ...k, r: 0.16, b: 2, occ: false, ao: 0 });
  }
  if (o.n === 1 && !o.noBrow) {
    c.on('b0').tube(
      [
        [-0.3, -0.03, 0],
        [-0.12, 0.04, 0.05],
        [0.12, 0.04, 0.05],
        [0.3, -0.03, 0],
      ],
      [0.04, 0.065, 0.065, 0.04],
      dk,
      { k: 'hair', seg: 8, steps: 8, flat: [1, 0.8], occ: false },
    );
  } else if (o.n === 2 && !o.noBrow)
    for (const s of S)
      c.on('b' + s).tube(
        [
          [-s * 0.2, -0.02, 0.02],
          [0, 0.03, 0.05],
          [s * 0.21, 0.0, -0.01],
        ],
        [0.045, 0.06, 0.03],
        dk,
        { k: 'hair', seg: lite ? 6 : 8, steps: 6, flat: [1, 0.85], occ: false },
      );
  // puffy cheeks, stubby arms, big feet, little tail
  for (const [t, s] of [
    ['L', -1],
    ['R', 1],
  ]) {
    if (!lite)
      c.on('c' + t).ball(0.2, 0.17, 0.24, 0, 0, 0, col, {
        ...k,
        b: 2,
        occ: false,
        ao: 0.4,
        tint: (p, q) => {
          const d = (1 - sstep(0.03, 0.2, Math.hypot(p[1], p[2] - 0.12))) * 0.28;
          q[0] = lerp(q[0], 1, d);
          q[1] = lerp(q[1], 0.25, d);
          q[2] = lerp(q[2], 0.35, d);
        },
      });
    c.on('a' + t).tube(
      [
        [-s * 0.05, 0.03, 0],
        [s * 0.07, -0.13, 0],
        [s * 0.13, -0.29, 0.02],
      ],
      [0.13, 0.115, 0.1],
      col,
      { ...k, seg: 10, steps: 4, c2: dk },
    );
    c.on('h' + t).box(0.24, 0.22, 0.22, s * 0.01, -0.03, 0, dk, { ...k, r: 0.09, b: lite ? 1 : 2 });
    for (const [x, z] of lite
      ? []
      : [
          [0.02, 0.095],
          [0.05, 0.0],
          [0.02, -0.085],
        ])
      c.tube(
        [
          [s * x, -0.09, z],
          [s * (x + 0.01), -0.155, z * 1.15],
        ],
        [0.052, 0.046],
        dk,
        { ...k, seg: 7, steps: 1 },
      ).ball(0.028, 0.032, 0.03, s * (x + 0.012), -0.195, z * 1.2, '#fff2d6', { k: 'horn', b: 1, occ: false });
    if (!lite)
      c.tube(
        [
          [-s * 0.06, -0.02, 0.07],
          [-s * 0.11, -0.06, 0.12],
        ],
        [0.05, 0.042],
        dk,
        { ...k, seg: 7, steps: 1 },
      );
    c.on('f' + t).box(0.38, 0.2, 0.5, 0, -0.09, 0.05, dk, { ...k, r: 0.09, b: lite ? 1 : 2, n: 1 });
    for (const x of [-0.115, 0, 0.115]) {
      if (!lite) c.ball(0.075, 0.068, 0.085, x, -0.115, 0.29, dk, { ...k, b: 1 });
      c.ball(0.036, 0.03, 0.036, x, -0.115 + (lite ? 0.02 : 0.018), lite ? 0.3 : 0.355, '#fff2d6', { k: 'horn', b: 1, occ: false });
    }
  }
  if (!o.noTail)
    c.on('tail')
      .tube(
        [
          [0, 0, 0.06],
          [0, -0.02, -0.12],
          [0, 0.07, -0.26],
          [0, 0.2, -0.3],
        ],
        [0.17, 0.13, 0.09, 0.05],
        col,
        { ...k, seg: 10, steps: lite ? 4 : 7, c2: dk },
      )
      .ball(0.075, 0.09, 0.075, 0, 0.26, -0.3, ac, { k: 'gloss', b: 2, occ: false });
}
function hornClay(c, o, k, dk, ac, l) {
  // o.horn says which world it lives in. All drawn round the crest, so they wobble
  const lite = o.lite,
    y0 = -0.5,
    z0 = -0.38;
  c.on('crest');
  for (const s of [-1, 1]) {
    if (o.horn === 1) {
      c.tube(
        [
          [s * 0.4, 0.5 + y0, 0.4 + z0],
          [s * 0.52, 0.72 + y0, 0.4 + z0],
          [s * 0.52, 0.94 + y0, 0.37 + z0],
        ],
        [0.13, 0.1, 0.035],
        ac,
        {
          k: 'horn',
          seg: 11,
          steps: 6,
          tint: (p, q) => {
            const f = sstep(0.7 + y0, 0.9 + y0, p[1]);
            for (let i = 0; i < 3; i++) q[i] = lerp(q[i], 0.95, f);
          },
        },
      );
      if (!lite)
        for (const [x, y, r] of [
          [0.445, 0.6, 0.118],
          [0.5, 0.7, 0.1],
          [0.522, 0.79, 0.08],
        ])
          c.ring(r, 0.016, s * x, y + y0, 0.402 + z0, mul(ac, 0.8), { k: 'horn', rot: [0, 0, -s * 0.4], seg: 14, sides: 4, occ: false });
    } else if (o.horn === 2) {
      c.pad(
        loop(
          [
            [-0.12, 0],
            [0.12, 0],
            [0.16, 0.2],
            [0.05, 0.42],
            [-0.05, 0.3],
            [-0.14, 0.22],
          ],
          lite ? 12 : 18,
        ),
        0.09,
        s * 0.32,
        0.5 + y0,
        0.28 + z0,
        ac,
        { k: 'skin', bev: 0.04, bs: 2, rot: [0, s * 1.1, -s * 0.25], flip: s < 0 },
      );
      if (!lite)
        for (const x of [-0.05, 0.04])
          c.tube(
            [
              [s * 0.32, 0.5 + y0, 0.28 + z0],
              [s * 0.38 + x * 0.4, 0.78 + y0, 0.28 + x * -1.4 + z0],
            ],
            [0.055, 0.03],
            mul(ac, 0.8),
            { k: 'skin', seg: 5, steps: 1, occ: false },
          );
    } else if (o.horn === 3) {
      c.ball(0.17, 0.15, 0.16, s * 0.42, 0.6 + y0, 0.38 + z0, '#ffffff', { k: 'wool', b: lite ? 2 : 3 }).ball(0.1, 0.1, 0.1, s * 0.5, 0.74 + y0, 0.36 + z0, '#eef6ff', { k: 'wool', b: 2 });
    } else if (o.horn === 4) {
      const F = [
        ['#ff5a1f', 0.13, 0],
        ['#ff9a1f', 0.1, 0.1],
        ['#ffe066', 0.065, 0.2],
      ];
      for (const [q, r, y] of F)
        c.tube(
          [
            [s * 0.36, 0.5 + y + y0, 0.36 + z0 + y * 0.15],
            [s * 0.38, 0.64 + y + y0, 0.35 + z0],
            [s * 0.34, 0.78 + y + y0, 0.31 + z0],
          ],
          [r, r * 0.8, 0.01],
          q,
          { k: 'glow', glow: 0.5 + y, seg: 8, steps: 5, occ: false },
        );
    } else if (o.horn !== 9) {
      c.ball(0.16, 0.15, 0.11, s * 0.45, 0.58 + y0, 0.38 + z0, dk, { ...k, b: lite ? 1 : 2, rot: [0, 0, -s * 0.5] });
      if (!lite) c.ball(0.09, 0.085, 0.05, s * 0.46, 0.59 + y0, 0.45 + z0, '#ffa6b4', { k: 'skin', b: 2, occ: false, rot: [0, 0, -s * 0.5] });
    }
  }
}
const W0 = new T.Vector3();
export function animGulper(g, t, o) {
  const G = g.userData,
    u = G.headU || G,
    r = u.rig,
    off = o.off || 0,
    dt = Math.min(0.1, Math.max(0, t - (u.lt ?? t)));
  u.lt = t;
  u.open += ((o.open || 0) - u.open) * (o.snap ? 1 : 1 - Math.pow(0.75, dt * 60));
  // what is it doing? A burp is a snap with the mouth wide open. After one comes a happy sigh.
  const burst = o.snap && (o.open || 0) > 1 ? 1 : 0,
    P = o.pose,
    sx = P?.sx ?? 1,
    sy = P?.sy ?? 1,
    squint = !!P?.squint,
    fat = o.fat || 0;
  if (u.was && !burst) u.sigh = 1.5;
  u.was = burst;
  u.sigh = Math.max(0, (u.sigh || 0) - dt);
  const B = (u.b = near(u.b || 0, burst, dt, burst ? 40 : 7)),
    sigh = Math.min(1, u.sigh * 1.6) * (1 - B),
    full = (u.full = near(u.full || 0, squint ? 1 : 0, dt, 9)),
    shake = B * sin(t * 53),
    shake2 = B * sin(t * 41 + 1.3);
  // weight: how it is moving through the world gives the lag of all its soft bits
  const e = g.matrixWorld.elements,
    wy = e[13],
    vy = dt ? clamp((wy - (u.wy ?? wy)) / dt, -14, 14) : 0;
  u.wy = wy;
  const fall = (u.fall = near(u.fall || 0, vy < -5 ? 1 : 0, dt, 14));
  if (dt && (u.vy || 0) < -4 && vy > -1) {
    const q = ((u.sp ||= {}).land ||= { x: 0, v: 0 });
    q.v = Math.min(5, -u.vy * 0.42);
    if (u.boss && !u.met) {
      u.met = 1;
      u.ta = 2.1;
    }
  }
  u.vy = vy;
  u.ta = Math.max(0, (u.ta || 0) - dt);
  const tada = u.ta ? sstep(1.75, 1.45, u.ta) * sstep(0, 0.45, u.ta) * (1 - full) * (1 - B) : 0,
    land = dt ? spring(u, 'land', 0, dt, 210, 10) : 0,
    flop = dt ? spring(u, 'flop', clamp(-vy * 0.05, -0.55, 0.55), dt, 170, 8) : 0,
    moving = o.moving ? 1 : 0,
    mv = (u.mv = near(u.mv || 0, moving, dt, 10)),
    w1 = t * 9 + off,
    slow = sin(t * 2.6 + off),
    wob = lerp(slow, sin(w1), mv),
    step = Math.abs(cos(w1)) * mv;
  if (!G.seg) {
    const s1 = 1 + fat + wob * 0.02 + land * 0.35 - B * 0.03,
      tremble = full * fat * sin(t * 60) * 0.06;
    u.body.scale.set(s1 * sx + tremble, Math.max(0.5, (1 - wob * 0.025 * (1 - mv * 0.4) + fat * 0.6) * sy - land * 0.45 + B * 0.05 * shake), (1 + fat + land * 0.35) * sx - tremble);
    u.body.rotation.z = sin(w1) * 0.09 * mv + (o.dizzy ? sin(t * 4) * 0.09 : 0) + shake * 0.035;
    u.body.rotation.x = (P?.lean || 0) + shake2 * 0.03 - sigh * 0.03 - tada * 0.14;
    u.body.rotation.y = sin(w1) * 0.07 * mv;
    u.body.position.y = step * 0.05 + (o.happy ? Math.abs(sin(t * 5 + off)) * 0.07 : 0);
  } else
    G.seg.forEach((s, i) => {
      s.position.y = Math.max(0, sin(t * 5 + i * 1.2 + off)) * (o.moving ? 0.22 : 0.06);
      s.rotation.z = sin(t * 5 + i * 1.2 + off + 1) * (o.moving ? 0.1 : 0.03);
    });
  // jaw, tongue, tummy, cheeks
  u.top.rotation.x = -u.open * 0.95 - Math.max(0, sin(t * 2 + off)) * 0.06 - B * 0.07 * sin(t * 47) - sigh * 0.12 - fall * 0.5 - tada * (0.62 + 0.05 * sin(t * 31));
  const lick = clamp(u.open * 2, 0, 1) * (1 - B) * (1 - full);
  u.tongue.rotation.set(u.open * 0.12 - B * (0.25 + 0.22 * sin(t * 38)), lick * sin(t * 1.9 + off) * 0.22, 0);
  u.tongue.position.set(lick * sin(t * 1.9 + off) * 0.05, 0.84 + B * 0.05, 0.08 + B * 0.26 + sigh * 0.16 + (o.dizzy ? 0.2 : 0));
  const jig = dt ? spring(u, 'jig', land * 0.5 + B * 0.3 * sin(t * 22) + fat * 0.4, dt, 260, 7) : 0,
    bb = 1.012 + Math.abs(jig) * 0.14 + slow * 0.01;
  r.belly.scale.set(1 + (bb - 1) * 0.5, bb, 1 + (bb - 1) * 1.1);
  const ck = 0.42 + full * 0.8 + sigh * 0.1 + B * 0.08 * shake;
  r.cL.scale.setScalar(ck);
  r.cR.scale.setScalar(ck);
  r.crest.rotation.set(flop * 0.5 + shake * 0.12, 0, sin(t * 3 + off) * 0.03 + sin(w1) * 0.05 * mv + shake2 * 0.08);
  r.tail.rotation.set(-flop * 0.6, sin(t * (o.happy || mv > 0.5 ? 11 : 2.7) + off) * (0.22 + mv * 0.25), 0);
  // arms and feet
  u.arms.forEach((a, i) => {
    const s = i ? 1 : -1,
      up = o.cheer ? 2.2 + sin(t * 9 + i) * 0.2 : fall * 2.3 + tada * (2.05 + sin(t * 13 + i * 3) * 0.12);
    const goal = up || (u.hold ? 0.02 : 0) || lerp(0.25 + slow * 0.12, 0.35, mv) + full * 0.75 + B * 0.95 + (o.dizzy ? 0.5 + sin(t * 5 + i * 2) * 0.3 : 0) + land * 0.5;
    a.rotation.z = s * (u['a' + i] = near(u['a' + i] ?? goal, goal, dt, 16));
    a.rotation.x = -sin(w1 + i * Math.PI) * 0.6 * mv + B * 0.7 + (u.hold ? -1.35 : 0) - sigh * (i ? 0.75 : 0.2);
  });
  r.hL.rotation.x = r.hR.rotation.x = -0.15 + flop * 0.5 - sigh * 0.4;
  r.hL.rotation.z = -flop * 0.3;
  r.hR.rotation.z = flop * 0.3;
  u.feet.forEach((f, i) => {
    const q = sin(w1 + i * Math.PI);
    f.rotation.x = q * 0.7 * mv + fall * 0.5 - B * 0.12 * (i ? 1 : 0);
    f.position.y = 0.2 + Math.max(0, cos(w1 + i * Math.PI)) * 0.12 * mv;
    f.position.z = 0.04 + q * -0.05 * mv;
  });
  // eyes: look, blink, squint, smile, roll
  const L = o.look,
    bl = (t * 0.9 + off) % 4,
    bl2 = (t * 0.9 + off) % 12,
    blinkNow = bl < 0.13 || (bl2 > 0.25 && bl2 < 0.37);
  if (L) {
    u.lx = near(u.lx ?? L.x, L.x, dt, 14);
    u.ly = near(u.ly ?? L.y, L.y, dt, 14);
  }
  u.eyes.forEach((q, i) => {
    const pu = q.userData.pu,
      k = o.dizzy ? 1 : 0,
      a = t * 9 + i * 2,
      jx = shake * 0.012;
    if (L || k) {
      pu.position.x = clamp((u.lx || 0) * 0.08, -0.08, 0.08) * (1 - k) + cos(a) * 0.055 * k + jx;
      pu.position.y = -0.02 + clamp((u.ly || 0) * 0.06, -0.06, 0.06) * (1 - k) + sin(a) * 0.055 * k;
    }
    const wide = B > 0.4 || fall > 0.4 || tada > 0.4,
      shut = (blinkNow && !wide && u.eyes.length !== 3) || (u.eyes.length === 3 && !wide && (t * 0.9 + off + i * 0.6) % 4 < 0.13);
    const lid = shut ? 1.02 : squint ? 0.74 : o.dizzy ? 0.5 : wide ? 0.02 : sigh > 0.1 ? 0.5 * sigh : o.happy ? 0.03 : 0.03,
      low = shut ? 0.08 : squint ? 0.36 : sigh > 0.1 ? 0.3 * sigh : o.happy ? 0.34 : 0.02;
    q.userData.l = near(q.userData.l ?? lid, lid, dt, shut ? 60 : 24);
    q.userData.w = near(q.userData.w ?? low, low, dt, 20);
    const u1 = r['u' + i].scale,
      w1 = r['w' + i].scale;
    u1.y = Math.max(0.03, q.userData.l);
    w1.y = Math.max(0.03, q.userData.w);
    u1.x = u1.z = 0.5 + 0.5 * sstep(0.03, 0.16, q.userData.l);
    w1.x = w1.z = 0.5 + 0.5 * sstep(0.03, 0.16, q.userData.w);
    const pop = 1 + B * 0.1 + fall * 0.08;
    q.scale.set(pop, pop, 1);
  });
  u.brow.forEach((b, i) => {
    const s = u.brow.length < 2 ? 0 : i ? 1 : -1,
      up = B * 0.05 + fall * 0.06 + tada * 0.05 * sin(t * 16 + i * 3.1) + (o.happy ? 0.03 : 0) + full * -0.03 + sigh * 0.02;
    u.browY ??= b.position.y;
    b.position.y = near(b.position.y, u.browY + up, dt, 20);
    const goal = s * (o.happy || sigh > 0.2 || B > 0.3 ? -0.16 : 0.13) + (s ? 0 : slow * 0.05);
    b.rotation.z = near(b.rotation.z, goal, dt, 14);
  });
  u.boss?.(r, t, { dt, B, full, fall, flop, slow, mv, sigh, land, shake, open: u.open, o });
}
// Blockheads are made of cubes, five in a row like a ten-frame. Knock some off and you can SEE what is left.
export function makeBlockhead(n, o = {}) {
  const [c0, l0] = o.col || FOE_COL[1],
    root = new T.Group(),
    rig = {},
    B = (k, p, x, y, z) => (rig[k] = group(p, x, y, z)),
    S = 0.44,
    real = n <= 20,
    rows = real ? Math.ceil(n / 5) : 4,
    count = real ? n : 20,
    base = 0.36,
    hy = base + rows * S,
    body = B('body', root, 0, 0, 0),
    cubes = [];
  for (let i = 0; i < count; i++) {
    const m = B('q' + i, body, ((i % 5) - 2) * S, base + S / 2 + Math.floor(i / 5) * S, 0);
    let on = true;
    Object.defineProperty(m, 'visible', {
      get: () => on,
      set: (v) => {
        on = v;
        m.scale.setScalar(v ? 1 : 0.0001);
      },
    });
    cubes.push(m);
  } // hiding a cube shrinks it away
  const helm = B('helm', body, 0, hy, 0),
    ey = Math.max(base + S * 0.9, hy - S * 0.62),
    eyes = [-1, 1].map((q, i) => {
      const e = B('e' + i, body, q * 0.34, ey, 0.36);
      e.userData.pu = B('p' + i, e, 0, 0, 0.06);
      return e;
    }),
    feet = [-1, 1].map((q, i) => B('f' + i, body, q * 0.6, 0.26, 0));
  sculpt(
    root,
    rig,
    'block' + [count, c0, l0],
    (c) => {
      cubes.forEach((_, i) => {
        const two = Math.floor(i / 10) % 2,
          col = two ? l0 : c0;
        c.on('q' + i)
          .box(S * 0.96, S * 0.96, S * 0.96, 0, 0, 0, col, { k: 'hide', r: 0.085, b: 2, ao: 0.8, rough: 0.34 })
          .pad(oval(S * 0.29, S * 0.29, 10, 4), 0.03, 0, 0, S * 0.47, two ? c0 : l0, { k: 'gloss', bev: 0.012, bs: 1, occ: false });
      });
      const M = '#56627c',
        M2 = '#76839e';
      c.on('helm')
        .box(2.36, 0.3, 0.68, 0, 0.14, 0, M, { k: 'metal', r: 0.11, b: 2 })
        .box(2.42, 0.08, 0.74, 0, 0.02, 0, '#ffc03a', { k: 'gold', r: 0.035, b: 1 })
        .box(1.24, 0.34, 0.6, 0, 0.4, 0, M2, { k: 'metal', r: 0.15, b: 3 })
        .tube(
          [
            [0, 0.55, 0],
            [0, 0.66, 0],
          ],
          0.1,
          '#ffc03a',
          { k: 'gold', seg: 12, steps: 1 },
        )
        .ball(0.14, 0.15, 0.14, 0, 0.75, 0, '#ff5a3c', { k: 'gloss', b: 3, glow: 0.15 });
      for (const x of [-1.05, -0.78, 0.78, 1.05]) bead(c, x, 0.15, 0.345, 0.045, '#dfe6f1', 'metal');
      for (const s of [-1, 1])
        c.tube(
          [
            [s * 1.12, 0.16, 0],
            [s * 1.34, 0.24, 0],
            [s * 1.42, 0.46, 0],
          ],
          [0.12, 0.1, 0.02],
          '#fff1d0',
          { k: 'horn', seg: 10, steps: 6 },
        );
      for (const i of [0, 1]) {
        const s = i ? 1 : -1;
        c.on('e' + i)
          .box(0.4, 0.42, 0.34, 0, 0, -0.1, '#ffffff', { k: 'eye', r: 0.115, b: 3, occ: false, grad: 0.05 })
          .pad(oval(0.235, 0.245, 18, 3.2), 0.2, 0, 0, -0.13, mul(c0, 0.6), { k: 'hide', bev: 0.05, occ: false })
          .tube(
            [
              [-s * 0.2, 0.24, 0.06],
              [0, 0.29, 0.09],
              [s * 0.21, 0.29, 0.03],
            ],
            [0.04, 0.052, 0.03],
            '#3b4358',
            { k: 'hair', seg: 7, steps: 5, occ: false },
          );
        c.on('p' + i)
          .pad(oval(0.1, 0.12, 14, 2.4), 0.03, 0, 0, 0.02, '#171426', { k: 'ink', bev: 0.012, puff: 0.01, occ: false, ao: 0 })
          .ball(0.035, 0.04, 0.014, 0.035, 0.05, 0.04, '#ffffff', { k: 'shine', b: 1, occ: false, ao: 0 });
        c.on('f' + i)
          .box(0.52, 0.28, 0.58, 0, -0.11, 0.05, M, { k: 'rubber', r: 0.12, b: 2 })
          .box(0.56, 0.08, 0.62, 0, -0.22, 0.05, '#39435a', { k: 'rubber', r: 0.035, b: 1 })
          .box(0.4, 0.1, 0.12, 0, -0.1, 0.32, M2, { k: 'metal', r: 0.045, b: 1, occ: false });
      }
    },
    { reach: 1.6 },
  );
  root.userData = { rig, body, cubes, helm, eyes, feet, arms: [], hy, S, kind: 'blockhead', open: 0, s: 1 };
  return root;
}
export function makeWorm(o = {}) {
  // counting caterpillar
  const [c0, l0, ac] = o.col || FOE_COL[2],
    root = new T.Group(),
    rig = {},
    seg = [];
  for (let i = 0; i < 4; i++) seg.push((rig['s' + i] = group(root, (i - 1.5) * 0.98, 0, 0)));
  sculpt(
    root,
    rig,
    'worm' + [c0, l0, ac],
    (c) => {
      for (let i = 0; i < 4; i++) {
        const a = i % 2 ? l0 : c0,
          b = i % 2 ? c0 : l0;
        c.on('s' + i)
          .box(0.98, 0.88, 0.9, 0, 0.52, 0, a, { k: 'plush', r: 0.36, b: 3, n: 1, grad: 0.22 })
          .ring(0.4, 0.05, 0, 0.52, 0, b, { k: 'plush', rot: [0, 0, 1.5708], seg: 22, sides: 6, occ: false })
          .tube(
            [
              [0, 0.94, 0],
              [0.02, 1.06, 0],
              [0.09, 1.12, 0],
            ],
            [0.06, 0.04, 0.012],
            ac,
            { k: 'plush', seg: 6, steps: 3, occ: false },
          );
        for (const [x, z] of [
          [-0.24, 0.22],
          [0.24, 0.22],
          [-0.24, -0.22],
          [0.24, -0.22],
        ])
          c.ball(0.13, 0.1, 0.15, x, 0.09, z, '#7a5a3a', { k: 'rubber', b: 2 });
        if (i === 0)
          c.tube(
            [
              [-0.42, 0.55, 0],
              [-0.62, 0.68, 0],
              [-0.68, 0.84, 0],
            ],
            [0.13, 0.09, 0.02],
            ac,
            { k: 'plush', seg: 8, steps: 5 },
          );
      }
    },
    { reach: 1.5 },
  );
  const hd = makeGulper({ col: [c0, l0, ac], size: 0.8, horn: 2, noTail: 1, tag: 'nt' });
  hd.position.set(2.7, 0, 0.1);
  root.add(hd);
  root.userData = { ...hd.userData, body: root, seg, hd, kind: 'worm', s: 1, headU: hd.userData };
  return root;
}
export function makeBlabber(o) {
  // a Gulper with a story book
  const g = makeGulper({
    ...o,
    eyes: 2,
    horn: 3,
    tag: 'book',
    bones: { book: ['body', 0, 0.42, 0.76] },
    extra: (c) => {
      c.on('book');
      for (const s of [-1, 1]) {
        c.box(0.52, 0.7, 0.05, s * 0.255, 0, 0.0, '#c9343f', { k: 'leather', r: 0.022, b: 1, rot: [0, s * 0.2, 0] }).box(0.47, 0.62, 0.07, s * 0.25, 0, -0.045, '#fffaf0', {
          k: 'cloth',
          r: 0.03,
          b: 1,
          rot: [0, s * 0.2, 0],
          occ: false,
        });
        for (const y of [-0.29, 0.29]) c.box(0.12, 0.12, 0.06, s * 0.44, y, -0.036, '#ffc834', { k: 'gold', r: 0.025, b: 1, rot: [0, s * 0.2, 0], occ: false });
      }
      c.box(0.09, 0.72, 0.08, 0, 0, 0.03, '#a3242f', { k: 'leather', r: 0.035, b: 1 });
      starPad(c, 0.26, 0.02, -0.02, 0.15, '#ffc834', { k: 'gold', rot: [0, 0.2, 0], deep: 0.05 });
      c.pad(oval(0.14, 0.17, 16), 0.05, -0.26, 0.02, -0.02, '#ffc834', { k: 'gold', bev: 0.02, bs: 1, rot: [0, -0.2, 0], occ: false }).tube(
        [
          [0.06, 0.33, -0.05],
          [0.07, 0.42, -0.02],
          [0.1, 0.5, 0.02],
        ],
        [0.03, 0.03, 0.03],
        '#39c5ff',
        { k: 'cloth', seg: 5, steps: 3, flat: [1, 0.2], occ: false },
      );
      c.on('top');
      for (const s of [-1, 1])
        c.tube(
          Array.from({ length: 21 }, (_, i) => {
            const a = (i / 20) * TAU,
              q = oval(0.285, 0.3, 20, 3.2)[i % 20];
            return [s * 0.25 + q[0], 0.38 + q[1], 1.235];
          }),
          0.033,
          '#2b3358',
          { k: 'gloss', seg: 7, steps: 30, occ: false },
        ).tube(
          [
            [s * 0.53, 0.42, 1.23],
            [s * 0.7, 0.44, 1.05],
            [s * 0.745, 0.42, 0.6],
          ],
          [0.032, 0.026, 0.024],
          '#2b3358',
          { k: 'gloss', seg: 6, steps: 7, occ: false },
        );
      c.tube(
        [
          [-0.05, 0.42, 1.24],
          [0, 0.45, 1.26],
          [0.05, 0.42, 1.24],
        ],
        0.03,
        '#2b3358',
        { k: 'gloss', seg: 6, steps: 3, occ: false },
      );
    },
  });
  g.userData.rig.book.rotation.x = -0.35;
  g.userData.hold = 1;
  return g;
}
// Every boss has its own outfit, so you know who it is from across the island.
export const BOSS = [
  { horn: 9, eyes: 2, browY: 0.61, browZ: 1.17 },
  { horn: 9, eyes: 2, browY: 0.6, browZ: 1.17 },
  { horn: 2, eyes: 3, hide: 'scale' },
  { horn: 9, eyes: 2, hide: 'plush', noBrow: 1, bald: 1 },
  { horn: 9, eyes: 1, browY: 0.7, browZ: 1.17 },
  { horn: 9, eyes: 2, browY: 0.61, browZ: 1.17 },
];
const WEAR = [
  {
    // Big Burpo: a cap on sideways, a bib and a fork
    bones: { hat: ['top', 0, 0.74, 0.42, 1.3, 0.55], fork: ['hR', 0, -0.08, 0.08] },
    draw(c, [, l]) {
      c.on('hat');
      HAT.cap(c);
      c.on('belly').hull(
        LOW.slice(2, 6).map((r) => ({ ...r, y: r.y - 0.45 })),
        0,
        0,
        0,
        '#ffffff',
        { k: 'cloth', e: 3.4, off: 0.05, thick: 0.03, span: (t) => 0.12 + 0.56 * Math.pow(t, 0.55), seg: 12, steps: 8, occ: false },
      );
      const edge = (s) =>
        Array.from({ length: 8 }, (_, i) =>
          onHull(
            LOW.slice(2, 6).map((r) => ({ ...r, y: r.y - 0.45 })),
            3.4,
            i / 7,
            s * (0.12 + 0.56 * Math.pow(i / 7, 0.55)),
            0.036,
          ),
        );
      for (const s of [-1, 1]) c.tube(edge(s), 0.022, '#ee3b30', { k: 'cloth', seg: 5, steps: 12, occ: false });
      starPad(c, 0.02, 0.16, 0.668, 0.1, '#ee3b30', { k: 'cloth', deep: 0.025 });
      for (const [x, y, r] of [
        [-0.21, 0.09, 0.055],
        [-0.17, 0.02, 0.03],
        [0.22, 0.2, 0.035],
      ])
        c.ball(r, r * 0.8, 0.014, x, y, 0.655, '#ff8a2e', { k: 'gloss', b: 2, occ: false });
      c.ball(0.05, 0.05, 0.02, 0, -0.2, 0.6, mul(l, 0.6), { b: 2, occ: false });
      for (const s of [-1, 1])
        c.on('top')
          .ball(0.1, 0.17, 0.15, s * 0.71, 0.4, 0.42, '#7a4fe6', { k: 'hide', b: 3 })
          .ball(0.05, 0.1, 0.09, s * 0.76, 0.4, 0.47, '#ffa6b4', { k: 'skin', b: 2, occ: false });
      c.on('fork')
        .tube(
          [
            [0, -0.2, 0],
            [0, 0.42, 0],
          ],
          0.032,
          '#d7dfeb',
          { k: 'metal', seg: 8, steps: 1 },
        )
        .box(0.24, 0.07, 0.05, 0, 0.44, 0, '#d7dfeb', { k: 'metal', r: 0.025, b: 1 });
      for (const x of [-0.095, 0, 0.095])
        c.tube(
          [
            [x, 0.45, 0],
            [x, 0.66, 0.02],
          ],
          [0.026, 0.016],
          '#d7dfeb',
          { k: 'metal', seg: 6, steps: 1 },
        );
      c.ball(0.09, 0.075, 0.08, 0, 0.7, 0.02, '#a5542b', { k: 'leather', b: 2 }).ball(0.05, 0.02, 0.05, 0.02, 0.77, 0.03, '#ff5a3c', { k: 'gloss', b: 1, occ: false });
    },
    move(r, t, q) {
      r.fork.rotation.set(0.25 + q.flop * 0.6, 0, -0.55 - r.aR.rotation.z * 0.6 + Math.sin(t * 1.7) * 0.1 + q.shake * 0.4);
      r.hat.position.y = 0.74 + Math.max(0, q.flop) * 0.16 + q.B * 0.07 * Math.abs(Math.sin(t * 40));
      r.hat.rotation.set(q.flop * 0.12 - 0.13, 0.55, q.shake * 0.07);
      if (q.mv < 0.2 && !q.B && !q.full && !q.o.cheer) {
        const pat = Math.max(0, Math.sin(t * 0.55) - 0.5) * 2;
        r.aL.rotation.x -= pat * (0.75 + 0.25 * Math.sin(t * 9));
        r.aL.rotation.z *= 1 - pat * 1.5;
      }
    },
  },
  {
    // Captain Gulpbeard: hat, patch, beard, hook
    bones: { hat: ['top', 0, 0.69, 0.42], beard: ['body', 0, 0.62, 0.52], ear: ['top', -0.71, 0.18, 0.5] },
    draw(c) {
      const N = '#222b47',
        G = '#ffc834';
      c.on('hat').hull(cup(0.5, 0.42, 0.44, -0.04), 0, 0, 0.0, N, { k: 'leather', e: 3, seg: 24, steps: 7 });
      const flap = loop(
        [
          [-0.98, -0.02],
          [-0.5, -0.13],
          [0, -0.16],
          [0.5, -0.13],
          [0.98, -0.02],
          [1.02, 0.16],
          [0.62, 0.3],
          [0, 0.56],
          [-0.62, 0.3],
          [-1.02, 0.16],
        ],
        34,
      );
      for (const [z, rx, f] of [
        [0.42, -0.16, 1],
        [-0.4, 0.2, -1],
      ]) {
        c.pad(flap, 0.1, 0, 0.0, z, N, {
          k: 'leather',
          bev: 0.045,
          bs: 2,
          rings: [0.4, 0.75],
          rot: [rx, 0, 0],
          warp: (v) => {
            v[2] -= f * v[0] * v[0] * 0.32;
          },
        });
        if (f > 0)
          c.tube(
            [...flap, flap[0]].map(([x, y]) => [x * 0.985, y * 0.985 + 0.0, z + 0.05 - x * x * 0.31 + y * Math.sin(-rx) * -1 - (y + 0.05) * 0.02]),
            0.03,
            G,
            { k: 'gold', seg: 6, steps: 46, occ: false },
          );
      }
      c.ball(0.15, 0.14, 0.06, 0, 0.15, 0.47, '#fffdf2', { k: 'tooth', b: 3, occ: false }).box(0.15, 0.08, 0.09, 0, 0.045, 0.485, '#fffdf2', { k: 'tooth', r: 0.03, occ: false });
      for (const s of [-1, 1])
        c.ball(0.033, 0.042, 0.02, s * 0.055, 0.155, 0.527, N, { b: 1, occ: false, ao: 0 }).tube(
          [
            [s * 0.13, 0.0, 0.475],
            [s * 0.26, -0.05, 0.46],
          ],
          0.026,
          '#fffdf2',
          { k: 'tooth', seg: 6, steps: 1, occ: false },
        );
      c.tube(
        [
          [-0.045, 0.09, 0.532],
          [0, 0.072, 0.538],
          [0.045, 0.09, 0.532],
        ],
        0.009,
        N,
        { seg: 4, steps: 4, occ: false, ao: 0 },
      );
      c.tube(
        [
          [0.55, 0.12, 0.1],
          [0.78, 0.5, 0.0],
          [0.74, 0.82, -0.14],
          [0.54, 0.96, -0.24],
        ],
        [0.05, 0.13, 0.11, 0.015],
        '#ff5a3c',
        { k: 'plush', seg: 8, steps: 9, flat: [0.35, 1.2], up: [1, 0, 0.2] },
      );
      c.on('top')
        .pad(oval(0.24, 0.25, 16, 2.6), 0.07, -0.23, 0.36, 1.21, '#161c33', { k: 'leather', bev: 0.03, puff: 0.02, occ: false })
        .tube(
          [
            [-0.44, 0.5, 1.18],
            [-0.68, 0.5, 0.95],
            [-0.72, 0.5, 0.5],
          ],
          0.028,
          '#161c33',
          { k: 'leather', seg: 5, steps: 6, occ: false },
        )
        .tube(
          [
            [-0.05, 0.5, 1.2],
            [0.24, 0.6, 1.16],
            [0.5, 0.58, 1.02],
          ],
          0.028,
          '#161c33',
          { k: 'leather', seg: 5, steps: 6, occ: false },
        );
      c.on('ear').ring(0.09, 0.025, -0.01, -0.07, 0, G, { k: 'gold', rot: [0, 0, 1.5708], seg: 18, sides: 6 });
      const H = ['#4a3526', '#5b4231', '#3d2b1f'];
      c.on('beard');
      for (let y = 0; y < 3; y++)
        for (let i = 0; i < 6 - y; i++) {
          const x = (i - (5 - y) / 2) * 0.225,
            r = 0.15 - y * 0.008;
          c.ball(r, r * 1.15, r * 0.85, x, 0.08 - y * 0.17, 0.1 - x * x * 0.28 + (y === 1 ? 0.035 : 0), H[(i + y) % 3], { k: 'wool', b: 2 });
        }
      for (const s of [-1, 1]) {
        c.tube(
          [
            [s * 0.12, -0.36, 0.1],
            [s * 0.15, -0.5, 0.13],
            [s * 0.13, -0.6, 0.12],
          ],
          [0.08, 0.06, 0.02],
          H[0],
          { k: 'wool', seg: 8, steps: 4 },
        )
          .ring(0.062, 0.02, s * 0.145, -0.47, 0.125, G, { k: 'gold', seg: 12, sides: 5, occ: false })
          .tube(
            [
              [s * 0.05, 0.2, 0.16],
              [s * 0.28, 0.17, 0.18],
              [s * 0.5, 0.26, 0.04],
              [s * 0.6, 0.38, -0.06],
            ],
            [0.075, 0.085, 0.055, 0.012],
            H[1],
            { k: 'wool', seg: 8, steps: 8, occ: false },
          );
      }
      c.on('hR')
        .spin(
          [
            [0.12, -0.02],
            [0.13, -0.1],
            [0.06, -0.18],
            [0.001, -0.19],
          ].reverse(),
          0,
          0,
          0,
          G,
          { k: 'gold', seg: 16 },
        )
        .tube(
          [
            [0, -0.16, 0],
            [0, -0.3, 0],
            [0.02, -0.44, 0.06],
            [0.03, -0.42, 0.18],
            [0.02, -0.3, 0.2],
          ],
          [0.045, 0.042, 0.042, 0.036, 0.014],
          '#dbe2ee',
          { k: 'metal', seg: 8, steps: 12 },
        );
      c.on('body')
        .hull(
          [
            { y: 0.24, w: 0.6, d: 0.5 },
            { y: 0.36, w: 0.685, d: 0.585, z: 0.015 },
          ],
          0,
          0,
          0,
          '#6b3c18',
          { k: 'leather', e: 3.4, off: 0.025, thick: 0.04, seg: 32, steps: 2, occ: false },
        )
        .box(0.26, 0.2, 0.06, 0, 0.29, 0.615, G, { k: 'gold', r: 0.04, occ: false });
    },
    move(r, t, q) {
      r.hat.position.y = 0.69 + Math.max(0, q.flop) * 0.16 + q.B * 0.06 * Math.abs(Math.sin(t * 39));
      r.hat.rotation.set(q.flop * 0.12, 0, q.shake * 0.06);
      r.beard.rotation.set(-q.open * 0.12 + q.B * 0.5 + 0.12 * q.B * Math.sin(t * 44) + q.flop * 0.3, 0, Math.sin(t * 1.6) * 0.04 + q.shake * 0.1);
      r.ear.rotation.x = Math.sin(t * 2.3) * 0.15 + q.flop;
      r.e0.visible = true;
      if (q.mv < 0.2 && !q.B) r.hR.rotation.x += Math.max(0, Math.sin(t * 0.7)) * -0.7;
    },
  },
  {
    // Gloopzilla: a crest of fins, a long tail, and arm floaties
    noTail: 1,
    bones: { t1: ['body', 0.1, 0.42, -0.45], t2: ['t1', 0.42, -0.02, -0.18], t3: ['t2', 0.42, -0.02, 0.06], t4: ['t3', 0.26, 0.0, 0.32], fin: ['top', 0, 0.52, 0.46] },
    draw(c, [col, l]) {
      const k = { k: 'scale' },
        F = '#c8ffe6',
        fin = (x, y, z, h, w, q, o = {}) =>
          c.pad(
            loop(
              [
                [-w, 0],
                [w, 0],
                [w * 0.85, h * 0.45],
                [w * 0.1, h],
                [-w * 0.7, h * 0.7],
                [-w * 1.1, h * 0.3],
              ],
              14,
            ),
            0.1,
            x,
            y,
            z,
            q,
            { k: 'horn', bev: 0.045, bs: 2, rot: [0, -1.5708 + (o.ry || 0), 0], ...o, ...(o.rz ? { rot: [0, -1.5708, o.rz] } : {}) },
          );
      c.on('fin');
      for (let i = 0; i < 5; i++) {
        const h = [0.5, 0.74, 0.8, 0.62, 0.42][i];
        fin(0, 0.0 - (i > 3 ? 0.08 : 0), 0.4 - i * 0.24, h, 0.19, i % 2 ? F : l);
        if (i > 0 && i < 4)
          for (const s of [-1, 1])
            c.tube(
              [
                [s * 0.34, -0.02, 0.4 - i * 0.24],
                [s * 0.42, 0.24, 0.32 - i * 0.24],
              ],
              [0.09, 0.015],
              F,
              { k: 'horn', seg: 8, steps: 2 },
            );
      }
      const joint = (n, a, b, r1, r2, h) => {
        c.on(n).tube([[0, 0, 0], a, b], [r1, (r1 + r2) / 2, r2], col, { ...k, seg: 14, steps: 5, c2: mul(col, 0.75) });
        if (h) fin(b[0] * 0.55, r1 * 0.62, b[2] * 0.55, h, 0.11, l, { ry: Math.atan2(b[0], b[2]) * 1 + 1.57 - 1.57 });
      };
      joint('t1', [0.2, 0, -0.12], [0.42, -0.02, -0.18], 0.33, 0.28, 0.26);
      joint('t2', [0.22, -0.01, 0.0], [0.42, -0.02, 0.06], 0.28, 0.22, 0.22);
      joint('t3', [0.18, 0, 0.12], [0.26, 0, 0.32], 0.22, 0.15, 0.18);
      c.on('t4')
        .tube(
          [
            [0, 0, 0],
            [0.02, 0.06, 0.16],
            [0, 0.2, 0.26],
          ],
          [0.15, 0.11, 0.05],
          col,
          { ...k, seg: 11, steps: 6 },
        )
        .pad(
          loop(
            [
              [-0.02, -0.02],
              [0.18, 0.06],
              [0.24, 0.26],
              [0, 0.2],
              [-0.24, 0.26],
              [-0.18, 0.06],
            ],
            18,
          ),
          0.08,
          0,
          0.2,
          0.27,
          l,
          { k: 'horn', bev: 0.035, rot: [0.5, 0, 0] },
        );
      for (const t of ['L', 'R']) {
        const s = t === 'L' ? -1 : 1;
        c.on('a' + t)
          .ring(0.15, 0.075, s * 0.06, -0.12, 0, '#ff8a2e', { k: 'gloss', seg: 20, sides: 8, rot: [0, 0, s * 0.35], tall: 1.2 })
          .box(0.09, 0.02, 0.06, s * 0.27, -0.13, 0, '#ffffff', { k: 'gloss', r: 0.01, b: 1, occ: false });
      }
    },
    move(r, t, q) {
      const w = 1 + q.mv;
      r.t1.rotation.y = Math.sin(t * 1.8 * w) * 0.16;
      r.t2.rotation.y = Math.sin(t * 1.8 * w - 0.7) * 0.22;
      r.t3.rotation.y = Math.sin(t * 1.8 * w - 1.4) * 0.3;
      r.t4.rotation.set(Math.sin(t * 2.3) * 0.2 + q.flop, Math.sin(t * 1.8 * w - 2.1) * 0.35, 0);
      r.fin.rotation.set(q.flop * 0.14 + q.shake * 0.05, 0, Math.sin(t * 2.1) * 0.02 + q.shake * 0.08);
      r.fin.scale.y = 1 + q.B * 0.12 + q.full * 0.08;
    },
  },
  {
    // The Abominable Snack-Man: fur, a snowy head and an ice cream
    bones: { snow: ['top', 0, 0.62, 0.46], cone: ['hL', -0.02, -0.06, 0.12], scarf: ['body', 0, 0.83, 0.5] },
    draw(c, [, l]) {
      const W = ['#ffffff', '#e6f0fb', '#f5faff'],
        tuft = (x, y, z, r, d, q) =>
          c.tube(
            [
              [x, y, z],
              [x + d[0] * 0.5, y + d[1] * 0.5, z + d[2] * 0.5],
              [x + d[0], y + d[1], z + d[2]],
            ],
            [r, r * 0.8, 0.012],
            q,
            { k: 'plush', seg: 7, steps: 4 },
          );
      c.on('body');
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU,
          p = onHull(LOW, 3.4, 0.22, a);
        if (Math.abs(a - Math.PI) > 2.6) continue;
        tuft(p[0] * 0.95, p[1] + 0.1, p[2] * 0.95, 0.15, [sin(a) * 0.12, -0.2, cos(a) * 0.12], W[i % 3]);
      }
      for (const s of [-1, 1])
        for (const [y, z] of [
          [0.6, 0.1],
          [0.5, -0.25],
          [0.66, -0.2],
        ])
          tuft(s * 0.64, y, z, 0.12, [s * 0.14, -0.18, -0.02], W[1]);
      c.on('snow')
        .hull(
          [
            { y: -0.12, w: 0.7, d: 0.6 },
            { y: 0.02, w: 0.72, d: 0.62 },
            { y: 0.16, w: 0.58, d: 0.5 },
            { y: 0.22, w: 0.02, d: 0.02 },
          ],
          0,
          0,
          0,
          W[0],
          {
            k: 'wool',
            e: 3,
            seg: 28,
            steps: 8,
            warp: (v) => {
              const a = Math.atan2(v[0], v[2]);
              if (v[1] < 0.02) v[1] += sin(a * 7) * 0.05;
            },
          },
        )
        .ball(0.3, 0.24, 0.27, -0.24, 0.2, -0.06, W[1], { k: 'wool', b: 3 })
        .ball(0.32, 0.27, 0.28, 0.17, 0.24, 0.0, W[0], { k: 'wool', b: 3 })
        .ball(0.17, 0.17, 0.17, 0.0, 0.46, -0.04, W[2], { k: 'wool', b: 3 });
      for (const s of [-1, 1]) {
        tuft(s * 0.16, 0.02, 0.62, 0.105, [s * 0.36, 0.05, 0.02], W[0]);
        tuft(s * 0.3, 0.05, 0.6, 0.09, [s * 0.28, 0.12, -0.02], W[2]);
        c.on('top')
          .ball(0.13, 0.17, 0.13, s * 0.71, 0.34, 0.46, W[1], { k: 'wool', b: 2 })
          .ball(0.05, 0.09, 0.06, s * 0.81, 0.34, 0.5, l, { k: 'skin', b: 2, occ: false })
          .on('snow');
      }
      c.on('scarf')
        .hull(
          [
            { y: -0.08, w: 0.7, d: 0.6, z: -0.49 },
            { y: 0.05, w: 0.71, d: 0.61, z: -0.49 },
          ],
          0,
          -0.13,
          0,
          '#ff4d5e',
          { k: 'knit', e: 3.4, off: 0.03, thick: 0.05, open: () => 0.0001, seg: 32, steps: 2, occ: false },
        )
        .box(0.2, 0.42, 0.07, 0.36, -0.36, 0.2, '#ff4d5e', { k: 'knit', r: 0.03, n: 3, rot: [-0.1, 0.25, 0.1] });
      for (let i = 0; i < 4; i++)
        c.tube(
          [
            [0.33 + i * 0.045, -0.56, 0.22],
            [0.335 + i * 0.045, -0.64, 0.23],
          ],
          0.018,
          '#ffffff',
          { k: 'knit', seg: 5, steps: 1, occ: false },
        );
      c.on('cone')
        .tube(
          [
            [0, -0.2, 0],
            [0, 0.24, 0],
          ],
          [0.03, 0.17],
          '#e0a050',
          { k: 'cloth', seg: 14, steps: 2, cap: 1 },
        )
        .ball(0.23, 0.2, 0.23, 0, 0.34, 0, '#ff9ac4', { k: 'smooth', b: 4, rough: 0.35 })
        .ball(0.19, 0.17, 0.19, 0.01, 0.56, 0, '#fff6e0', { k: 'smooth', b: 3, rough: 0.35 })
        .ball(0.06, 0.06, 0.06, 0.02, 0.75, 0, '#ff3b5f', { k: 'gloss', b: 2 })
        .tube(
          [
            [0.02, 0.79, 0],
            [0.06, 0.88, 0],
          ],
          0.01,
          '#4f9a4a',
          { seg: 4, steps: 1, occ: false },
        )
        .ring(0.19, 0.04, 0, 0.235, 0, '#ff9ac4', { k: 'smooth', seg: 16, sides: 5, rough: 0.35 });
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          y = 0.5 + (i % 4) * 0.045,
          R = 0.19 * Math.sqrt(Math.max(0.1, 1 - Math.pow((y - 0.56) / 0.18, 2)));
        c.box(0.018, 0.05, 0.018, 0.01 + sin(a) * R, y + 0.03, cos(a) * R, ['#39c5ff', '#ffcf3f', '#5fe08a'][i % 3], { k: 'gloss', r: 0.007, b: 1, rot: [a, a, 0.7], occ: false });
      }
    },
    move(r, t, q) {
      const eat = q.mv < 0.2 && !q.B && !q.full && !q.o.cheer ? sstep(0.35, 0.7, Math.sin(t * 0.8)) : 0;
      r.aL.rotation.x -= 0.5 + eat * 0.9;
      r.aL.rotation.z = lerp(r.aL.rotation.z, 0.35, eat * 0.8);
      r.cone.rotation.set(0.6 + eat * 0.35, 0, -r.aL.rotation.z * 0.8 + q.shake * 0.2);
      r.snow.position.y = 0.62 + Math.max(0, q.flop) * 0.1 + q.B * 0.05 * Math.abs(Math.sin(t * 38));
      r.snow.rotation.z = q.shake * 0.05;
      r.scarf.rotation.z = Math.sin(t * 1.7) * 0.015;
    },
  },
  {
    // Sir Scorch-a-Lot: knight's helmet, a flame on top, a shield and a wooden spoon
    bones: { visor: ['top', 0, 0.66, 0.5], flame: ['top', 0, 0.95, 0.34], shield: ['aL', -0.24, -0.16, 0.42], spoon: ['hR', 0, -0.08, 0.1] },
    draw(c) {
      const M = '#9aa8be',
        D = '#5d6a83',
        G = '#ffc034';
      c.on('visor').hull(
        [
          { y: -0.2, w: 0.72, d: 0.62 },
          { y: 0.0, w: 0.755, d: 0.655 },
          { y: 0.18, w: 0.7, d: 0.6 },
          { y: 0.32, w: 0.46, d: 0.4 },
          { y: 0.36, w: 0.02, d: 0.02 },
        ],
        0,
        0,
        0,
        M,
        {
          k: 'metal',
          e: 3.2,
          seg: 32,
          steps: 10,
          warp: (v) => {
            if (v[1] < -0.02 && v[2] > 0.2) v[1] += 0.17 * sstep(0.2, 0.5, v[2]) * (1 - Math.abs(v[0]) * 0.6);
          },
        },
      );
      c.tube(
        Array.from({ length: 13 }, (_, i) => {
          const a = (i / 12 - 0.5) * 2.7,
            p = onHull(
              [
                { y: 0, w: 0.755, d: 0.655 },
                { y: 0, w: 0.755, d: 0.655 },
              ],
              3.2,
              0,
              a,
              0.01,
            );
          return [p[0], 0.0 + 0.04 * cos(a), p[2]];
        }),
        0.045,
        G,
        { k: 'gold', seg: 7, steps: 26, occ: false },
      ).box(0.12, 0.13, 1.16, 0, 0.29, 0.02, D, {
        k: 'metal',
        r: 0.05,
        n: 5,
        warp: (v) => {
          v[1] -= v[2] * v[2] * 0.52;
        },
      });
      for (const s of [-1, 1]) {
        c.box(0.12, 0.56, 0.46, s * 0.7, -0.38, 0.22, M, { k: 'metal', r: 0.055, b: 2 }).ball(0.09, 0.09, 0.09, s * 0.765, -0.02, 0.05, G, { k: 'gold', b: 2 });
        for (const y of [-0.24, -0.38, -0.52]) bead(c, s * 0.765, y, 0.36, 0.026, '#e4eaf4', 'metal', { b: 1 });
      }
      c.box(0.94, 0.12, 0.16, 0, 0.1, 0.68, D, {
        k: 'metal',
        r: 0.05,
        rot: [0.3, 0, 0],
        n: 3,
        warp: (v) => {
          v[2] -= v[0] * v[0] * 0.3;
        },
      });
      for (let i = 0; i < 5; i++) c.box(0.05, 0.06, 0.03, (i - 2) * 0.16, 0.1, 0.755 - Math.abs(i - 2) * 0.03, '#232c42', { r: 0.012, b: 1, occ: false, ao: 0 });
      c.on('flame');
      for (const [q, r, y, h, g] of [
        ['#ff4a1a', 0.2, 0, 0.62, 0.55],
        ['#ff8a1f', 0.15, 0.02, 0.8, 0.75],
        ['#ffc628', 0.1, 0.05, 0.62, 0.95],
        ['#fff3b0', 0.055, 0.08, 0.42, 1],
      ]) {
        c.tube(
          [
            [0, y, 0],
            [0, y + h * 0.35, -0.02],
            [0.02, y + h * 0.7, -0.1],
            [0, y + h, -0.24],
          ],
          [r * 0.8, r, r * 0.6, 0.012],
          q,
          { k: 'flame', glow: g, seg: 9, steps: 7, occ: false },
        );
      }
      for (const s of [-1, 1])
        c.tube(
          [
            [s * 0.1, 0.02, -0.06],
            [s * 0.2, 0.24, -0.12],
            [s * 0.16, 0.42, -0.24],
          ],
          [0.11, 0.08, 0.01],
          '#ff6a1a',
          { k: 'flame', glow: 0.6, seg: 8, steps: 5, occ: false },
        );
      const sh = loop(
        [
          [-0.42, 0.46],
          [0, 0.52],
          [0.42, 0.46],
          [0.44, 0.05],
          [0.28, -0.34],
          [0, -0.58],
          [-0.28, -0.34],
          [-0.44, 0.05],
        ].reverse(),
        28,
      );
      c.on('shield')
        .pad(sh, 0.13, 0, 0, 0, M, {
          k: 'metal',
          bev: 0.05,
          bs: 2,
          rings: [0.4, 0.75],
          warp: (v) => {
            v[2] -= v[0] * v[0] * 0.35;
          },
        })
        .pad(
          sh.map(([x, y]) => [x * 0.82, y * 0.82]),
          0.06,
          0,
          0,
          0.055,
          '#c8232f',
          {
            k: 'gloss',
            bev: 0.02,
            bs: 1,
            rings: [0.4, 0.75],
            occ: false,
            warp: (v) => {
              v[2] -= v[0] * v[0] * 0.35;
            },
          },
        );
      c.pad(
        loop(
          [
            [-0.14, -0.02],
            [0.14, -0.02],
            [0.1, -0.26],
            [-0.1, -0.26],
          ].reverse(),
          16,
        ),
        0.05,
        0,
        0.02,
        0.105,
        '#ffe2a8',
        { k: 'cloth', bev: 0.015, bs: 1, occ: false },
      )
        .ball(0.17, 0.12, 0.045, 0, 0.04, 0.11, G, { k: 'gloss', b: 3, occ: false })
        .ball(0.12, 0.1, 0.04, 0, 0.14, 0.115, G, { k: 'gloss', b: 2, occ: false })
        .ball(0.045, 0.045, 0.04, 0, 0.25, 0.115, '#ff5a7a', { k: 'gloss', b: 2, occ: false });
      for (const [x, y] of [
        [-0.34, 0.38],
        [0.34, 0.38],
        [-0.36, 0.0],
        [0.36, 0.0],
        [0, -0.5],
      ])
        bead(c, x, y, 0.065 - x * x * 0.35, 0.035, G, 'gold');
      c.on('spoon')
        .tube(
          [
            [0, -0.2, 0],
            [0, 0.55, 0],
          ],
          0.042,
          '#b9793f',
          { k: 'wood', seg: 9, steps: 1 },
        )
        .ball(0.15, 0.2, 0.07, 0, 0.72, 0, '#c98a4e', { k: 'wood', b: 3 })
        .ball(0.11, 0.15, 0.03, 0, 0.72, 0.055, '#8f5a2c', { k: 'wood', b: 2, occ: false });
      for (const t of ['L', 'R']) c.on('a' + t).ball(0.2, 0.15, 0.19, (t === 'L' ? -1 : 1) * 0.03, 0.02, 0, M, { k: 'metal', b: 3 });
    },
    move(r, t, q) {
      const a = 1 + 0.1 * Math.sin(t * 13) + 0.06 * Math.sin(t * 23),
        u = 1 + q.full * 0.35 + q.B * 0.9;
      r.flame.scale.set((0.94 + 0.08 * Math.sin(t * 17)) * Math.sqrt(u), a * u, (0.94 + 0.08 * Math.cos(t * 15)) * Math.sqrt(u));
      r.flame.rotation.set(-q.mv * 0.3 + q.flop * 0.5, 0, Math.sin(t * 7) * 0.08);
      r.visor.rotation.x = q.flop * 0.05 - q.B * 0.06;
      r.visor.position.y = 0.66 + Math.max(0, q.flop) * 0.06;
      r.shield.rotation.set(-r.aL.rotation.x, 0, -r.aL.rotation.z * 0.92 + q.shake * 0.08);
      r.spoon.rotation.set(0.35 + q.flop * 0.5, 0, -0.5 + Math.sin(t * 1.5) * 0.12 - r.aR.rotation.z * 0.6);
    },
  },
  {
    // King Zilch: crown, cape, curly moustache and a sceptre with a big zero
    noTail: 1, // the cape hangs there
    bones: { hat: ['top', 0, 0.71, 0.46, 1.4], cape: ['body', 0, 1.0, -0.56], rod: ['hR', 0, -0.08, 0.1], stache: ['top', 0, 0.09, 1.16] },
    draw(c) {
      const G = '#ffc834';
      c.on('hat');
      HAT.crown(c);
      c.on('cape')
        .box(1.7, 1.06, 0.1, 0, -0.45, -0.1, '#6a2fae', {
          k: 'plush',
          r: 0.045,
          b: 2,
          n: 8,
          grad: 0.3,
          warp: (v) => {
            const k = 0.5 - v[1] / 1.06;
            v[2] -= k * k * 0.3 - cos(v[0] * 11) * 0.05 * k;
            v[0] *= 0.74 + 0.36 * k;
          },
        })
        .box(1.88, 0.15, 0.17, 0, -0.98, -0.36, '#ffffff', {
          k: 'wool',
          r: 0.07,
          b: 2,
          n: 8,
          warp: (v) => {
            v[2] += cos(v[0] * 10) * 0.05;
          },
        });
      for (let i = 0; i < 7; i++) c.ball(0.028, 0.05, 0.02, (i - 3) * 0.26, -0.98, -0.45 + cos((i - 3) * 2.6) * 0.05, '#2a2140', { b: 1, occ: false, ao: 0 });
      c.on('body').hull(
        [
          { y: 0.64, w: 0.68, d: 0.575 },
          { y: 0.8, w: 0.67, d: 0.565 },
        ],
        0,
        0,
        -0.02,
        '#ffffff',
        { k: 'wool', e: 3.2, off: 0.07, thick: 0.1, open: () => 0.84, seg: 28, steps: 3, occ: false },
      );
      for (let i = 0; i < 9; i++) {
        const a = 1.0 + i * 0.535,
          p = onHull(
            [
              { y: 0.72, w: 0.68, d: 0.57 },
              { y: 0.72, w: 0.68, d: 0.57 },
            ],
            3.2,
            0,
            a,
            0.075,
          );
        c.ball(0.03, 0.045, 0.03, p[0], p[1], p[2] - 0.02, '#2a2140', { b: 1, occ: false, ao: 0 });
      }
      c.on('belly')
        .ring(0.11, 0.035, 0, 0.12, 0.66, G, { k: 'gold', rot: [1.5708, 0, 0], seg: 22, sides: 7, occ: false })
        .tube(
          [
            [-0.4, 0.3, 0.6],
            [-0.2, 0.25, 0.655],
            [0, 0.22, 0.665],
            [0.2, 0.25, 0.655],
            [0.4, 0.3, 0.6],
          ],
          0.022,
          G,
          { k: 'gold', seg: 6, steps: 12, occ: false },
        );
      c.on('stache');
      for (const s of [-1, 1])
        c.tube(
          [
            [0, 0.0, 0.03],
            [s * 0.18, -0.04, 0.05],
            [s * 0.36, 0.0, -0.04],
            [s * 0.46, 0.13, -0.12],
            [s * 0.38, 0.19, -0.08],
          ],
          [0.05, 0.075, 0.06, 0.035, 0.014],
          '#5b2a6e',
          { k: 'hair', seg: 9, steps: 12, occ: false },
        );
      c.on('rod')
        .tube(
          [
            [0, -0.45, 0],
            [0, 0.62, 0],
          ],
          0.048,
          G,
          { k: 'gold', seg: 10, steps: 1 },
        )
        .ball(0.08, 0.08, 0.08, 0, -0.47, 0, '#ff3b6b', { k: 'gloss', b: 2 })
        .ring(0.07, 0.028, 0, 0.6, 0, '#fff0b0', { k: 'gold', seg: 14, sides: 6 })
        .ring(0.2, 0.072, 0, 0.94, 0, '#7ef0ff', {
          k: 'gloss',
          rot: [1.5708, 0, 0],
          seg: 24,
          sides: 9,
          glow: 0.3,
          warp: (v) => {
            v[2] *= 1.35;
          },
        });
    },
    move(r, t, q) {
      r.hat.position.y = 0.71 + Math.max(0, q.flop) * 0.18 + q.B * 0.08 * Math.abs(Math.sin(t * 41));
      r.hat.rotation.set(q.flop * 0.1, 0, q.shake * 0.08);
      r.cape.rotation.set(0.12 + q.mv * 0.35 - Math.min(0, q.flop) * 0.9 + q.B * 0.35 + Math.sin(t * 2.2) * 0.04, 0, Math.sin(t * 1.4) * 0.02);
      r.stache.rotation.z = Math.sin(t * 3) * 0.03 + q.shake * 0.2;
      r.stache.position.y = 0.09 + q.B * 0.04 * Math.sin(t * 45);
      r.rod.rotation.set(0.12 + q.flop * 0.3, ((t * 0.6) % TAU) * 0, -r.aR.rotation.z * 0.75);
    },
  },
];
export function makeBoss(w, col, size) {
  const W = WEAR[w],
    g = makeGulper({ col, size, ...BOSS[w], ...(col[0] === '#ffc628' ? { hide: 'gold' } : {}), noTail: W.noTail, tag: 'boss' + w, bones: W.bones, extra: W.draw });
  g.userData.boss = W.move;
  g.userData.w = w;
  return g;
}

// ---------- Dot, the helper: a glowing cube with a face ----------
export function makeDot() {
  const root = new T.Group(),
    rig = {},
    box = (rig.box = group(root)),
    eyes = [-1, 1].map((s, i) => (rig['e' + i] = group(box, s * 0.092, 0.035, 0.212))),
    w = [-1, 1].map((s, i) => (rig['w' + i] = group(root, s * 0.2, 0.1, -0.04)));
  sculpt(
    root,
    rig,
    'dot',
    (c) => {
      c.on('box')
        .box(0.42, 0.42, 0.42, 0, 0, 0, '#ffc21a', { k: 'glow', glow: 0.4, r: 0.12, b: 3, grad: 0.1 })
        .pad(oval(0.09, 0.09, 12, 4), 0.02, 0, 0.0, -0.208, '#ffe27a', { k: 'glow', bev: 0.008, bs: 1, rot: [0, Math.PI, 0], occ: false })
        .tube(
          [
            [-0.05, -0.055, 0.212],
            [0, -0.078, 0.216],
            [0.05, -0.055, 0.212],
          ],
          0.011,
          '#8a4a08',
          { k: 'ink', seg: 5, steps: 6, occ: false, ao: 0 },
        );
      for (const s of [-1, 1]) c.ball(0.034, 0.022, 0.01, s * 0.15, -0.045, 0.208, '#ff8a4a', { k: 'glow', glow: 0.3, b: 1, occ: false });
      c.tube(
        [
          [0, 0.2, 0],
          [0.02, 0.28, 0],
        ],
        0.014,
        '#ffc21a',
        { k: 'glow', seg: 5, steps: 1, occ: false },
      ).ball(0.04, 0.04, 0.04, 0.024, 0.31, 0, '#fffbe0', { k: 'shine', b: 2, occ: false });
      for (const i of [0, 1]) {
        c.on('e' + i);
        pillEye(c, 0.085, 0.125, '#7a4a18');
        const s = i ? 1 : -1;
        for (const [x, y, a, l] of [
          [0.14, 0.05, 0.5, 0.17],
          [0.13, -0.03, -0.1, 0.13],
        ])
          c.on('w' + i).pad(oval(l, 0.062, 14), 0.022, s * x, y, 0, '#fffbe0', { k: 'glow', glow: 0.35, bev: 0.009, bs: 1, rot: [-0.75, 0, s * a], occ: false });
      }
    },
    { ground: false, fine: 1, reach: 1.8 },
  );
  root.add(glowSprite('#ffd84a', 1.7, 0.42));
  root.userData = { w, eyes };
  return root;
}
export function makeEgg(rar = 0) {
  // speckled, and heavier at the bottom
  const col = ['#fff1d6', '#bfe2ff', '#e3c8ff', '#ffdf72'][rar],
    sp = ['#7ed98a', '#3aa0ff', '#a45bff', '#ff8a1f'][rar],
    P = Array.from({ length: 15 }, (_, i) => {
      const a = Math.PI * (1 - i / 14),
        y = -cos(a) * -1;
      return [Math.max(0.001, sin(a) * 0.42 * (1 - 0.16 * y)), 0.545 + y * 0.545];
    });
  return solid('egg' + rar, (c) => {
    c.spin(P, 0, 0, 0, col, { k: rar > 2 ? 'gold' : 'smooth', rough: rar > 2 ? 0.3 : 0.42, seg: 28, grad: 0.2, ...(rar > 1 ? { glow: 0.06 } : {}) });
    for (let i = 0; i < 17; i++) {
      const y = 0.92 - i * 0.108 + (i % 3) * 0.02,
        a = i * 2.4,
        r = Math.sqrt(Math.max(0, 1 - y * y)) * 0.42 * (1 - 0.16 * y),
        s = [0.085, 0.05, 0.065, 0.038][i % 4];
      if (rar === 0 || i % 2) c.ball(s, s, 0.014, sin(a) * r, 0.545 + y * 0.545, cos(a) * r, sp, { k: 'gloss', b: 2, occ: false, ao: 0.5, rot: [-y * 0.9, a, 0, 'YXZ'], glow: rar > 1 ? 0.2 : 0 });
      else starPad(c, sin(a) * (r + 0.004), 0.545 + y * 0.545, cos(a) * (r + 0.004), s * 1.25, sp, { deep: 0.024, rot: [-y * 0.9, a, 0], glow: rar > 1 ? 0.25 : 0 });
    }
    if (rar > 0)
      for (const y of [-0.28, 0.34]) {
        const r = Math.sqrt(1 - y * y) * 0.42 * (1 - 0.16 * y);
        c.tube(
          Array.from({ length: 25 }, (_, i) => [sin((i / 24) * TAU) * (r + 0.004), 0.545 + y * 0.545 + (i % 2 ? 0.035 : -0.035), cos((i / 24) * TAU) * (r + 0.004)]),
          0.016,
          sp,
          { k: 'gloss', seg: 5, steps: 48, occ: false },
        );
      }
  });
}
export function makeGem(c = '#38e0ff') {
  // cut like a real stone: a flat table, a crown and a point. Each face has its own light
  const n = 8,
    P = [],
    K = [],
    ring = (r, y, t) => Array.from({ length: n }, (_, i) => [sin(((i + t) / n) * TAU) * r, y, cos(((i + t) / n) * TAU) * r]),
    a = ring(0.115, 0.23, 0),
    b = ring(0.2, 0.1, 0.5),
    d = ring(0.13, -0.1, 0),
    tri = (k, ...v) =>
      v.forEach((q) => {
        P.push(...q);
        K.push(k, k, k);
      });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      o = i % 2 ? 0.12 : -0.1;
    tri(1.25, [0, 0.245, 0], a[i], a[j]);
    tri(0.85 + o, a[i], b[i], a[j]);
    tri(1.1 - o, b[i], b[j], a[j]);
    tri(0.62 + o, b[i], d[j], b[j]);
    tri(0.8 - o, d[i], d[j], b[i]);
    tri(0.42 + o, d[i], [0, -0.3, 0], d[j]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(K, 3));
  g.computeVertexNormals();
  return new T.Mesh(g, new T.MeshStandardMaterial({ color: c, vertexColors: true, emissive: c, emissiveIntensity: 0.12, roughness: 0.1, metalness: 0.1, envMapIntensity: 1.2 }));
}
export function makeHeart() {
  return solid(
    'heart',
    (c) => {
      const H = loop(
        [
          [0, 0.2],
          [0.13, 0.32],
          [0.29, 0.28],
          [0.34, 0.12],
          [0.24, -0.08],
          [0, -0.32],
          [-0.24, -0.08],
          [-0.34, 0.12],
          [-0.29, 0.28],
          [-0.13, 0.32],
        ].reverse(),
        30,
      );
      c.pad(H, 0.2, 0, 0, 0, '#ff3558', { k: 'gloss', bev: 0.095, bs: 3, puff: 0.045, rings: [0.35, 0.7], glow: 0.22, ao: 0.4 })
        .ball(0.07, 0.045, 0.02, -0.15, 0.17, 0.135, '#ffd0d8', { k: 'shine', b: 2, glow: 0.4, occ: false, ao: 0, rot: [-0.25, -0.3, 0.6] })
        .ball(0.025, 0.025, 0.012, -0.235, 0.08, 0.112, '#ffd0d8', { k: 'shine', b: 1, glow: 0.4, occ: false, ao: 0 });
    },
    { ground: false },
  );
}
export function makeChest(gold) {
  const root = new T.Group(),
    rig = {},
    lid = (rig.lid = group(root, 0, 0.72, -0.5)),
    base = (rig.base = group(root)),
    w = gold ? '#8a4dff' : '#b06f38',
    m = gold ? '#ffcf3f' : '#c6d0e0',
    mk = { k: gold ? 'gold' : 'metal' },
    wd = gold ? { k: 'gloss', rough: 0.35 } : { k: 'wood' };
  void base;
  sculpt(
    root,
    rig,
    'chest' + (gold ? 1 : 0),
    (c) => {
      c.on('base');
      for (let i = 0; i < 3; i++) c.box(1.4, 0.235, 1.0, 0, 0.12 + i * 0.228, 0, mul(w, [0.86, 1, 0.94][i]), { ...wd, r: 0.045, b: 1 });
      c.box(1.24, 0.06, 0.84, 0, 0.7, 0, '#2c1a10', { k: 'cloth', r: 0.02, b: 1, occ: false }).box(1.46, 0.09, 1.06, 0, 0.05, 0, m, { ...mk, r: 0.035, b: 1 });
      for (const s of [-1, 1]) {
        c.box(0.17, 0.74, 1.05, s * 0.5, 0.37, 0, m, { ...mk, r: 0.035, b: 1 });
        for (const y of [0.16, 0.37, 0.58]) bead(c, s * 0.5, y, 0.53, 0.032, gold ? '#fff0b0' : '#eef2f8', mk.k, { b: 1 });
        c.ring(0.11, 0.025, s * 0.735, 0.36, 0, m, { ...mk, seg: 16, sides: 5, occ: false, rot: [0, 0, 1.5708 + s * 0.12] });
      }
      c.on('lid');
      const L = 0.5,
        arch = Array.from({ length: 9 }, (_, i) => {
          const a = (i / 8) * Math.PI;
          return [-cos(a) * 0.52, sin(a) * 0.4];
        }),
        slab = (wide, k, z, q, o) => {
          const out = [[-0.52 * k, 0], [0.52 * k, 0], ...arch.map(([x, y]) => [-x * k, y * k]).slice(1, 8)];
          c.pad(out, wide, z, 0.0, L, q, { bev: 0.03, bs: 1, rot: [0, 1.5708, 0], ...o });
        };
      for (const [z, a] of [
        [-0.3, 0.92],
        [0, 1],
        [0.3, 0.92],
        [-0.58, 0.95],
        [0.58, 0.95],
      ])
        slab(Math.abs(z) > 0.5 ? 0.28 : 0.31, 1, z, mul(w, a), wd);
      for (const s of [-1, 1]) {
        slab(0.17, 1.06, s * 0.5, m, mk);
      }
      c.box(0.3, 0.34, 0.1, 0, 0.0, 1.04, '#ffcf3f', { k: 'gold', r: 0.045 })
        .ball(0.045, 0.045, 0.02, 0, 0.03, 1.095, '#3a2110', { b: 2, occ: false })
        .box(0.035, 0.1, 0.03, 0, -0.04, 1.09, '#3a2110', { r: 0.01, b: 1, occ: false });
      c.box(1.36, 0.03, 0.94, 0, 0.03, 0.5, '#3a2416', { k: 'plush', r: 0.012, b: 1, occ: false });
      if (gold) starPad(c, 0, 0.3, 0.97, 0.1, '#fff0a8', { k: 'gold', rot: [-0.7, 0, 0], glow: 0.2 });
    },
    {
      reach: 1.6,
      pose: (r) => {
        r.lid.rotation.x = -0.5;
      },
    },
  );
  root.userData = { lid };
  return root;
}
export function makeSnail() {
  // the golden snail, always a bit pleased with itself
  const g = new T.Group();
  g.add(
    solid('snail', (c) => {
      c.tube(
        [
          [-0.5, 0.05, 0],
          [-0.25, 0.09, 0],
          [0.15, 0.1, 0],
          [0.36, 0.17, 0],
          [0.45, 0.34, 0],
          [0.46, 0.42, 0],
        ],
        [0.02, 0.1, 0.13, 0.13, 0.13, 0.12],
        '#ffe9a0',
        { k: 'smooth', seg: 12, steps: 14, rough: 0.35, glow: 0.12 },
      );
      const turn = Array.from({ length: 30 }, (_, i) => {
        const a = (i / 29) * TAU * 2.1,
          r = 0.27 - i * 0.0082;
        return [-0.1 - cos(a) * r, 0.4 + sin(a) * r * 1.02, 0];
      });
      c.ball(0.3, 0.3, 0.17, -0.1, 0.42, 0, '#f0a010', { k: 'gold', b: 3, glow: 0.1 });
      for (const s of [-1, 1])
        c.tube(
          turn.map(([x, y], i) => [x, y, s * (0.1 + i * 0.0028)]),
          Array.from({ length: 6 }, (_, i) => 0.065 - i * 0.007),
          '#ffd23f',
          { k: 'gold', seg: 8, steps: 40, glow: 0.14, occ: false },
        );
      for (const s of [-1, 1]) {
        c.tube(
          [
            [0.44, 0.48, s * 0.05],
            [0.48, 0.62, s * 0.08],
          ],
          [0.03, 0.024],
          '#ffe9a0',
          { k: 'smooth', seg: 7, steps: 1, glow: 0.1 },
        )
          .ball(0.07, 0.075, 0.07, 0.49, 0.67, s * 0.09, '#ffffff', { k: 'eye', b: 2 })
          .ball(0.036, 0.046, 0.036, 0.532, 0.67, s * 0.1, '#1b2233', { k: 'ink', b: 2, occ: false, ao: 0 })
          .ball(0.012, 0.014, 0.012, 0.562, 0.69, s * 0.105, '#ffffff', { k: 'shine', b: 1, occ: false, ao: 0 });
        c.ball(0.03, 0.022, 0.012, 0.52, 0.34, s * 0.105, '#ff9a6a', { b: 1, occ: false });
      }
      c.tube(
        [
          [0.555, 0.35, -0.05],
          [0.578, 0.325, 0],
          [0.555, 0.35, 0.05],
        ],
        0.011,
        '#8a4a18',
        { k: 'gum', seg: 5, steps: 6, occ: false, ao: 0 },
      );
    }),
  );
  return g;
}
export function makeBall() {
  // a real football: twelve dark patches and soft seams
  const g = new T.IcosahedronGeometry(0.46, 4),
    p = g.attributes.position,
    n = p.count,
    C = new Float32Array(n * 3),
    K = new Uint8Array(n * 4),
    v = new T.Vector3(),
    q = new T.Vector3(),
    ph = (1 + Math.sqrt(5)) / 2,
    pts = [];
  for (const a of [-1, 1]) for (const b of [-ph, ph]) pts.push(new T.Vector3(0, a, b).normalize(), new T.Vector3(a, b, 0).normalize(), new T.Vector3(b, 0, a).normalize());
  for (let i = 0; i < n; i += 3) {
    v.set(0, 0, 0);
    for (let k = 0; k < 3; k++) v.add(q.fromBufferAttribute(p, i + k));
    v.normalize();
    const d = pts.some((a) => a.dot(v) > 0.935);
    for (let k = 0; k < 3; k++) {
      C.set(d ? [0.03, 0.04, 0.075] : [0.93, 0.94, 0.97], (i + k) * 3);
      K.set([5, 105, 0, 0], (i + k) * 4);
    }
  }
  for (let i = 0; i < n; i++) {
    q.fromBufferAttribute(p, i).normalize();
    const d = Math.max(...pts.map((a) => a.dot(q))),
      dip = 1 - 0.018 * Math.exp(-Math.pow((d - 0.935) / 0.012, 2));
    q.multiplyScalar(0.46 * dip).toArray(p.array, i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(C, 3));
  g.setAttribute('aSk', new T.BufferAttribute(K, 4));
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g.setAttribute(
    'normal',
    new T.BufferAttribute(
      Float32Array.from(p.array, (a) => a / 0.46),
      3,
    ),
  );
  const m = new T.Mesh(g, skinMat());
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Sculpting a new shape takes a moment. Call this behind a loading screen and the first fight on island w starts without a hiccup.
export function warmCast(w = 0, horn = 0) {
  const made = [makeBoss(w, FOE_COL[w % FOE_COL.length], 1), makeBlabber({ col: FOE_COL[w % FOE_COL.length] })];
  for (const lite of [false, true]) for (const eyes of [1, 2, 3]) made.push(makeGulper({ col: FOE_COL[w % FOE_COL.length], horn, eyes, lite }));
  for (const g of made) g.traverse((o) => o.geometry?.dispose());
}

// ---------- props ----------
export const PROPS = {
  tree(p) {
    const b = new VB().box(0.42, 1.5, 0.42, 0, 0.75, 0, p.wood, { r: 0.05 }).box(0.56, 0.24, 0.56, 0, 0.1, 0, p.wood);
    b.box(2.0, 0.9, 2.0, 0, 1.85, 0, p.leaf, { r: 0.18, s: 1, shade: 0.35 })
      .box(1.5, 0.8, 1.5, 0.1, 2.55, -0.05, p.leaf2, { r: 0.18, shade: 0.3 })
      .box(0.8, 0.5, 0.8, 0.05, 3.1, 0, p.leaf2, { r: 0.14, shade: 0.2 })
      .box(0.7, 0.5, 0.7, -0.95, 1.7, 0.6, p.leaf2, { r: 0.14 })
      .box(0.6, 0.46, 0.6, 0.9, 1.6, 0.75, p.leaf, { r: 0.12 });
    if (p.fruit)
      for (const [x, y, z] of [
        [0.7, 1.45, 0.95],
        [-0.6, 1.5, 0.98],
        [0.2, 2.2, 0.78],
        [-0.95, 1.9, -0.2],
        [1.02, 1.95, 0.1],
      ])
        b.box(0.2, 0.2, 0.2, x, y, z, p.fruit, { r: 0.02 });
    return b;
  },
  palm(p) {
    const b = new VB();
    for (let i = 0; i < 6; i++) b.box(0.34 - i * 0.015, 0.46, 0.34 - i * 0.015, i * i * 0.028, 0.22 + i * 0.42, 0, i % 2 ? '#b98a56' : '#a57746', { r: 0.02 });
    const x = 0.75,
      y = 2.75;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.283;
      for (let k = 0; k < 3; k++)
        b.box(0.62, 0.12, 0.36 - k * 0.07, x + Math.cos(a) * (0.36 + k * 0.5), y + 0.1 - k * k * 0.14, Math.sin(a) * (0.36 + k * 0.5), k % 2 ? p.leaf2 : p.leaf, {
          rot: [0, -a, -0.15 - k * 0.25],
          r: 0.02,
        });
    }
    b.box(0.26, 0.26, 0.26, x + 0.2, y - 0.12, 0.2, '#7a4d28', { r: 0.1 }).box(0.26, 0.26, 0.26, x - 0.2, y - 0.12, 0.16, '#7a4d28', { r: 0.1 });
    return b;
  },
  pine(p) {
    const b = new VB().box(0.36, 0.8, 0.36, 0, 0.4, 0, '#6b4a34');
    for (let i = 0; i < 4; i++) {
      const w = 1.9 - i * 0.44;
      b.box(w, 0.52, w, 0, 0.95 + i * 0.52, 0, i % 2 ? p.leaf2 : p.leaf, { r: 0.08, shade: 0.3 });
      if (p.snow) b.box(w * 0.82, 0.12, w * 0.82, 0, 1.24 + i * 0.52, 0, '#f7fbff', { r: 0.05 });
    }
    return b;
  },
  shroom(p) {
    const b = new VB()
      .box(0.44, 1.3, 0.44, 0, 0.65, 0, '#e9dcc6', { r: 0.1 })
      .box(1.9, 0.5, 1.9, 0, 1.45, 0, p.cap, { r: 0.2, s: 2 })
      .box(1.3, 0.4, 1.3, 0, 1.85, 0, p.cap, { r: 0.18, s: 2 })
      .box(1.5, 0.1, 1.5, 0, 1.2, 0, '#ffe9c4');
    for (const [x, y, z] of [
      [0.5, 1.72, 0.6],
      [-0.6, 1.72, 0.3],
      [0.1, 2.07, 0.2],
      [-0.2, 1.72, -0.6],
      [0.62, 1.72, -0.35],
      [0.96, 1.45, 0.2],
      [-0.3, 1.45, 0.96],
    ])
      b.box(0.3, 0.1, 0.3, x, y, z, p.dot || '#fff', { r: 0.02 });
    return b;
  },
  glowcap(p) {
    return new VB()
      .box(0.12, 0.34, 0.12, 0, 0.17, 0, '#dff7ef')
      .box(0.42, 0.2, 0.42, 0, 0.42, 0, p.glowc || '#5ff0d0', { r: 0.08 })
      .box(0.09, 0.22, 0.09, 0.3, 0.11, 0.12, '#dff7ef')
      .box(0.26, 0.14, 0.26, 0.3, 0.28, 0.12, p.glowc2 || '#b48aff', { r: 0.05 });
  },
  bush(p) {
    return new VB()
      .box(0.9, 0.6, 0.8, 0, 0.3, 0, p.leaf, { r: 0.16, shade: 0.4 })
      .box(0.6, 0.5, 0.6, 0.42, 0.24, 0.16, p.leaf2, { r: 0.14, shade: 0.4 })
      .box(0.5, 0.4, 0.5, -0.4, 0.2, 0.2, p.leaf2, { r: 0.12, shade: 0.4 })
      .box(0.13, 0.13, 0.13, 0.2, 0.55, 0.3, p.berry || '#ff5f7e', { r: 0.04 })
      .box(0.13, 0.13, 0.13, -0.24, 0.5, 0.38, p.berry || '#ff5f7e', { r: 0.04 });
  },
  grass(p) {
    const b = new VB();
    for (let i = 0; i < 5; i++)
      b.box(0.07, 0.24 + (i % 3) * 0.1, 0.07, (((i * 37) % 7) - 3) * 0.055, 0.14 + (i % 3) * 0.05, (((i * 53) % 7) - 3) * 0.055, i % 2 ? p.blade : p.blade2, {
        r: 0.01,
        shade: 0.5,
        rot: [(((i * 3) % 5) - 2) * 0.12, 0, (((i * 5) % 5) - 2) * 0.12],
      });
    return b;
  },
  flower(p, c) {
    const b = new VB().box(0.05, 0.36, 0.05, 0, 0.18, 0, p.blade || '#4faa3c', { r: 0.01 }).box(0.12, 0.1, 0.12, 0, 0.4, 0, '#ffd23f', { r: 0.02 });
    for (const [x, z] of [
      [0.11, 0],
      [-0.11, 0],
      [0, 0.11],
      [0, -0.11],
    ])
      b.box(0.12, 0.07, 0.12, x, 0.39, z, c, { r: 0.02 });
    return b;
  },
  rock(p) {
    return new VB()
      .box(0.9, 0.6, 0.8, 0, 0.28, 0, p.rock, { r: 0.14, shade: 0.35, rot: [0, 0.3, 0] })
      .box(0.5, 0.4, 0.5, 0.48, 0.18, 0.2, p.rock2 || p.rock, { r: 0.1, shade: 0.3 })
      .box(0.34, 0.26, 0.34, -0.4, 0.12, 0.34, p.rock2 || p.rock, { r: 0.08 });
  },
  crystal(p) {
    return new VB()
      .box(0.3, 1.1, 0.3, 0, 0.5, 0, p.cry || '#7ae0ff', { r: 0.04, rot: [0.1, 0.4, 0.14] })
      .box(0.24, 0.74, 0.24, 0.26, 0.32, 0.1, p.cry2 || '#a8f0ff', { r: 0.04, rot: [0.1, 0.2, -0.4] })
      .box(0.2, 0.56, 0.2, -0.24, 0.24, 0.12, p.cry2 || '#a8f0ff', { r: 0.04, rot: [0.2, 0.7, 0.42] });
  },
  coral(p) {
    const b = new VB(),
      c = p.cor || '#ff7a9c';
    b.box(0.2, 0.7, 0.2, 0, 0.35, 0, c)
      .box(0.16, 0.5, 0.16, 0.28, 0.6, 0, c)
      .box(0.3, 0.16, 0.16, 0.16, 0.4, 0, c)
      .box(0.16, 0.42, 0.16, -0.26, 0.74, 0, c)
      .box(0.3, 0.16, 0.16, -0.14, 0.56, 0, c)
      .box(0.16, 0.3, 0.16, 0, 0.82, 0.04, c);
    return b;
  },
  cactus() {
    return new VB()
      .box(0.44, 1.5, 0.44, 0, 0.75, 0, '#4fae5a', { r: 0.12 })
      .box(0.5, 0.26, 0.28, 0.4, 0.8, 0, '#4fae5a', { r: 0.1 })
      .box(0.28, 0.6, 0.28, 0.6, 1.1, 0, '#5cc068', { r: 0.1 })
      .box(0.44, 0.24, 0.26, -0.36, 0.55, 0, '#4fae5a', { r: 0.1 })
      .box(0.26, 0.5, 0.26, -0.52, 0.76, 0, '#5cc068', { r: 0.1 })
      .box(0.22, 0.14, 0.22, 0, 1.54, 0, '#ff6fa0', { r: 0.05 });
  },
  deadtree() {
    return new VB()
      .box(0.36, 1.5, 0.36, 0, 0.75, 0, '#3a2b33')
      .box(0.9, 0.18, 0.18, 0.4, 1.3, 0, '#3a2b33', { rot: [0, 0.4, 0.5] })
      .box(0.8, 0.16, 0.16, -0.34, 1.1, 0.1, '#443540', { rot: [0, -0.5, -0.6] })
      .box(0.2, 0.6, 0.2, 0.05, 1.7, 0, '#443540', { rot: [0, 0, 0.2] });
  },
  lamp(p) {
    return new VB().box(0.16, 1.5, 0.16, 0, 0.75, 0, '#4a3a2c').box(0.6, 0.12, 0.12, 0.2, 1.5, 0, '#4a3a2c').box(0.34, 0.08, 0.34, 0.42, 1.38, 0, '#3a2d22');
  },
  crate() {
    const b = new VB().box(0.92, 0.92, 0.92, 0, 0.46, 0, '#c98a45', { r: 0.05 });
    for (const y of [0.08, 0.84]) b.box(0.98, 0.14, 0.98, 0, y, 0, '#8f5a28', { r: 0.03 });
    for (const [x, z] of [
      [-0.44, -0.44],
      [0.44, -0.44],
      [-0.44, 0.44],
      [0.44, 0.44],
    ])
      b.box(0.14, 0.9, 0.14, x, 0.46, z, '#8f5a28', { r: 0.03 });
    return b.box(0.3, 0.3, 0.02, 0, 0.46, 0.475, '#ffd23f', { r: 0.02 }).box(0.3, 0.3, 0.02, 0, 0.46, -0.475, '#ffd23f', { r: 0.02 });
  },
  goldcrate() {
    const b = new VB().box(0.92, 0.92, 0.92, 0, 0.46, 0, '#ffc628', { r: 0.05 });
    for (const y of [0.08, 0.84]) b.box(0.98, 0.14, 0.98, 0, y, 0, '#fff2b0', { r: 0.03 });
    return b.box(0.3, 0.4, 0.02, 0, 0.46, 0.475, '#ff5a3c', { r: 0.02 });
  },
  pillar(p) {
    return new VB()
      .box(1.1, 0.3, 1.1, 0, 0.15, 0, p.rock2 || '#cfd6e4')
      .box(0.76, 1.3, 0.76, 0, 0.9, 0, p.rock || '#b5bed0')
      .box(1.0, 0.24, 1.0, 0, 1.62, 0, p.rock2 || '#cfd6e4');
  },
};
