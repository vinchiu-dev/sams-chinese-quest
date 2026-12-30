// progress.js: Sam's progress, shared with the main app.
//  - every answer goes to his activity log (../activity-log.js) and into the app's spaced-repetition record (samquest_srs)
//  - his whole saved game rides along as one srs record, "island:save", because the sync backend merges srs record by record (newest wins).
//    So it reaches his other devices with no change to the backend, and only through SamSync: private, Vin's Google account.
// collect() and merge() copy collectProgress, syncPayload and mergeRemoteProgress of ../index.html rule by rule. Change them together.
import { ls } from './content.js';
import { srsStep } from './bank.js';
import { packSave, unpackSave } from './pack.js';
const LS = 'samquest_', SAVE = 'island:save';
const set = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); return true; } catch { return false; } }, has = (k) => { try { return localStorage.getItem(LS + k) !== null; } catch { return false; } };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const KEYS = { trouble: [], archived: [], starredSentences: [], hiddenWords: [], practiceDays: [], en_starred: [], en_mastered: [], customWords: [], en_myWords: [], wodHistory: [], srs: {}, chipLog: [], dayCount: {}, spokenCount: {}, wordOfDay: null, goalClaimed: '', wodDone: '', spokenClaimed: '', math_missed: [], math_sets: ['add10'], car_deck: 'math', car_gap: 6, car_len: 12, pool: null, math_make10: { at: 0, fam: {} }, soundOn: true, zh_slow: false, freezes: [], zh_lessons: {} };
const TIMED = ['trouble', 'pool', 'starredSentences', 'hiddenWords', 'archived', 'en_starred', 'math_missed', 'chips'], PREFS = ['math_sets', 'car_deck', 'car_gap', 'car_len', 'soundOn', 'zh_slow'];
export function collect() { const out = {}; for (const k in KEYS) out[k] = ls(k, KEYS[k]); for (const k of TIMED) out[`${k}_at`] = ls(`${k}_at`, 0); out.chips = ls('chips', 0); for (const k of PREFS) if (!has(k)) delete out[k]; return out; }
export function merge(d) {
  if (!d || typeof d !== 'object') return; const list = (k) => ls(k, []) || [];
  for (const k of ['practiceDays', 'en_mastered', 'freezes']) if (Array.isArray(d[k])) { const m = [...new Set([...list(k), ...d[k]])]; set(k, k === 'practiceDays' ? m.slice(-400) : m); }
  for (const k of TIMED) if (d[k] !== undefined && (d[`${k}_at`] || 0) > ls(`${k}_at`, 0)) { set(k, d[k]); set(`${k}_at`, d[`${k}_at`]); }
  if (typeof d.chips === 'number' && !d.chips_at && !ls('chips_at', 0) && d.chips > ls('chips', 0)) set('chips', d.chips);
  const add = (k, id) => { if (!Array.isArray(d[k]) || !d[k].length) return; const mine = list(k), seen = new Set(mine.map(id)), m = mine.concat(d[k].filter(x => !seen.has(id(x)))); if (m.length !== mine.length) set(k, m); };
  add('customWords', w => `${w.hanzi || ''}|${w.pinyin || ''}|${w.en || ''}`); add('en_myWords', w => (w.word || '').toLowerCase()); add('wodHistory', w => `${w.pinyin || ''}|${w.en || ''}`);
  if (Array.isArray(d.chipLog) && d.chipLog.length) { const id = (e) => `${e.at || 0}|${e.amount}|${e.note || ''}`, mine = list('chipLog'), seen = new Set(mine.map(id)); set('chipLog', mine.concat(d.chipLog.filter(x => !seen.has(id(x)))).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 100)); }
  for (const k of ['dayCount', 'spokenCount']) { const r = d[k], m = ls(k, {}); if (r?.date === today() && (r.n || 0) > (m.date === today() ? m.n || 0 : 0)) set(k, r); }
  for (const k of ['goalClaimed', 'wodDone', 'spokenClaimed']) if (d[k] === today()) set(k, d[k]);
  if (d.wordOfDay?.date === today()) set('wordOfDay', d.wordOfDay);
  if (d.srs) { const m = ls('srs', {}); for (const k in d.srs) if (!m[k] || (d.srs[k].last || 0) > (m[k].last || 0)) m[k] = d.srs[k]; set('srs', m); }
  for (const k of PREFS) if (!has(k) && d[k] !== undefined) set(k, d[k]);
  if (d.math_make10 && typeof d.math_make10 === 'object' && (d.math_make10.at || 0) > (ls('math_make10', null)?.at || 0)) set('math_make10', d.math_make10);
  if (d.zh_lessons && typeof d.zh_lessons === 'object') { const mine = ls('zh_lessons', {}) || {}; for (const id in d.zh_lessons) { const rec = d.zh_lessons[id]; if (rec && typeof rec === 'object' && (!mine[id] || (rec.t || 0) > (mine[id].t || 0))) mine[id] = rec; } set('zh_lessons', mine); }
}

// ---------- one answer ----------
let cache = null, cacheT = 0; // one question weighs hundreds of words, so the record is read once and kept for a moment
export const getRec = (k) => { const now = Date.now(); if (!cache || now - cacheT > 1500) { cache = ls('srs', {}); cacheT = now; } return cache[k]; };
export const activity = () => { try { return window.SamActivity?.loadLocal() || []; } catch { return []; } };
export function answered(p, a) {
  if (a.key) { const m = ls('srs', {}); m[a.key] = srsStep(m[a.key], { right: a.right, slow: a.slow || a.helped }); set('srs', m); cache = null; }
  try {
    window.SamActivity?.log({ subject: p.sub === 'zh' ? 'chinese' : p.sub === 'en' ? 'english' : 'math', game: 'island-adventure', item: a.key || p.ask, prompt: p.sub ? p.prompt : p.ask, skill: p.sub ? undefined : p.skill, lesson: `Island: ${a.topic || p.topic}`, ok: a.right && !a.rush, ms: a.ms, attempts: a.tries, hintUsed: a.helped || undefined, mode: p.sub ? `level ${p.form}` : undefined, extra: { ...(a.timedOut ? { timedOut: 1 } : {}), ...(a.rush ? { guess: 1 } : {}), ...(a.slow ? { slow: 1 } : {}) } });
  } catch { /* a log problem never stops the game */ }
  dirty();
}

// ---------- money chips (synced across all devices via SamSync) ----------
const CHIP_BASELINE_KEY = 'chips:baseline_20261230';
export function ensureChipBaseline() {
  const m = ls('srs', {});
  if (m[CHIP_BASELINE_KEY]) return false;
  m[CHIP_BASELINE_KEY] = { lvl: 1, seen: 1, right: 1, wrong: 0, last: Date.now() };
  set('srs', m); cache = null;
  const curChips = Number(ls('chips', 0)) || 0;
  if (curChips < 11) {
    const delta = 11 - curChips;
    set('chips', 11);
    set('chips_at', Date.now());
    const log = ls('chipLog', []) || [];
    log.unshift({ at: Date.now(), amount: delta, note: 'Starting balance (10 + 1 Island Adventure round)' });
    set('chipLog', log.slice(0, 100));
  }
  dirty();
  return true;
}
export function awardChip(note = 'Island Adventure round') {
  const next = (Number(ls('chips', 0)) || 0) + 1;
  set('chips', next);
  set('chips_at', Date.now());
  const log = ls('chipLog', []) || [];
  log.unshift({ at: Date.now(), amount: 1, note });
  set('chipLog', log.slice(0, 100));
  dirty();
  clearTimeout(timer);
  timer = setTimeout(sync, 400);
  return next;
}

// ---------- the saved game online ----------
let game = null, channel = null, pulled = false, sent = 0, timer = 0, busy = null; const S = () => window.SamSync;
export const signedIn = () => !!S()?.isSignedIn?.();
const put = () => { const s = game?.get(); if (!s?.at) return; const m = ls('srs', {}); if ((m[SAVE]?.last || 0) >= s.at) return; m[SAVE] = { lvl: 0, seen: 0, right: 0, wrong: 0, last: s.at, save: packSave(s) }; set('srs', m); cache = null; };
const take = () => { const c = ls('srs', {})[SAVE]?.save; return c ? !!game?.arrive(unpackSave(c)) : false; };
const got = (d) => { const s = game?.get(); merge(d); const at = d?.srs?.[SAVE]?.save?.at; if (s && at && (at === sent || at === s.at)) { s.base = at; return false; } return take(); };
async function pull() { if (!signedIn()) return false; try { const d = await S().get('progress'); if (d && typeof d === 'object') got(d); pulled = true; ensureChipBaseline(); return true; } catch { return false; } }
// Look first, then send, so two devices never write over each other. Never a partial payload, never before the first look.
export function sync() { clearTimeout(timer); timer = 0; if (!signedIn()) return Promise.resolve(false); return busy ||= (async () => { try { if (!await pull()) return false; put(); await S().push('progress'); return true; } finally { busy = null; } })(); }
function dirty() { put(); if (!S()) return; S().setPending?.('progress', true); if (channel) channel.dirty = true; /* leaving the page now still sends it */ if (!timer) timer = setTimeout(sync, 45000); }
export function saved(s, hard) { put(); dirty(); if (hard && s) { clearTimeout(timer); timer = setTimeout(sync, 400); } }
// g: { get() -> the save, arrive(copy) -> true when it changed what is on screen }. Resolves when his online game is here, or after `ms`.
export function startSync(g, ms = 4000) {
  game = g; take(); if (!S()) { ensureChipBaseline(); return Promise.resolve(false); }
  channel = S().register('progress', { delay: 2500, getData: () => { if (!pulled) return null; put(); sent = game.get()?.at || 0; return { store: 'progress', data: collect() }; }, onMerged: (r) => { if (r?.data) got(r.data); } });
  S().onAuth?.((d) => { if (d?.signedIn !== false) sync(); }); if (!signedIn()) { ensureChipBaseline(); return Promise.resolve(false); } return Promise.race([sync(), new Promise(r => setTimeout(() => r(false), ms))]);
}
export const mountSignIn = (el) => { if (S()?.mountAuthUI) S().mountAuthUI(el, { oneTap: false }); else el.textContent = 'Sync is not available here.'; };
