// bank.js: how hard the Chinese and the spelling questions are, and which word comes next.
// Dec 29: Vin asked for difficulty that goes up when Sam is fluent and back when he struggles, separately for every subject, and for
// slow or timed-out answers to come around again. What he knows about each word is the main app's own spaced-repetition record (srs), so
// the app and the game always agree. Pure logic, no page needed: test/sam.test.mjs runs it in Node.
export const LEVEL_REST = [0, 1, 2, 4, 8, 16]; // days a word rests at each level, the same table as index.html
export const SLOW_MS = 15000; // the same line the activity log draws
const DAY = 864e5;

export class WordBank {
  // o.srs(key) -> the app's record of a word, o.items -> list of { key, fresh, star }, o.top -> the hardest level
  constructor(saved, o) {
    Object.assign(this, { lv: 1, run: 0, hist: [], n: 0, queue: [], recent: [] }, saved || {});
    this.srs = o.srs; this.top = o.top || 5; this.r = o.r || Math.random; this.now = o.now || Date.now; this.items = o.items || [];
    if (!saved) this.lv = this.guessLevel();
  }
  setItems(items) { const first = !this.items.length; this.items = items; if (first && !this.n) this.lv = this.guessLevel(); }
  guessLevel() { // somebody who already knows many words in the app does not start with baby steps
    const known = this.items.filter(i => (this.srs(i.key)?.lvl || 0) >= 2).length;
    return Math.min(this.top, known >= 40 ? 3 : known >= 12 ? 2 : 1);
  }
  save() { return { lv: this.lv, run: this.run, hist: this.hist.slice(-12), n: this.n, queue: this.queue.slice(-12), recent: this.recent.slice(-6) }; }

  weight(it) {
    const r = this.srs(it.key), wobbly = this.hist.slice(-3).filter(h => h === 0).length >= 2;
    if (!r?.seen) return wobbly ? 0.3 : it.fresh ? 6 : 1; // no brand new words right after two misses
    const due = this.now() - (r.last || 0) >= (LEVEL_REST[r.lvl] ?? 16) * DAY, base = (6 - r.lvl) * (due ? 1.8 : 0.3) + Math.min(3, (r.wrong || 0) * 0.5);
    return Math.max(0.2, base) * (it.fresh ? 1.5 : 1) * (it.star ? 1.6 : 1) * (wobbly && r.lvl >= 2 ? 4 : 1);
  }
  pick(fits = () => true) {
    const ok = this.items.filter(fits); if (!ok.length) return null;
    const back = this.queue.find(q => q.at <= this.n && ok.some(i => i.key === q.key));
    if (back) { this.queue = this.queue.filter(q => q !== back); this.remember(back.key); return { item: ok.find(i => i.key === back.key), again: true }; }
    const fresh = ok.filter(i => !this.recent.includes(i.key)), list = fresh.length ? fresh : ok, w = list.map(i => this.weight(i));
    let t = this.r() * w.reduce((a, b) => a + b, 0), k = 0; while (k < list.length - 1 && (t -= w[k]) > 0) k++;
    this.remember(list[k].key); return { item: list[k], again: false };
  }
  remember(key) { this.recent = [...this.recent.filter(k => k !== key), key].slice(-6); }
  // The question gets easier for a brand new word or one that just went wrong, whatever his level is.
  form(item, again) { const r = this.srs(item.key); if (!r?.seen) return 1; if (r.lvl === 0 || again) return Math.max(1, this.lv - 1); return this.lv; }

  // clean: right the first time, without help. Slow or timed out counts as trouble: nothing goes up, and the word comes back soon.
  record(key, { clean, ms = 0, timedOut = false }) {
    this.n++; const slow = timedOut || ms > SLOW_MS, good = clean && !slow; let moved = 0;
    this.hist = [...this.hist, good ? 1 : clean && !timedOut ? 0.5 : 0].slice(-12);
    if (!good) { this.queue = [...this.queue.filter(q => q.key !== key), { key, at: this.n + (clean ? 5 : 3) }].slice(-12); }
    this.run = good ? this.run + 1 : 0;
    if (this.run >= 4 && this.lv < this.top) { this.lv++; this.run = 0; this.hist = []; moved = 1; }
    else if (this.hist.slice(-3).filter(h => h === 0).length >= 2 && this.lv > 1) { this.lv--; this.run = 0; this.hist = []; moved = -1; }
    return { slow, good, moved };
  }
}

// The app's own rule for one answer (srsRecord in index.html). A slow right answer is counted, but the word does not move up.
export function srsStep(old, { right, slow }, now = Date.now()) {
  const c = { lvl: 0, seen: 0, right: 0, wrong: 0, ...old }; c.seen++; c.last = now;
  if (right) { c.right++; if (!slow) c.lvl = Math.min(5, c.lvl + 1); } else { c.wrong++; c.lvl = 0; }
  return c;
}
