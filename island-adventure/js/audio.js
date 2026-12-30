// audio.js: every sound is made on the spot. Music files are used when they are there.
let ctx, master, sfxG, musG, voxG, noiseBuf; const st = { sfx: 1, music: 1, voice: 1 };
export const audio = { on: false, st };
export function startAudio() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume?.(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { ctx = new AC(); } catch { return; }
  master = ctx.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 5; master.connect(ctx.destination);
  sfxG = ctx.createGain(); musG = ctx.createGain(); voxG = ctx.createGain(); sfxG.connect(master); musG.connect(master); voxG.connect(master); audio.on = true;
  const n = ctx.sampleRate; noiseBuf = ctx.createBuffer(1, n, n); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; setVol({}); ctx.resume?.(); if (pending) music(pending);
}
export function setVol(o) { Object.assign(st, o); if (!ctx) return; sfxG.gain.value = st.sfx && !calm ? 0.55 : 0; musG.gain.value = st.music && !calm ? 0.42 : 0; voxG.gain.value = st.voice ? 1 : 0; }
// A serious moment: every sound effect that still rings is cut off, new ones and the music stay silent until calmSound(false). His settings are not touched.
let calm = false;
export function calmSound(on) {
  calm = audio.calm = !!on; if (!ctx) return;
  if (on) { sfxG.disconnect(); sfxG = ctx.createGain(); sfxG.connect(master); }
  setVol({});
}
export function suspend(v) { if (!ctx) return; v ? ctx.suspend?.() : ctx.resume?.(); }
const N = () => ctx.currentTime;
function tone(f, dur, o = {}) { const t = N() + (o.at || 0), a = ctx.createOscillator(), g = ctx.createGain(); a.type = o.type || 'square'; a.frequency.setValueAtTime(f, t); if (o.to) a.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur); const v = (o.vol ?? 0.2); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a ?? 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); a.connect(g); g.connect(o.out || sfxG); a.start(t); a.stop(t + dur + 0.02); }
function noise(dur, o = {}) { const t = N() + (o.at || 0), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f || 1200, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur); f.Q.value = o.q || 0.8; g.gain.setValueAtTime(o.vol ?? 0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(o.out || sfxG); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); }
function burp(size = 1, long = 1) { // the star of the show
  const t = N(), dur = (0.42 + size * 0.28) * long, a = ctx.createOscillator(), b = ctx.createOscillator(), am = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(); a.type = 'sawtooth'; b.type = 'square'; const f0 = 150 / (0.8 + size * 0.5) * (0.9 + Math.random() * 0.25);
  for (const o of [a, b]) { o.frequency.setValueAtTime(f0 * 0.8, t); o.frequency.linearRampToValueAtTime(f0 * 1.35, t + dur * 0.25); for (let i = 1; i < 9; i++) o.frequency.linearRampToValueAtTime(f0 * (1.3 - i * 0.07 + Math.random() * 0.16), t + dur * (0.25 + i * 0.083)); } b.detune.value = 14;
  l.type = 'sawtooth'; l.frequency.setValueAtTime(34, t); l.frequency.linearRampToValueAtTime(20, t + dur); lg.gain.value = 0.55; am.gain.value = 0.6; l.connect(lg); lg.connect(am.gain); a.connect(am); b.connect(am);
  for (const [f, q, v] of [[430, 5, 1], [880, 7, 0.6], [2300, 6, 0.16]]) { const k = ctx.createBiquadFilter(), kg = ctx.createGain(); k.type = 'bandpass'; k.frequency.setValueAtTime(f * 0.7, t); k.frequency.linearRampToValueAtTime(f * 1.25, t + dur * 0.35); k.frequency.linearRampToValueAtTime(f * 0.75, t + dur); k.Q.value = q; kg.gain.value = v * 2.2; am.connect(k); k.connect(kg); kg.connect(g); }
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.04); g.gain.setValueAtTime(0.5, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(sfxG); for (const o of [a, b, l]) { o.start(t); o.stop(t + dur + 0.05); }
}
const SC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; const nt = (n) => 440 * Math.pow(2, (n - 69) / 12);
const F = {
  step: () => noise(0.05, { f: 700 + Math.random() * 300, vol: 0.05 }), jump: () => tone(300, 0.16, { to: 620, vol: 0.13, type: 'triangle' }), jump2: () => tone(420, 0.18, { to: 900, vol: 0.14, type: 'triangle' }), land: () => noise(0.08, { f: 500, vol: 0.12 }),
  throw: () => { noise(0.16, { f: 700, to: 2600, vol: 0.12, type: 'bandpass' }); tone(500, 0.12, { to: 900, vol: 0.06 }); }, gulp: () => { tone(420, 0.12, { to: 160, vol: 0.25, type: 'sine' }); tone(200, 0.1, { to: 90, vol: 0.25, type: 'sine', at: 0.09 }); },
  burp: (s) => burp(s), mega: () => burp(2.4, 2.2), spit: () => { noise(0.12, { f: 3000, to: 800, vol: 0.25, type: 'bandpass' }); tone(300, 0.2, { to: 120, vol: 0.16, type: 'triangle', at: 0.05 }); },
  pop: () => { tone(500, 0.1, { to: 1400, vol: 0.2, type: 'sine' }); noise(0.1, { f: 4000, vol: 0.1 }); }, gem: (k = 0) => { const n = 76 + SC[Math.min(10, k)]; tone(nt(n), 0.09, { vol: 0.09 }); tone(nt(n + 7), 0.16, { vol: 0.09, at: 0.05 }); },
  yes: (k = 0) => { [0, 2, 4].forEach((s, i) => tone(nt(67 + SC[Math.min(8, (k % 7) + s)]), 0.22, { vol: 0.13, type: 'triangle', at: i * 0.07 })); }, crate: () => { noise(0.18, { f: 1600, to: 300, vol: 0.4 }); tone(180, 0.1, { to: 80, vol: 0.2 }); }, smash: () => noise(0.2, { f: 500, to: 2400, vol: 0.2, type: 'bandpass' }), bonk: () => { tone(220, 0.14, { to: 110, vol: 0.28, type: 'square' }); },
  hurt: () => { tone(330, 0.24, { to: 110, vol: 0.2, type: 'sawtooth' }); noise(0.12, { f: 900, vol: 0.2 }); }, heal: () => [0, 4, 7, 12].forEach((s, i) => tone(nt(72 + s), 0.2, { vol: 0.09, type: 'sine', at: i * 0.06 })), boing: () => tone(180, 0.34, { to: 700, vol: 0.2, type: 'sine' }), splash: () => noise(0.5, { f: 1800, to: 300, vol: 0.35 }),
  power: () => [0, 4, 7, 11, 14].forEach((s, i) => tone(nt(64 + s), 0.3, { vol: 0.1, type: 'triangle', at: i * 0.06 })), chest: () => [0, 5, 7, 12, 16, 19].forEach((s, i) => tone(nt(65 + s), 0.4, { vol: 0.1, type: 'triangle', at: i * 0.09 })), click: () => tone(700, 0.05, { vol: 0.09, type: 'triangle' }), tick: () => tone(1200, 0.03, { vol: 0.06 }),
  win: () => { [[0, 4, 7], [5, 9, 12], [7, 11, 14], [12, 16, 19]].forEach((c, i) => c.forEach(s => tone(nt(60 + s), i === 3 ? 1.1 : 0.24, { vol: 0.09, type: 'square', at: i * 0.19 }))); }, boom: () => { noise(0.7, { f: 1100, to: 60, vol: 0.75 }); tone(110, 0.5, { to: 32, vol: 0.5, type: 'sine' }); }, kick: () => { tone(170, 0.12, { to: 60, vol: 0.4, type: 'sine' }); noise(0.05, { f: 1600, vol: 0.15 }); }, goal: () => { F.win(); noise(1.2, { f: 1300, vol: 0.12, type: 'bandpass' }); },
  plank: () => { tone(260, 0.07, { vol: 0.2, type: 'triangle' }); noise(0.06, { f: 1300, vol: 0.2 }); }, wild: () => { for (let i = 0; i < 14; i++) tone(nt(60 + SC[i % 11]), 0.12, { vol: 0.08, at: i * 0.04 }); }, slam: () => { noise(0.4, { f: 300, vol: 0.6 }); tone(80, 0.35, { to: 34, vol: 0.55, type: 'sine' }); }, grow: () => tone(140, 0.5, { to: 90, vol: 0.18, type: 'sawtooth' }), wob: () => tone(240, 0.2, { to: 300, vol: 0.12, type: 'triangle' }),
  hatch: () => { noise(0.14, { f: 2600, vol: 0.25 }); tone(900, 0.06, { vol: 0.1 }); }, star: (k = 0) => { tone(nt(79 + k * 3), 0.35, { vol: 0.12, type: 'triangle' }); tone(nt(86 + k * 3), 0.45, { vol: 0.08, type: 'triangle', at: 0.05 }); }, gate: () => { noise(0.25, { f: 400, vol: 0.3 }); tone(120, 0.2, { vol: 0.15 }); }, warn: () => tone(520, 0.08, { vol: 0.05, type: 'triangle' }), thunk: () => tone(120, 0.12, { to: 70, vol: 0.3, type: 'triangle' }),
};
export function sfx(n, k) { if (!ctx || !st.sfx || calm || ctx.state !== 'running') return; try { F[n]?.(k); } catch { } }

// ---------- music: a tiny band for each world ----------
const TUNES = [ // root, tempo, chords, scale, lead sound, feel
  { r: 60, b: 112, c: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [5, 9, 12], [0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], s: [0, 2, 4, 7, 9], l: 'triangle', d: 1 },
  { r: 62, b: 104, c: [[0, 4, 7], [0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7], [9, 12, 16], [2, 5, 9], [7, 11, 14]], s: [0, 2, 4, 7, 9], l: 'sine', d: 2 },
  { r: 57, b: 88, c: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17], [0, 3, 7], [5, 8, 12], [8, 12, 15], [7, 10, 14]], s: [0, 3, 5, 7, 10], l: 'sine', d: 0 },
  { r: 65, b: 96, c: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12], [0, 4, 7], [4, 7, 11], [5, 9, 12], [7, 11, 14]], s: [0, 2, 4, 7, 9], l: 'triangle', d: 0 },
  { r: 52, b: 126, c: [[0, 3, 7], [0, 3, 7], [8, 12, 15], [10, 14, 17], [0, 3, 7], [3, 7, 10], [5, 8, 12], [7, 11, 14]], s: [0, 3, 5, 7, 10], l: 'square', d: 1 },
  { r: 59, b: 108, c: [[0, 4, 7], [3, 7, 10], [8, 12, 15], [10, 14, 17], [0, 4, 7], [5, 9, 12], [8, 12, 15], [10, 14, 17]], s: [0, 2, 4, 7, 9], l: 'square', d: 2 },
  { r: 48, b: 140, c: [[0, 3, 7], [0, 3, 7], [1, 5, 8], [0, 3, 7], [0, 3, 7], [6, 10, 13], [8, 12, 15], [7, 11, 14]], s: [0, 1, 3, 5, 7], l: 'square', d: 3 },
  { r: 60, b: 92, c: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14], [4, 7, 11], [9, 12, 16], [2, 5, 9], [7, 11, 14]], s: [0, 2, 4, 7, 9], l: 'triangle', d: 0 },
];
let seqT, step = 0, next = 0, tune = null, pending = null, mel = [], fileSrc = null, rate = 1; const files = {}; export const musicFiles = {};
export function music(k) { // k: 0-5 worlds, 'boss', 'home'
  pending = k; if (!ctx) return; const id = k === 'boss' ? 6 : k === 'home' ? 7 : k; if (tune === id && (seqT || fileSrc)) return; stopMusic(); tune = id; if (k == null) return;
  const url = musicFiles[k]; if (url) { const go = (b) => { if (tune !== id) return; clearInterval(seqT); seqT = null; fileSrc = ctx.createBufferSource(); fileSrc.buffer = b; fileSrc.loop = true; if (url.e) { fileSrc.loopStart = url.s; fileSrc.loopEnd = url.e; } fileSrc.playbackRate.value = rate; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, N()); g.gain.linearRampToValueAtTime(1.15, N() + 1.2); fileSrc.connect(g); g.connect(musG); fileSrc.g = g; fileSrc.start(0, url.s ? url.s : 0); }; for (const q in files) if (q !== String(k)) delete files[q]; /* one decoded track at a time: each is about 20 MB */ if (files[k]) { go(files[k]); return; } fetch(url.url || url).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).then(b => { if (tune !== id) return; files[k] = b; go(b); }).catch(() => { delete musicFiles[k]; }); }
  let s = 1 + id * 977; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; mel = Array.from({ length: 32 }, (_, i) => rnd() < (i % 4 === 0 ? 0.85 : i % 2 === 0 ? 0.55 : 0.2) ? Math.floor(rnd() * 7) : -1); step = 0; next = N() + 0.1; seqT = setInterval(tick, 60);
}
export function musicRate(v) { rate = v; if (fileSrc) fileSrc.playbackRate.value = v; }
export function stopMusic() { clearInterval(seqT); seqT = null; if (fileSrc) { const f = fileSrc; try { f.g.gain.linearRampToValueAtTime(0.0001, N() + 0.5); f.stop(N() + 0.6); } catch { } fileSrc = null; } tune = null; }
function tick() {
  if (!ctx || ctx.state !== 'running') { next = ctx ? N() + 0.1 : 0; return; } const T = TUNES[tune]; if (!T) return; const sp = 60 / (T.b * rate) / 4;
  while (next < N() + 0.2) { const at = next - N(), bar = Math.floor(step / 16) % 8, i = step % 16, ch = T.c[bar], o = { out: musG };
    if (i % 8 === 0 || (T.d && i === 6)) tone(nt(T.r - 24 + ch[0]), sp * 5, { ...o, at, vol: 0.34, type: 'triangle' });
    if (T.d !== 0 ? i % 4 === 2 : i % 8 === 4) ch.forEach(c => tone(nt(T.r + c), sp * 1.8, { ...o, at, vol: 0.06, type: 'square' })); if (T.d === 0 && i % 2 === 0) tone(nt(T.r + 12 + ch[(i / 2) % 3]), sp * 3.5, { ...o, at, vol: 0.09, type: 'sine' });
    const m = mel[(step + (bar >= 4 ? 16 : 0)) % 32]; if (m >= 0 && !(Math.floor(step / 128) % 3 === 2 && bar < 4)) { const s = T.s; tone(nt(T.r + 12 + s[(m + bar) % 5] + ((m + bar) >= 5 ? 12 : 0)), sp * 2.6, { ...o, at, vol: 0.13, type: T.l }); }
    if (T.d) { if (i % 8 === 0 || (T.d === 3 && i % 4 === 0)) tone(120, 0.12, { ...o, at, to: 45, vol: 0.4, type: 'sine' }); if (i % 8 === 4) noise(0.09, { out: musG, at, f: 2200, vol: 0.2, type: 'bandpass' }); if (i % 2 === 0) noise(0.03, { out: musG, at, f: 7000, type: 'highpass', vol: i % 4 === 2 ? 0.1 : 0.05 }); }
    step++; next += sp; }
}
// ---------- voice ----------
// Dot has recorded human-sounding neural lines (en-US-AnaNeural), plus every number and math word, so any problem can be read in the same natural voice.
export const voiceFiles = {}; const vbuf = {}; let vox = null, voicePick = null, vq = 0;
if (typeof window !== 'undefined' && typeof fetch === 'function') {
  fetch('assets/voice/manifest.json')
    .then(r => (r.ok ? r.json() : null))
    .then(ids => { if (Array.isArray(ids)) for (const id of ids) voiceFiles[id] = 'assets/voice/' + id + '.mp3'; })
    .catch(() => {});
}
const numClips = (n) => n < 20 ? ['n' + n] : n < 100 ? ['n' + Math.floor(n / 10) * 10, ...(n % 10 ? ['n' + n % 10] : [])] : n < 1000 ? ['n' + Math.floor(n / 100), 'n100', ...(n % 100 ? numClips(n % 100) : [])] : [];
// A line is a list of numbers and clip names, like [9, 'plus', 6, 'is', 15].
export function factParts(f) {
  switch (f.op) {
    case 'add': return [f.a, 'plus', f.b]; case 'three': return [f.parts[0], 'plus', f.parts[1], 'plus', f.parts[2]]; case 'part': return f.form === 'first' ? ['whatplus', f.a, 'makes', f.n] : f.form === 'flip' ? [f.n, 'is', f.a, 'pluswhat'] : [f.a, 'whatmakes', f.n]; case 'sub': return [f.n, 'takeaway', f.a];
    case 'place': return ['make', f.n]; case 'mul': return [f.g, 'groupsof', f.s]; case 'div': return [f.n, 'sharedby', f.g]; case 'cmp': return [f.most ? 'biggest' : 'smallest']; case 'seq': return [...f.terms, 'next']; case 'line': return [f.n, 'live']; case 'bridge': return ['bridge', f.n];
  } return [];
}
export function doneParts(f, ans) { // the whole sentence, once he has it
  switch (f.op) { case 'add': case 'three': case 'sub': return [...factParts(f), 'is', ans]; case 'part': return f.form === 'flip' ? [f.n, 'is', f.a, 'plus', ans] : f.form === 'first' ? [ans, 'plus', f.a, 'is', f.n] : [f.a, 'plus', ans, 'is', f.n]; /* in the order it is printed */ case 'mul': return [f.g, 'groupsof', f.s, 'makes', ans]; case 'div': return [f.n, 'sharedby', f.g, 'is', ans, 'each']; case 'bridge': return f.parts.flatMap((v, i) => i ? ['plus', v] : [v]).concat('is', f.n); } return [ans];
}
const loadV = (id) => { const h = vbuf[id]; if (h) { delete vbuf[id]; vbuf[id] = h; return Promise.resolve(h); } return fetch(voiceFiles[id]).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => { const k = Object.keys(vbuf); if (k.length > 48) for (const q of k.slice(0, k.length - 48)) delete vbuf[q]; return (vbuf[id] = b); }); }; // the 48 clips used last stay ready
function duck() { if (!ctx || !st.music) return; const g = musG.gain; g.cancelScheduledValues(N()); g.setTargetAtTime(0.16, N(), 0.08); } function unduck() { if (!ctx || !st.music) return; musG.gain.setTargetAtTime(0.42, N(), 0.4); }
export async function sayParts(parts, text, then) {
  if (!st.voice) { then?.(); return; } const ids = parts.flatMap(q => typeof q === 'number' ? numClips(q) : [q]); if (!ctx || ctx.state !== 'running' || !ids.length || ids.some(i => !voiceFiles[i])) return say(text, null, then); hush(); const my = ++vq; let bufs; try { bufs = await Promise.all(ids.map(loadV)); } catch { return speak(text, then); } if (my !== vq) return; duck();
  let t = N() + 0.03; vox = []; ids.forEach((id, i) => { const q = ctx.createBufferSource(), nx = ids[i + 1]; q.buffer = bufs[i]; q.connect(voxG); q.start(t); vox.push(q); t += bufs[i].duration + (nx && /^n\d/.test(id) && nx === 'n100' ? -0.06 : nx && /^n[2-9]0$|^n100$/.test(id) && /^n\d/.test(nx) ? -0.06 : 0.02); }); vox.at(-1).onended = () => { if (my === vq) { unduck(); vox = null; then?.(); } };
}
export const sayFact = (f, text, then) => sayParts(factParts(f), text, then);
export function say(text, id, then) {
  if (!st.voice) { then?.(); return; } hush(); if (id && voiceFiles[id] && ctx) { const my = ++vq; loadV(id).then(b => { if (my !== vq) return; duck(); const s = ctx.createBufferSource(); s.buffer = b; s.connect(voxG); s.start(); vox = [s]; s.onended = () => { if (my === vq) { unduck(); then?.(); } }; }).catch(() => speak(text, then)); return; } speak(text, then);
}
const enScore = (v) => { const n = (v.name || '').toLowerCase(), l = (v.lang || '').toLowerCase(); let s = 0; if (/natural|neural|premium|enhanced|siri|wavenet|online|network/.test(n)) s += 60; if (v.localService === false) s += 35; if (/google us english|aria|jenny|ana|ava|samantha|allison|susan|michelle|zoe|nicky/.test(n)) s += 40; if (/^en[-_]us/.test(l)) s += 15; if (/compact|espeak|fred|albert|zarvox|trinoids|whisper/.test(n)) s -= 40; return s; };
function speakPick(s) { const v = (s.getVoices() || []).filter(v => /^en/i.test(v.lang)); if (v.length) voicePick = v.sort((a, b) => enScore(b) - enScore(a))[0]; }
if (typeof window !== 'undefined' && window.speechSynthesis) {
  window.speechSynthesis.addEventListener?.('voiceschanged', () => speakPick(window.speechSynthesis));
}
function speak(text, then) { try { const s = window.speechSynthesis; if (!s) { then?.(); return; } speakPick(s); const u = new SpeechSynthesisUtterance(text); if (voicePick) u.voice = voicePick; u.lang = 'en-US'; u.rate = 0.94; u.pitch = 1.0; if (then) { const my = vq; u.onend = () => { if (my === vq) then(); }; } s.speak(u); s.resume?.(); } catch { } }
export function hush() { vq++; try { window.speechSynthesis?.cancel(); } catch { } for (const s of vox || []) { try { s.onended = null; s.stop(); } catch { } } if (vox) unduck(); vox = null; }

// ---------- Sam's words: Mandarin and slow English (Dec 29). The voice is picked the way the main app picks it, and his settings there count here too ----------
const appSet = (k, d) => { try { const v = localStorage.getItem('samquest_' + k); return v ? JSON.parse(v) : d; } catch { return d; } };
const zhVoices = () => { try { return (window.speechSynthesis?.getVoices() || []).filter(v => /^(zh|cmn)/i.test(v.lang) && !/hk|yue|cantonese/i.test(v.lang + v.name)); } catch { return []; } };
const zhScore = (v) => { const n = v.name.toLowerCase(), l = (v.lang || '').toLowerCase(); let s = 0; if (/natural|neural|premium|enhanced|siri|wavenet|online|network/.test(n)) s += 55; if (v.localService === false) s += 35; if (/xiaoxiao|xiaoyi|xiaohan|yaoyao|huihui|tingting|ting-ting|lili|meijia|google 普通话|female|女/.test(n)) s += 40; if (/^(zh.cn|cmn)/.test(l)) s += 15; if (/yunxi|yunyang|kangkang|yunjian|male|男/.test(n) && !/female/.test(n)) s -= 45; if (/compact|espeak/.test(n)) s -= 25; return s; };
export const hasMandarin = () => zhVoices().length > 0;
function zhVoice() { const l = zhVoices().sort((a, b) => zhScore(b) - zhScore(a)), want = appSet('zh_voice_pref', ''); if (appSet('zh_voice_mode', 'natural') === 'robot') return l.at(-1); return (want && l.find(v => v.name === want)) || l[0]; }
// One line after the other: { zh: characters, audio?: a recorded clip of the readings } or { en: text, slow }. A voice that never says "done" cannot hang the game.
export function sayLines(lines, then) {
  if (!st.voice || !lines?.length) { then?.(); return; } hush(); const my = vq; let i = 0; duck();
  const next = () => {
    if (my !== vq) return; const q = lines[i++]; if (!q) { unduck(); then?.(); return; } let over = false; const done = () => { if (!over) { over = true; clearTimeout(guard); setTimeout(next, 120); } }, guard = setTimeout(done, 2500 + (q.en || q.zh).length * (q.zh ? 420 : 110));
    const talk = () => { try { const s = window.speechSynthesis; if (!s) return done(); const u = new SpeechSynthesisUtterance(q.zh || q.en); if (q.zh) { const v = zhVoice(); u.lang = 'zh-CN'; if (v) u.voice = v; u.rate = appSet('zh_slow', false) ? 0.62 : 0.88; u.pitch = 1.02; } else { speakPick(s); if (voicePick) u.voice = voicePick; u.lang = 'en-US'; u.rate = q.slow ? 0.78 : 0.94; u.pitch = 1.0; } u.onend = u.onerror = done; s.speak(u); s.resume?.(); } catch { done(); } };
    if (q.audio && ctx?.state === 'running') clip(q.audio).then(b => { if (my !== vq) return; const s = ctx.createBufferSource(); s.buffer = b; s.connect(voxG); s.onended = done; s.start(); vox = [s]; }, talk); else talk();
  }; next();
}
const clip = async (f) => { const id = 'zh:' + f; if (vbuf[id]) return vbuf[id]; const t = await fetch('../readings/' + f).then(r => { if (!r.ok) throw 0; return r.text(); }), raw = atob(t.replace(/^data:[^,]*,/, '').replace(/\s/g, '')); return (vbuf[id] = await ctx.decodeAudioData(Uint8Array.from(raw, c => c.charCodeAt(0)).buffer)); };
