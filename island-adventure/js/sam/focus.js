// focus.js: which math Sam needs right now, taken from the main app's own records.
//   his spaced-repetition record and activity log   -> where he starts on the skill map, and which facts are slow or wrong
//   math_missed (the "Missed ones" pile)            -> facts that come up soon
//   math_make10 (Make-10 & fact-family cards)       -> families that are not automatic yet
//   math_sets (the sets picked for Car Mode)        -> what Vin is drilling this week
//   knowledge-trees weeklyFocus and tree status     -> the big ideas of the week
// Pure functions: storage is read by the caller, so the tests can run them.
import { SKILLS, SKILL } from '../math.js';
const DAY = 864e5, SLOW = 15000;
const byKey = new Map(); for (const s of SKILLS) for (const f of s.facts || []) if (!byKey.has(f.key)) byKey.set(f.key, { skill: s.id, fact: f });

const carry = (a, b) => (a % 10) + (b % 10) > 9;
const addSkill = (a, b) => { const hi = Math.max(a, b), lo = Math.min(a, b), t = a + b; if (hi % 10 === 0 && lo % 10 === 0) return 'tens'; if (hi < 10 || hi > 99 || t > 100) return hi >= 100 ? 'add33' : null; return lo < 10 ? (carry(a, b) ? 'add21r' : 'add21') : carry(a, b) ? 'add22r' : 'add22'; };
const subSkill = (n, a) => { if (n < 20 || n > 99) return n >= 100 ? 'sub33' : null; if (a < 10) return 'sub21'; return n % 10 < a % 10 ? 'sub22r' : 'sub22'; };
// "math:+:8:7" from the app -> { skill: 'add20', fact: { op: 'add', a: 7, b: 8, key: '7+8' } }
export function fromApp(key) {
  const m = /^math:([+\-*/]|bond|miss):(\d+):(\d+)$/.exec(key || ''); if (!m) return null; const [, op] = m, a = +m[2], b = +m[3], get = (k) => byKey.get(k) || null;
  if (op === '+') { const f = get(`${Math.min(a, b)}+${Math.max(a, b)}`) || get(`10+${a === 10 ? b : b === 10 ? a : 0}`); if (f) return f; const s = addSkill(a, b); return s && { skill: s, fact: { op: 'add', a, b, key: null } }; }
  if (op === '-') { const f = get(`${a}-${b}`); if (f) return f; const s = subSkill(a, b); return s && b <= a ? { skill: s, fact: { op: 'sub', n: a, a: b, key: null } } : null; }
  if (op === '*') return get(`${a}x${b}`) || get(`${b}x${a}`);
  if (op === '/') return get(`${a}/${b}`);
  return op === 'bond' ? get(`${a}=${b}+?`) : null;
}
// The other way round, for the record both apps share. null for things the main app does not drill.
export function toApp(f) {
  switch (f?.op) {
    case 'add': return f.a <= 99 && f.b <= 99 ? `math:+:${f.a}:${f.b}` : null; case 'sub': return f.n <= 99 ? `math:-:${f.n}:${f.a}` : null;
    case 'mul': return f.g <= 12 && f.s <= 12 ? `math:*:${f.g}:${f.s}` : null; case 'div': return `math:/:${f.n}:${f.g}`; case 'part': return f.n <= 20 ? `math:bond:${f.n}:${f.a}` : null;
  } return null;
}

const FAMILIES = { doubles: [[5, 5], [6, 6], [7, 7], [8, 8], [9, 9]], one: [[5, 6], [6, 7], [7, 8], [8, 9]], two: [[5, 7], [6, 8], [7, 9]], three: [[5, 8], [6, 9]], four: [[5, 9]] }; // MAKE10_FAMILIES in index.html
const familyFast = (f) => { const r = f?.recent || []; return r.length >= 5 && r.filter(x => x === 1 || x === true || x?.ok).length / r.length >= 0.8 && (f.fast || 0) >= 5; };
const SETS = { bonds20: ['part20'], doubles: ['dbl'], neardbl: ['add20'], big59: ['add20', 'sub20'], add10: ['add10'], add20: ['add20', 'teen'], sub10: ['sub10'], sub20: ['sub20'], plus10: ['tens'], add2d: ['add22', 'add22r'], sub2d: ['sub22', 'sub21'], mul5: ['grp2', 'grp34'], mul10: ['grp34', 'grp69'], mul12: ['grp69'], div10: ['share2', 'share9'] };
const NODES = { 'math-make10': ['make10', 'add20', 'part20'], 'math-number-sense': ['place100', 'cmp100', 'line100'], 'math-regrouping': ['add21r', 'add22r', 'sub21', 'sub22r'], 'math-muldiv': ['skip34', 'grp2', 'grp34', 'share2'] }; // knowledge-trees/data.json

// d: { log, srs, missed, make10, sets, tree, treeStatus } -> [{ skill, fact?, w, from }], w = how often it should come up
export function mathFocus(d, now = Date.now()) {
  const out = [], seen = new Map(), add = (x, w, from) => { if (!x) return; const k = `${x.skill}|${x.fact ? x.fact.key || JSON.stringify(x.fact) : ''}`, o = seen.get(k); if (o) { o.w += w * 0.5; return; } const e = { skill: x.skill, fact: x.fact || null, w, from }; seen.set(k, e); out.push(e); };
  const last = new Map(); for (const r of d.log || []) if (r?.subject === 'math' && (r.kind || 'attempt') === 'attempt' && r.ok != null && now - r.t < 14 * DAY) last.set(r.item, r); // only the newest try of each one counts
  for (const [k, r] of last) if (!r.ok || r.ms > SLOW) add(fromApp(k), r.ok ? 2 : 3, r.ok ? 'was slow' : 'tricky one');
  for (const k of (d.missed || []).slice(-24)) add(fromApp(k), 3, 'Missed ones');
  const week = new Set((d.tree?.weeklyFocus?.priorities || []).map(p => p.nodeId)), fam = d.make10?.fam || {};
  for (const id in FAMILIES) if (!familyFast(fam[id])) for (const [a, b] of FAMILIES[id]) add(byKey.get(`${a}+${b}`), week.has('math-make10') ? 2 : 1, 'Make 10');
  for (const id of week) for (const s of NODES[id] || []) add({ skill: s }, 2.5, 'this week');
  for (const id of d.sets || []) { const n = /^plus([5-9])$/.exec(id)?.[1]; if (n) for (let x = 2; x <= 9; x++) add(byKey.get(`${Math.min(+n, x)}+${Math.max(+n, x)}`), 0.7, 'picked set'); else for (const s of SETS[id] || []) add({ skill: s }, 1.5, 'picked set'); }
  return out;
}

// What the app already knows about him, as a head start on the skill map. Only skills with real evidence, and everything underneath them.
export function mathSeed(d) {
  const per = {}, bump = (k, n, r) => { const id = fromApp(k)?.skill; if (id && n) { const p = per[id] ||= { n: 0, r: 0 }; p.n += n; p.r += r; } };
  for (const k in d.srs || {}) if (k.startsWith('math:')) bump(k, d.srs[k]?.seen || 0, d.srs[k]?.right || 0);
  for (const r of d.log || []) if (r?.subject === 'math' && (r.kind || 'attempt') === 'attempt' && r.ok != null) bump(r.item, 1, r.ok ? 1 : 0);
  const good = new Set(), weak = new Set(), under = (id) => { for (const p of SKILL[id].pre) if (!good.has(p)) { good.add(p); under(p); } };
  for (const id in per) { const { n, r } = per[id]; if (n >= 6 && r / n >= 0.85) good.add(id); else if (n >= 4 && r / n < 0.7) weak.add(id); }
  for (const id of [...good]) under(id); for (const id of weak) good.delete(id); return { good: [...good], weak: [...weak], per };
}
