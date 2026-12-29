// main.js: start up and the frame loop.
import { G, H, initView, initInput, readMove, tickCore, view, camera } from './core.js';
import { ui, $ } from './ui.js';
import { startAudio, suspend, audio } from './audio.js';
import { loadAll, store, cur, pickSlot, getBrain, saveNow, recheck } from './save.js';
import * as SC from './screens.js';
import * as ST from './stage.js';
import * as FO from './foes.js';
import { U } from './gfx.js';
import { early } from './world.js';
import { turn, watchTurn } from './turn.js';

export function step(dt) { // one slice of game time
  ui.tick(dt); readMove(); if (!G.paused) { let d = dt * G.slow; if (G.stop > 0) { G.stop -= dt; d = dt * 0.04; } G.dt = d; tickCore(d); G.tick?.(d); if (H.combo > (H.comboBest || 0)) H.comboBest = H.combo; G.parts?.update(d); } else U.uTime.value += dt;
}
export function draw() { if (G.scene) view.render(G.scene); }

let last = 0, ms = 16, acc = 0, n = 0, good = 0, hold = 0, mode = 'run', from = 0, fromMs = 0, floor30 = false; const STEPS = [1, 0.85, 0.7, 0.56]; let lv = 0;
function setQ(k) { lv = Math.max(0, Math.min(STEPS.length - 1, k)); view.q = STEPS[lv]; view.setLevel?.(lv); G.S?.setLevel?.(lv); view.resize(); const L = G.light?.sun; if (L && L.shadow.mapSize.x !== view.shadow) { L.shadow.mapSize.set(view.shadow, view.shadow); L.shadow.map?.dispose(); L.shadow.map = null; } n = 0; ms = 17; }
// Keep it smooth. When frames are slow, go straight to the lightest picture. If even that does not help it is a 30 fps power-saving cap,
// so put the sharp picture back. If it does help, climb back one step at a time and stop at the sharpest one that stays smooth.
export function tune(rawMs) {
  ms += (rawMs - ms) * 0.05; n++; if (hold > 0) hold--;
  if (mode === 'low') { if (n < 70) return; if (ms < fromMs * 0.86) mode = 'climb'; else { floor30 = true; setQ(from); mode = 'run'; return; } n = 81; good = 0; }
  if (mode === 'climb') { if (n < 80) return; if (ms > 21 && lv < STEPS.length - 1) { setQ(lv + 1); mode = 'run'; hold = 18000; } else if (lv - 1 <= from) { mode = 'run'; hold = 18000; } else setQ(lv - 1); return; }
  if (ms > 24 && n > 90 && !floor30 && lv < STEPS.length - 1) { from = lv; fromMs = ms; mode = 'low'; setQ(STEPS.length - 1); return; }
  if (ms > 45 && floor30 && n > 90) floor30 = false; if (ms < 18.5 && lv > 0 && !hold) { if (++good > 1200) { good = 0; from = -1; mode = 'climb'; setQ(lv - 1); } } else good = 0;
}
export const quality = () => ({ lv, floor30, ms, mode, hold });
// A new scene is not drawn before its shaders and pictures are ready. Until then the last picture (or the curtain) stays, and time stands still,
// so nobody misses the start of anything and the page never freezes.
let shown = null, making = null; const waiters = [];
function ready() {
  if (G.scene === shown) return true; if (!G.scene) return false;
  if (making !== G.scene) { const s = making = G.scene; view.warm(s, !shown).then(() => { if (making === s) { shown = s; last = performance.now(); mark('shown'); for (const f of waiters.splice(0)) f(); } }); }
  return false;
}
const marks = window.__boot = []; const mark = (t) => { if (marks.length < 40) marks.push([t, Math.round(performance.now())]); };
function loop(now) {
  requestAnimationFrame(loop); if (!ready()) return; const raw = Math.min(0.25, (now - last) / 1000 || 0.016); last = now; if (document.hidden || turn.on) return; const dt = Math.min(0.05, raw); step(dt); draw(); if (G.mode === 'stage' && !G.paused && raw < 0.2) { tune(raw * 1000); G.fps = Math.round(1000 / ms); G.lite = lv; }
  const s = cur(); if (s && (G.mode === 'stage' || G.home) && !G.paused) { G.session = (G.session || 0) + raw; acc += raw * 1000; if (acc > 5000) { const d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; s.stat.ms += acc; s.stat.days[k] = (s.stat.days[k] || 0) + acc; acc = 0; } }
}
async function boot() {
  watchTurn();
  try { if (window.self !== window.top) document.documentElement.classList.add('framed'); } catch { document.documentElement.classList.add('framed'); }
  const c = $('#game'); try { initView(c); } catch (e) { $('#loading').innerHTML = '<b>Oh no!</b><p>This device cannot draw 3D. Try a newer iPad, phone or computer.</p>'; return; }
  c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); saveNow(true); location.reload(); }); initInput(c); const go = () => startAudio(); for (const ev of ['pointerdown', 'pointerup', 'keydown', 'touchend']) document.addEventListener(ev, go, { capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (cur()) saveNow(true); suspend(true); if (G.mode === 'stage' && !ui.open) G.onPause(); } else { suspend(false); if (G.mode === 'menu') recheck().then(ch => { if (ch && document.querySelector('.map')) SC.map(); }); else recheck(); } }); addEventListener('pagehide', () => { if (cur()) saveNow(true); });
  // letters, the list of sounds and his saved games come in side by side. Only a test waits for them: the title is built at once, behind the loading picture
  const sounds = async () => { const v = await fetch('audio/files.json').then(r => r.ok ? r.json() : null); if (v) { const A = await import('./audio.js'); Object.assign(A.musicFiles, v.music || {}); Object.assign(A.voiceFiles, v.voice || {}); } };
  early(0); const test = location.hash === '#test', all = Promise.all([document.fonts.load("40px 'Lilita One'"), document.fonts.load("800 20px 'Nunito'"), loadAll(), sounds()].map(p => p.catch(() => { }))); mark('start'); if (test) await all; if (test) { window.WB = { core: await import('./core.js'), G, H, step, draw, view, SC, ST, FO, store, cur, pickSlot, getBrain, saveNow, ui, tune, quality, setQ }; }
  if (test) { document.body.classList.add('booted'); ui.fade(false); await SC.title(); window.ready = true; } else { ui.ready = () => ready() ? Promise.resolve() : new Promise(r => waiters.push(r)); SC.title(); requestAnimationFrame(loop); }
  setTimeout(() => import('./teacher/talk.js').then(t => t.wakeTeacher()).catch(() => { }), test ? 0 : 3000); // the AI teacher is a bonus: it never holds up the title
}
boot();
