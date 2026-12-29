// turn.js: an upright phone is too narrow to play on. One friendly page asks him to turn it, and the whole game waits behind it.
//   turn.on is true while it is up (the frame loop in main.js stands still)     await turn.back   resolves when it is gone
// Somebody whose phone cannot turn takes the small link and plays upright. That holds until the phone is sideways once.
import { suspend, hush } from './audio.js';

const NARROW = '(orientation: portrait) and (max-width: 599px)', KEY = 'wb-upright';
export const turn = { on: false, back: null };
let page = null, go = null, anyway = false;
const keep = (v) => { anyway = v; try { v ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch { /* private window: it holds for today */ } };

const PHONE = `<svg class="tphone" viewBox="-60 -60 120 120" aria-hidden="true"><g><rect x="-28" y="-50" width="56" height="100" rx="12" fill="#1c2340"/><rect x="-22" y="-40" width="44" height="80" rx="5" fill="#8fd6ff"/>
  <path d="M-22 22q11 -14 22 -4t22 -6v23a5 5 0 0 1-5 5h-34a5 5 0 0 1-5-5z" fill="#5fcf52"/><circle cx="8" cy="-22" r="7" fill="#ffc628"/><circle cy="45" r="2.500" fill="#fff"/></g></svg>`;
function show() {
  page = document.createElement('div');
  page.id = 'turnme';
  page.setAttribute('role', 'dialog');
  page.innerHTML = `<div class="tpic"><div class="tblip"></div>${PHONE}</div><h1>Turn me sideways!</h1><p>Then there is room for all the monsters.</p><button>Play this way anyway</button>`;
  page.querySelector('button').onclick = () => { keep(true); look(); };
  document.body.append(page);
  import('./teacher/face.js').then((f) => { const b = page?.querySelector('.tblip'); if (b) b.innerHTML = f.blip(); }, () => {});
}
function look() {
  const upright = matchMedia(NARROW).matches;
  if (!upright && anyway) keep(false);
  const want = upright && !anyway;
  if (want === turn.on) return;
  turn.on = want;
  if (want) {
    turn.back = new Promise((r) => { go = r; });
    hush();
    suspend(true);
    show();
  } else {
    page?.remove();
    page = null;
    suspend(false);
    go?.();
  }
  dispatchEvent(new Event('wb-turn')); // the voice in school stops and starts with it
}
export function watchTurn() {
  try { anyway = localStorage.getItem(KEY) === '1'; } catch { /* no storage */ }
  matchMedia(NARROW).addEventListener('change', look);
  look();
}
