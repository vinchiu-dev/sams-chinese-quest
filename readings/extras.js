/* Lesson-page extras: show a NotebookLM Audio Overview link next to the
   printable spelling sheet when library.json has an audioUrl for this slug.
   If the entry also has an audioFile, show a 1-tap inline player under that line.
   A ".b64" audioFile is a base64-encoded MP3 stored as plain text: show a compact
   "▶ Listen" button that decodes it into a Blob on the first tap and plays inline. */
(function () {
  function slugFromPath() {
    var file = (location.pathname.split("/").pop() || "").replace(/\.html$/i, "");
    return file.replace(/-spelling$/i, "");
  }

  function makeAudioLink(url) {
    var a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.className = "audio-overview-link";
    a.textContent = "🎧 Listen";
    return a;
  }

  function placeLink(url) {
    if (!url) return;
    var existing = document.querySelector(".sp-link");
    if (existing) {
      if (existing.querySelector(".audio-overview-link")) return;
      existing.appendChild(document.createTextNode(" · "));
      existing.appendChild(makeAudioLink(url));
      return;
    }
    var wrap = document.querySelector(".wrap") || document.body;
    var p = document.createElement("p");
    p.className = "sp-link";
    p.appendChild(makeAudioLink(url));
    wrap.appendChild(p);
  }

  function injectStyle() {
    if (document.getElementById("audio-overview-style")) return;
    var s = document.createElement("style");
    s.id = "audio-overview-style";
    s.textContent =
      ".sp-link .audio-overview-link{color:var(--muted,#4A5A6E);text-decoration:none;border-bottom:1px dotted currentColor;}" +
      ".sp-link .audio-overview-link:focus-visible{outline:3px solid var(--tangerine,#E07A16);outline-offset:2px;}" +
      ".audio-inline-wrap{margin:10px auto 0;text-align:center;}" +
      ".audio-inline-lesson{display:inline-block;width:100%;max-width:420px;height:40px;vertical-align:middle;border-radius:999px;}" +
      ".listen-btn{display:inline-block;font:inherit;font-weight:800;font-size:1rem;color:#fff;background:#E8502F;border:0;border-radius:999px;padding:9px 20px;cursor:pointer;-webkit-tap-highlight-color:transparent;box-shadow:0 3px 0 rgba(30,36,51,.18);}" +
      ".listen-btn[disabled]{opacity:.75;cursor:progress;}" +
      ".listen-btn:focus-visible{outline:3px solid var(--tangerine,#E07A16);outline-offset:2px;}" +
      "@media print{.sp-link,.audio-inline-wrap{display:none !important;}}";
    document.head.appendChild(s);
  }

  var LISTEN_LABELS = { "audio/tickling.mp3.b64": "6:01", "audio/domino-physics.mp3.b64": "3:38", "audio/biography-elon-musk.mp3.b64": "4:02", "audio/biography-bruce-lee.mp3.b64": "4:11", "audio/spacex-why-become-multi-planetary.mp3.b64": "3:49", "audio/merchants-and-trade.mp3.b64": "5:43", "audio/spacex-sam-the-part-owner.mp3.b64": "5:12", "audio/world-religions-and-spirituality.mp3.b64": "5:17" , "audio/microcontrollers.mp3.part01.b64#parts=9": "57:10", "audio/electricity-loops.mp3.part01.b64#parts=8": "47:35", "audio/addressable-leds.mp3.part01.b64#parts=5": "30:56", "audio/sensors-and-i2c.mp3.part01.b64#parts=7": "43:38", "audio/how-3d-printers-work.mp3.part01.b64#parts=3": "17:15", "audio/pricing-3d-printed-products.mp3.part01.b64#parts=4": "21:50" };
  // 0.1 s of silence: played synchronously inside the tap so iPad Safari unlocks this
  // <audio> element and still allows play() after the async fetch finishes.
  var SILENT_MP3 = "data:audio/mpeg;base64,SUQzBAAAAAAAIlRTU0UAAAAOAAADTGF2ZjYxLjcuMTAzAAAAAAAAAAAAAAD/83DAAAAAAAAAAAAASW5mbwAAAA8AAAAGAAADKQBaWlpaWlpaWlpaWlpaWlpae3t7e3t7e3t7e3t7e3t7e3ucnJycnJycnJycnJycnJycvb29vb29vb29vb29vb29vb3e3t7e3t7e3t7e3t7e3t7e3v////////////////////8AAAAATGF2YzYxLjE5AAAAAAAAAAAAAAAAJAKjAAAAAAAAAymyjycdAAAAAAAAAAAAAAAAAP/zQMQAAAADSAAAAABMQU1FMy4xMDBVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxFsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==";

  function decodeBase64Audio(text) {
    var clean = String(text || "").replace(/[^A-Za-z0-9+/=]/g, "");
    var bin = atob(clean);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function loadAudioBytes(file) {
    var chunked = /^(audio\/[^#]+\.mp3)\.part01\.b64#parts=(\d+)$/.exec(file);
    var paths = [file];
    if (chunked) {
      paths = [];
      for (var i = 1; i <= Number(chunked[2]); i++) {
        paths.push(chunked[1] + ".part" + (i < 10 ? "0" : "") + i + ".b64");
      }
    }
    return Promise.all(paths.map(function (path) {
      return fetch(path).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      }).then(decodeBase64Audio);
    }));
  }

  function makeListenButton(file, title) {
    var dur = LISTEN_LABELS[file] ? " (" + LISTEN_LABELS[file] + ")" : "";
    var label = "🎧 Listen" + dur;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "listen-btn";
    btn.textContent = label;
    btn.setAttribute("aria-label", "Listen to the audio overview" + dur + (title ? ": " + title : ""));
    btn.addEventListener("click", function (ev) {
      ev.preventDefault();
      if (btn.disabled) return;
      btn.disabled = true;
      btn.textContent = "Loading…";

      var audio = document.createElement("audio");
      audio.className = "audio-inline-lesson";
      audio.controls = true;
      audio.autoplay = true;
      audio.preload = "auto";
      audio.setAttribute("playsinline", "");
      audio.setAttribute("aria-label", "Listen to the audio overview" + (title ? ": " + title : ""));
      // Unlock playback while we are still inside the tap gesture.
      try {
        audio.src = SILENT_MP3;
        var unlocked = audio.play();
        if (unlocked && unlocked.catch) unlocked.catch(function () {});
      } catch (e) {}

      loadAudioBytes(file)
        .then(function (bytes) {
          var blob = new Blob(bytes, { type: "audio/mpeg" });
          var url = URL.createObjectURL(blob);
          audio.pause();
          audio.src = url;
          audio.controls = true;
          audio.autoplay = true;
          if (btn.parentNode) btn.parentNode.replaceChild(audio, btn);
          var started = audio.play();
          if (started && started.catch) started.catch(function () { /* controls are visible: tap play */ });
        })
        .catch(function () {
          btn.disabled = false;
          btn.textContent = label + " – try again";
        });
    });
    return btn;
  }

  function placePlayer(file, title) {
    if (!file) return;
    if (document.querySelector("audio.audio-inline-lesson, .audio-inline-wrap .listen-btn")) return;
    var node;
    if (/\.b64(?:[?#]|$)/i.test(file)) {
      node = makeListenButton(file, title);
    } else {
      node = document.createElement("audio");
      node.className = "audio-inline-lesson";
      node.controls = true;
      node.preload = "none";
      node.setAttribute("playsinline", "");
      node.src = file;
      node.setAttribute("aria-label", "Listen to the audio overview" + (title ? ": " + title : ""));
    }
    var box = document.createElement("div");
    box.className = "audio-inline-wrap";
    box.appendChild(node);
    var anchorEl = document.querySelector(".sp-link");
    if (anchorEl && anchorEl.parentNode) anchorEl.parentNode.insertBefore(box, anchorEl.nextSibling);
    else (document.querySelector(".wrap") || document.body).appendChild(box);
  }

  function markWorksheetLinks() {
    var links = document.querySelectorAll('a[href*="-spelling.html"]');
    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute("href") || "";
      if (!href || /[?&]autoprint=1(?:&|$)/.test(href)) continue;
      links[i].setAttribute("href", href + (href.indexOf("?") >= 0 ? "&" : "?") + "autoprint=1");
    }
  }

  function init() {
    markWorksheetLinks();
    var slug = slugFromPath();
    if (!slug) return;
    fetch("library.json?t=" + Date.now())
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (data) {
        var readings = (data && data.readings) || [];
        var hit = null;
        for (var i = 0; i < readings.length; i++) {
          if (readings[i].id === slug) { hit = readings[i]; break; }
        }
        var url = hit && hit.audioUrl ? String(hit.audioUrl).trim() : "";
        var file = hit && hit.audioFile ? String(hit.audioFile).trim() : "";
        if (!url && !file) return;
        injectStyle();
        if (file) placePlayer(file, hit && hit.title);
        else placeLink(url);
      })
      .catch(function () { /* library.json missing or offline: leave the page as-is */ });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  // --- Dec 24: activity log — record reading opens and audio overview plays ---
  function loadActivityLogger(done) {
    if (window.SamActivity) { done(); return; }
    var s = document.createElement("script");
    s.src = "../activity-log.js?v=1";
    s.onload = function () { done(); };
    s.onerror = function () {};
    document.head.appendChild(s);
  }
  function logReadingActivity() {
    var slug = slugFromPath();
    if (!slug) return;
    var spelling = /-spelling\.html$/i.test(location.pathname);
    loadActivityLogger(function () {
      var A = window.SamActivity; if (!A) return;
      var title = (document.querySelector("h1") || {}).textContent || slug;
      title = String(title).trim().slice(0, 120);
      A.questionHidden();
      if (!spelling) A.log({ kind: "reading_open", subject: "reading", game: "reading", item: slug, prompt: title, skill: "reading" });
      var seen = [];
      function watch(audio) {
        if (seen.indexOf(audio) >= 0) return;
        seen.push(audio);
        var listened = 0, last = null, playLogged = false;
        audio.addEventListener("play", function () {
          last = audio.currentTime;
          if (!playLogged) { playLogged = true; A.log({ kind: "audio_play", subject: "reading", game: "audio-overview", item: slug, prompt: title, skill: "audio overview" }); }
        });
        audio.addEventListener("timeupdate", function () {
          if (last != null && !audio.paused) { var d = audio.currentTime - last; if (d > 0 && d < 2) listened += d; }
          last = audio.currentTime;
        });
        audio.addEventListener("ended", function () {
          playLogged = false;
        });
      }
      function scan() { var list = document.querySelectorAll("audio"); for (var i = 0; i < list.length; i++) watch(list[i]); }
      scan();
      try { new MutationObserver(scan).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
      document.addEventListener("click", function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest("a.audio-overview-link") : null;
        if (a) A.log({ kind: "audio_play", subject: "reading", game: "audio-overview-link", item: slug, prompt: title, skill: "audio overview" });
      }, true);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", logReadingActivity);
  else logReadingActivity();
})();

/* Dec 25: Vin asked for all progress to sync across devices. A lesson page opened
   with the sync link (#sync=<token> or ?sync=<token>) links this device too, using
   the same localStorage key as the app (samquest_gh_token). */
(function () {
  try {
    var m = (location.hash || "").match(/^#sync=([A-Za-z0-9_]+)$/);
    var q = new URLSearchParams(location.search || "");
    var qt = q.get("sync");
    var tok = m ? m[1] : (qt && /^[A-Za-z0-9_]+$/.test(qt) ? qt : "");
    if (!tok) return;
    localStorage.setItem("samquest_gh_token", JSON.stringify(tok));
    if (qt) q.delete("sync");
    var search = q.toString();
    history.replaceState(null, "", location.pathname + (search ? "?" + search : "") + (m ? "" : location.hash));
  } catch (e) {}
})();

/* Dec 26: Vin asked for a big "I Completed This Reading!" button on every reading
   lesson, right after the Word Bank + Questions, with a celebratory sound and
   confetti, and for the tap to auto-log the reading as done.
   - Read state uses the SAME store as the Readings Library (readings/index.html):
     samquest_readings_read (flat { id: true }) and the timestamped
     samquest_readings_read_v2 ({ id: { read, t } }), synced through the
     "readings" store in sync-client.js (Google Sign-In, Drive "Sam's Quest Sync").
   - Activity Log entries go through window.SamActivity.log (samquest_activity_v1),
     which uploads them itself. kind "reading_done" / "reading_unread" match the
     library's own check-off events, so activity.html labels them correctly. */
(function () {
  "use strict";
  var READ_KEY = "samquest_readings_read";
  var META_KEY = "samquest_readings_read_v2";
  var loadedAt = Date.now();
  var slug = (location.pathname.split("/").pop() || "").replace(/\.html$/i, "");
  if (!slug || slug === "index" || /-spelling$/i.test(slug)) return;

  var lesson = { id: slug, title: "", category: "" };
  var ui = null;

  // ---------- storage helpers (same shapes as readings/index.html) ----------
  function lsJSON(k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
  function loadMeta() {
    var meta = lsJSON(META_KEY, null);
    if (!meta || typeof meta !== "object" || Array.isArray(meta)) {
      meta = {};
      var legacy = lsJSON(READ_KEY, {}) || {};
      Object.keys(legacy).forEach(function (id) { if (legacy[id]) meta[id] = { read: true, t: 1 }; });
    }
    return meta;
  }
  function saveMeta(meta) {
    var flat = {};
    Object.keys(meta).forEach(function (id) { if (meta[id] && meta[id].read) flat[id] = true; });
    try { localStorage.setItem(META_KEY, JSON.stringify(meta)); localStorage.setItem(READ_KEY, JSON.stringify(flat)); } catch (e) {}
  }
  function readEntry() { var m = loadMeta()[slug]; return m && typeof m === "object" ? m : null; }
  function isRead() { var m = readEntry(); return !!(m && m.read); }
  function setRead(on) {
    var meta = loadMeta();
    meta[slug] = { read: !!on, t: Date.now() };
    saveMeta(meta);
    return meta[slug];
  }
  function mergeRemoteRead(doc) {
    if (!doc || typeof doc !== "object") return false;
    var src = doc.items && typeof doc.items === "object" ? doc.items : (doc.data && doc.data.items) || {};
    var meta = loadMeta(), changed = false;
    Object.keys(src).forEach(function (id) {
      var v = src[id]; if (!v || typeof v !== "object") return;
      var t = Number(v.t) || 0;
      var cur = meta[id];
      if (!cur || t > (Number(cur.t) || 0)) { meta[id] = { read: !!v.read, t: t }; changed = true; }
    });
    if (changed) saveMeta(meta);
    return changed;
  }

  // ---------- cloud sync (same "readings" channel the library registers) ----------
  var registered = false;
  function withSync(fn) {
    if (window.SamSync) { fn(window.SamSync); return; }
    if (window.SamActivity) {
      // activity-log.js loads sync-client.js itself; give it a moment.
      var tries = 0;
      (function wait() {
        if (window.SamSync) { fn(window.SamSync); return; }
        if (++tries > 40) return;
        setTimeout(wait, 150);
      })();
      return;
    }
    var s = document.createElement("script");
    s.src = "../sync-client.js";
    s.onload = function () { if (window.SamSync) fn(window.SamSync); };
    document.head.appendChild(s);
  }
  function setupChannel(S) {
    if (registered) return;
    registered = true;
    S.register("readings", {
      delay: 1200,
      getData: function () {
        var meta = loadMeta(), items = {};
        Object.keys(meta).sort().forEach(function (id) { items[id] = { read: !!meta[id].read, t: (meta[id] && meta[id].t) || 0 }; });
        return { store: "readings", data: { items: items } };
      },
      onMerged: function (res) { if (res && res.data && mergeRemoteRead(res.data)) render(); }
    });
  }
  function pushRead() {
    withSync(function (S) {
      setupChannel(S);
      try { S.setPending("readings", true); } catch (e) {}
      S.schedule("readings");
    });
  }
  function pullRead() {
    withSync(function (S) {
      setupChannel(S);
      S.get("readings").then(function (remote) {
        if (!remote) return;
        var doc = remote.data && remote.data.items ? remote.data : remote;
        if (mergeRemoteRead(doc)) render();
        if (S.isPending && S.isPending("readings")) S.schedule("readings");
      }).catch(function () {});
    });
  }

  // ---------- activity log ----------
  function withActivity(fn) {
    if (window.SamActivity) { fn(window.SamActivity); return; }
    var tries = 0;
    (function wait() {
      if (window.SamActivity) { fn(window.SamActivity); return; }
      if (++tries > 60) return;
      setTimeout(wait, 150);
    })();
  }
  function logEvent(kind, extra, game) {
    withActivity(function (A) {
      try {
        A.log({ kind: kind, subject: "reading", game: game || "reading-lesson", item: slug, prompt: lesson.title || pageTitle(), skill: kind === "audio_done" ? "audio overview" : "reading", extra: extra || {} });
      } catch (e) {}
    });
  }
  function pageTitle() {
    var h = document.querySelector("h1");
    return String((h && h.textContent) || document.title || slug).trim().slice(0, 120);
  }

  // ---------- lesson info from library.json ----------
  function loadLessonInfo(done) {
    fetch("library.json?t=" + Date.now())
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var list = (data && data.readings) || [];
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === slug) { lesson.title = String(list[i].title || ""); lesson.category = String(list[i].category || ""); break; }
        }
      })
      .catch(function () {})
      .then(function () { if (!lesson.title) lesson.title = pageTitle(); done(); });
  }

  // ---------- placement ----------
  function labelOf(el) {
    var l = el.querySelector && el.querySelector(".label");
    return l ? String(l.textContent || "").trim().toLowerCase() : "";
  }
  function isPanel(el, word) {
    return el && el.classList && el.classList.contains("panel") && labelOf(el).indexOf(word) === 0;
  }
  function findAnchor() {
    var panels = document.querySelectorAll(".panel");
    var q = null, wb = null;
    for (var i = 0; i < panels.length; i++) {
      if (!q && isPanel(panels[i], "question")) q = panels[i];
      if (!wb && isPanel(panels[i], "word bank")) wb = panels[i];
    }
    var anchor = q || wb;
    if (anchor) {
      // A True/False check right after the questions belongs to the questions block.
      var n = anchor.nextElementSibling;
      while (n && n.classList && n.classList.contains("tf")) { anchor = n; n = anchor.nextElementSibling; }
      return { node: anchor, where: "after" };
    }
    var host = document.querySelector("main") || document.querySelector("article") || document.querySelector(".wrap") || document.body;
    var sp = null, kids = host.children;
    for (var k = 0; k < kids.length; k++) if (kids[k].classList && kids[k].classList.contains("sp-link")) { sp = kids[k]; break; }
    return sp ? { node: sp, where: "before" } : { node: host, where: "append" };
  }

  // ---------- styles (design tokens only) ----------
  function ensureTokens() {
    if (document.querySelector('link[href*="design-tokens.css"]')) return;
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "../design-tokens.css";
    // Put tokens first so each lesson's own palette variables still win.
    var first = document.head.querySelector('style, link[rel="stylesheet"]');
    if (first) document.head.insertBefore(l, first); else document.head.appendChild(l);
  }
  function injectStyle() {
    if (document.getElementById("reading-complete-style")) return;
    var s = document.createElement("style");
    s.id = "reading-complete-style";
    s.textContent = [
      ".rc-complete{margin-block:var(--space-400);display:flex;flex-direction:column;align-items:center;gap:var(--space-150);text-align:center;position:relative;}",
      ".rc-btn{display:inline-flex;align-items:center;justify-content:center;gap:var(--space-150);width:100%;max-width:var(--space-1000);min-height:var(--space-1000);",
      "padding:var(--space-250) var(--space-400);border:0;border-radius:var(--radius-2xl);cursor:pointer;",
      "font-family:var(--font-sans);font-weight:800;font-size:var(--text-2xl);line-height:var(--leading-tight);color:var(--color-surface);",
      "background:var(--color-success);box-shadow:0 var(--space-100) 0 var(--tree-solid-line),var(--shadow-drawer);",
      "-webkit-tap-highlight-color:transparent;touch-action:manipulation;transition:transform .08s ease,box-shadow .08s ease;}",
      ".rc-btn:active{transform:translateY(var(--space-050));box-shadow:0 var(--space-050) 0 var(--tree-solid-line);}",
      ".rc-btn:focus-visible,.rc-undo:focus-visible{outline:3px solid var(--color-focus-ring);outline-offset:var(--space-050);}",
      ".rc-btn .rc-emoji{font-size:var(--text-3xl);line-height:1;}",
      ".rc-complete.is-done .rc-btn{background:var(--color-highlight);color:var(--color-text);box-shadow:0 var(--space-100) 0 var(--color-focus-ring),var(--shadow-drawer);cursor:default;}",
      ".rc-complete.is-done .rc-btn:active{transform:none;box-shadow:0 var(--space-100) 0 var(--color-focus-ring),var(--shadow-drawer);}",
      ".rc-text{display:flex;flex-direction:column;align-items:center;gap:var(--space-050);}",
      ".rc-when{font-size:var(--text-md);font-weight:600;line-height:var(--leading-snug);}",
      ".rc-undo{display:none;align-items:center;justify-content:center;min-height:var(--touch-min-compact);padding:var(--space-050) var(--space-200);",
      "border:0;border-radius:var(--radius-pill);background:transparent;color:var(--color-muted);font-family:var(--font-sans);font-size:var(--text-sm);font-weight:600;text-decoration:underline;cursor:pointer;}",
      ".rc-complete.is-done .rc-undo{display:inline-flex;}",
      ".rc-canvas{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:var(--z-toast);}",
      "@keyframes rc-bounce{0%{transform:scale(1);}30%{transform:scale(1.08) rotate(-1deg);}55%{transform:scale(.96) rotate(1deg);}75%{transform:scale(1.03);}100%{transform:scale(1);}}",
      "@keyframes rc-pop{0%{transform:scale(.6);}60%{transform:scale(1.12);}100%{transform:scale(1);}}",
      ".rc-bounce{animation:rc-bounce .7s cubic-bezier(.3,1.4,.5,1);}",
      ".rc-bounce .rc-emoji{display:inline-block;animation:rc-pop .6s ease-out;}",
      "@media (min-width:600px){.rc-btn{font-size:var(--text-3xl);}}",
      "@media (prefers-reduced-motion:reduce){.rc-bounce,.rc-bounce .rc-emoji{animation:none;}.rc-btn{transition:none;}}",
      "@media print{.rc-complete,.rc-canvas{display:none !important;}}"
    ].join("");
    // max-width uses a big token? --space-1000 is 80px, too small. Use content width instead.
    s.textContent = s.textContent.replace("max-width:var(--space-1000)", "max-width:100%");
    document.head.appendChild(s);
  }

  // ---------- sound: Web Audio fanfare (offline, no files) ----------
  var actx = null;
  function audioCtx() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!actx) { try { actx = new AC(); } catch (e) { return null; } }
    if (actx.state === "suspended" && actx.resume) { try { actx.resume(); } catch (e) {} }
    return actx;
  }
  function tone(ctx, dest, freq, start, dur, type, peak) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "triangle";
    o.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + 0.015);
    g.gain.exponentialRampToValueAtTime(peak * 0.5, start + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(dest);
    o.start(start); o.stop(start + dur + 0.05);
  }
  function playFanfare() {
    try {
      var ctx = audioCtx();
      if (!ctx) return false;
      var master = ctx.createGain();
      master.gain.value = 0.9;
      var comp = ctx.createDynamicsCompressor ? ctx.createDynamicsCompressor() : null;
      if (comp) { master.connect(comp); comp.connect(ctx.destination); } else master.connect(ctx.destination);
      var t0 = ctx.currentTime + 0.03;
      // Warm ascending arpeggio (C5 E5 G5 C6 E6) with bell-like octave shimmer.
      var arp = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      for (var i = 0; i < arp.length; i++) {
        var st = t0 + i * 0.1;
        tone(ctx, master, arp[i], st, 0.32, "triangle", 0.22);
        tone(ctx, master, arp[i] * 2, st, 0.22, "sine", 0.07);
        tone(ctx, master, arp[i] * 3, st, 0.12, "sine", 0.025);
      }
      // Celebratory chime chord (C major add9) that rings out.
      var chordAt = t0 + 0.52;
      var chord = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
      for (var j = 0; j < chord.length; j++) {
        tone(ctx, master, chord[j], chordAt, 1.4, j % 2 ? "sine" : "triangle", 0.11);
        tone(ctx, master, chord[j] * 2.01, chordAt + 0.01, 0.9, "sine", 0.03);
      }
      // Sparkle: quick high bells after the chord.
      var spark = [1567.98, 2093.0, 2637.02, 2093.0, 3135.96];
      for (var k = 0; k < spark.length; k++) tone(ctx, master, spark[k], chordAt + 0.25 + k * 0.07, 0.35, "sine", 0.05);
      window.__rcFanfareCount = (window.__rcFanfareCount || 0) + 1;
      return true;
    } catch (e) { return false; }
  }

  // ---------- confetti / star burst ----------
  function reducedMotion() {
    try { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }
  function tokenColor(name, fb) {
    try { var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return v || fb; } catch (e) { return fb; }
  }
  function star(ctx, r) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var rr = i % 2 ? r * 0.45 : r, a = (Math.PI / 5) * i - Math.PI / 2;
      ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
  }
  function celebrate(originEl) {
    if (reducedMotion()) return;
    var canvas = document.createElement("canvas");
    canvas.className = "rc-canvas";
    canvas.setAttribute("aria-hidden", "true");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = window.innerWidth, H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    document.body.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    if (!ctx) { canvas.remove(); return; }
    ctx.scale(dpr, dpr);
    var rect = originEl.getBoundingClientRect();
    var ox = rect.left + rect.width / 2, oy = rect.top + rect.height / 2;
    var colors = ["#E8502F", "#FFD23F", "#2F7DE1", "#3FA34D", "#D6336C", "#6C4AB6", "#FF8A1F", "#0E7C86"].map(function (c, i) {
      return [tokenColor("--color-accent-warm", c), tokenColor("--color-highlight", c), tokenColor("--color-accent", c), tokenColor("--color-success", c), c, c, tokenColor("--color-focus-ring", c), c][i];
    });
    var parts = [], N = W < 600 ? 110 : 160;
    for (var i = 0; i < N; i++) {
      var ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3;
      var sp = 7 + Math.random() * (W < 600 ? 11 : 15);
      parts.push({
        x: ox + (Math.random() - 0.5) * rect.width * 0.6, y: oy,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - Math.random() * 4,
        w: 8 + Math.random() * 8, h: 6 + Math.random() * 8,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4,
        color: colors[i % colors.length], shape: i % 4 === 0 ? "star" : (i % 4 === 1 ? "circle" : "rect"), life: 1
      });
    }
    var start = performance.now(), DUR = 2600;
    function frame(now) {
      var el = now - start;
      ctx.clearRect(0, 0, W, H);
      var alive = false;
      for (var p = 0; p < parts.length; p++) {
        var q = parts[p];
        q.vy += 0.32; q.vx *= 0.992; q.vy *= 0.992;
        q.x += q.vx; q.y += q.vy; q.rot += q.vr;
        var fade = el > DUR * 0.6 ? Math.max(0, 1 - (el - DUR * 0.6) / (DUR * 0.4)) : 1;
        if (q.y < H + 40 && fade > 0) alive = true;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(q.x, q.y); ctx.rotate(q.rot);
        ctx.fillStyle = q.color;
        if (q.shape === "star") star(ctx, q.w * 0.9);
        else if (q.shape === "circle") { ctx.beginPath(); ctx.arc(0, 0, q.w * 0.45, 0, Math.PI * 2); ctx.fill(); }
        else { ctx.scale(1, Math.cos(q.rot * 2) * 0.6 + 0.4 + 0.6); ctx.fillRect(-q.w / 2, -q.h / 2, q.w, q.h); }
        ctx.restore();
      }
      if (alive && el < DUR) requestAnimationFrame(frame);
      else if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }
    requestAnimationFrame(frame);
  }

  // ---------- UI ----------
  function fmtWhen(t) {
    if (!t || t < 100000) return "";
    try {
      return new Date(t).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    } catch (e) { return new Date(t).toLocaleString(); }
  }
  function build() {
    if (document.querySelector(".rc-complete")) return;
    ensureTokens();
    injectStyle();
    var box = document.createElement("section");
    box.className = "rc-complete";
    box.setAttribute("aria-label", "Reading completion");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rc-btn";
    var undo = document.createElement("button");
    undo.type = "button";
    undo.className = "rc-undo";
    undo.textContent = "Undo";
    undo.setAttribute("aria-label", "Undo: mark this reading as not completed");
    box.appendChild(btn);
    box.appendChild(undo);
    var spot = findAnchor();
    box.setAttribute("data-placement", spot.where === "after" ? "after-questions" : "end-fallback");
    if (spot.where === "after") spot.node.parentNode.insertBefore(box, spot.node.nextSibling);
    else if (spot.where === "before") spot.node.parentNode.insertBefore(box, spot.node);
    else spot.node.appendChild(box);
    ui = { box: box, btn: btn, undo: undo };
    btn.addEventListener("click", onComplete);
    undo.addEventListener("click", onUndo);
    render();
  }
  function render() {
    if (!ui) return;
    var m = readEntry();
    var done = !!(m && m.read);
    ui.box.classList.toggle("is-done", done);
    ui.btn.innerHTML = "";
    var emo = document.createElement("span");
    emo.className = "rc-emoji";
    emo.setAttribute("aria-hidden", "true");
    var text = document.createElement("span");
    text.className = "rc-text";
    var main = document.createElement("span");
    if (done) {
      emo.textContent = "🎉";
      main.textContent = "Reading Completed!";
      text.appendChild(main);
      var when = fmtWhen(m.t);
      if (when) { var w = document.createElement("span"); w.className = "rc-when"; w.textContent = when; text.appendChild(w); }
      ui.btn.setAttribute("aria-disabled", "true");
    } else {
      emo.textContent = "✅";
      main.textContent = "I Completed This Reading!";
      text.appendChild(main);
      ui.btn.removeAttribute("aria-disabled");
    }
    ui.btn.appendChild(emo);
    ui.btn.appendChild(text);
  }
  function bounce() {
    if (!ui || reducedMotion()) return;
    ui.btn.classList.remove("rc-bounce");
    void ui.btn.offsetWidth;
    ui.btn.classList.add("rc-bounce");
    setTimeout(function () { if (ui) ui.btn.classList.remove("rc-bounce"); }, 900);
  }
  function onComplete() {
    if (isRead()) return;
    playFanfare();
    var entry = setRead(true);
    render();
    bounce();
    celebrate(ui.btn);
    var now = new Date();
    logEvent("reading_done", {
      lessonId: slug,
      title: lesson.title || pageTitle(),
      category: lesson.category || "",
      completedAt: now.toISOString(),
      timeSpentSec: Math.round((Date.now() - loadedAt) / 1000),
      source: "lesson-complete-button"
    });
    pushRead();
    try { ui.undo.blur(); } catch (e) {}
    return entry;
  }
  function onUndo() {
    if (!isRead()) return;
    setRead(false);
    render();
    logEvent("reading_unread", { lessonId: slug, title: lesson.title || pageTitle(), category: lesson.category || "", source: "lesson-complete-button" });
    pushRead();
    try { ui.btn.focus(); } catch (e) {}
  }

  // ---------- bonus: audio overview finished or >= 80% played ----------
  var audioDoneLogged = false;
  function audioSessionKey() { return "samquest_audio_done_" + slug; }
  function audioAlreadyLogged() {
    if (audioDoneLogged) return true;
    try { return sessionStorage.getItem(audioSessionKey()) === "1"; } catch (e) { return false; }
  }
  function logAudioDone(reason, listened) {
    if (audioAlreadyLogged()) return;
    audioDoneLogged = true;
    try { sessionStorage.setItem(audioSessionKey(), "1"); } catch (e) {}
    var extra = { lessonId: slug, title: lesson.title || pageTitle(), category: lesson.category || "", completedAt: new Date().toISOString(), reason: reason };
    if (typeof listened === "number") extra.listenedSec = Math.round(listened);
    logEvent("audio_done", extra, "audio-overview");
  }
  function watchAudio() {
    var tracked = [];
    function hook(audio) {
      if (tracked.indexOf(audio) >= 0) return;
      tracked.push(audio);
      var listened = 0, last = null;
      audio.addEventListener("play", function () { last = audio.currentTime; });
      audio.addEventListener("timeupdate", function () {
        if (last != null && !audio.paused) { var d = audio.currentTime - last; if (d > 0 && d < 2) listened += d; }
        last = audio.currentTime;
        var dur = audio.duration;
        if (dur && isFinite(dur) && dur > 0 && audio.currentTime / dur >= 0.8) logAudioDone("80pct", listened);
      });
      audio.addEventListener("ended", function () { logAudioDone("ended", listened); });
    }
    function scan() { var l = document.querySelectorAll("audio"); for (var i = 0; i < l.length; i++) hook(l[i]); }
    scan();
    try { new MutationObserver(scan).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }

  function start() {
    loadLessonInfo(function () {
      build();
      pullRead();
      watchAudio();
    });
  }
  window.addEventListener("storage", function (ev) {
    if (ev && (ev.key === META_KEY || ev.key === READ_KEY)) render();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();


/* Dec 27: Vin asked for one tappable Chinese word on each unread reading and on
   every new reading. Only library entries with chineseWord render this card. */
(function () {
  "use strict";
  var slug = (location.pathname.split("/").pop() || "").replace(/\.html$/i, "");
  if (!slug || slug === "index" || /-spelling$/i.test(slug)) return;

  function span(cls, text) {
    var el = document.createElement("span");
    el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function addStyles() {
    if (!document.querySelector('link[href*="design-tokens.css"]')) {
      var l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = "../design-tokens.css";
      var first = document.head.querySelector('style, link[rel="stylesheet"]');
      if (first) document.head.insertBefore(l, first); else document.head.appendChild(l);
    }
    if (document.getElementById("reading-chinese-style")) return;
    var s = document.createElement("style");
    s.id = "reading-chinese-style";
    s.textContent = [
      ".cw-card{box-sizing:border-box;display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:'hanzi label speaker' 'hanzi details speaker';align-items:center;column-gap:var(--space-200);row-gap:var(--space-050);width:100%;min-height:var(--touch-min);margin-block:var(--space-300);padding:var(--space-200);border:var(--border-hairline) solid var(--color-border);border-radius:var(--radius-xl);background:color-mix(in srgb,var(--color-highlight) 16%,var(--color-surface));color:var(--color-text);font-family:var(--font-sans);text-align:left;line-height:var(--leading-snug);cursor:pointer;box-shadow:var(--shadow-sm);-webkit-tap-highlight-color:transparent;touch-action:manipulation;}",
      ".cw-card:hover{border-color:var(--color-accent-warm);}",
      ".cw-card:focus-visible{outline:var(--border-card) solid var(--color-focus-ring);outline-offset:var(--space-050);}",
      ".cw-card .cw-hanzi{grid-area:hanzi;display:flex;align-items:center;justify-content:center;box-sizing:border-box;min-width:var(--space-1000);min-height:var(--space-1000);padding:var(--space-100) var(--space-200);border-radius:var(--radius-lg);background:var(--color-surface);color:var(--color-text);font-family:'PingFang SC','Hiragino Sans GB','Microsoft YaHei','Noto Sans CJK SC','Noto Sans SC',sans-serif;font-size:var(--text-display);font-weight:700;line-height:var(--leading-tight);overflow-wrap:anywhere;}",
      ".cw-card .cw-label{grid-area:label;align-self:end;color:var(--color-muted);font-size:var(--text-sm);font-weight:700;}",
      ".cw-card .cw-details{grid-area:details;align-self:start;display:flex;flex-direction:column;min-width:0;overflow-wrap:anywhere;}",
      ".cw-card .cw-pinyin{font-size:var(--text-xl);font-weight:800;color:var(--color-text);}",
      ".cw-card .cw-meaning{font-size:var(--text-md);font-weight:500;color:var(--color-text);}",
      ".cw-card .cw-speaker{grid-area:speaker;display:flex;align-items:center;justify-content:center;width:var(--touch-min);height:var(--touch-min);border-radius:var(--radius-pill);background:var(--color-highlight);color:var(--color-text);}",
      ".cw-speaker svg{width:var(--space-300);height:var(--space-300);}",
      ".cw-card .cw-status{grid-column:1 / -1;font-size:var(--text-sm);color:var(--color-muted);}",
      ".cw-card .cw-status:empty{display:none;}",
      "@keyframes cw-pulse{0%,100%{transform:scale(1);}40%{transform:scale(1.06);}70%{transform:scale(.98);}}",
      ".cw-card.cw-playing .cw-hanzi{animation:cw-pulse .45s ease-in-out;}",
      ".cw-card.cw-playing{border-color:var(--color-accent-warm);}",
      "@media (max-width:599px){.cw-card{grid-template-areas:'label label label' 'hanzi details speaker';column-gap:var(--space-150);row-gap:var(--space-100);padding:var(--space-150);}.cw-card .cw-hanzi{min-width:var(--space-800);min-height:var(--space-800);padding:var(--space-100) var(--space-150);}.cw-card.cw-multi .cw-hanzi{font-size:var(--text-3xl);padding-inline:var(--space-100);}.cw-card .cw-label{align-self:auto;}}",
      "@media (prefers-reduced-motion:reduce){.cw-card.cw-playing .cw-hanzi{animation:none;}}",
      "@media print{.cw-card{box-shadow:none;break-inside:avoid;}.cw-card .cw-speaker{display:none;}}"
    ].join("\n");
    document.head.appendChild(s);
  }

  function render(word) {
    if (!word || !word.hanzi || !word.pinyin || !word.meaning || document.querySelector(".cw-card")) return;
    addStyles();
    var hanzi = String(word.hanzi), pinyin = String(word.pinyin), meaning = String(word.meaning);
    var card = document.createElement("button");
    card.type = "button";
    card.className = "cw-card" + (Array.from(hanzi).length > 1 ? " cw-multi" : "");
    card.setAttribute("aria-label", "Chinese Word of the Reading: " + hanzi + ", " + pinyin + ", " + meaning + ". Tap to hear the Mandarin pronunciation.");
    var h = span("cw-hanzi", hanzi);
    h.lang = "zh-CN";
    var details = span("cw-details");
    details.appendChild(span("cw-pinyin", pinyin));
    details.appendChild(span("cw-meaning", meaning));
    var speaker = span("cw-speaker");
    speaker.setAttribute("aria-hidden", "true");
    speaker.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
    var status = span("cw-status");
    status.setAttribute("role", "status");
    card.appendChild(h);
    card.appendChild(span("cw-label", "Chinese Word of the Reading"));
    card.appendChild(details);
    card.appendChild(speaker);
    card.appendChild(status);

    // Keep pronunciation audio out of the DOM so it is not logged as an audio overview.
    var audio = null, loading = null, clipUrl = "", sequence = 0, pulseTimer = null, utterance = null;
    var file = word.audio ? String(word.audio) : "";

    function loadClip() {
      if (clipUrl) return Promise.resolve(clipUrl);
      if (loading) return loading;
      loading = fetch(file).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        if (!/\.b64(?:[?#]|$)/i.test(file)) { clipUrl = file; return clipUrl; }
        return r.text().then(function (text) {
          var bin = atob(text.replace(/[^A-Za-z0-9+/=]/g, ""));
          var bytes = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          clipUrl = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
          return clipUrl;
        });
      }).then(function (url) {
        loading = null;
        return url;
      }, function (err) {
        loading = null;
        throw err;
      });
      return loading;
    }

    function unavailable() {
      status.textContent = "Sound isn't available right now. Tap to try again.";
    }

    function speak() {
      try {
        if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { unavailable(); return; }
        var synth = window.speechSynthesis;
        if (synth.speaking || synth.pending) synth.cancel();
        utterance = new SpeechSynthesisUtterance(hanzi);
        utterance.lang = "zh-CN";
        utterance.rate = 0.85;
        var voices = (synth.getVoices() || []).filter(function (v) {
          return /^(zh|cmn)/i.test(v.lang || "") && !/hk|yue/i.test(v.lang || "");
        });
        function score(v) {
          var n = (v.name || "").toLowerCase(), l = (v.lang || "").toLowerCase().replace("_", "-");
          return (l === "zh-cn" || l.indexOf("cmn") === 0 ? 30 : 0) +
            (/natural|neural|premium|enhanced|xiaoxiao|google/.test(n) ? 20 : 0);
        }
        voices.sort(function (a, b) { return score(b) - score(a); });
        if (voices[0]) utterance.voice = voices[0];
        utterance.onerror = function (e) {
          if (e && (e.error === "canceled" || e.error === "interrupted")) return;
          unavailable();
        };
        synth.speak(utterance);
      } catch (e) { unavailable(); }
    }

    card.addEventListener("click", function () {
      var current = ++sequence;
      status.textContent = "";
      card.classList.remove("cw-playing");
      void card.offsetWidth;
      card.classList.add("cw-playing");
      clearTimeout(pulseTimer);
      pulseTimer = setTimeout(function () { card.classList.remove("cw-playing"); }, 500);

      var media = document.querySelectorAll("audio, video");
      for (var i = 0; i < media.length; i++) {
        try { if (!media[i].paused) media[i].pause(); } catch (e) {}
      }
      try {
        if (window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) window.speechSynthesis.cancel();
      } catch (e) {}

      if (!file || typeof window.Audio !== "function") { speak(); return; }
      var fellBack = false;
      function fallback() {
        if (current !== sequence || fellBack) return;
        fellBack = true;
        speak();
      }
      function playClip(url) {
        if (current !== sequence) return;
        try {
          if (audio.src !== new URL(url, location.href).href) audio.src = url;
          else audio.currentTime = 0;
          var p = audio.play();
          if (p && p.catch) p.catch(function (err) {
            if (err && err.name === "AbortError" && current !== sequence) return;
            fallback();
          });
        } catch (e) { fallback(); }
      }
      try {
        if (!audio) {
          audio = new Audio();
          audio.preload = "auto";
          audio.setAttribute("playsinline", "");
        }
        audio.pause();
        if (clipUrl) {
          playClip(clipUrl);
        } else {
          // Unlock this audio element during the tap for iPhone and iPad Safari.
          audio.src = "data:audio/mpeg;base64,SUQzBAAAAAAAIlRTU0UAAAAOAAADTGF2ZjYxLjcuMTAzAAAAAAAAAAAAAAD/83DAAAAAAAAAAAAASW5mbwAAAA8AAAAGAAADKQBaWlpaWlpaWlpaWlpaWlpae3t7e3t7e3t7e3t7e3t7e3ucnJycnJycnJycnJycnJycvb29vb29vb29vb29vb29vb3e3t7e3t7e3t7e3t7e3t7e3v////////////////////8AAAAATGF2YzYxLjE5AAAAAAAAAAAAAAAAJAKjAAAAAAAAAymyjycdAAAAAAAAAAAAAAAAAP/zQMQAAAADSAAAAABMQU1FMy4xMDBVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxFsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==";
          try { var unlock = audio.play(); if (unlock && unlock.catch) unlock.catch(function () {}); } catch (e) {}
          loadClip().then(playClip, fallback);
        }
      } catch (e) { fallback(); }
    });

    var cover = document.querySelector(".wrap > header.cover") || document.querySelector("header.cover");
    if (cover && cover.parentNode) {
      cover.parentNode.insertBefore(card, cover.nextSibling);
    } else {
      var title = document.querySelector("h1");
      if (title && title.parentNode) title.parentNode.insertBefore(card, title.nextSibling);
      else (document.querySelector(".wrap") || document.body).appendChild(card);
    }
    if (file) loadClip().catch(function () { /* Retry or use speech on tap. */ });
  }

  function init() {
    fetch("library.json?t=" + Date.now())
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (data) {
        var list = (data && data.readings) || [];
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === slug) { render(list[i].chineseWord); break; }
        }
      })
      .catch(function () { /* Leave the reading as-is if the library is unavailable. */ });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

/* Dec 28: Auto-load Sam Daddy School Socratic Tutor on every reading lesson page. */
(function () {
  if (window.__samSocraticInit || document.querySelector('script[src*="socratic-tutor.js"]')) return;
  var slug = (location.pathname.split("/").pop() || "").replace(/\.html$/i, "");
  if (!slug || slug === "index" || /-spelling$/i.test(slug)) return;
  var s = document.createElement("script");
  s.src = "socratic-tutor.js";
  s.defer = true;
  document.head.appendChild(s);
})();
