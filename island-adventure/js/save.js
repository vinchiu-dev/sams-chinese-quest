// save.js: Sam's one saved game. It lives on this device (samquest_island) and travels to his other devices inside his progress (js/sam/progress.js).
// Rules: a slow or broken connection never blocks play, a clean save is never written, and newer play is never overwritten.
import { SamBrain } from './sam/brain.js';
import { mergeBrains, mergeWords } from './sam/pack.js';
const KEY = 'samquest_island';
// Dec 29: Vin asked for a hero who looks like Sam: straight black hair with short bangs, tarantula shirt, grey pants, red shoes and a big smile.
export const SAM = { sam: true, skin: '#f0c49c', hair: '#17151c', shirt: '#22305e', hat: 'none', long: false };
export const fresh = (name = 'SAM') => ({ name, look: { ...SAM }, gems: 0, blocks: { grass: 12, wood: 12, stone: 8, gold: 2, tnt: 2 }, pets: {}, pet: null, hats: ['none', 'cap'], toys: [], stars: {}, gstars: {}, gold: 0, prizes: 0, gprizes: 0, ride: false, brain: null, egg: { warm: 10, rar: 0 }, home: {}, seen: {}, gift: { day: '', n: 0 }, daily: { days: [], got: 0 }, tour: 0, stat: { ms: 0, days: {}, freed: 0, crates: 0, goals: 0, burps: 0, best: 0, rush: 0, snails: 0, wild: 0, streak: 0, bosses: 0 }, set: { threat: 1, sfx: 1, music: 1, voice: 1, rest: 30 }, quests: null, made: Date.now(), rev: 0, at: 0 });
export const store = { slot: null, bad: false, onSwap: null, onSave: null };
const LS = { get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch { return false; } } };
const fill = (d) => { const a = fresh(), o = { ...a, ...d }; for (const k of ['look', 'egg', 'stat', 'set', 'gift', 'blocks', 'daily']) o[k] = { ...a[k], ...(d?.[k] || {}) }; if (d?.blocks) o.blocks = { ...d.blocks }; return o; };
const body = (s) => { const { at, base, ...r } = s; return JSON.stringify(r); };

export function mergeSaves(a, b) {
  const [n, o] = (a.at || 0) >= (b.at || 0) ? [a, b] : [b, a], out = fill(n); for (const k in o.stars) out.stars = { ...out.stars, [k]: (out.stars[k] || 0) | o.stars[k] }; for (const k in o.gstars) out.gstars = { ...out.gstars, [k]: (out.gstars[k] || 0) | o.gstars[k] }; out.gold = Math.max(n.gold || 0, o.gold || 0); for (const k in o.pets) out.pets = { ...out.pets, [k]: Math.max(out.pets[k] || 0, o.pets[k]) };
  out.hats = [...new Set([...n.hats, ...o.hats])]; out.toys = [...new Set([...(n.toys || []), ...(o.toys || [])])]; out.seen = { ...o.seen, ...n.seen }; out.gems = Math.max(n.gems, o.gems); out.daily = { days: [...new Set([...(o.daily?.days || []), ...(n.daily?.days || [])])], got: Math.max(n.daily?.got || 0, o.daily?.got || 0) }; if (Object.keys(o.home || {}).length > Object.keys(n.home || {}).length) { out.home = { ...o.home }; out.blocks = { ...o.blocks }; } // his bigger building always survives, with the bag that goes with it
  out.prizes = Math.max(n.prizes || 0, o.prizes || 0); out.gprizes = Math.max(n.gprizes || 0, o.gprizes || 0); out.brain = mergeBrains(n.brain, o.brain); out.words = mergeWords(n.words, o.words); out.mix = Math.max(n.mix || 0, o.mix || 0); const st = out.stat = { ...n.stat }; for (const k in o.stat) if (typeof o.stat[k] === 'number') st[k] = Math.max(st[k] || 0, o.stat[k]); st.days = { ...o.stat.days }; for (const d in n.stat.days) st.days[d] = Math.max(st.days[d] || 0, n.stat.days[d]); if (n.quests?.day && n.quests.day === o.quests?.day && Array.isArray(n.quests.list) && Array.isArray(o.quests.list)) out.quests = { ...n.quests, list: n.quests.list.map(q => { const m = o.quests.list.find(x => x.id === q.id); return m ? { ...q, c: Math.max(q.c || 0, m.c || 0), got: q.got || m.got } : q; }) }; return out;
}

let brain = null, last = '', gone = 0;
export const cur = () => store.slot;
export function loadAll() { const s = LS.get(); if (s?.look && s.stat) store.slot = fill(s); }
// First time on this device: a new Sam. Returns true when the game starts from the very beginning.
export function begin() { if (store.slot) return false; store.slot = fresh(); store.slot.base = gone; store.slot.gift = { day: today(), n: 0 }; brain = null; getBrain(); saveNow(true); return true; }
export function getBrain() { if (!brain) { try { brain = new SamBrain(cur()?.brain, undefined, cur()?.words); brain.frontier(); } catch (e) { console.warn('brain', e); brain = new SamBrain(null); } } return brain; }
export function saveNow(hard) {
  const s = store.slot; if (!s) return; if (brain) { s.brain = brain.save(); s.words = brain.saveWords(); } const b = body(s); if (b !== last) { last = b; s.at = Date.now(); store.bad = !LS.set(s); } store.onSave?.(s, !!hard);
}
// His game came in from another device. `at` says when a copy was last changed, `base` which online copy this one grew from.
export function arrive(c) {
  if (!c?.look || !c.stat) return false; const l = store.slot; if (l && (c.at === l.at || c.at === l.base)) return false; // nothing new there
  if (l && brain) { l.brain = brain.save(); l.words = brain.saveWords(); } const clean = l && l.at === l.base && (c.base || 0) >= l.at /* it grew out of ours */, use = !l || clean ? fill(c) : mergeSaves(l, c); if (clean) { use.brain = mergeBrains(c.brain, l.brain); use.words = mergeWords(c.words, l.words); }
  use.base = c.at; if (l && !clean) use.at = Date.now(); store.slot = use; brain = null; last = ''; LS.set(use); store.onSwap?.(); return true;
}
export function wipe() { gone = store.slot?.base || 0; /* the online copy we are starting over from, so it does not come back */ store.slot = null; brain = null; last = ''; try { localStorage.removeItem(KEY); } catch { /* private window */ } }
export const today = (add = 0) => { const d = new Date(); d.setDate(d.getDate() + add); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// One special island a day, the same all day long, with one silly twist.
export const TWISTS = { tiny: ['You are TINY today!', 'v_tiny', 'you are TINY'], moon: ['Moon jumps today!', 'v_moon', 'moon jumps'], gold: ['Every crate is GOLD today!', 'v_gold', 'gold crates'], giant: ['GIANT critters today!', 'v_giant', 'GIANT critters'], wild: ['You start WILD today!', 'v_wildday', 'you start WILD'], mega: ['MEGA burps today!', 'v_mega', 'MEGA burps'] };
export const PLANS = { cup: ['Soccer Cup', 'v_cup'], hunt: ['Crate Hunt', 'v_hunt'], climb: ['Sky Climb', 'v_climb'], party: ['Rush Party', 'v_party'], rematch: ['Boss Rematch', 'v_rematch'] };
// Today's island: five kinds and six twists, so thirty days before the same pair comes back. add = 1 gives tomorrow.
export function dailyIsland(s, add = 0) {
  const day = today(add), n = Math.floor(new Date(day + 'T12:00').getTime() / 864e5); let h = 99; for (const c of day) h = (h * 33 + c.charCodeAt(0)) >>> 0; const r = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296, won = [0, 1, 2, 3, 4, 5].filter(w => s.stars[`${w}-4`] != null), worlds = [0, ...won.map(w => Math.min(5, w + 1))]; let plan = Object.keys(PLANS)[n % 5]; if (plan === 'rematch' && !won.length) plan = 'cup'; if (plan === 'party' && !getBrain()?.rushFact()) plan = 'hunt';
  const from = plan === 'rematch' ? won : worlds, w = from[Math.floor(r() * from.length)]; return { day, seed: h % 1e9, w, i: plan === 'rematch' ? 5 : 2 + Math.floor(r() * 3), plan, twist: Object.keys(TWISTS)[n % 6] };
}
// daily quests: three small goals, new every day
const Q = [['free', 'Free 12 critters', 12], ['crate', 'Smash 20 crates', 20], ['goal', 'Score 3 goals', 3], ['stage', 'Finish 2 islands', 2], ['snail', 'Find a golden snail', 1], ['wild', 'Go WILD 2 times', 2], ['bridge', 'Build 2 number bridges', 2], ['gem', 'Collect 60 gems', 60], ['boss', 'Out-burp a boss', 1], ['place', 'Place 10 blocks at home', 10], ['mine', 'Blast 3 walls', 3], ['bonk', 'Smash back 5 slime balls', 5]];
export function quests() { const s = cur(), k = today(); if (!Array.isArray(s.quests?.list) || s.quests.day !== k) { let h = 7; for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0; const old = s.quests?.list?.map?.(q => q.id) || [], p = Q.filter(q => (q[0] !== 'boss' || s.stars['0-4']) && !old.includes(q[0])), out = []; /* never the same goal two days running */ while (out.length < 3) { h = (h + 0x6d2b79f5) >>> 0; let m = Math.imul(h ^ (h >>> 15), h | 1); m ^= m + Math.imul(m ^ (m >>> 7), m | 61); const q = p[((m ^ (m >>> 14)) >>> 0) % p.length]; if (!out.includes(q)) out.push(q); } s.quests = { day: k, list: out.map(q => ({ id: q[0], t: q[1], n: q[2], c: 0, got: false })) }; } return s.quests.list; }
export function bump(id, n = 1) { const s = cur(); if (!s) return null; let done = null; for (const q of quests()) if (q.id === id && q.c < q.n) { q.c = Math.min(q.n, q.c + n); if (q.c >= q.n) done = q; } return done; }
