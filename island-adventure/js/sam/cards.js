// cards.js: how a question looks. Vin's rules from the main app count here too: every card shows in small grey text where it comes from,
// sums stand in columns like on paper, and Chinese is pinyin and English only.
import { SKILL } from '../math.js';
import { esc, I } from '../ui.js';
import { sayLines, hasMandarin } from '../audio.js';
import { face } from './face.js';
export const chooseVoice = (item) => !!item.audio || hasMandarin();
export const topicOf = (p) => p.topic || `Math · ${SKILL[p.skill]?.name || 'numbers'}${p.from ? ` · ${p.from}` : ''}`;
export const source = (p) => `<i class="src">${esc(topicOf(p).split(/ [–—] /)[0])}</i>`; // a reading's short name is enough on a card
const row = (inside, extra = '') => `<div class="q ${extra}"><button class="say" aria-label="Read it to me">${I.say}</button><div>${inside}</div><button class="bulb" aria-label="Show me a picture">${I.bulb}</button></div>`;

export function card(p, sub) {
  const pic = p.emoji ? `<span class="emo" aria-hidden="true">${p.emoji}</span>` : ''; let ask;
  if (p.gap) ask = `<b class="spell">${p.gap.parts.map(esc).join('<i class="hole"></i>')}</b>`; else if (p.line) ask = `<b class="tone line">${esc(p.ask).replace('___', '<i class="hole"></i>')}</b>`;
  else if (p.def) ask = `<span class="defrow">${pic}<b class="def">${esc(p.small)}</b></span>`; else ask = `<b class="${p.askPin ? 'tone' : ''}">${esc(p.ask)}</b>`;
  return row(`${p.ear || p.def ? '' : pic}${ask}<small>${esc(p.def ? 'Which word is it?' : p.small)}${sub ? ` <em>${esc(sub)}</em>` : ''}</small>${source(p)}`, `words ${p.sub}`);
}

// 8 + 5 the way he writes it on paper. null for questions that are not a sum of two or three numbers.
export function column(f) {
  const go = (rows, sign, end) => `<span class="col" role="img" aria-label="${rows.join(` ${sign} `)}${end != null ? ` = ${end}` : ''}">${rows.map((n, i) => `<span>${i === rows.length - 1 ? `<i>${sign}</i>` : ''}${n}</span>`).join('')}<span class="sum">${end ?? '?'}</span></span>`;
  switch (f?.op) {
    case 'add': return go([f.a, f.b], '+'); case 'three': return go(f.parts, '+'); case 'sub': return go([f.n, f.a], '−'); case 'mul': return go([f.g, f.s], '×');
    case 'part': return f.form === 'first' ? go(['?', f.a], '+', f.n) : go([f.a, '?'], '+', f.n);
  } return null;
}
export const sumOrAsk = (p) => { const c = p.ask.startsWith('Make ') ? null : column(p.fact); return c ? `<b class="incol">${c}</b>` : `<b>${esc(p.ask)}</b>`; };

const PIN = /[^\x00-\x7f]/;
export const answerButton = (p, v) => { const t = String(face(p, v)); return p.txt ? `<button class="num word${PIN.test(t) || p.pin ? ' tone' : ''}${t.length > 12 ? ' long' : ''}" data-v="${v}">${p.emo?.[v] ? `<span class="emo">${p.emo[v]}</span>` : ''}${esc(t)}</button>` : `<button class="num" data-v="${v}">${t}</button>`; };
export const shortWords = (p, n = 7) => !p.txt || Object.values(p.txt).every(t => t.length <= n);
export const speakWord = (p, then) => sayLines(p.say, then);
// The light bulb card for a word. Returns what the game puts on the hint panel and says it out loud.
export function tellWord(p, reveal, then) {
  const h = p.help(reveal); sayLines(h.say, then);
  return `<div class="wordtip">${h.big ? `<span class="emo big">${h.big}</span>` : ''}${h.pin ? `<b class="tone">${esc(h.pin)}</b>` : ''}${h.spell ? `<b class="spell">${esc(h.spell)}</b>` : ''}</div><p class="${h.pinText ? 'tone' : ''}">${esc(h.text)}</p>`;
}
