// save.js: three player slots. Saved on this device, and in the page's own database when it has one.
// Rules: a slow or broken cloud never blocks play, a clean save is never written, and nobody's newer progress gets overwritten.
import { Brain } from './math.js';
import { mergeSchool } from './school/merge.js';
import { familyCode, keepCode, familyDb, canShare, startFamily, findFamily } from './family.js';
const KEY = 'wildblocks-v1';
export const fresh = (name = '') => ({ name, look: { skin: '#ffd9b8', hair: '#5a3418', shirt: '#ff5a3c', hat: 'cap', long: false }, gems: 0, blocks: { grass: 12, wood: 12, stone: 8, gold: 2, tnt: 2 }, pets: {}, pet: null, hats: ['none', 'cap'], toys: [], stars: {}, gstars: {}, gold: 0, prizes: 0, gprizes: 0, ride: false, brain: null, egg: { warm: 10, rar: 0 }, home: {}, seen: {}, gift: { day: '', n: 0 }, daily: { days: [], got: 0 }, tour: 0, stat: { ms: 0, days: {}, freed: 0, crates: 0, goals: 0, burps: 0, best: 0, rush: 0, snails: 0, wild: 0, streak: 0, bosses: 0 }, set: { threat: 1, sfx: 1, music: 1, voice: 1, rest: 30 }, quests: null, made: Date.now(), rev: 0, at: 0 });
export const store = { slots: [null, null, null], cur: -1, db: null, sync: 'none', bad: [], fail: false, onSync: null, onSwap: null };
const MAX = 6, base = Array(MAX).fill(0), last = Array(MAX).fill(''); // rev last seen in the cloud, and the last content we wrote
const LS = { get() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch { return false; } } };
const fill = (d) => { const a = fresh(), o = { ...a, ...d }; for (const k of ['look', 'egg', 'stat', 'set', 'gift', 'blocks', 'daily']) o[k] = { ...a[k], ...(d?.[k] || {}) }; if (d?.blocks) o.blocks = { ...d.blocks }; return o; };
const body = (s) => { const { rev, at, base: _b, ...r } = s; return JSON.stringify(r); };

// Two copies of the same player that both have new play in them: keep the best of each.
export function mergeSaves(a, b) {
  const [n, o] = (a.at || 0) >= (b.at || 0) ? [a, b] : [b, a], out = fill(n); for (const k in o.stars) out.stars = { ...out.stars, [k]: (out.stars[k] || 0) | o.stars[k] }; for (const k in o.gstars) out.gstars = { ...out.gstars, [k]: (out.gstars[k] || 0) | o.gstars[k] }; out.gold = Math.max(n.gold || 0, o.gold || 0); for (const k in o.pets) out.pets = { ...out.pets, [k]: Math.max(out.pets[k] || 0, o.pets[k]) };
  out.hats = [...new Set([...n.hats, ...o.hats])]; out.toys = [...new Set([...(n.toys || []), ...(o.toys || [])])]; out.seen = { ...o.seen, ...n.seen }; out.gems = Math.max(n.gems, o.gems); out.daily = { days: [...new Set([...(o.daily?.days || []), ...(n.daily?.days || [])])], got: Math.max(n.daily?.got || 0, o.daily?.got || 0) }; if (Object.keys(o.home || {}).length > Object.keys(n.home || {}).length) { out.home = { ...o.home }; out.blocks = { ...o.blocks }; } // his bigger building always survives, with the bag that goes with it
  if (n.school || o.school) out.school = mergeSchool(n.school, o.school); out.prizes = Math.max(n.prizes || 0, o.prizes || 0); out.gprizes = Math.max(n.gprizes || 0, o.gprizes || 0); if ((o.brain?.count || 0) > (n.brain?.count || 0)) out.brain = o.brain; const st = out.stat = { ...n.stat }; for (const k in o.stat) if (typeof o.stat[k] === 'number') st[k] = Math.max(st[k] || 0, o.stat[k]); st.days = { ...o.stat.days }; for (const d in n.stat.days) st.days[d] = Math.max(st.days[d] || 0, n.stat.days[d]); if (n.quests?.day && n.quests.day === o.quests?.day && Array.isArray(n.quests.list) && Array.isArray(o.quests.list)) out.quests = { ...n.quests, list: n.quests.list.map(q => { const m = o.quests.list.find(x => x.id === q.id); return m ? { ...q, c: Math.max(q.c || 0, m.c || 0), got: q.got || m.got } : q; }) }; out.rev = Math.max(a.rev || 0, b.rev || 0) + 1; return out;
}
// Two different players never compete for one place: the one who was started here moves to an empty one. There is room for six.
function rehome(l, from) { const free = Array.from({ length: MAX }, (_, k) => k).find(k => k !== from && !store.slots[k] && !store.bad[k]); if (free == null) { try { localStorage.setItem(KEY + '-extra', JSON.stringify(l)); } catch { } return; } store.slots[free] = l; base[free] = 0; last[free] = ''; l.base = 0; if (store.cur === from) store.cur = free; if (l.name) { queue.add(free); clearTimeout(tm); tm = setTimeout(push, 800); } }
// A save arrived from the cloud for slot i.
function arrive(i, c) {
  const l = store.slots[i], mine = store.cur === i; base[i] = c.rev || 0; let use;
  if (!l) use = fill(c);
  else if (l.made !== c.made) { rehome(l, i); store.slots[i] = fill(c); last[i] = ''; return; }
  else if ((c.rev || 0) <= (l.rev || 0) && l.base === c.rev) use = l; // ours is simply newer
  else if (l.rev === l.base) use = fill(c); // nothing new here: take theirs
  else { if (mine && brain) l.brain = brain.save(); use = mergeSaves(l, c); }
  if (use !== l) { store.slots[i] = use; if (mine) { brain = null; store.onSwap?.(); } } last[i] = '';
}
const lim = (p, ms = 15000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]); // a cloud call that never answers counts as a miss
export async function loadAll() {
  const l = LS.get(); (l?.slots || []).forEach((s, i) => { if (s && s.name && i < MAX) { try { store.slots[i] = fill(s); base[i] = s.base || 0; } catch { } } }); store.last = l?.cur ?? -1; const code = canShare() ? familyCode() : null; if (!window.claude?.use && !code) return;
  await Promise.race([connect(() => code ? familyDb(code) : window.claude.use('db')), new Promise(r => setTimeout(r, 3000))]); // never wait longer than this: the cloud can catch up while he picks a player
}
function connect(open) {
  store.sync = 'looking'; return (async () => { try { const db = await open(); if (!db) { store.sync = 'none'; return; } store.db = db; let ok = 0; const got = await Promise.all(Array.from({ length: MAX }, async (_, i) => { try { const sn = await lim(db.doc(`saves/family-${i}`).get()); ok++; if (!sn.exists) return null; const d = sn.data(); if (!d?.json) return null; try { return JSON.parse(d.json); } catch { store.bad[i] = true; return null; } } catch { store.fail = true; return null; } })); // read them all first, then find everybody a place
    const moved = []; got.forEach((c, i) => { const l = store.slots[i]; if (c && l && l.made !== c.made) { moved.push([l, i]); store.slots[i] = null; if (store.cur === i) store.cur = -9 - i; } }); got.forEach((c, i) => { if (c) arrive(i, c); }); for (const [l, i] of moved) { if (store.cur === -9 - i) store.cur = i; rehome(l, i); } store.sync = ok ? 'ok' : 'fail'; } catch { store.sync = 'fail'; } })().then(() => { LS.set({ slots: store.slots, cur: store.cur }); looked = Date.now(); store.onSync?.(); if (store.db?.web && store.sync === 'ok') return everyone(); }); // what he played without internet goes out now
}
export const cur = () => store.slots[store.cur];
let brain = null, tm = null, busy = false; const queue = new Set();
export function getBrain() { if (!brain) { try { brain = new Brain(cur()?.brain); brain.frontier(); } catch { brain = new Brain(null); } } return brain; }
export function pickSlot(i) { store.cur = i; brain = null; if (store.slots[i]) getBrain(); }
export function saveNow(hard) {
  const i = store.cur, s = store.slots[i]; if (!s) return; if (brain) s.brain = brain.save(); const b = body(s); if (b === last[i]) { if (hard && queue.has(i)) { clearTimeout(tm); push(); } return; } last[i] = b; s.rev = (s.rev || 0) + 1; s.at = Date.now(); s.base = base[i]; LS.set({ slots: store.slots, cur: i }); if (!store.db || store.bad[i]) return; queue.add(i); clearTimeout(tm); const gap = store.db.web ? (hard ? 0 : Math.max(4000, sent + REST - Date.now())) : 4000; if (hard) push(); else tm = setTimeout(push, gap);
}
const REST = 150000; let sent = 0; // the web page's free storage counts every save: one each 2.5 minutes while he plays, and at once when he stops
async function push() {
  if (busy) return; busy = true; sent = Date.now(); const again = [];
  for (const i of [...queue]) { queue.delete(i); const s = store.slots[i]; if (!s) continue; let done = false; for (let t = 0; t < 2 && !done; t++) try {
    const doc = store.db.doc(`saves/family-${i}`), sn = !t && doc.known ? { exists: false } : await lim(doc.get()); /* a page that knows the last copy sends at once: the server says no when somebody was faster */  if (sn.exists) { const d = sn.data(); if ((d?.rev || 0) > base[i]) { let c = null; try { c = JSON.parse(d.json); } catch { store.bad[i] = true; } if (store.bad[i]) break; arrive(i, c); } }
    const n = store.slots[i]; if (n !== s && body(n) === body(fill(JSON.parse(sn.data().json)))) { done = true; break; } n.rev = Math.max(n.rev || 0, base[i] + 1); await lim(doc.set({ name: n.name, rev: n.rev, at: n.at || Date.now(), json: JSON.stringify(n) })); base[i] = n.rev; n.base = n.rev; done = true;
  } catch { } if (!done && !store.bad[i]) again.push(i); }
  store.fail = again.length > 0; busy = false; if (again.length) { for (const i of again) queue.add(i); clearTimeout(tm); tm = setTimeout(push, 30000); LS.set({ slots: store.slots, cur: store.cur }); return; } LS.set({ slots: store.slots, cur: store.cur }); if (queue.size) { clearTimeout(tm); tm = setTimeout(push, 1500); }
}
// Coming back to the page: someone may have played on another device meanwhile.
export async function recheck() { const i = store.cur; if (store.db && i < 0) return look(); if (!store.db || i < 0 || store.bad[i] || busy) return false; try { const sn = await lim(store.db.doc(`saves/family-${i}`).get()); if (sn.exists && store.cur === i && !busy && (sn.data().rev || 0) > base[i]) { arrive(i, JSON.parse(sn.data().json)); return true; } } catch { } return false; }
// The page of players: look what the other devices did meanwhile.
let looked = 0;
export async function look() {
  if (!store.db || busy || Date.now() - looked < 8000) return false; looked = Date.now(); let news = false;
  await Promise.all(Array.from({ length: MAX }, async (_, i) => { try { const sn = await lim(store.db.doc(`saves/family-${i}`).get()); if (!sn.exists || store.bad[i] || store.cur === i || (sn.data().rev || 0) <= base[i]) return; arrive(i, JSON.parse(sn.data().json)); news = true; } catch { } }));
  if (news) { LS.set({ slots: store.slots, cur: store.cur }); store.onSync?.(); } return news;
}
// ---------- one family, many devices (web page) ----------
const everyone = () => { store.slots.forEach((s, i) => { if (s?.name && !store.bad[i] && (!base[i] || (s.rev || 0) > base[i])) queue.add(i); }); return push(); };
export const shareInfo = () => ({ can: canShare(), code: canShare() ? familyCode() : null, ok: !!store.db && !store.fail });
export async function shareStart() { if (brain && cur()) cur().brain = brain.save(); const c = await startFamily(); keepCode(c); base.fill(0); last.fill(''); store.slots.forEach(s => { if (s) s.base = 0; }); await connect(() => familyDb(c)); return c; }
export async function shareJoin(c) { const f = await findFamily(c); if (!f) return false; if (brain && cur()) cur().brain = brain.save(); keepCode(c); base.fill(0); last.fill(''); store.slots.forEach(s => { if (s) s.base = 0; }); store.cur = -1; brain = null; await connect(() => familyDb(c)); return true; }
export function shareStop() { keepCode(null); clearTimeout(tm); queue.clear(); store.db = null; store.sync = 'none'; store.fail = false; }
export async function wipe(i) { clearTimeout(tm); queue.delete(i); store.slots[i] = null; last[i] = ''; base[i] = 0; if (store.cur === i) { store.cur = -1; brain = null; } LS.set({ slots: store.slots, cur: store.cur }); try { await store.db?.doc(`saves/family-${i}`).delete(); store.bad[i] = false; } catch { } }
export const exportCode = () => { const s = cur(); if (brain) s.brain = brain.save(); return btoa(unescape(encodeURIComponent(JSON.stringify(s)))); };
export function importCode(t) { // try the code out completely before it touches anything
  const s = JSON.parse(decodeURIComponent(escape(atob(t.trim())))); if (!s || typeof s !== 'object' || !s.look || !s.stat || !s.brain?.skills || !s.stars || !Array.isArray(s.hats)) throw new Error('not a save'); const n = fill(s), b = new Brain(n.brain); for (let i = 0; i < 3; i++) if (!Number.isInteger(b.next().ans)) throw new Error('bad brain'); n.brain = JSON.parse(JSON.stringify(new Brain(s.brain).save()));
  n.name = String(s.name || 'Hero').slice(0, 12); n.rev = (cur()?.rev || 0) + 5; store.slots[store.cur] = n; brain = null; getBrain(); saveNow(true);
}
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
