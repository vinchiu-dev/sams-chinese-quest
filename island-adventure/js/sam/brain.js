// brain.js: one brain for three subjects. Math keeps Wildblocks' own skill map (js/math.js). Chinese and spelling each get a WordBank with
// their own level, so Sam can fly in one subject and take baby steps in another. The main app's records feed all three.
import { Brain, SKILLS, SKILL, opOf, maxOf, askText } from '../math.js';
import { WordBank, SLOW_MS } from './bank.js';
import { ls } from './content.js';
import { mathFocus, mathSeed, toApp } from './focus.js';
import { zhQuestion, enQuestion, zhHelp, enHelp, TOP } from './words.js';
import { card, chooseVoice, topicOf } from './cards.js';
import { getRec, answered, activity } from './progress.js';

export const SUBJECTS = { math: 'Math', zh: 'Chinese', en: 'Spelling' };
const CALM = SKILLS.reduce((a, b) => (b.fast > a.fast ? b : a)).id; // words need reading time: the monsters wait as long as for the hardest sums
let content = null, live = null;
export function feed(c) { content = c; live?.refill(); }
export const hasWords = (sub) => (live?.[sub]?.items.length || 0) >= 8;

export class SamBrain extends Brain {
  constructor(saved, seed, words) {
    super(saved, seed); const o = (sub) => ({ srs: getRec, r: () => this.r(), top: TOP[sub], items: content?.[sub]?.items || [] }); this.zh = new WordBank(words?.zh, o('zh')); this.en = new WordBank(words?.en, o('en')); this.seeded = words?.seeded || 0; this.focusList = []; this.missW = 0; live = this; this.refill();
  }
  refill() { if (!content) return; this.zh.setItems(content.zh.items); this.en.setItems(content.en.items); this.readApp(); }
  // Math he already does well in the app counts as "likely, still checking" here, and the focus list is made new each time.
  readApp() {
    const log = activity(), srs = ls('srs', {}); this.focusList = mathFocus({ log, srs, missed: ls('math_missed', []), make10: ls('math_make10', null), sets: ls('math_sets', []), tree: content?.tree });
    if (this.seeded) return; const { good } = mathSeed({ log, srs }); if (!good.length) return; this.seeded = 1; const now = this.now();
    for (const id of good) { const k = this.skills[id]; if (k.n < 3 && k.m < 0.8) Object.assign(k, { m: 0.82, guess: true, due: now + 60e3 * 8 }); } if (good.length >= 5) this.place.on = false;
  }
  saveWords() { return { zh: this.zh.save(), en: this.en.save(), seeded: this.seeded }; }

  next(opts = {}) { const { sub, ...o } = opts; if (sub === 'zh' || sub === 'en') { const p = this.word(sub, o); if (p) return p; } return this.focused(o) || super.next(o); }
  // Four in ten math questions come from what the app says needs work right now.
  focused(o) {
    if (this.place.on || o.fact || o.skill || this.missRow >= 2 || this.r() > 0.4) return null;
    const l = this.focusList.filter(f => { const s = SKILL[f.skill], op = f.fact?.op || opOf(s); return (!o.ops || o.ops.includes(op)) && (!o.max || maxOf(s) <= o.max) && !(f.fact?.key && this.recent.includes(f.fact.key)) && (f.fact || this.open(f.skill)); }); if (!l.length) return null;
    let t = this.r() * l.reduce((a, f) => a + f.w, 0), k = 0; while (k < l.length - 1 && (t -= l[k].w) > 0) k++; const f = l[k], p = super.next({ ...o, skill: f.skill, ...(f.fact ? { fact: f.fact } : {}) }); p.from = f.from; return p;
  }
  word(sub, o) {
    const bank = this[sub], all = bank.items; if (all.length < 8) return null; const short = o.n === 3 ? 12 : 0; // goals and stones have little room to write on
    for (let t = 0; t < 12; t++) {
      const got = bank.pick(i => !short || (sub === 'zh' ? Math.min(i.en.length, i.pinyin.length) : i.word.length) <= short); if (!got) return null; const form = bank.form(got.item, got.again), q = { r: () => this.r(), n: o.n || 4, max: short, voice: chooseVoice(got.item) };
      const made = sub === 'zh' ? (() => { let f = form; if (short && got.item.en.length > short) f = 3; return zhQuestion(got.item, f, all, content.zh.means, q); })() : enQuestion(got.item, form, all, q);
      if (made) return this.dress(made, bank, got.again);
    } return null;
  }
  dress(q, bank, again) { // the shape every room of the game understands
    const p = { ...q, school: true, tall: q.sub === 'en' && !q.gap, skill: CALM, fact: { op: 'school' }, why: again ? 'again' : 'learn', support: 0, meet: 9, bad: [], tries: 0, helped: false, uid: `${this.count}:${q.key}:${bank.n}` };
    p.card = (sub) => card(p, sub); p.help = (reveal) => (q.sub === 'zh' ? zhHelp(q, reveal) : enHelp(q, reveal)); return p;
  }
  ease(p) { return p.sub ? null : super.ease(p); }
  retry(p) { return p.sub ? this.word(p.sub, { n: p.choices.length === 3 ? 3 : 4 }) || super.next({ story: false }) : super.retry(p); }

  record(p, res) {
    if (p.done) return null; const clean = !!res.ok && !res.helped && (res.tries ?? 1) <= 1 && !res.rush, right = !!res.ok && (res.tries ?? 1) <= 1, ms = Math.round(res.ms || 0); let out, slow = false, key;
    if (p.sub) {
      p.done = true; const b = this[p.sub], q = b.record(p.key, { clean, ms, timedOut: res.timedOut }); slow = q.slow; key = p.key; this.missW = clean ? 0 : this.missW + 1; if (q.moved > 0) this.events.push({ type: 'level', sub: p.sub }); out = { clean, first: false, up: q.moved > 0, down: q.moved < 0 };
    } else {
      if (!p.story) p.ask = askText(p.fact); // a bridge may have turned into another sum of the same number
      out = super.record(p, res); key = toApp(p.fact); slow = res.timedOut || ms > (res.slowly ? SLOW_MS * 2 : Math.max(SLOW_MS, SKILL[p.skill].fast * 1.5));
      if (slow && clean) { if (p.key) { const f = this.facts[p.key]; if (f) { f.w = Math.max(1, f.w || 0); f.due = this.now(); } this.requeue.push({ skill: p.skill, key: p.key, at: this.count + 5 }); if (this.requeue.length > 8) this.requeue.shift(); } else this.skills[p.skill].due = this.now(); }
    }
    answered(p, { key, topic: topicOf(p), right, clean, slow, ms, tries: res.tries ?? 1, helped: !!res.helped, rush: !!res.rush, timedOut: !!res.timedOut, room: res.room }); return out;
  }
  // The burp rush clock ran out while this one was on the card: log it, and bring it back soon.
  timeout(p, ms) { if (!p || p.done) return; this.record(p, { ok: false, ms, tries: 1, timedOut: true }); }
}
