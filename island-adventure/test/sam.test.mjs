// Sam's part of the game, tested without a page:  node --test island-adventure/test/sam.test.mjs
// It uses the real vocab.json, words-en.json, knowledge tree and newest reading, so new content that breaks the game shows up here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { WordBank, srsStep } from '../js/sam/bank.js';
import { buildEn, buildZh, parseWordBank, wordAt } from '../js/sam/content.js';
import { fromApp, mathFocus, mathSeed, toApp } from '../js/sam/focus.js';
import { mergeBrains, packSave, unpackSave } from '../js/sam/pack.js';
import { enQuestion, zhQuestion } from '../js/sam/words.js';
import { SKILLS } from '../js/math.js';

const root = new URL('../../', import.meta.url), read = (f) => fs.readFileSync(new URL(f, root), 'utf8'), json = (f) => JSON.parse(read(f));
const box = {}; globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = String(v); }, removeItem: (k) => { delete box[k]; } };
const put = (k, v) => localStorage.setItem(`samquest_${k}`, JSON.stringify(v)), get = (k) => JSON.parse(localStorage.getItem(`samquest_${k}`));
globalThis.window = {}; globalThis.document = { addEventListener() {}, querySelector: () => null, body: {} }; // js/ui.js is pulled in by the cards and only listens here
const { collect, merge } = await import('../js/sam/progress.js');
const { SamBrain, feed } = await import('../js/sam/brain.js');

const HAN = /\p{Script=Han}/u, vocab = json('vocab.json'), words = json('words-en.json'), tree = json('knowledge-trees/data.json'), library = json('readings/library.json').readings;
const newest = [...library].sort((a, b) => String(b.date).localeCompare(String(a.date)));
const seeded = (n = 7) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const items = (n) => Array.from({ length: n }, (_, i) => ({ key: `w${i}` }));

test('level goes up after four clean quick answers, and only then', () => {
  const b = new WordBank(null, { srs: () => null, items: items(20), top: 5 });
  for (let i = 0; i < 3; i++) assert.equal(b.record(`w${i}`, { clean: true, ms: 3000 }).moved, 0);
  assert.equal(b.record('w3', { clean: true, ms: 3000 }).moved, 1); assert.equal(b.lv, 2);
});
test('two misses in three questions bring it down, never under 1', () => {
  const b = new WordBank({ lv: 3 }, { srs: () => null, items: items(20), top: 5 });
  b.record('w1', { clean: false, ms: 3000 }); b.record('w2', { clean: true, ms: 3000 }); assert.equal(b.record('w3', { clean: false, ms: 3000 }).moved, -1); assert.equal(b.lv, 2);
  for (let i = 0; i < 12; i++) b.record('w4', { clean: false }); assert.equal(b.lv, 1);
});
test('a slow or timed-out answer does not raise the level and the word comes back', () => {
  for (const res of [{ clean: true, ms: 22000 }, { clean: false, timedOut: true }]) {
    const b = new WordBank(null, { srs: () => null, items: items(20), top: 5, r: seeded() }); b.record('w5', res); let back = 0;
    for (let i = 1; i <= 7 && !back; i++) { const g = b.pick(); if (g.again && g.item.key === 'w5') back = i; b.record(g.item.key, { clean: false }); }
    assert.ok(back, 'w5 came back'); assert.equal(b.lv, 1);
  }
});
test('spaced repetition follows the app: up when right, still when slow, zero when wrong', () => {
  const a = srsStep(null, { right: true }); assert.deepEqual([a.lvl, a.seen, a.right], [1, 1, 1]);
  assert.equal(srsStep(a, { right: true, slow: true }).lvl, 1); assert.deepEqual([srsStep(a, { right: false }).lvl, srsStep(a, { right: false }).wrong], [0, 1]);
});

test('every fact key survives the trip app -> game -> app', () => {
  for (const k of ['math:+:7:8', 'math:+:8:6', 'math:-:15:8', 'math:*:6:7', 'math:/:42:6', 'math:+:47:38', 'math:-:63:27']) {
    const x = fromApp(k); assert.ok(x, k); const norm = (s) => { const [, op, a, b] = s.split(':'); return op === '+' || op === '*' ? `${op}${[+a, +b].sort((p, q) => p - q)}` : `${op}${a},${b}`; }; assert.equal(norm(toApp(x.fact)), norm(k));
  } assert.equal(fromApp('rubbish'), null); assert.equal(fromApp('zhī'), null);
});
test('missed ones, slow facts, make-10 and the week from the knowledge tree all reach the math focus', () => {
  const now = Date.now(), at = { subject: 'math', kind: 'attempt' }, l = mathFocus({ log: [{ ...at, item: 'math:-:14:6', ok: false, t: now - 1e6 }, { ...at, item: 'math:+:6:9', ok: true, ms: 21000, t: now - 1e6 }, { ...at, item: 'math:+:3:4', ok: true, ms: 2000, t: now - 1e6 }], missed: ['math:+:7:8'], tree });
  const from = (key) => l.find(f => f.fact?.key === key)?.from; assert.equal(from('14-6'), 'tricky one'); assert.equal(from('6+9'), 'was slow'); assert.equal(from('7+8'), 'Missed ones'); assert.equal(from('3+4'), undefined); assert.equal(from('9+9'), 'Make 10');
  const ids = new Set(SKILLS.map(s => s.id)); for (const f of l) assert.ok(ids.has(f.skill), f.skill);
  if (tree.weeklyFocus.priorities.some(p => p.nodeId.startsWith('math-'))) assert.ok(l.some(f => f.from === 'this week'));
});
test('skills he already shows in the app are a head start, shaky ones are not', () => {
  const s = mathSeed({ srs: { 'math:+:7:8': { seen: 9, right: 9 }, 'math:*:7:8': { seen: 6, right: 2 } } }); assert.ok(s.good.includes('add20')); assert.ok(s.weak.includes(fromApp('math:*:7:8').skill));
});

const zh = buildZh(vocab, newest, {}), bank = (() => { for (const r of newest.slice(0, 8)) { const w = parseWordBank(read(`readings/${r.href}`)); if (w) return { title: r.title, words: w }; } })(), en = buildEn(words, bank ? [bank] : [], {});
test('Chinese questions never show a character, and exactly one answer is right', () => {
  assert.ok(zh.items.length > 100); const r = seeded(); let made = 0;
  for (const i of zh.items) for (const form of [1, 2, 3, 4, 5]) for (const n of [3, 4]) {
    const q = zhQuestion(i, form, zh.items, zh.means, { r, n, max: n === 3 ? 12 : 0, voice: true }); if (!q) continue; made++;
    const shown = [q.ask, q.small, q.tag, q.sum, q.prompt, q.topic, ...Object.values(q.txt)].join(' '); assert.ok(!HAN.test(shown), shown); assert.equal(new Set(Object.values(q.txt).map(t => t.toLowerCase())).size, n);
    assert.equal(q.txt[q.ans], q.pin ? i.pinyin : i.en); assert.ok(q.say.some(s => s.zh || s.en));
  } assert.ok(made > 500);
});
test('spelling words come from the newest reading, and the gap can only be filled one way', () => {
  assert.ok(bank, 'a Word Bank was found in the newest readings'); assert.ok(en.items.some(i => i.fresh && i.from === bank.title)); const r = seeded(11);
  for (const i of en.items) for (const form of [1, 2, 3, 4]) {
    const q = enQuestion(i, form, en.items, { r, n: 4 }); if (!q) continue; const t = Object.values(q.txt).map(x => x.toLowerCase()); assert.equal(new Set(t).size, 4, i.word); assert.ok(q.topic.startsWith('Spelling · '));
    if (q.gap) { const p = q.gap.parts, a = q.txt[q.ans].split(' … '); assert.equal(p.map((x, k) => x + (a[k] || '')).join('').toLowerCase(), i.word.toLowerCase()); } else assert.equal(q.txt[q.ans], i.word);
  }
});
test('a pinyin word is found whole, not inside a longer one', () => { assert.equal(wordAt('wǒ xiǎng chī', 'xiǎng'), 3); assert.equal(wordAt('xiǎngyào chī', 'xiǎng'), -1); });

test('one brain: each subject keeps its own level, answers reach the app record', () => {
  put('srs', {}); feed({ zh, en, tree }); const seen = []; window.SamActivity = { log: (e) => seen.push(e), loadLocal: () => [] };
  const b = new SamBrain(null, 5), lv = b.en.lv; for (let i = 0; i < 4; i++) { const p = b.next({ sub: 'zh' }); assert.equal(p.sub, 'zh'); b.record(p, { ok: true, tries: 1, ms: 2500 }); }
  assert.equal(b.zh.lv, 2); assert.equal(b.en.lv, lv); assert.equal(seen.length, 4); assert.ok(seen.every(e => e.game === 'island-adventure' && e.subject === 'chinese' && e.ok)); assert.equal(Object.keys(get('srs')).filter(k => k !== 'island:save').length, 4);
  const m = b.next({}); b.record(m, { ok: false, tries: 2, ms: 4000 }); assert.equal(seen[4].subject, 'math'); assert.equal(seen[4].ok, false);
});

test('the shared progress has exactly the keys of the main app', () => {
  const src = /const SYNC_KEYS = (\{[\s\S]*?\n\});/.exec(read('index.html'))[1], keys = Object.keys(Function(`return ${src}`)()), mine = Object.keys(collect()); const prefs = /const PREF_SYNC_KEYS = (\[.*?\]);/.exec(read('index.html'))[1];
  for (const k of keys) if (!JSON.parse(prefs).includes(k)) assert.ok(mine.includes(k), `${k} is missing in js/sam/progress.js`);
});
test('merging online progress never loses what this device has', () => {
  put('srs', { a: { lvl: 3, last: 200 }, b: { lvl: 1, last: 10 } }); put('practiceDays', ['2026-12-01']); put('chips', 40); put('chips_at', 500); put('math_missed', ['math:+:7:8']); put('math_missed_at', 900);
  merge({ srs: { a: { lvl: 0, last: 100 }, b: { lvl: 4, last: 20 }, c: { lvl: 2, last: 5 } }, practiceDays: ['2026-12-02'], chips: 5, chips_at: 100, math_missed: [], math_missed_at: 100 });
  assert.deepEqual(Object.fromEntries(Object.entries(get('srs')).map(([k, v]) => [k, v.lvl])), { a: 3, b: 4, c: 2 }); assert.deepEqual(get('practiceDays'), ['2026-12-01', '2026-12-02']); assert.equal(get('chips'), 40); assert.deepEqual(get('math_missed'), ['math:+:7:8']); merge(null);
});
test('the saved game fits in a small parcel and comes out the same', () => {
  const b = new SamBrain(null, 9); for (let i = 0; i < 300; i++) b.record(b.next({}), { ok: i % 5 > 0, tries: 1, ms: 3000 }); const s = { name: 'SAM', gems: 12, at: 5, stat: { ms: 1, days: {} }, brain: b.save() }, p = packSave(s), u = unpackSave(JSON.parse(JSON.stringify(p)));
  assert.ok(JSON.stringify(p).length < 30000, `${JSON.stringify(p).length} bytes`); assert.equal(u.brain.count, s.brain.count); for (const id in u.brain.skills) assert.ok(Math.abs(u.brain.skills[id].m - s.brain.skills[id].m) < 0.001); assert.equal(mergeBrains(u.brain, { ...u.brain, count: 1 }).count, u.brain.count);
});
