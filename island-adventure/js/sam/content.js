// content.js: where the questions come from. Everything is read from the files the main app already uses, every time the game starts:
//   Chinese   ../vocab.json (lessons and sentences), the lessons picked in the app, starred words, words typed in, and the readings' Chinese word
//   Spelling  the Word Bank box of his unread and newest readings (../readings/library.json and the reading pages), explained by ../words-en.json
//   Math      ../knowledge-trees/data.json (weekly focus), the missed pile, the make-10 cards and the sets picked for Car Mode (js/sam/focus.js)
// So a new lesson shows up here by itself. The build functions are pure, so the tests can run them.
const LS = 'samquest_';
export const ls = (k, d) => { try { const v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : d; } catch { return d; } };
export const norm = (w) => String(w || '').toLowerCase().replace(/[\s-]/g, '');

// ---------- Chinese ----------
export function shortMeaning(en) { // "work; to work" -> "work". A counting word keeps its brackets, that is all there is.
  const s = String(en || ''), bare = s.replace(/\([^)]*\)/g, ' ').split(/[;/]/)[0].replace(/\s+/g, ' ').replace(/[\s,…]+$/, '').trim();
  return bare.length > 1 ? bare : s.replace(/[()]/g, '').trim();
}
export function buildZh(vocab, readings = [], me = {}) {
  const lessons = (vocab?.lessons || []).filter(l => l.words?.length), skip = new Set(me.archived || []), hide = new Set(me.hiddenWords || []), star = new Set(me.trouble || []);
  const picked = new Set(me.pool || []), newest = new Set(lessons.slice(-6).map(l => l.id)), out = new Map(), means = {};
  const add = (w, lesson, fresh, o = {}) => {
    if (!w?.pinyin || !w.en || !w.hanzi || hide.has(`${w.hanzi}|${w.pinyin}|${w.en}`)) return; const en = shortMeaning(w.en), key = w.pinyin;
    (means[key.toLowerCase()] ||= new Set()).add(en.toLowerCase()); if (skip.has(key) || en.length > 30) return;
    const old = out.get(key); if (old) { old.fresh ||= fresh; old.audio ||= o.audio; return; }
    out.set(key, { key, pinyin: w.pinyin, hanzi: w.hanzi, en, emoji: w.emoji || '', from: lesson, fresh, star: star.has(key), ...o });
  };
  for (const w of me.customWords || []) add(w, 'Words We Added', true);
  for (const l of [...lessons].reverse()) for (const w of l.words) add(w, l.title, newest.has(l.id) || picked.has(l.id));
  readings.slice(0, 40).forEach((r, i) => { const w = r.chineseWord; if (w) add({ ...w, en: w.meaning }, r.title, i < 10, w.audio ? { audio: w.audio } : {}); });
  const items = [...out.values()], byLen = items.filter(i => !/\s/.test(i.pinyin)).sort((a, b) => b.hanzi.length - a.hanzi.length), lines = [];
  for (const s of vocab?.sentences || []) { // a sentence is used to practise one word of ours that stands in it
    if (!s.pinyin || !s.hanzi || !s.en || s.pinyin.length > 44) continue;
    const w = byLen.find(i => s.hanzi.includes(i.hanzi) && wordAt(s.pinyin, i.pinyin) >= 0 && i.pinyin.length > 1); if (w) (w.lines ||= []).push({ pinyin: s.pinyin, hanzi: s.hanzi, en: s.en }), lines.push(s);
  }
  return { items, means, lines: lines.length };
}
const LETTER = /[\p{L}\p{M}]/u;
export function wordAt(line, w) { // where the whole word stands, not a piece of a longer one
  const a = line.toLowerCase(), b = w.toLowerCase(); for (let i = a.indexOf(b); i >= 0; i = a.indexOf(b, i + 1)) if (!LETTER.test(a[i - 1] || ' ') && !LETTER.test(a[i + b.length] || ' ')) return i; return -1;
}

// ---------- spelling ----------
const decode = (s) => s.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
export function parseWordBank(html) { // <div class="word"><b data-say="X">word</b><span class="pron">…</span><span>what it means</span></div>
  const a = html.search(/Word Bank<\/span>/); if (a < 0) return null; const out = [];
  for (const m of html.slice(a, a + 9000).matchAll(/<div class="word"[^>]*>\s*<b[^>]*>([\s\S]*?)<\/b>([\s\S]*?)<\/div>/g)) {
    const spans = [...m[2].matchAll(/<span(?![^>]*class="pron")[^>]*>([\s\S]*?)<\/span>/g)].map(s => decode(s[1])), word = decode(m[1]); if (word) out.push({ word, definition: spans.at(-1) || '' });
  }
  return out.length ? out : null;
}
export function unreadFirst(readings, v1 = {}, v2 = {}) { const done = (id) => v2?.[id] ? !!v2[id].read : !!v1?.[id]; return [...readings.filter(r => !done(r.id)), ...readings.filter(r => done(r.id))]; }
// Half the words in the lists were typed with a capital. Among four answers that is a hint, so only real names (seen that way inside a sentence) keep it.
const small = (word, example) => (new RegExp(`[a-z,] ${word}`).test(example || '') && /^[A-Z]/.test(word) ? word : word.toLowerCase());
export function buildEn(words, banks = [], me = {}) { // banks: [{ title, unread, words: [{ word, definition }] }]
  const book = new Map(); for (const l of words?.lists || []) for (const w of l.words || []) book.set(norm(w.word), { ...w, list: l.title || l.id, id: l.id });
  const out = new Map(), done = new Set((me.en_mastered || []).map(norm)), star = new Set((me.en_starred || []).map(norm));
  const add = (w, from, fresh) => {
    const k = norm(w.word), b = book.get(k), def = b?.definition || w.definition; if (!k || !def || out.has(k) || !/^[a-z' -]+$/i.test(w.word) || w.word.length > 18) return;
    const word = (b?.word || w.word).trim(); out.set(k, { key: `en:${word}`, word: small(word, b?.example || w.example), def, emoji: b?.emoji || '', from, fresh, star: star.has(k) });
  };
  for (const b of banks) for (const w of b.words) add(w, b.title, true);
  const list = (id) => (words?.lists || []).find(l => l.id === id)?.words || [];
  if (!banks.length) for (const w of list('en-reading-words').slice(-40)) add(w, 'Reading words', true); // no reading page could be opened: the newest words of the same list
  for (const w of [...list('en-my-words')].reverse().concat([...list('en-reading-words')].reverse().slice(0, 150))) if (!done.has(norm(w.word))) add(w, 'Word list', false); // older words, for review
  return { items: [...out.values()] };
}

// ---------- loading ----------
const json = async (url) => { try { const r = await fetch(url, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch { return null; } };
// The Word Bank stands near the end of a big page (up to 1 MB), so ask for the end only. A server that cannot do that sends the whole page.
async function wordBank(r) {
  const key = 'island_bank', all = ls(key, {}), tag = `${r.id}|${r.date || ''}`; if (all[tag]) return all[tag];
  for (const n of [70000, 280000, 0]) {
    try {
      const a = await fetch(new URL(`../readings/${r.href}`, document.baseURI), n ? { headers: { Range: `bytes=-${n}` } } : {}); if (!a.ok) continue; const w = parseWordBank(await a.text());
      if (w) { const now = ls(key, {}); now[tag] = w; const keep = Object.fromEntries(Object.entries(now).slice(-40)); try { localStorage.setItem(LS + key, JSON.stringify(keep)); } catch { /* full or private */ } return w; }
      if (a.status === 200) return null;
    } catch { return null; }
  }
  return null;
}
export async function loadContent(onMore) {
  const [vocab, words, lib, tree] = await Promise.all([json('../vocab.json'), json('../words-en.json'), json('../readings/library.json'), json('../knowledge-trees/data.json')]);
  const all = lib?.readings || [], me = () => ({ archived: ls('archived', []), hiddenWords: ls('hiddenWords', []), trouble: ls('trouble', []), pool: ls('pool', null), customWords: ls('customWords', []), en_mastered: ls('en_mastered', []), en_starred: ls('en_starred', []) });
  const newest = [...all].sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))), order = unreadFirst(newest, ls('readings_read', {}), ls('readings_read_v2', {}));
  const out = { vocab, words, tree, readings: newest, banks: [], rebuild() { const m = me(); out.zh = buildZh(vocab, newest, m); out.en = buildEn(words, out.banks, m); } }; out.rebuild();
  // the newest three readings always count, then the unread ones, one small request after another so the game never stutters
  const want = [...new Set([...newest.slice(0, 3), ...order.slice(0, 9)])];
  out.more = (async () => { for (const r of want) { const w = await wordBank(r); if (w) out.banks.push({ title: r.title, words: w }); } out.rebuild(); onMore?.(out); })();
  return out;
}
