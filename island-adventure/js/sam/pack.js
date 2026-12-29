// pack.js: puts Sam's saved game into a small parcel that fits inside his synced progress, and joins two copies without losing any play.
// Pure functions, no page needed, so the tests can run them.
const MIN = 6e4, KEEP = 50;
const SK = ['m', 'n', 'ok', 'run', 'bad', 'clean', 'box', 'due', 'last', 'guess', 'rest', 'boost', 'first', 'got', 'won', 'slipAt', 'hands'], CLOCK = new Set(['due', 'last', 'first', 'got']);
const FK = ['c', 'w', 'ms', 'n', 'r', 'due'];
const small = (k, v) => v == null ? null : CLOCK.has(k) ? Math.round(v / MIN) : typeof v === 'boolean' ? +v : Math.round(v * 1000) / 1000;
const big = (k, v) => v == null ? null : CLOCK.has(k) ? v * MIN : k === 'guess' ? !!v : v;

export function packBrain(b) {
  if (!b) return null; const skills = {}, facts = {};
  for (const id in b.skills) { const s = b.skills[id]; if (s.n || s.m) skills[id] = [...SK.map(k => small(k, s[k])), (s.hist || []).join('')]; }
  for (const id in b.facts) facts[id] = FK.map(k => small(k, b.facts[id][k] ?? 0));
  return { v: 1, skills, facts, count: b.count, place: b.place?.on === false ? { on: false } : b.place, requeue: b.requeue, log: (b.log || []).slice(-KEEP), focus: b.focus };
}
export function unpackBrain(p) {
  if (!p) return null; if (p.v !== 1) return p; const skills = {}, facts = {};
  for (const id in p.skills) { const a = p.skills[id], s = skills[id] = {}; SK.forEach((k, i) => { s[k] = big(k, a[i]); }); s.hist = [...(a[SK.length] || '')].map(Number); }
  for (const id in p.facts) { const f = facts[id] = {}; FK.forEach((k, i) => { f[k] = big(k, p.facts[id][i]); }); }
  return { skills, facts, count: p.count, place: p.place, requeue: p.requeue || [], log: p.log || [], focus: p.focus ?? null };
}
export function packSave(s) { const days = Object.entries(s.stat?.days || {}).sort().slice(-60).map(([d, m]) => [d, Math.round(m)]); return { ...s, stat: { ...s.stat, ms: Math.round(s.stat?.ms || 0), days: Object.fromEntries(days) }, brain: packBrain(s.brain) }; }
export const unpackSave = (p) => ({ ...p, brain: unpackBrain(p.brain) });

// The copy that has answered more questions leads. Facts and the diary of answers come from both.
export function mergeBrains(a, b) {
  if (!a || !b) return a || b || null; const [n, o] = (a.count || 0) >= (b.count || 0) ? [a, b] : [b, a], facts = { ...o.facts };
  for (const k in n.facts) if (!facts[k] || (n.facts[k].n || 0) >= (facts[k].n || 0)) facts[k] = n.facts[k];
  const seen = new Set(), log = [...(o.log || []), ...(n.log || [])].filter(l => { const k = `${l[0]}|${l[1]}`; return seen.has(k) ? false : seen.add(k); }).sort((x, y) => x[0] - y[0]).slice(-1500);
  return { ...n, facts, log, slip: n.slip && Object.keys(n.slip).length ? n.slip : o.slip || {} };
}
export function mergeWords(a, b) { if (!a || !b) return a || b || null; const out = { ...b, ...a }; for (const k of ['zh', 'en']) if (a[k] && b[k]) out[k] = (a[k].n || 0) >= (b[k].n || 0) ? a[k] : b[k]; out.seeded = Math.max(a.seeded || 0, b.seeded || 0); return out; }
