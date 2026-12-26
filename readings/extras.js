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
    a.textContent = "🎧 NotebookLM";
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

  var LISTEN_LABELS = { "audio/domino-physics.mp3.b64": "3:38", "audio/merchants-and-trade.mp3.b64": "5:43", "audio/spacex-sam-the-part-owner.mp3.b64": "5:12", "audio/world-religions-and-spirituality.mp3.b64": "5:17" };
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

  function makeListenButton(file, title) {
    var dur = LISTEN_LABELS[file] ? " (" + LISTEN_LABELS[file] + ")" : "";
    var label = "▶ Listen" + dur;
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

      fetch(file)
        .then(function (res) { if (!res.ok) throw new Error("HTTP " + res.status); return res.text(); })
        .then(function (text) {
          var blob = new Blob([decodeBase64Audio(text)], { type: "audio/mpeg" });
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
        placeLink(url);
        placePlayer(file, hit && hit.title);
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
          A.log({ kind: "audio_done", subject: "reading", game: "audio-overview", item: slug, prompt: title, skill: "audio overview", extra: { listenedSec: Math.round(listened) } });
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
