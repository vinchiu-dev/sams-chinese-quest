// math.js: the learning brain. Pure logic, no DOM, so it can be tested on simulated kids.
//
// How it works, in plain words:
//  1. SKILLS is a map of math from kindergarten to about 4th grade, in four strands.
//  2. The first dozen problems hop up and down that map to find where the player is,
//     with a separate ladder for each strand. After any miss the next one is an easy win.
//  3. Every answer moves a 0..1 mastery number for that skill. Go up: new skills open.
//     Go down: the brain steps back to the skill underneath, with more pictures.
//  4. Every single fact (like 7+8) has its own memory and its own review date: half a day,
//     then 2, 6, 14 and 30 days. A miss brings it back three problems later.
//  5. A fact skill only turns "solid" once most of its facts have been answered right.
//  6. After days away, the first ten problems are a warm-up of things he used to know.

export const STRANDS = {
  facts: { name: 'Number facts', kid: 'Quick facts' },
  place: { name: 'Place value and number sense', kid: 'Tens and ones' },
  big: { name: 'Bigger adding and subtracting', kid: 'Big numbers' },
  mult: { name: 'Groups, multiplying and sharing', kid: 'Groups' },
};

const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const shuffle = (r, arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- fact universes ----------
const addFacts = (test) => { const o = []; for (let a = 0; a <= 10; a++) for (let b = a; b <= 10; b++) if (test(a, b)) o.push({ op: 'add', a, b, key: `${a}+${b}` }); return o; };
const subFacts = (test) => { const o = []; for (let n = 1; n <= 20; n++) for (let a = 1; a <= 10; a++) if (n - a >= 0 && n - a <= 10 && test(n, a)) o.push({ op: 'sub', n, a, key: `${n}-${a}` }); return o; };
const partFacts = (test) => { const o = []; for (let n = 3; n <= 20; n++) for (let a = 1; a < n; a++) if (test(n, a)) o.push({ op: 'part', n, a, key: `${n}=${a}+?` }); return o; };
const mulFacts = (gs, ss) => { const o = []; for (const g of gs) for (const s of ss) o.push({ op: 'mul', g, s, key: `${g}x${s}` }); return o; };
const divFacts = (gs, ss) => { const o = []; for (const g of gs) for (const s of ss) o.push({ op: 'div', n: g * s, g, key: `${g * s}/${g}` }); return o; };

// ---------- the skill map ----------
// lvl: rough order of difficulty (used by the level finder). fast: a comfortable "I just know it" time in ms.
export const SKILLS = [
  // facts
  { id: 'add5', strand: 'facts', lvl: 1, grade: 'K', name: 'Adding up to 5', eg: '2 + 3', pre: [], fast: 5000, facts: addFacts((a, b) => a >= 1 && a + b <= 5) },
  { id: 'add10', strand: 'facts', lvl: 3, grade: 'K-1', name: 'Adding up to 10', eg: '4 + 5', pre: ['add5'], fast: 5000, facts: addFacts((a, b) => a >= 1 && a + b > 5 && a + b <= 10) },
  { id: 'make10', strand: 'facts', lvl: 4, grade: 'K-1', name: 'Partners that make 10', eg: '7 + ? = 10', pre: ['add10'], fast: 5000, facts: partFacts((n) => n === 10) },
  { id: 'sub10', strand: 'facts', lvl: 5, grade: '1', name: 'Subtracting within 10', eg: '9 - 4', pre: ['add10'], fast: 6000, facts: subFacts((n, a) => n >= 4 && n <= 10 && a < n) },
  { id: 'dbl', strand: 'facts', lvl: 7, grade: '1', name: 'Doubles', eg: '7 + 7', pre: ['make10'], fast: 5000, facts: addFacts((a, b) => a === b && a >= 3) },
  { id: 'add20', strand: 'facts', lvl: 9, grade: '1-2', name: 'Adding past 10', eg: '8 + 5', pre: ['make10', 'dbl', 'teen'], fast: 6500, facts: addFacts((a, b) => a + b > 10 && a !== b) },
  { id: 'sub20', strand: 'facts', lvl: 11, grade: '1-2', name: 'Subtracting past 10', eg: '14 - 6', pre: ['sub10', 'add20'], fast: 7500, facts: subFacts((n, a) => n > 10 && n <= 18 && n - a < 10 && a < 10) },
  { id: 'part20', strand: 'facts', lvl: 12, grade: '1-2', name: 'Missing numbers to 20', eg: '9 + ? = 15', pre: ['add20'], fast: 7500, facts: partFacts((n, a) => n > 10 && n <= 18 && a >= 2 && n - a >= 2 && a < 10 && n - a < 10) },
  { id: 'three', strand: 'facts', lvl: 13, grade: '1', name: 'Adding three numbers', eg: '6 + 4 + 7', pre: ['add20'], fast: 9000,
    gen: (r) => { const a = ri(r, 2, 8), mk = r() < 0.6, b = mk ? 10 - a : ri(r, 2, 8), c = ri(r, 2, Math.min(9, 20 - a - b)); const t = shuffle(r, [a, b, c]); return { op: 'three', parts: t, key: null }; } },

  // place value and number sense
  { id: 'cmp20', strand: 'place', lvl: 2, grade: 'K-1', name: 'Which is bigger, to 20', eg: '12 or 9', pre: [], fast: 4500, gen: (r) => cmp(r, 1, 20, 3) },
  { id: 'teen', strand: 'place', lvl: 5, grade: '1', name: 'Ten and some more', eg: '10 + 6', pre: ['add10'], fast: 5000, facts: [1, 2, 3, 4, 5, 6, 7, 8, 9].map(b => ({ op: 'add', a: 10, b, key: `10+${b}` })) },
  { id: 'place50', strand: 'place', lvl: 6, grade: '1', name: 'Building numbers to 50 with tens and ones', eg: '34 = 3 tens, 4 ones', pre: ['teen'], fast: 9000, gen: (r) => { const n = ri(r, 1, 4) * 10 + ri(r, 1, 6); return { op: 'place', n, key: null }; } },
  { id: 'cmp100', strand: 'place', lvl: 8, grade: '1', name: 'Which is bigger, to 100', eg: '46 or 64', pre: ['cmp20', 'place50'], fast: 5000, gen: (r) => cmp(r, 11, 99, 3, true) },
  { id: 'place100', strand: 'place', lvl: 9, grade: '1-2', name: 'Building numbers to 100 with tens and ones', eg: '87', pre: ['place50'], fast: 10000, gen: (r) => ({ op: 'place', n: ri(r, 5, 9) * 10 + ri(r, 0, 9), key: null }) },
  { id: 'line100', strand: 'place', lvl: 11, grade: '2', name: 'Number line to 100', eg: 'Where is 70?', pre: ['cmp100'], fast: 8000, gen: (r) => ({ op: 'line', n: ri(r, 1, 19) * 5 + (r() < 0.4 ? ri(r, -2, 2) : 0), max: 100, key: null }) },
  { id: 'place1000', strand: 'place', lvl: 16, grade: '2', name: 'Hundreds, tens and ones', eg: '352', pre: ['place100'], fast: 12000, gen: (r) => ({ op: 'place', n: ri(r, 1, 5) * 100 + ri(r, 0, 6) * 10 + ri(r, 0, 6), key: null }) },
  { id: 'cmp1000', strand: 'place', lvl: 17, grade: '2-3', name: 'Which is bigger, to 1,000', eg: '608 or 680', pre: ['place1000', 'cmp100'], fast: 6000, gen: (r) => cmp(r, 101, 999, 3, true) },
  { id: 'line1000', strand: 'place', lvl: 20, grade: '3', name: 'Number line to 1,000', eg: 'Where is 450?', pre: ['line100', 'place1000'], fast: 9000, gen: (r) => ({ op: 'line', n: ri(r, 1, 19) * 50, max: 1000, key: null }) },

  // bigger adding and subtracting
  { id: 'tens', strand: 'big', lvl: 8, grade: '1', name: 'Adding and taking away tens', eg: '30 + 40', pre: ['place50', 'add10'], fast: 7000, gen: (r) => { if (r() < 0.5) { const a = ri(r, 1, 6), b = ri(r, 1, 9 - a); return { op: 'add', a: a * 10 + (r() < 0.4 ? ri(r, 1, 9) : 0), b: b * 10, key: null }; } const n = ri(r, 3, 9), a = ri(r, 1, n - 1); return { op: 'sub', n: n * 10, a: a * 10, key: null }; } },
  { id: 'make100', strand: 'big', lvl: 12, grade: '2', name: 'Partners that make 100', eg: '60 + ? = 100', pre: ['make10', 'tens'], fast: 8000, facts: [10, 20, 30, 40, 50, 60, 70, 80, 90, 25, 75, 35, 65, 45, 55].map(a => ({ op: 'part', n: 100, a, key: `100=${a}+?` })) },
  { id: 'add21', strand: 'big', lvl: 10, grade: '1-2', name: 'Two digits plus one digit', eg: '43 + 5', pre: ['place50', 'add10'], fast: 8000, gen: (r) => { const o = ri(r, 1, 6), b = ri(r, 2, 9 - o); return { op: 'add', a: ri(r, 1, 8) * 10 + o, b, key: null }; } },
  { id: 'add21r', strand: 'big', lvl: 13, grade: '2', name: 'Two digits plus one digit, past the ten', eg: '47 + 6', pre: ['add21', 'add20'], fast: 10000, gen: (r) => { const o = ri(r, 3, 9), b = ri(r, 11 - o > 9 ? 9 : Math.max(2, 11 - o), 9); return { op: 'add', a: ri(r, 1, 8) * 10 + o, b, key: null }; } },
  { id: 'add22', strand: 'big', lvl: 14, grade: '2', name: 'Two digits plus two digits', eg: '34 + 25', pre: ['tens', 'add21'], fast: 12000, gen: (r) => { const ao = ri(r, 1, 7), bo = ri(r, 1, 9 - ao), at = ri(r, 1, 6), bt = ri(r, 1, 9 - at); return { op: 'add', a: at * 10 + ao, b: bt * 10 + bo, key: null }; } },
  { id: 'sub21', strand: 'big', lvl: 15, grade: '2', name: 'Two digits take away one digit', eg: '42 - 5', pre: ['add21r', 'sub20'], fast: 12000, gen: (r) => { const o = ri(r, 0, 8), a = ri(r, 2, 9); return { op: 'sub', n: ri(r, 2, 9) * 10 + o, a, key: null }; } },
  { id: 'add22r', strand: 'big', lvl: 16, grade: '2', name: 'Two digits plus two digits, trading a ten', eg: '38 + 27', pre: ['add22', 'add21r'], fast: 15000, gen: (r) => { const ao = ri(r, 3, 9), bo = ri(r, Math.max(1, 10 - ao), 9), at = ri(r, 1, 5), bt = ri(r, 1, 8 - at); return { op: 'add', a: at * 10 + ao, b: bt * 10 + bo, key: null }; } },
  { id: 'sub22', strand: 'big', lvl: 17, grade: '2', name: 'Two digits take away two digits', eg: '68 - 25', pre: ['add22', 'sub10'], fast: 14000, gen: (r) => { const ao = ri(r, 1, 8), no = ri(r, ao, 9), at = ri(r, 1, 6), nt = ri(r, at + 1, 9); return { op: 'sub', n: nt * 10 + no, a: at * 10 + ao, key: null }; } },
  { id: 'sub22r', strand: 'big', lvl: 19, grade: '2-3', name: 'Two digits take away two digits, trading a ten', eg: '52 - 27', pre: ['sub22', 'sub21'], fast: 18000, gen: (r) => { const no = ri(r, 0, 7), ao = ri(r, no + 1, 9), at = ri(r, 1, 6), nt = ri(r, at + 2, 9); return { op: 'sub', n: nt * 10 + no, a: at * 10 + ao, key: null }; } },
  { id: 'add33', strand: 'big', lvl: 22, grade: '2-3', name: 'Adding to 1,000', eg: '245 + 130', pre: ['add22r', 'place1000'], fast: 20000, gen: (r) => ({ op: 'add', a: ri(r, 11, 59) * 10 + ri(r, 0, 9), b: ri(r, 10, 38) * 10 + ri(r, 0, 9), key: null }) },
  { id: 'sub33', strand: 'big', lvl: 25, grade: '2-3', name: 'Subtracting within 1,000', eg: '430 - 180', pre: ['add33', 'sub22r'], fast: 24000, gen: (r) => { const n = ri(r, 40, 99) * 10 + ri(r, 0, 9), a = ri(r, 11, 38) * 10 + ri(r, 0, 9); return { op: 'sub', n, a, key: null }; } },

  // groups, multiplying, sharing
  { id: 'skip10', strand: 'mult', lvl: 6, grade: '1', name: 'Skip counting by 10s and 5s', eg: '10, 20, 30, ?', pre: ['teen'], fast: 6000, gen: (r) => seq(r, pick(r, [10, 10, 5]), 8) },
  { id: 'skip2', strand: 'mult', lvl: 9, grade: '1-2', name: 'Skip counting by 2s', eg: '2, 4, 6, ?', pre: ['skip10', 'dbl'], fast: 6000, gen: (r) => seq(r, 2, 9) },
  { id: 'grp2', strand: 'mult', lvl: 13, grade: '2-3', name: 'Groups of 2, 5 and 10', eg: '4 groups of 5', pre: ['skip2', 'skip10'], fast: 8000, facts: mulFacts([2, 3, 4, 5, 6], [2, 5, 10]) },
  { id: 'skip34', strand: 'mult', lvl: 16, grade: '2-3', name: 'Skip counting by 3s and 4s', eg: '3, 6, 9, ?', pre: ['grp2'], fast: 8000, gen: (r) => seq(r, pick(r, [3, 4]), 8) },
  { id: 'grp34', strand: 'mult', lvl: 18, grade: '3', name: 'Times 3 and 4', eg: '4 x 3', pre: ['skip34'], fast: 8000, facts: mulFacts([2, 3, 4, 5, 6, 7, 8, 9], [3, 4]) },
  { id: 'share2', strand: 'mult', lvl: 19, grade: '3', name: 'Sharing into equal groups', eg: '15 shared by 3', pre: ['grp2'], fast: 9000, facts: divFacts([2, 3, 4, 5], [2, 3, 4, 5, 10]).filter(f => f.n / f.g <= 10) },
  { id: 'grp69', strand: 'mult', lvl: 23, grade: '3', name: 'Times 6, 7, 8 and 9', eg: '7 x 8', pre: ['grp34'], fast: 9000, facts: mulFacts([3, 4, 5, 6, 7, 8, 9], [6, 7, 8, 9]) },
  { id: 'share9', strand: 'mult', lvl: 24, grade: '3', name: 'Dividing', eg: '56 ÷ 7', pre: ['grp69', 'share2'], fast: 9000, facts: divFacts([3, 4, 6, 7, 8, 9], [6, 7, 8, 9]) },
  { id: 'mul21', strand: 'mult', lvl: 27, grade: '4', name: 'Two digits times one digit', eg: '4 x 23', pre: ['grp69', 'add22r'], fast: 20000, gen: (r) => ({ op: 'mul', g: ri(r, 3, 6), s: ri(r, 12, 34), key: null }) },
];
export const SKILL = Object.fromEntries(SKILLS.map(s => [s.id, s]));

function cmp(r, lo, hi, count, tricky) {
  const set = new Set();
  let a = ri(r, lo, hi);
  set.add(a);
  if (tricky) { // swapped digits make kids look at the tens, not the ones
    const s = String(a), sw = +[...s.slice(0, -2), s[s.length - 1], s[s.length - 2]].join('');
    if (sw >= lo && sw <= hi && sw !== a) set.add(sw);
  }
  let guard = 0;
  while (set.size < count && guard++ < 200) { const near = ri(r, 1, Math.max(3, Math.round((hi - lo) / 8))); const v = pick(r, [...set]) + (r() < 0.5 ? near : -near); if (v >= lo && v <= hi) set.add(v); }
  while (set.size < 2) set.add(ri(r, lo, hi));
  return { op: 'cmp', nums: shuffle(r, [...set]), most: r() < 0.72, key: null };
}
function seq(r, step, maxStart) {
  const start = ri(r, 0, maxStart - 1) * step + (step === 2 && r() < 0.2 ? 0 : 0);
  return { op: 'seq', step, terms: [1, 2, 3].map(i => start + step * i), key: null };
}

// ---------- turning a fact into something the game can stage ----------
// Which monsters/puzzles can carry which kind of math:
export const FORMS = {
  add: ['twins'], three: ['trio'], part: ['gulper', 'pair'], sub: ['blockhead'], place: ['chonk'],
  mul: ['pack'], div: ['sharer'], cmp: ['greedy'], seq: ['stones'], line: ['greedyline'],
};
export function solve(f) {
  switch (f.op) {
    case 'add': return f.a + f.b; case 'three': return f.parts.reduce((x, y) => x + y, 0); case 'part': return f.n - f.a; case 'sub': return f.n - f.a;
    case 'place': return f.n; case 'mul': return f.g * f.s; case 'div': return f.n / f.g;
    case 'cmp': return f.most ? Math.max(...f.nums) : Math.min(...f.nums); case 'seq': return f.terms[2] + f.step; case 'line': return f.n;
  }
}
export function askText(f) { // what is printed
  switch (f.op) {
    case 'add': return `${f.a} + ${f.b}`; case 'three': return f.parts.join(' + '); case 'part': return f.form === 'flip' ? `${f.n} = ${f.a} + ?` : f.form === 'first' ? `? + ${f.a} = ${f.n}` : `${f.a} + ? = ${f.n}`; case 'sub': return `${f.n} − ${f.a}`;
    case 'place': return `${f.n}`; case 'mul': return `${f.g} × ${f.s}`; case 'div': return `${f.n} ÷ ${f.g}`;
    case 'cmp': return f.most ? 'Biggest!' : 'Smallest!'; case 'seq': return `${f.terms.join(', ')}, ?`; case 'line': return `Find ${f.n}`;
  }
}
export function doneText(f) { // the whole number sentence, once it is solved
  const a = solve(f); switch (f.op) {
    case 'part': return f.form === 'flip' ? `${f.n} = ${f.a} + ${a}` : f.form === 'first' ? `${a} + ${f.a} = ${f.n}` : `${f.a} + ${a} = ${f.n}`;
    case 'cmp': return `${a} is the ${f.most ? 'biggest' : 'smallest'}!`; case 'seq': return [...f.terms, a].join(', '); case 'line': return `${a}!`;
    case 'place': return a >= 10 && a % 10 || a >= 100 ? [Math.floor(a / 100) * 100, Math.floor(a / 10) % 10 * 10, a % 10].filter(Boolean).join(' + ') + ` = ${a}` : `${a}!`;
    default: return `${askText(f)} = ${a}`;
  }
}
// Short stories about his own critters. Always 20 or less (or small equal groups), always with a picture.
export const STORIES = {
  bunny: { op: 'add', t: (f) => `${f.a} bunnies are playing. ${f.b} more hop over! How many bunnies now?`, v: (f) => [f.a, 's_bun1', f.b, 's_bun2'], pic: ['bunny', 'bunny'] },
  gems: { op: 'add', t: (f) => `I found ${f.a} red gems and ${f.b} blue gems. How many gems in all?`, v: (f) => ['s_found', f.a, 's_red', f.b, 's_blue'], pic: ['gemr', 'gemb'] },
  frogs: { op: 'sub', t: (f) => `${f.n} frogs sit on a log. ${f.a} of them jump off! How many frogs are left?`, v: (f) => [f.n, 's_frog1', f.a, 's_frog2'], pic: ['frog'] },
  cookies: { op: 'sub', t: (f) => `You have ${f.n} cookies. A Gulper eats ${f.a} of them! How many are left?`, v: (f) => ['s_youhave', f.n, 's_cook1', f.a, 's_cook2'], pic: ['cookie'] },
  more: { op: 'sub', t: (f) => `I have ${f.n} gems. You have ${f.a} gems. How many more gems do I have than you?`, v: (f) => ['s_ihave', f.n, 's_gems1', f.a, 's_gems2'], pic: ['gemb', 'gemr'], compare: 1 },
  chicks: { op: 'part', t: (f) => `${f.a} chicks are home. Some more come. Now there are ${f.n} chicks! How many came?`, v: (f) => [f.a, 's_chick1', f.n, 's_chick2'], pic: ['chick'] },
  nests: { op: 'mul', t: (f) => `${f.g} nests. ${f.s} eggs in each nest. How many eggs?`, v: (f) => [f.g, 's_nest1', f.s, 's_nest2'], pic: ['egg'] },
  apples: { op: 'div', t: (f) => `${f.n} apples. ${f.g} pigs share them. How many does each pig get?`, v: (f) => [f.n, 's_app1', f.g, 's_app2'], pic: ['apple'] },
};
const storyFits = (f) => (f.op === 'add' && f.a >= 2 && f.b >= 2 && f.a + f.b <= 20) || (f.op === 'sub' && f.a >= 2 && f.n <= 20 && f.n - f.a >= 2) || (f.op === 'part' && f.a >= 2 && f.n <= 20 && f.n - f.a >= 2) || (f.op === 'mul' && f.g <= 5 && f.s <= 10 && f.s > 1) || (f.op === 'div' && f.n <= 30 && f.g <= 5);
export function sayText(f) { // what is read out loud
  switch (f.op) {
    case 'add': return `${f.a} plus ${f.b}`; case 'three': return f.parts.join(' plus '); case 'part': return f.form === 'flip' ? `${f.n} is ${f.a} plus what?` : f.form === 'first' ? `What plus ${f.a} makes ${f.n}?` : `${f.a} plus what makes ${f.n}?`; case 'sub': return `${f.n} take away ${f.a}`;
    case 'place': return `Make ${f.n}, with tens and ones`; case 'mul': return `${f.g} groups of ${f.s}`; case 'div': return `${f.n}, shared by ${f.g}`;
    case 'cmp': return f.most ? 'Which one is the biggest?' : 'Which one is the smallest?'; case 'seq': return `${f.terms.join(', ')}. What comes next?`; case 'line': return `Where does ${f.n} live?`;
  }
}

// Wrong choices are the mistakes kids really make, so a wrong tap tells us something.
// The answer must not stand out: it is the smallest, the biggest or in the middle about equally often,
// and "pick the one with the closest neighbours" does not win either. No choice is silly-far away.
const hubRank = (c, a) => { const sc = (v) => c.reduce((t, w) => t + (w === v ? 0 : Math.abs(w - v) === 10 ? 1 : 1 / Math.abs(w - v)), 0), m = sc(a); return c.filter(v => v !== a && sc(v) > m + 1e-9).length; };
export function mistakes(f, r, n = 3) {
  const ans = solve(f), real = []; if (f.op === 'cmp') return f.nums.filter(v => v !== ans).map(v => ({ v, why: 'wrong-size' }));
  const reach = f.op === 'mul' ? Math.max(12, f.s + f.g) : ans < 20 ? 12 : ans < 100 ? 30 : 120;
  const R = (v, why) => { if (Number.isInteger(v) && v >= 0 && v !== ans && Math.abs(v - ans) <= reach && !real.some(o => o.v === v)) real.push({ v, why }); };
  switch (f.op) { // slips that come from a real wrong idea, most telling first
    case 'add': if ((f.a % 10) + (f.b % 10) >= 10 && Math.max(f.a, f.b) > 10) R(ans - 10, 'forgot-ten'); if (Math.max(f.a, f.b) >= 10 && Math.min(f.a, f.b) < 10 && ans < 100) R(Math.max(f.a, f.b) + Math.min(f.a, f.b) * 10, 'wrong-place'); if (Math.min(f.a, f.b) >= 10) R(ans + 10, 'off-by-ten'); if (Math.min(f.a, f.b) >= 3 && f.a !== f.b && ans > 6) R(Math.abs(f.a - f.b), 'subtracted'); break;
    case 'three': R(f.parts[0] + f.parts[1], 'missed-one'); R(f.parts[1] + f.parts[2], 'missed-one'); R(f.parts[0] + f.parts[2], 'missed-one'); break;
    case 'part': R(f.n, 'used-total'); if (f.n > 10) R(f.n + f.a, 'added'); if (f.n === 100) R(ans + 10, 'off-by-ten'); if (f.a !== ans) R(f.a, 'same-number'); break;
    case 'sub': if (f.n % 10 < f.a % 10 && f.n > 20) { R((Math.floor(f.n / 10) - Math.floor(f.a / 10)) * 10 + (f.a % 10 - f.n % 10), 'flipped-digits'); R(ans + 10, 'forgot-ten'); } else if (f.a >= 10) { R(ans - 10, 'off-by-ten'); R(ans + 10, 'off-by-ten'); } R(f.n + f.a, 'added'); if (f.a !== ans) R(f.a, 'same-number'); break;
    case 'mul': R(f.g + f.s, 'added'); R(ans + f.s, 'one-group-off'); R(ans - f.s, 'one-group-off'); R(ans + f.g, 'one-group-off'); break;
    case 'div': R(f.g, 'same-number'); R(f.n - f.g, 'subtracted'); break;
    case 'seq': R(f.terms[2] + 1, 'counted-by-one'); R(ans + f.step, 'skipped-one'); R(f.terms[2], 'same-number'); break;
  }
  // 43 + 5: most of the time every choice is above 43 (and below 42 for 42 - 5), so "the one on the right side" is not enough
  const keep = r() < 0.3, sense = r() < 0.75, over = sense && f.op === 'add' && Math.max(f.a, f.b) >= 10 && Math.min(f.a, f.b) < 10 ? Math.max(f.a, f.b) : -1, under = sense && f.op === 'sub' && f.n > 20 && f.a < 10 ? f.n : 1e9;
  const side = (up, k) => { // k wrong choices above or below: real slips first, then a small miscount, then a neighbour of another wrong one
    const out = [], tell = real.find(o => o.why === 'forgot-ten' || o.why === 'flipped-digits')?.v, ok = (v) => v >= 0 && (v === tell && keep || v > over && v < under) && v !== ans && (up ? v > ans : v < ans) && Math.abs(v - ans) <= reach && !out.some(o => o.v === v), put = (v, why) => { if (out.length < k && ok(v)) out.push({ v, why }); };
    const pool = real.filter(o => (o.v > ans) === up); if (pool.length > 1 && r() < 0.4) pool.push(pool.shift()); if (keep && pool.some(o => o.v === tell)) put(tell, pool.find(o => o.v === tell).why); else if (pool[0] && r() < 0.85) put(pool[0].v, pool[0].why); if (pool[1] && r() < 0.45) put(pool[1].v, pool[1].why);
    const d = up ? 1 : -1; if (r() < 0.6) { const ten = ans >= 20 && r() < 0.55; put(ans + d * (ten ? 10 : 1), ten ? 'off-by-ten' : 'off-by-one'); } let g = 0; while (out.length < k && g++ < 60) { if (out.length && r() < 0.6) { const b = out[Math.floor(r() * out.length)].v; put(b + (r() < 0.5 ? 1 : -1) * (ans >= 20 && r() < 0.4 ? 10 : 1), 'other'); } else { const s = 1 + Math.floor(r() * (g > 25 ? reach : ans >= 20 ? 6 : 4)); put(ans + d * s, s === 1 ? 'off-by-one' : s === 2 ? 'off-by-two' : 'other'); } } return out;
  };
  const lows = Math.min(ans, ri(r, 0, n)), want = ri(r, 0, n), lone = ans >= 20 && r() < 0.8; /* big answers: mostly just one choice a single step (1 or 10) away */ let best = null, bd = 99;
  for (let t = 0; t < 40 && bd; t++) { let lo = side(false, lows); const hi = side(true, n - lo.length); if (lo.length + hi.length < n) lo = side(false, n - hi.length); const set = [...lo, ...hi], q = Math.abs(hubRank([ans, ...set.map(o => o.v)], ans) - want) + (lone && set.filter(o => [1, 10].includes(Math.abs(o.v - ans))).length > 1 ? 1 : 0); if (q < bd) { bd = q; best = set; } }
  return shuffle(r, best);
}

// The big ideas he meets with his own fingers first, two times each.
const HANDS = ['make10', 'add20', 'sub10', 'sub20', 'part20', 'grp2'];

// How much picture help to show. Lots at first, fading to just numbers as he gets strong.
export const supportFor = (m) => (m < 0.4 ? 2 : m < 0.72 ? 1 : 0);

const DAY = 864e5;
const GAPS = [DAY * 0.8, DAY * 3, DAY * 7, DAY * 16, DAY * 35];        // review gaps for skills made of endless numbers
const FGAPS = [DAY * 0.5, DAY * 2, DAY * 6, DAY * 14, DAY * 30];       // review gaps for one single fact, by its streak
export const SOLID = 0.8, SLOW = 5000; // right, but still counting it out
const freshPlace = (at = 3) => ({ on: true, i: 0, miss: 0, log: [], lv: { facts: { at, step: 2.6 }, place: { at, step: 2.6 } } });

export class Brain {
  constructor(saved, seed) {
    this.r = rng(seed ?? (Date.now() & 0xffffffff));
    const d = saved || {};
    this.skills = {};
    for (const s of SKILLS) {
      const o = d.skills?.[s.id] || {};
      this.skills[s.id] = { m: o.m ?? 0, n: o.n ?? 0, ok: o.ok ?? 0, run: o.run ?? 0, bad: o.bad ?? 0, clean: o.clean ?? 0, box: o.box ?? 0, due: o.due ?? 0, last: o.last ?? 0, guess: o.guess ?? false, rest: o.rest ?? 0, boost: o.boost ?? 0, first: o.first ?? 0, got: o.got ?? 0, hist: o.hist ?? [], won: o.won ?? (o.got ? 1 : 0), slipAt: o.slipAt ?? null, hands: o.hands ?? 0 };
    }
    this.facts = d.facts || {};       // key -> { c: streak, w: weak, ms, n, r: ever right, due }
    this.count = d.count || 0;
    this.place = d.place?.lv || d.place?.on === false ? d.place : freshPlace();
    this.recent = d.recent || []; this.out = []; this.missRow = 0; /* handed out and not answered yet; misses running */
    this.requeue = d.requeue || [];
    this.log = d.log || [];           // [t, skill, ok(0/1), ms, helped] capped
    this.slip = d.slip || {};         // wrong idea -> [[day, times offered on a miss, picked, expected by luck, variance], ...], last 14 days
    this.focus = d.focus || null;
    this.lastWrong = 0; this.warm = 0; this.warmAt = -1; this.rushN = 0;
    this.events = [];                 // things the game may celebrate or show a parent
    this.now = () => Date.now();
  }
  save() {
    return { skills: this.skills, facts: this.facts, count: this.count, place: this.place, recent: this.recent, requeue: this.requeue, log: this.log.slice(-1500), slip: this.slip, focus: this.focus };
  }

  solid(id) { return this.skills[id].m >= SOLID; }
  open(id) { return SKILL[id].pre.every(p => this.solid(p)); }
  frontier() { return SKILLS.filter(s => !this.solid(s.id) && this.open(s.id)); }
  // How many of a skill's facts he has ever got right, and how many we want before calling it solid.
  known(s) { return s.facts ? s.facts.reduce((t, f) => t + (this.facts[f.key]?.r ? 1 : 0), 0) : 0; }
  need(s) { return s.facts ? Math.min(16, Math.ceil(s.facts.length * 0.6)) : 0; }
  covered(s) { return !s.facts || this.known(s) >= this.need(s); }
  dueFacts(s) { const now = this.now(); return s.facts ? s.facts.filter(f => { const k = this.facts[f.key]; return (!k || (k.due || 0) <= now) && !this.recent.includes(f.key); }) : []; }

  // ---- level finder: the first ~15 problems, one ladder per strand ----
  strandAt(id) { const lv = this.place.lv; if (!lv[id]) lv[id] = { at: Math.max(1, Math.min(lv.facts.at, lv.place.at) - 1), step: 2.2 }; return lv[id]; }
  easyPick(fits) { const s = this.easy(fits); return s && { s, why: 'easy' }; }
  // Two misses running: the next one is something he can surely do. Below what he just missed, and best of all something he has got right before.
  easy(allowed) {
    const miss = this.log.slice(-this.missRow).map(l => SKILL[l[1]]?.lvl ?? 1), top = Math.min(...miss) - 1.5, l = SKILLS.filter(s => (!allowed || allowed(s)) && s.lvl <= Math.max(1, top)); if (!l.length) return null;
    const got = l.filter(s => this.skills[s.id].ok > 0 && this.skills[s.id].hist.at(-1) !== 0), from = (got.length ? got : l).sort((a, b) => b.lvl - a.lvl); return pick(this.r, from.slice(0, this.missRow > 2 ? 2 : 3).filter(s => s.lvl <= Math.max(1, from[0].lvl)));
  }
  // He used up his guesses on this one. Same idea with new numbers, unless that idea has now beaten him twice: then an easier one.
  retry(p) { return this.missRow >= 2 ? this.next({ story: false }) : this.next({ skill: p.skill, story: false }); }
  // A question picked before a run of misses can be too much by the time he gets to it. Gives a kinder one, or null when it is fine.
  ease(p) { if (this.missRow < 2 || p.tries || p.asked) return null; const low = Math.min(...this.log.slice(-this.missRow).map(l => SKILL[l[1]]?.lvl ?? 1)); return SKILL[p.skill].lvl > Math.max(1, low - 1.5) ? (this.out = this.out.filter(q => q !== p.skill), this.next({ story: false })) : null; }
  placementPick(allowed) {
    const p = this.place, ok = (s) => !this.out.includes(s.id) && (!allowed || allowed(s)) && !p.log.some(l => l[0] === s.id && l[1]);
    const near = (list, at) => list.slice().sort((a, b) => Math.abs(a.lvl - at) - Math.abs(b.lvl - at) || a.lvl - b.lvl)[0];
    // right after a miss: something he can surely do
    if (p.log.length && !p.log.at(-1)[1]) { const at = Math.max(1, Math.min(p.log.at(-1)[2], p.lv.facts.at) - 2.5), l = SKILLS.filter(s => (!allowed || allowed(s)) && s.lvl <= at + 0.6); if (l.length) return near(l, at); }
    const order = ['facts', 'place', 'facts', 'facts', 'place', 'big', 'facts', 'mult', 'big', 'place', 'facts', 'mult', 'big', 'facts', 'mult', 'big'];
    const tryS = [order[p.i % order.length], 'facts', 'place', 'big', 'mult'];
    for (const st of tryS) { const at = this.strandAt(st).at, l = SKILLS.filter(s => s.strand === st && ok(s) && s.lvl <= at + 2.2); if (l.length) return near(l, at); }
    const low = Math.min(...Object.values(p.lv).map(q => q.at)), any = SKILLS.filter(s => !allowed || allowed(s)); return near(any, low);
  }
  placementRecord(s, ok, fast) {
    const p = this.place, L = this.strandAt(s.strand); p.log.push([s.id, ok ? 1 : 0, s.lvl]); p.i++;
    // climb gently, and drop back further than you climbed, so the first few minutes feel good
    if (ok) { L.at = Math.max(L.at, Math.min(s.lvl, L.at + 1) + (fast ? L.step : L.step * 0.5)); L.up = (L.up || 0) + 1; if (fast && L.up >= 2) L.step = Math.min(5.5, L.step * 1.35); } else { L.at = Math.min(L.at, s.lvl) - Math.min(3, L.step) * 0.7 - 0.6; L.up = 0; L.step = clamp(L.step * 0.7, 1.4, 2.4); p.miss++; }
    L.at = clamp(L.at, 1, 27); const top = Math.max(...Object.values(p.lv).map(q => q.at)); // strong in one strand usually means not far behind in the rest
    if (ok && p.miss < 2) for (const k in p.lv) p.lv[k].at = Math.max(p.lv[k].at, Math.min(top - 4.5, p.lv[k].at + 2.5));
    if (p.i >= (p.miss > 1 ? 15 : 20) || (p.i >= 10 && p.miss >= 4)) this.finishPlacement();
  }
  finishPlacement() {
    const p = this.place, now = this.now(); p.on = false; const base = Math.min(p.lv.facts.at, p.lv.place.at);
    for (const s of SKILLS) { // best guess per strand: what he got right and wrong there
      const k = this.skills[s.id], seen = p.log.filter(l => l[0] === s.id), mine = p.log.filter(l => SKILL[l[0]].strand === s.strand), got = Math.max(...mine.filter(l => l[1]).map(l => l[2]), 0), miss = Math.min(...mine.filter(l => !l[1] && l[2] > got - 0.5).map(l => l[2]), 99), /* a miss below something harder he got right was a slip */ at = p.lv[s.strand]?.at ?? base - 2;
      const lvl = Math.min(got ? (got + at) / 2 : at - 1, miss - 0.5); const right = seen.some(l => l[1]) && !seen.some(l => !l[1]);
      // one right answer is a good sign, not proof: everything here stays a guess until it is checked
      if (right || s.lvl <= lvl - 1) { k.m = Math.max(k.m, 0.82); k.guess = true; k.due = now + 60e3 * (3 + this.r() * 25); } else if (s.lvl <= lvl + 1) k.m = Math.max(k.m, 0.45);
      if (seen.some(l => !l[1])) { k.m = Math.min(k.m, 0.3); k.guess = false; }
    }
    // a skill can't count as known if the one under it isn't
    for (let i = 0; i < 6; i++) for (const s of SKILLS) if (this.solid(s.id) && !s.pre.every(q => this.solid(q))) {
      for (const q of s.pre) if (!this.solid(q)) { if (p.log.some(l => l[0] === s.id && l[1]) && this.skills[q].m >= 0.3 && !p.log.some(l => l[0] === q && !l[1])) { this.skills[q].m = 0.82; this.skills[q].guess = true; this.skills[q].due = now + 60e3 * 5; } else this.skills[s.id].m = Math.min(this.skills[s.id].m, 0.6); }
    }
    this.events.push({ type: 'placed', level: this.gradeLabel() });
  }
  findAgain() { this.place = freshPlace(Math.max(3, this.level() * 0.8)); this.focus = null; }

  // ---- choosing the next skill ----
  chooseSkill(allowed) {
    const now = this.now(), ok = (s) => !allowed || allowed(s);
    if (this.place.on) { const s = this.placementPick(allowed); if (s) return { s, why: 'find' }; }
    const front = this.frontier().filter(ok), rested = front.filter(s => this.skills[s.id].rest <= this.count), strong = SKILLS.filter(s => ok(s) && this.solid(s.id)), sinceWrong = this.count - this.lastWrong;
    // been away for days? ten problems of things he used to know, easiest first
    const last = this.log.at(-1)?.[0]; if (last && now - last > 4 * DAY && this.warmAt !== this.count && !this.warm && this.count > 30) { this.warm = 10; this.warmAt = this.count; this.events.push({ type: 'warm' }); }
    if (this.warm > 0 && strong.length) { const a = strong.slice().sort((x, y) => x.lvl - y.lvl), q = a.filter(s => s.facts ? this.dueFacts(s).length : this.skills[s.id].due <= now), l = q.length ? q : a, k = (10 - this.warm) / 10, i = sinceWrong <= 1 && this.lastWrong ? Math.floor(this.r() * 3) : Math.floor((k * 0.45 + this.r() * 0.15) * l.length); return { s: l[Math.min(l.length - 1, i)], why: 'review', due: true }; }
    // the fact he just missed comes back a few problems later
    const rq = this.requeue.find(q => q.at <= this.count && ok(SKILL[q.skill])); if (rq && sinceWrong > 1 && this.r() < 0.6) return { s: SKILL[rq.skill], why: 'again' };
    const roll = this.r();
    if (sinceWrong <= 1 && this.lastWrong && strong.length && roll < 0.65) return { s: this.softPick(strong), why: 'easy' };
    const factDue = strong.filter(s => s.facts).map(s => [s, this.dueFacts(s).length]).filter(q => q[1] > 0), skillDue = strong.filter(s => !s.facts && (this.skills[s.id].guess || (this.skills[s.id].due && this.skills[s.id].due <= now)));
    if (factDue.length && (roll < 0.22 || (!rested.length && roll < 0.7))) { let t = this.r() * factDue.reduce((a, q) => a + q[1] ** 0.8, 0); for (const [s, n] of factDue) { t -= n ** 0.8; if (t <= 0) return { s, why: 'review', due: true }; } }
    if (skillDue.length && (roll < 0.32 || !rested.length)) { const g = skillDue.filter(s => this.skills[s.id].guess); return { s: pick(this.r, g.length ? g : skillDue), why: 'review' }; }
    if (rested.length && roll < 0.92) {
      // stick with one or two focus skills instead of jumping all over; lower ones first
      const byLow = rested.slice().sort((a, b) => a.lvl - b.lvl);
      if (this.focus && rested.some(s => s.id === this.focus) && this.r() < 0.55) return { s: SKILL[this.focus], why: 'learn' };
      const pool = byLow.slice(0, 4), w = pool.map((s, i) => 1 / (i + 1.2)); let t = this.r() * w.reduce((a, b) => a + b, 0), s = pool[0];
      for (let i = 0; i < pool.length; i++) { t -= w[i]; if (t <= 0) { s = pool[i]; break; } }
      if (!this.focus || !rested.some(q => q.id === this.focus)) this.focus = s.id;
      return { s, why: 'learn' };
    }
    if (strong.length) return { s: this.softPick(strong), why: 'easy' };
    if (front.length) return { s: pick(this.r, front), why: 'learn' };
    // nothing this puzzle can carry is open yet: use the closest skill he can do
    const any = SKILLS.filter(ok).sort((a, b) => (this.skills[b.id].m - this.skills[a.id].m) || (a.lvl - b.lvl));
    return { s: any[0] || SKILLS[0], why: 'easy' };
  }
  softPick(list) { // favour stronger, higher skills so "easy" never means babyish
    const a = list.slice().sort((x, y) => y.lvl - x.lvl).slice(0, 7);
    return a[Math.floor(Math.pow(this.r(), 1.3) * a.length)];
  }

  factWeight(f) {
    if (this.recent.includes(f.key)) return 0;
    const k = this.facts[f.key];
    if (!k) return 3.2;
    if (k.w) return 5;
    return k.c >= 4 ? 0.3 : k.c >= 2 ? 0.8 : 1.6;
  }
  makeFact(s, why, due) {
    const r = this.r;
    if (s.facts) {
      const rq = this.requeue.find(q => q.skill === s.id && q.at <= this.count);
      if (rq) { this.requeue = this.requeue.filter(q => q !== rq); const f = s.facts.find(x => x.key === rq.key); if (f) return this.flip({ ...f }); }
      const only = due ? this.dueFacts(s) : null, list = only?.length ? only : s.facts, w = list.map(f => this.factWeight(f)), tot = w.reduce((a, b) => a + b, 0);
      if (tot <= 0) return this.flip({ ...pick(r, list) });
      let t = r() * tot;
      for (let i = 0; i < w.length; i++) { t -= w[i]; if (t <= 0) return this.flip({ ...list[i] }); }
      return this.flip({ ...list[list.length - 1] });
    }
    let f; let g = 0;
    do { f = s.gen(r); } while (this.recent.includes(askText(f)) && g++ < 12);
    return f;
  }
  flip(f) { if (f.op === 'add' && f.a !== f.b && this.r() < 0.5) [f.a, f.b] = [f.b, f.a]; return f; }

  // The one call the game makes: give me a problem. `ops` limits it to what this monster or puzzle can show.
  next(opts = {}) {
    const ops = opts.ops, known = opts.met && SKILLS.filter(q => ops?.includes(opOf(q)) && this.skills[q.id].n >= 3).length >= 3; // e.g. ['mul'] for a mining wall; met: only ideas he has seen before
    const fits = ops ? (q) => ops.includes(opOf(q)) && (!opts.max || maxOf(q) <= opts.max) && (!known || this.skills[q.id].n >= 3) : null;
    const { s, why, due } = opts.skill ? { s: SKILL[opts.skill], why: 'set' } : this.missRow >= 2 && !opts.fact && this.easyPick(fits) || this.chooseSkill(fits);
    const f = opts.fact ? { ...opts.fact } : this.makeFact(s, why, due), k = this.skills[s.id], finding = this.place.on;
    if (this.warm > 0) this.warm--; this.out.push(s.id); if (this.out.length > 4) this.out.shift();
    // the same fact, said another way: 15 = 9 + ?   and   ? + 9 = 15
    if (f.op === 'part' && !finding && k.m > 0.55 && this.r() < 0.36) f.form = this.r() < 0.5 ? 'flip' : 'first';
    const ans = solve(f), support = finding ? 0 : clamp(supportFor(k.m) + (k.boost > 0 ? 1 : 0), 0, 2);
    const nChoices = opts.n || (k.m < 0.35 && !finding ? 3 : 4), bad = mistakes(f, this.r, nChoices - 1); if (f.op === 'cmp' && opts.n && f.nums.length > opts.n) { bad.length = opts.n - 1; f.nums = shuffle(this.r, [ans, ...bad.map(b => b.v)]); }
    const choices = f.op === 'cmp' ? f.nums.slice() : shuffle(this.r, [ans, ...bad.map(b => b.v)]), key = f.key || askText(f);
    this.recent.push(key); if (this.recent.length > 5) this.recent.shift();
    const p = { skill: s.id, fact: f, key: f.key, ask: askText(f), say: sayText(f), ans, choices, why, support, bad, isNew: k.n < 3 && !finding, meet: finding ? 9 : k.n, uid: `${this.count}:${key}`, tries: 0, helped: false };
    // now and then the numbers come wrapped in a tiny story
    if (opts.story !== false && !finding && k.m >= 0.5 && storyFits(f) && this.r() < 0.3) { const l = Object.entries(STORIES).filter(([, q]) => q.op === f.op).flatMap(e => e[1].compare ? [e, e, e] : [e]); if (l.length) { delete f.form; p.ask = askText(f); p.story = pick(this.r, l)[0]; } }
    p.hands = !finding && !p.story && !opts.fact && k.m < SOLID && HANDS.includes(s.id) && k.hands < 2 && k.run < 3; /* three right in a row: he has it, no need to count blocks */
    return p;
  }

  // A fact he has got right before, for the fast and fun round. Null until he knows enough of them.
  rushFact() {
    const l = []; for (const s of SKILLS) if (s.facts && this.skills[s.id].m >= 0.7 && ['add', 'sub', 'part', 'mul'].includes(opOf(s))) for (const f of s.facts) { const k = this.facts[f.key]; if (k?.r && !k.w && !this.recent.includes(f.key)) l.push([s, f]); }
    if (l.length < 10) return null; const top = l.sort((a, b) => b[0].lvl - a[0].lvl).slice(0, 60), [s, f] = pick(this.r, top.flatMap(e => this.facts[e[1].key].ms > SLOW ? [e, e, e] : [e])); /* right but slow ones come up three times as often */ return { skill: s.id, fact: f, n: 3, story: false };
  }

  // Every tap goes through here. Three quick wrong ones in a row and the game slows him down.
  tap(ms, ok) { if (ok || ms > 1500) { this.rushN = 0; return false; } this.rushN++; if (this.rushN >= 3) { this.rushN = 0; return true; } return false; }

  // The other call: here is what happened. result = {ok, ms, helped, tries, picked, rush}
  record(p, res) {
    if (p.done) return null;
    p.done = true;
    const s = SKILL[p.skill], k = this.skills[p.skill], now = this.now();
    const clean = res.ok && !res.helped && (res.tries ?? 1) <= 1;
    const fast = clean && res.ms > 250 && res.ms < s.fast;
    this.count++; { const i = this.out.indexOf(p.skill); if (i >= 0) this.out.splice(i, 1); } this.missRow = clean ? 0 : this.missRow + 1;
    this.log.push([now, p.skill, clean ? 1 : 0, Math.round(res.ms || 0), res.helped ? 1 : 0]);
    if (this.log.length > 1600) this.log.splice(0, 200);
    k.n++; k.last = now; if (!k.first) k.first = now;
    k.hist.push(clean ? 1 : 0); if (k.hist.length > 12) k.hist.shift();
    const was = k.m, wasSolid = k.m >= SOLID;
    if (p.key) {
      const fk = this.facts[p.key] || (this.facts[p.key] = { c: 0, w: 0, ms: 0, n: 0 });
      fk.n++;
      if (clean) { fk.c++; fk.r = 1; if (fk.w) fk.w--; if (!res.slowly) fk.ms = fk.ms ? Math.round(fk.ms * 0.6 + res.ms * 0.4) : Math.round(res.ms); fk.due = now + Math.min(FGAPS[Math.min(fk.c - 1, FGAPS.length - 1)], fk.ms > SLOW ? DAY * 2 : 1e13); }
      else { fk.c = 0; fk.w = Math.min(3, fk.w + 2); fk.due = now; this.requeue.push({ skill: p.skill, key: p.key, at: this.count + 3 }); if (this.requeue.length > 8) this.requeue.shift(); }
    }
    if (!clean && res.picked != null && !res.rush) { const why = p.bad?.find(b => b.v === res.picked)?.why; if (why) { const N = {}, day = Math.floor(now / DAY); for (const b of p.bad) N[b.why] = (N[b.why] || 0) + 1; for (const w in N) { const l = (this.slip[w] ||= []).filter(d => day - d[0] < 14), q = N[w] / p.bad.length; let d = l.at(-1); if (d?.[0] !== day) l.push(d = [day, 0, 0, 0, 0]); d[1]++; d[2] += w === why ? 1 : 0; d[3] += q; d[4] += q * (1 - q); this.slip[w] = l; } } }

    if (this.place.on) { this.placementRecord(s, clean, fast); if (clean) { k.ok++; k.run++; } return { clean, fast, up: false, down: false, skill: p.skill }; }

    let up = false, down = false, first = false;
    if (clean) {
      k.ok++; k.run++; k.bad = 0; k.clean += p.support === 0 ? 1 : 0;
      const ten = this.log.slice(-10), hot = ten.length >= 10 && ten.filter(l => l[2]).length >= 9 && fast; // on a roll: climb faster, check the rest later
      let gain = hot ? 0.5 : fast ? 0.3 : 0.2;
      if (p.support === 2) gain *= 0.8;
      k.m += (1 - k.m) * gain;
      // to turn solid he must do it without pictures, and must have got most of the facts right at least once
      const enough = this.covered(s) || (hot && this.known(s) >= Math.min(5, this.need(s)));
      if (!wasSolid && (k.n < (hot ? 3 : 4) || (p.support > 0 && k.m >= SOLID) || !enough)) k.m = Math.min(k.m, p.support > 0 ? 0.76 : 0.79);
      if (k.boost > 0) k.boost--;
      if (k.m >= SOLID && !wasSolid) { up = true; first = !k.won; k.won = 1; k.got = now; k.box = 0; k.due = now + GAPS[0]; k.guess = !this.covered(s); if (this.focus === s.id) this.focus = null; this.events.push({ type: 'up', skill: s.id }); }
      else if (wasSolid && (k.due <= now || k.guess)) { if (k.guess && (s.facts ? this.covered(s) : k.run >= 2)) k.guess = false; if (k.guess) k.due = now + 60e3 * 6; else { k.box = Math.min(GAPS.length, k.box + 1); k.due = now + GAPS[Math.min(k.box, GAPS.length - 1)]; } }
    } else if (res.ok) { // got there with help or a second try
      k.run = 0; k.bad += 0.5; k.boost = 2; this.lastWrong = this.count;
      k.m = k.guess ? Math.min(k.m, 0.55) : k.m * (wasSolid ? 0.9 : 0.93) + 0.012;
    } else {
      k.run = 0; k.bad += res.rush ? 0.5 : 1; k.boost = 3; this.lastWrong = this.count;
      k.m = k.guess ? Math.min(k.m, 0.4) : k.m * (res.rush ? 0.93 : k.box >= 1 && wasSolid ? 0.88 : 0.76);
    }
    // one slip does not take a superpower away: he keeps it until a second miss in the last six, but it comes back soon for another look
    if (!clean && wasSolid && !k.guess && k.m < SOLID) { if (k.n - (k.slipAt ?? -99) >= 6) { k.m = SOLID; k.due = Math.min(k.due, now + 60e3 * 3); } k.slipAt = k.m >= SOLID ? k.n : null; }
    if (!clean && wasSolid && k.m < SOLID) { down = true; k.guess = false; this.focus = s.id; this.events.push({ type: 'refresh', skill: s.id }); }
    // Stuck? Step back to the shakiest skill underneath and rest this one for a while.
    const lastSix = k.hist.slice(-6), miss = lastSix.filter(x => !x).length;
    if (!clean && k.n >= 4 && (k.bad >= 3 || (lastSix.length >= 5 && miss >= 4))) {
      down = true; k.bad = 0; k.rest = this.count + 9; k.hist = []; k.m = Math.min(k.m, 0.3);
      const pre = s.pre.slice().sort((a, b) => this.skills[a].m - this.skills[b].m)[0];
      if (pre) { const q = this.skills[pre]; q.m = Math.min(q.m, 0.7); q.boost = 1; q.rest = 0; q.guess = false; this.focus = pre; this.events.push({ type: 'back', skill: s.id, to: pre }); }
      else this.focus = null;
    }
    return { clean, fast, up, first, down, skill: p.skill, gain: k.m - was };
  }

  // Parent moves the whole level up or down by hand.
  nudge(dir) {
    const f = this.frontier().sort((a, b) => a.lvl - b.lvl);
    if (dir > 0) for (const s of f) { const k = this.skills[s.id]; k.m = 0.82; k.guess = true; k.due = this.now() + 60e3 * 8; }
    else {
      const top = SKILLS.filter(s => this.solid(s.id)).sort((a, b) => b.lvl - a.lvl), seen = new Set();
      for (const s of top) if (!seen.has(s.strand)) { seen.add(s.strand); this.skills[s.id].m = 0.45; this.skills[s.id].guess = false; for (const q of SKILLS) if (q.pre.includes(s.id)) this.skills[q.id].m = Math.min(this.skills[q.id].m, 0.3); }
    }
    this.focus = null; this.place.on = false;
  }

  // ---- reporting ----
  level() { // 0..27, average of the highest solid level per strand
    const by = {}; for (const s of SKILLS) if (this.solid(s.id)) by[s.strand] = Math.max(by[s.strand] || 0, s.lvl);
    return Object.keys(STRANDS).reduce((t, k) => t + (by[k] || 0), 0) / 4;
  }
  gradeLabel() {
    if (!this.frontier().length) return '4th grade and up';
    const l = SKILLS.filter(s => this.solid(s.id)).length ? Math.max(...this.frontier().slice().sort((a, b) => a.lvl - b.lvl).slice(0, 2).map(s => s.lvl), 0) : 0;
    return l <= 2 ? 'Kindergarten' : l <= 5 ? 'Kindergarten to early 1st grade' : l <= 9 ? '1st grade' : l <= 13 ? '1st to early 2nd grade' : l <= 17 ? '2nd grade' : l <= 21 ? 'late 2nd to early 3rd grade' : l <= 25 ? '3rd grade' : '4th grade and up';
  }
  slips() { // wrong ideas he picks far more often than luck explains: at least 8 chances, half of them taken, and well past chance
    const day = Math.floor(this.now() / DAY); return Object.entries(this.slip).filter(([w]) => w !== 'other' && w !== 'wrong-size').map(([w, l]) => [w, ...l.filter(d => day - d[0] < 14).reduce((t, d) => t.map((x, i) => x + d[i + 1]), [0, 0, 0, 0])]).filter(([, of, n, ex, vr]) => of >= 8 && n / of >= 0.5 && n > ex + 2.6 * Math.sqrt(vr || 0.1)).sort((a, b) => b[2] - a[2]).map(([w, of, n]) => [w, n, of]);
  }
  accuracy(n = 40) { const a = this.log.slice(-n); return a.length ? a.reduce((t, x) => t + x[2], 0) / a.length : 0; }
  strandProgress(id) { const a = SKILLS.filter(s => s.strand === id); return a.reduce((t, s) => t + Math.min(1, this.skills[s.id].m / SOLID), 0) / a.length; }
}

export function opOf(s) { if (s._op) return s._op; s._op = s.facts ? s.facts[0].op : ({ three: 'three', cmp20: 'cmp', cmp100: 'cmp', cmp1000: 'cmp', place50: 'place', place100: 'place', place1000: 'place', line100: 'line', line1000: 'line', skip10: 'seq', skip2: 'seq', skip34: 'seq', mul21: 'mul' })[s.id] || (s.id.startsWith('sub') ? 'sub' : 'add'); return s._op; }
export function maxOf(s) { return ({ add5: 5, add10: 10, make10: 10, sub10: 10, dbl: 20, add20: 20, sub20: 18, part20: 18, teen: 19, three: 27 })[s.id] || 100; }

// Extra builders used by puzzles that let him build the answer instead of picking it.
export function pairTray(n, r) { // six blocks, three hidden partner pairs that make n
  if (n === 100) { const p = []; for (const a of shuffle(r, [10, 20, 30, 40, 25, 35]).slice(0, 3)) p.push(a, 100 - a); return shuffle(r, p); }
  const ps = []; const all = []; for (let a = 1; a < n / 2; a++) all.push(a); if (n % 2 === 0 && all.length < 3) all.push(n / 2);
  for (const a of shuffle(r, all).slice(0, 3)) ps.push(a, n - a);
  return shuffle(r, ps);
}
export function plankSet(n, r) {
  if (n === 100) { const a = pick(r, [60, 70, 80]), c = pick(r, [50, 90, 75]); return shuffle(r, [a, 100 - a, c, 100 - c, 20]); }
  // planks for a bridge n long: at least two different ways to make it, plus extras
  const a = ri(r, Math.max(1, Math.ceil(n * 0.4)), Math.max(1, Math.min(n - 1, Math.floor(n * 0.8)))), b = n - a;
  let c = ri(r, 1, n - 1); if (c === a || c === b) c = clamp(c + 1, 1, n - 1); const d = n - c;
  const set = [a, b, c, d]; const extra = clamp(ri(r, 1, Math.max(1, Math.floor(n / 2))), 1, 10); set.push(extra);
  return shuffle(r, set);
}
