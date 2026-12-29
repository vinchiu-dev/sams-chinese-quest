// words.js: turns one word into a question the game can ask. Chinese shows pinyin and English only, never characters: they are just for the voice.
import { shortMeaning, wordAt } from './content.js';
export const TOP = { zh: 5, en: 4 };
const pickR = (r, a) => a[Math.floor(r() * a.length)];
const mix = (r, a) => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
const low = (s) => s.toLowerCase();

// Wrong choices that are fair: never a second right answer, close in length so the look gives nothing away, and near in sound when he is strong.
function others(item, all, n, r, text, okay, near) {
  const seen = new Set([low(text(item))]), cand = mix(r, all).filter(i => i !== item && okay(i));
  const s = cand.map(i => [i, Math.abs(text(i).length - text(item).length) + (near && low(text(i))[0] === low(text(item))[0] ? -4 : 0) + (i.fresh ? -1 : 0) + r() * 3]).sort((a, b) => a[1] - b[1]), out = [];
  for (const [i] of s) { const k = low(text(i)); if (!seen.has(k)) { seen.add(k); out.push(i); } if (out.length === n) break; } return out;
}
const build = (r, right, wrong, n) => { const l = mix(r, [right, ...wrong.slice(0, n - 1)]), txt = {}, emo = {}; l.forEach((c, i) => { txt[i + 1] = c.t; if (c.e) emo[i + 1] = c.e; }); return { choices: l.map((_, i) => i + 1), txt, emo, ans: l.indexOf(right) + 1 }; };

// ---------- Chinese: 1 meaning with pictures, 2 meaning, 3 find the pinyin, 4 only listen, 5 the missing word of a sentence ----------
export function zhQuestion(item, form, all, means, o) {
  const r = o.r, n = o.n || 4, fit = o.max ? (i) => i.en.length <= o.max : () => true, mean = means?.[low(item.pinyin)] || new Set();
  if (form === 5 && !item.lines?.length) form = 4; if (form === 4 && !o.voice) form = 3; if (form === 3 && item.pinyin.length > (o.max || 99)) form = 2;
  const sameSound = (i) => low(i.pinyin) === low(item.pinyin), clash = (i) => sameSound(i) || mean.has(low(i.en)) || means?.[low(i.pinyin)]?.has(low(item.en));
  const line = form === 5 ? pickR(r, item.lines) : null, q = { sub: 'zh', form, item, key: item.key, word: item.pinyin, topic: `Chinese · ${item.from}`, sum: `${item.pinyin} = ${item.en}` };
  if (form === 3 || form === 5) {
    const inLine = line ? (i) => wordAt(line.pinyin, i.pinyin) < 0 : () => true, w = others(item, all, n - 1, r, i => i.pinyin, i => !clash(i) && inLine(i) && i.pinyin.length <= (o.max || 24), true);
    Object.assign(q, build(r, { t: item.pinyin }, w.map(i => ({ t: i.pinyin })), n), { pin: true });
    if (line) { const at = wordAt(line.pinyin, item.pinyin); q.line = line; q.ask = `${line.pinyin.slice(0, at)}___${line.pinyin.slice(at + item.pinyin.length)}`; q.small = line.en; q.tag = '?'; q.say = [{ en: line.en }]; q.sum = line.pinyin; q.after = [{ zh: line.hanzi }]; }
    else { q.ask = item.en; q.emoji = item.emoji; q.small = 'How do you say it in Chinese?'; q.tag = item.en; q.say = [{ en: `How do you say: ${item.en}?` }]; q.after = [{ zh: item.hanzi, audio: item.audio }]; }
  } else {
    const w = others(item, all, n - 1, r, i => i.en, i => !clash(i) && fit(i), false), pic = form === 1 ? (i) => i.emoji : () => '';
    Object.assign(q, build(r, { t: item.en, e: pic(item) }, w.map(i => ({ t: i.en, e: pic(i) })), n));
    q.ask = form === 4 ? 'Listen!' : item.pinyin; q.askPin = form !== 4; q.ear = form === 4; q.small = form === 4 ? 'What did you hear?' : 'What does it mean?'; q.tag = form === 4 ? '♪' : item.pinyin; q.say = [{ zh: item.hanzi, audio: item.audio }]; q.after = q.say;
  }
  if (q.choices.length < n) return null; q.prompt = form === 5 ? q.ask : `${q.ask} (${['', 'meaning, pictures', 'meaning', 'say it', 'listening'][form] || 'sentence'})`; return q;
}
export function zhHelp(q, reveal) { // the light bulb: first a nudge, then the answer
  const i = q.item, ex = i.lines?.[0], hear = [{ zh: i.hanzi, audio: i.audio }];
  if (reveal) return { big: i.emoji, pin: i.pinyin, text: `means ${i.en}`, say: [...hear, { en: `means ${i.en}.` }] };
  if (q.form === 5) return { big: i.emoji, pin: '', text: `The missing word means "${i.en}".`, say: [{ en: `The missing word means ${i.en}.` }] };
  if (q.form === 3) return { big: i.emoji, pin: `${i.pinyin.slice(0, i.pinyin.length > 4 ? 2 : 1)}…`, text: 'It starts like this. Listen!', say: hear };
  return { big: i.emoji || '👂', pin: q.form === 4 ? i.pinyin : '', text: ex ? `${ex.pinyin.replace(/[.?!。]+$/, '')} = ${ex.en}` : `From: ${i.from}`, pinText: !!ex, say: hear };
}

// ---------- spelling: 1 which word fits, 2 a missing letter, 3 a missing chunk that could be spelled another way, 4 two gaps ----------
const V = 'aeiou', TWIN = { c: 'ks', k: 'cq', s: 'cz', z: 'sx', g: 'jd', j: 'gy', f: 'vp', v: 'fw', b: 'dp', d: 'bt', p: 'bq', t: 'df', m: 'nw', n: 'mr', l: 'rt', r: 'lw', w: 'vu', x: 'zs', q: 'kg', h: 'nw', y: 'ie' };
const CHUNKS = [['tion', 'sion', 'shun', 'cian'], ['cian', 'tion', 'shin', 'sion'], ['sion', 'tion', 'shun', 'cian'], ['tious', 'cious', 'shus', 'tius'], ['cious', 'tious', 'shus', 'sius'], ['ture', 'cher', 'chur', 'tchr'], ['ence', 'ance', 'ense', 'inse'], ['ance', 'ence', 'anse', 'ants'], ['able', 'ible', 'abel', 'uble'], ['ible', 'able', 'ibel', 'uble'], ['ous', 'us', 'is', 'uss'], ['ent', 'ant', 'int', 'unt'], ['ant', 'ent', 'int', 'unt'], ['dge', 'ge', 'je', 'gde'], ['tch', 'ch', 'cht', 'sh'], ['igh', 'ie', 'ihg', 'iy'],
  ['ei', 'ie', 'ee', 'ea'], ['ie', 'ei', 'ee', 'ea'], ['ea', 'ee', 'ie', 'ae'], ['ee', 'ea', 'ie', 'ey'], ['ai', 'ay', 'ei', 'ia'], ['ay', 'ai', 'ey', 'ae'], ['oa', 'ow', 'oe', 'ao'], ['ou', 'ow', 'uo', 'oo'], ['ow', 'ou', 'oa', 'aw'], ['oo', 'ue', 'ou', 'uu'], ['ue', 'oo', 'ew', 'eu'], ['ph', 'f', 'ff', 'hp'], ['ck', 'k', 'c', 'kc'], ['er', 'ar', 'or', 'ur'], ['or', 'er', 'ar', 'ur'], ['ar', 'er', 'or', 'ur'], ['ir', 'er', 'ur', 'ar'], ['ur', 'er', 'ir', 'or'], ['le', 'el', 'al', 'il'], ['al', 'el', 'le', 'il'], ['qu', 'kw', 'qw', 'cu'], ['ch', 'sh', 'tch', 'c'], ['ss', 's', 'c', 'zz'], ['ll', 'l', 'le', 'il'], ['tt', 't', 'td', 'dt'], ['mm', 'm', 'nm', 'mn'], ['nn', 'n', 'nm', 'mn'], ['pp', 'p', 'pb', 'bp'], ['cc', 'c', 'ck', 'k']];
const swaps = (ch) => { const l = low(ch); return V.includes(l) ? [...V].filter(x => x !== l) : [...(TWIN[l] || 'tn'), ...'rnts'].filter((x, i, a) => x !== l && a.indexOf(x) === i); };
export function gaps(word, form, r) { // -> { parts: ['or', 'it'], right: 'b', wrong: [...] }
  const w = word, letters = [...w].map((c, i) => [c, i]).filter(([c, i]) => /[a-z]/i.test(c) && i > 0); if (letters.length < 2) return null;
  if (form >= 4) { // two vowels at once
    const v = letters.filter(([c]) => V.includes(low(c))), two = []; for (const a of v) for (const b of v) if (b[1] > a[1] + 1) two.push([a, b]);
    if (two.length) { const [a, b] = pickR(r, two), wrong = mix(r, [[b[0], a[0]], [a[0], pickR(r, swaps(b[0]))], [pickR(r, swaps(a[0])), b[0]], [pickR(r, swaps(a[0])), pickR(r, swaps(b[0]))], ['a', 'e'], ['i', 'o'], ['e', 'i']]).map(x => x.join(' … ')), right = `${a[0]} … ${b[0]}`; return { parts: [w.slice(0, a[1]), w.slice(a[1] + 1, b[1]), w.slice(b[1] + 1)], right, wrong: [...new Set(wrong)].filter(x => low(x) !== low(right)) }; } }
  if (form >= 3) { // a chunk with a sound-alike
    const hits = CHUNKS.map(c => [c, low(w).lastIndexOf(c[0])]).filter(([, i]) => i > 0), long = hits.filter(([c]) => c[0].length > 2), use = long.length && r() < 0.7 ? long : hits;
    if (use.length) { const [c, i] = pickR(r, use); return { parts: [w.slice(0, i), w.slice(i + c[0].length)], right: c[0], wrong: c.slice(1) }; } }
  const v = letters.filter(([c]) => V.includes(low(c))), [c, i] = pickR(r, v.length && r() < 0.7 ? v : letters); return { parts: [w.slice(0, i), w.slice(i + 1)], right: low(c), wrong: mix(r, swaps(c)) };
}
const hideWord = (text, word) => text.replace(new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/e$/i, '') + '\\w*', 'ig'), '____');
export function enQuestion(item, form, all, o) {
  const r = o.r, n = o.n || 4, q = { sub: 'en', form, item, key: item.key, word: item.word, topic: `Spelling · ${item.from}`, sum: item.word, emoji: item.emoji, small: hideWord(item.def, item.word) }; let g = null;
  if (form > 1) g = gaps(item.word, form, r);
  if (g) {
    Object.assign(q, build(r, { t: g.right }, g.wrong.map(t => ({ t })), n)); q.gap = g; q.ask = g.parts.join('_'); q.tag = q.ask; q.say = [{ en: item.word, slow: true }, { en: item.def }]; q.prompt = `${q.ask} (${item.word})`;
  } else {
    const w = others(item, all, n - 1, r, i => i.word, i => i.word.length <= (o.max || 18), true); q.form = 1; Object.assign(q, build(r, { t: item.word }, w.map(i => ({ t: i.word })), n)); q.ask = 'Which word fits?'; q.def = true; q.tag = '?'; q.say = [{ en: `Which word means: ${item.def}` }]; q.prompt = `Which word: ${item.def}`.slice(0, 150);
  }
  q.after = [{ en: item.word }]; return q.choices.length < n ? null : q;
}
export function enHelp(q, reveal) {
  const i = q.item, spell = [...i.word].join('·');
  if (reveal) return { big: i.emoji, spell, text: `${i.word}: ${i.def}`, say: [{ en: `${i.word}.`, slow: true }] };
  if (q.form === 1) return { big: i.emoji, text: `It starts with "${i.word[0]}" and has ${i.word.replace(/[^a-z]/gi, '').length} letters.`, say: [{ en: `It starts with the letter ${i.word[0]}.` }] };
  return { big: i.emoji, text: 'Say it slowly. Listen to each part!', say: [{ en: i.word, slow: true }] };
}
export { shortMeaning };
