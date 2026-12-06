// Called by validate_app.sh. Compiles the in-page JSX and renders it in jsdom.
const fs = require("fs");
const path = require("path");
const babel = require("@babel/core");
const { JSDOM, VirtualConsole } = require("jsdom");

const repo = process.argv[2];
const html = fs.readFileSync(path.join(repo, "index.html"), "utf8");
const m = html.match(/<script type="text\/babel"[^>]*>([\s\S]*?)<\/script>/);
if (!m) { console.log("FAIL: no <script type=\"text/babel\"> block found"); process.exit(1); }

let code;
try {
  code = babel.transformSync(m[1], {
    presets: [[require.resolve("@babel/preset-react"), { runtime: "classic" }]],
    filename: "app.jsx", babelrc: false, configFile: false,
  }).code;
  console.log(`compile: OK (${m[1].length} chars of JSX)`);
} catch (e) {
  console.log("FAIL: JSX does not compile\n" + e.message.split("\n").slice(0, 8).join("\n"));
  process.exit(1);
}

// Page skeleton without the CDN scripts; React comes from node_modules instead.
const shell = html
  .replace(/<script[^>]*src=[^>]*><\/script>/g, "")
  .replace(/<script type="text\/babel"[^>]*>[\s\S]*?<\/script>/, "");
const errors = [];
const vc = new VirtualConsole();
vc.on("jsdomError", (e) => errors.push(String(e && (e.stack || e.message) || e)));
vc.on("error", (...a) => errors.push(a.join(" ")));
const dom = new JSDOM(shell, { runScripts: "outside-only", pretendToBeVisual: true, url: "https://vinchiu-dev.github.io/sams-chinese-quest/", virtualConsole: vc });
const w = dom.window;

// Serve repo files to fetch(); never hit the network or GitHub from the test.
const files = { "vocab.json": "vocab.json", "words-en.json": "words-en.json" };
w.fetch = async (url) => {
  const name = Object.keys(files).find((f) => String(url).includes(f));
  if (name) {
    const body = fs.readFileSync(path.join(repo, files[name]), "utf8");
    return { ok: true, status: 200, json: async () => JSON.parse(body), text: async () => body };
  }
  return { ok: false, status: 404, json: async () => ({}), text: async () => "" };
};
w.speechSynthesis = { speak() {}, cancel() {}, getVoices: () => [], addEventListener() {}, onvoiceschanged: null };
w.SpeechSynthesisUtterance = function () {};
w.AudioContext = w.webkitAudioContext = function () {
  const node = () => ({ connect() {}, disconnect() {}, start() {}, stop() {}, frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, value: 0 }, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, value: 0 }, type: "" });
  return { currentTime: 0, destination: {}, state: "running", resume() {}, createOscillator: node, createGain: node, createBiquadFilter: node };
};
w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
w.scrollTo = () => {};
// react-dom looks for browser globals in the Node context, so expose jsdom's.
global.window = w; global.document = w.document; global.navigator = w.navigator;
global.HTMLElement = w.HTMLElement; global.Node = w.Node; global.Event = w.Event;
global.requestAnimationFrame = (f) => setTimeout(f, 16); w.requestAnimationFrame = global.requestAnimationFrame;
w.React = require("react");
w.ReactDOM = Object.assign({}, require("react-dom"), require("react-dom/client"));

try { w.eval(code); } catch (e) { errors.push("top-level: " + (e.stack || e.message)); }

setTimeout(() => {
  const root = w.document.getElementById("root");
  const text = (root && root.textContent) || "";
  const stillLoading = !!w.document.querySelector(".loading") && text.trim().length < 40;
  const real = errors.filter((e) => !/Not implemented|navigation|scrollTo/i.test(e));
  if (real.length) console.log("RUNTIME ERRORS:\n  " + real.slice(0, 5).map((e) => e.split("\n").slice(0, 4).join("\n    ")).join("\n  "));
  if (stillLoading || text.trim().length < 40 || /Failed to start/i.test(text)) {
    console.log("FAIL: app did not render (still on the Loading placeholder)");
    process.exit(1);
  }
  console.log(`render: OK (${text.length} chars on the home screen)`);
  console.log("home screen starts: " + text.replace(/\s+/g, " ").slice(0, 160));
  process.exit(real.length ? 1 : 0);
}, 4000);
