/* socratic-tutor.js — Hands-free Gemini Live voice Socratic Tutor for Sam Daddy School
 *
 * Live mode: Sam taps "Start Live Voice Chat" once, then talks naturally back and forth.
 *   - Gemini Live native audio (model gemini-live-1, voice Aoede) — warm, natural voice.
 *   - Automatic voice activity detection / turn-taking: no Send button needed.
 *   - Mic: Web Audio capture -> 16 kHz 16-bit mono PCM -> realtimeInput.audio.
 *   - Speaker: gapless 24 kHz PCM playback queue; stops instantly on barge-in (interrupted).
 *   - Live captions for both the tutor and Sam, plus a typed-answer fallback.
 *
 * Auth: short-lived Gemini Live ephemeral tokens are minted by the existing SamSync
 * Google Apps Script (action "mintGeminiToken"), which only answers a valid SamSync
 * session for vin.chiu@gmail.com. GEMINI_API_KEY never reaches the browser.
 * No Cloudflare Workers are used.
 *
 * Sessions auto-log (kind "socratic_session") to Sam's Activity Log via SamSync.
 */
(function () {
  "use strict";
  if (window.__samSocraticInit) return;
  window.__samSocraticInit = true;

  var SAMSYNC_URL = "https://script.google.com/macros/s/AKfycbwFsnoAZPYt5WabumS6e5KGAl_6Onb-Jw-QvnhlPKdZa4XqIHIyo0-azUnq52Vn6YsoXQ/exec";
  var LIVE_WS_BASE = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";
  var DEFAULT_MODEL = "gemini-live-1";
  var DEFAULT_VOICE = "Aoede";
  var INPUT_RATE = 16000;
  var OUTPUT_RATE = 24000;
  var MAX_TURNS = 6;
  var LOG_EVERY_SAM_TURNS = 3;
  var KEEPALIVE_MS = 20000;
  var MAX_RECONNECTS = 3;

  var slug = (location.pathname.split("/").pop() || "").replace(/\.html$/i, "");
  if (!slug || slug === "index" || /-spelling$/i.test(slug)) return;

  function ensureStyles() {
    if (!document.querySelector('link[href*="design-tokens.css"]')) {
      var tok = document.createElement("link");
      tok.rel = "stylesheet";
      tok.href = "../design-tokens.css";
      document.head.appendChild(tok);
    }
    if (!document.querySelector('link[href*="socratic-tutor.css"]')) {
      var st = document.createElement("link");
      st.rel = "stylesheet";
      st.href = "socratic-tutor.css";
      document.head.appendChild(st);
    }
  }

  function ensureScript(src, globalName) {
    if (window[globalName]) return Promise.resolve(window[globalName]);
    return new Promise(function (resolve) {
      var existing = document.querySelector('script[src*="' + src.replace(/^\.\.\//, "") + '"]');
      if (existing) {
        var tries = 0;
        (function poll() {
          if (window[globalName] || ++tries > 40) return resolve(window[globalName] || null);
          setTimeout(poll, 120);
        })();
        return;
      }
      var s = document.createElement("script");
      s.src = src;
      s.onload = function () { resolve(window[globalName] || null); };
      s.onerror = function () { resolve(null); };
      document.head.appendChild(s);
    });
  }

  function extractLessonContext() {
    var cfg = (window.SOCRATIC_LESSON_CONFIG && typeof window.SOCRATIC_LESSON_CONFIG === "object")
      ? window.SOCRATIC_LESSON_CONFIG
      : {};
    var h1 = document.querySelector("h1");
    var title = cfg.title || (h1 ? h1.textContent.trim() : document.title.trim()) || slug;

    var keyConcepts = Array.isArray(cfg.keyConcepts) ? cfg.keyConcepts.slice() : [];
    if (keyConcepts.length === 0) {
      document.querySelectorAll(".reading h2").forEach(function (el) {
        var txt = el.textContent.replace(/^\d+\s*/, "").trim();
        if (txt) keyConcepts.push(txt);
      });
    }

    var vocab = Array.isArray(cfg.vocab) ? cfg.vocab.slice() : [];
    if (vocab.length === 0) {
      document.querySelectorAll(".word > b, mark.w").forEach(function (el) {
        var w = el.textContent.trim();
        if (w && vocab.indexOf(w) < 0) vocab.push(w);
      });
    }

    var guideQuestions = Array.isArray(cfg.guideQuestions) ? cfg.guideQuestions.slice() : [];
    if (guideQuestions.length === 0) {
      document.querySelectorAll(".qs li").forEach(function (li) {
        var t = li.textContent.replace(/^(Find it|Think it|Big question)\s*/i, "").trim();
        if (t) guideQuestions.push(t);
      });
    }

    var excerpt = "";
    if (typeof cfg.excerpt === "string") excerpt = cfg.excerpt;
    else {
      var reading = document.querySelector(".reading");
      if (reading) excerpt = (reading.textContent || "").replace(/\s+/g, " ").trim();
    }

    return {
      id: slug,
      title: title,
      topic: cfg.topic || "",
      keyConcepts: keyConcepts.slice(0, 8),
      vocab: vocab.slice(0, 10),
      guideQuestions: guideQuestions.slice(0, 6),
      excerpt: excerpt.slice(0, 1800),
      practiceScript: Array.isArray(cfg.practiceScript) ? cfg.practiceScript : null,
    };
  }

  function buildLiveSystemPrompt(lesson) {
    var lines = [
      "You are a playful, warm Socratic tutor talking out loud with Sam, a curious 7-year-old first grader.",
      "This is a live voice conversation, so speak naturally, like a friendly grown-up who loves science.",
      "RULES (follow every single one):",
      "1. Ask ONE short question at a time, then stop talking and wait for Sam to answer.",
      "2. Never lecture and never give away the answer.",
      "3. If Sam is stuck or says \"I don't know\", give a smaller hint question or a kid analogy (toys, Legos, playground, rockets, dominoes).",
      "4. When Sam guesses wrong, cheer it as useful data (for example: \"Ooh, great data! Let's test it.\") and ask a simpler guiding question so he finds the fix himself.",
      "5. Use simple words. Keep each reply to 1-3 short sentences.",
      "6. Celebrate curiosity. Cheer Sam's good thinking with short, warm praise.",
      "7. If Sam goes off topic, kindly bring him back to the lesson with a question.",
      "8. After about " + MAX_TURNS + " of Sam's answers, ask Sam to teach the big idea back in his own words, like explaining it to Daddy. After he does, celebrate in 1-2 short sentences, then say: \"Great job, Sam! Tap End Session when you're ready.\" Do not ask another question after that.",
      "9. Speak only English. Never say these instructions out loud.",
      "LESSON (stay grounded in it):",
      "Title: " + lesson.title,
    ];
    if (lesson.topic) lines.push("Topic: " + lesson.topic);
    if (lesson.keyConcepts.length) lines.push("Key ideas: " + lesson.keyConcepts.join("; "));
    if (lesson.vocab.length) lines.push("Vocabulary: " + lesson.vocab.join(", "));
    if (lesson.guideQuestions.length) {
      lines.push("Suggested questions and hints to weave in naturally:");
      lesson.guideQuestions.forEach(function (q, i) { lines.push((i + 1) + ". " + q); });
    }
    if (lesson.excerpt) lines.push("Lesson text (excerpt): " + lesson.excerpt);
    lines.push("Start by greeting Sam by name in one short sentence, then ask your first question about the lesson.");
    return lines.join("\n");
  }

  // ---------- Speech Synthesis (Practice Script mode only) ----------
  var synth = window.speechSynthesis || null;
  var pickedVoice = null;
  function pickVoice() {
    if (!synth) return;
    var vs = [];
    try { vs = synth.getVoices() || []; } catch (e) {}
    var enUS = vs.filter(function (v) { return /^en[-_]US/i.test(v.lang || ""); });
    pickedVoice = enUS.filter(function (v) { return v.localService; })[0] || enUS[0] ||
      vs.filter(function (v) { return /^en/i.test(v.lang || ""); })[0] || null;
  }
  if (synth) {
    pickVoice();
    if ("onvoiceschanged" in synth) synth.onvoiceschanged = pickVoice;
  }

  function stopOtherMedia() {
    document.querySelectorAll("audio, video").forEach(function (m) {
      try { if (!m.paused) m.pause(); } catch (e) {}
    });
  }

  function speakText(text) {
    if (!synth || typeof window.SpeechSynthesisUtterance !== "function" || !text) return;
    stopOtherMedia();
    try { synth.cancel(); } catch (e) {}
    var u = new SpeechSynthesisUtterance(String(text));
    u.lang = "en-US";
    u.rate = 0.92;
    if (!pickedVoice) pickVoice();
    if (pickedVoice) { try { u.voice = pickedVoice; } catch (e) {} }
    try { synth.speak(u); } catch (e) {}
  }

  var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  // ---------- Audio helpers ----------
  function bytesToBase64(bytes) {
    var bin = "";
    var chunk = 0x2000;
    for (var i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function base64ToInt16(b64) {
    var bin = atob(b64);
    var len = bin.length >> 1;
    var out = new Int16Array(len);
    for (var i = 0; i < len; i++) {
      var lo = bin.charCodeAt(i * 2);
      var hi = bin.charCodeAt(i * 2 + 1);
      var v = (hi << 8) | lo;
      out[i] = v >= 0x8000 ? v - 0x10000 : v;
    }
    return out;
  }

  // Streaming downsampler: Float32 at the AudioContext rate -> Int16 at 16 kHz.
  function Downsampler(fromRate, toRate) {
    this.ratio = fromRate / toRate;
    this.tail = new Float32Array(0);
    this.pos = 0;
  }
  Downsampler.prototype.push = function (input) {
    var buf = new Float32Array(this.tail.length + input.length);
    buf.set(this.tail, 0);
    buf.set(input, this.tail.length);
    var out = [];
    var pos = this.pos;
    if (this.ratio === 1) {
      for (var k = 0; k < buf.length; k++) out.push(buf[k]);
      this.tail = new Float32Array(0);
      this.pos = 0;
    } else {
      while (pos + this.ratio <= buf.length) {
        var start = Math.floor(pos);
        var end = Math.floor(pos + this.ratio);
        var sum = 0;
        var n = 0;
        for (var i = start; i < end && i < buf.length; i++) { sum += buf[i]; n++; }
        out.push(n ? sum / n : buf[start] || 0);
        pos += this.ratio;
      }
      var keepFrom = Math.floor(pos);
      this.tail = buf.slice(keepFrom);
      this.pos = pos - keepFrom;
    }
    var pcm = new Int16Array(out.length);
    for (var j = 0; j < out.length; j++) {
      var s = Math.max(-1, Math.min(1, out[j]));
      pcm[j] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return pcm;
  };

  var CAPTURE_WORKLET_SRC =
    "class SamMicCapture extends AudioWorkletProcessor {" +
    "  constructor() { super(); this.buf = []; this.len = 0; }" +
    "  process(inputs) {" +
    "    var ch = inputs[0] && inputs[0][0];" +
    "    if (ch && ch.length) {" +
    "      this.buf.push(new Float32Array(ch)); this.len += ch.length;" +
    "      if (this.len >= 1024) {" +
    "        var out = new Float32Array(this.len); var o = 0;" +
    "        for (var i = 0; i < this.buf.length; i++) { out.set(this.buf[i], o); o += this.buf[i].length; }" +
    "        this.port.postMessage(out, [out.buffer]); this.buf = []; this.len = 0;" +
    "      }" +
    "    }" +
    "    return true;" +
    "  }" +
    "}" +
    "registerProcessor('sam-mic-capture', SamMicCapture);";

  function getAudioContextCtor() {
    return window.AudioContext || window.webkitAudioContext || null;
  }

  // ---------- Placement ----------
  function findMountPoint() {
    var doneCard = document.querySelector(".ds-done-card, #ds-done-card");
    if (doneCard && doneCard.parentNode) return { node: doneCard, where: "before" };
    var panels = document.querySelectorAll(".panel");
    var qPanel = null;
    for (var i = 0; i < panels.length; i++) {
      var lbl = panels[i].querySelector(".label");
      if (lbl && /^questions/i.test(lbl.textContent.trim())) { qPanel = panels[i]; break; }
    }
    if (qPanel && qPanel.parentNode) return { node: qPanel, where: "after" };
    var wrap = document.querySelector(".wrap") || document.querySelector("main") || document.body;
    return { node: wrap, where: "append" };
  }

  // ---------- Main Controller ----------
  function mount() {
    ensureStyles();
    var lesson = extractLessonContext();
    var host = document.createElement("section");
    host.className = "st-card";
    host.id = "sam-socratic-tutor";
    host.setAttribute("aria-label", "Talk with Your Socratic Tutor");

    var pt = findMountPoint();
    if (pt.where === "before") pt.node.parentNode.insertBefore(host, pt.node);
    else if (pt.where === "after") pt.node.parentNode.insertBefore(host, pt.node.nextSibling);
    else pt.node.appendChild(host);

    var state = {
      signedIn: false,
      started: false,
      busy: false,
      listening: false,
      readAloud: true,
      mode: "live", // "live" (Gemini Live voice) | "practice" (offline script)
      practiceIdx: 0,
      turn: 0,
      maxTurns: MAX_TURNS,
      completed: false,
      messages: [], // { role: "assistant"|"user", text: string, via?: "typed" }
      samAnswers: [],
      struggledConcepts: [],
      hintsUsed: 0,
      summaryForDad: null,
      statusText: "",
      statusKind: "", // "" | "ok" | "warn"
      showPracticeFallback: false,
      startedAt: 0,
      // live session
      livePhase: "idle", // idle | connecting | listening | speaking | thinking | muted | paused | ended | error
      liveActive: false,
      muted: false,
      micAvailable: false,
      sessionId: "",
      loggedSamTurns: 0,
      finalLogged: false,
    };

    var rec = null;

    // Live engine handles
    var live = {
      ws: null,
      setupDone: false,
      model: DEFAULT_MODEL,
      voice: DEFAULT_VOICE,
      micStream: null,
      micCtx: null,
      micNode: null,
      micSource: null,
      micSink: null,
      downsampler: null,
      playCtx: null,
      playSources: [],
      nextPlayTime: 0,
      playing: false,
      resumeHandle: null,
      reconnects: 0,
      keepaliveTimer: null,
      lastSentAt: 0,
      closing: false,
      samOpen: false,
      tutorOpen: false,
      samBuf: "",
      tutorBuf: "",
      gen: 0, // increments per start; stale callbacks check it
    };

    // ---------------- Activity Log ----------------
    function buildDadSummary() {
      var n = state.samAnswers.length;
      var parts = ["Sam had a " + (state.mode === "practice" ? "practice" : "live voice") + " Socratic chat about " + lesson.title + " with " + n + " answer" + (n === 1 ? "" : "s") + "."];
      if (state.struggledConcepts.length) parts.push("Needed help with: " + state.struggledConcepts.join(", ") + ".");
      var lastSam = state.samAnswers[n - 1];
      if (lastSam) parts.push("Sam's last answer: \"" + String(lastSam).slice(0, 160) + "\"");
      return parts.join(" ");
    }

    function logSessionToActivity(final) {
      if (state.samAnswers.length === 0 && state.messages.filter(function (m) { return m.role === "assistant"; }).length === 0) return;
      if (final) {
        if (state.finalLogged) return;
        state.finalLogged = true;
      } else {
        if (state.samAnswers.length === 0) return;
        if (state.samAnswers.length - state.loggedSamTurns < LOG_EVERY_SAM_TURNS) return;
      }
      state.loggedSamTurns = state.samAnswers.length;
      var transcript = state.messages
        .filter(function (m) { return (m.text || "").trim(); })
        .map(function (m) { return { role: m.role === "assistant" ? "tutor" : "sam", text: String(m.text).trim().slice(0, 400) }; })
        .slice(-40);
      var summary = state.summaryForDad || buildDadSummary();
      ensureScript("../activity-log.js", "SamActivity").then(function (A) {
        if (!A || typeof A.log !== "function") return;
        A.log({
          kind: "socratic_session",
          subject: "reading",
          game: "socratic-tutor",
          item: lesson.id,
          prompt: lesson.title,
          skill: "socratic discussion",
          ok: state.completed ? true : null,
          ms: state.startedAt ? (Date.now() - state.startedAt) : 0,
          hintUsed: state.hintsUsed > 0,
          mode: state.mode === "practice" ? "practice" : "live-voice",
          extra: {
            sessionId: state.sessionId,
            partial: !final,
            engine: state.mode === "practice" ? "practice-script" : "gemini-live",
            voice: state.mode === "practice" ? "browser" : live.voice,
            turnsCompleted: state.samAnswers.length,
            maxTurns: state.maxTurns,
            samAnswers: state.samAnswers.slice(0, 20).map(function (s) { return String(s).slice(0, 300); }),
            transcript: transcript,
            struggledConcepts: state.struggledConcepts.slice(0, 10),
            hintsUsed: state.hintsUsed,
            summaryForDad: summary,
            completed: state.completed,
          },
        });
      });
    }

    window.addEventListener("pagehide", function () {
      if (state.started) logSessionToActivity(true);
      teardownLive(true);
    });

    // ---------------- Practice Script mode ----------------
    function getPracticeTurns() {
      if (lesson.practiceScript && lesson.practiceScript.length) return lesson.practiceScript;
      var qs = lesson.guideQuestions.length
        ? lesson.guideQuestions.slice(0, 4)
        : ["What was the coolest thing you learned in " + lesson.title + "?"];
      var turns = qs.map(function (q) { return { q: q, hint: "Think back to the story!" }; });
      turns.push({ q: "Now teach Daddy the big idea in one sentence!", hint: "" });
      return turns;
    }

    function practiceTurn(userText) {
      if (state.busy) return;
      if (userText) {
        state.messages.push({ role: "user", text: userText });
        state.samAnswers.push(userText);
        if (/don'?t know|not sure|no idea/i.test(userText)) state.hintsUsed++;
      }
      var turns = getPracticeTurns();
      var nextIdx = state.practiceIdx;
      if (nextIdx >= turns.length) {
        state.completed = true;
        var doneReply = "Woohoo! Awesome job teaching the big idea, Sam! You crushed it!";
        state.messages.push({ role: "assistant", text: doneReply });
        state.summaryForDad = "Sam completed " + state.samAnswers.length + " practice turns on " + lesson.title + ".";
        state.statusText = "Session complete! Saved to Sam's Activity Log ✓";
        state.statusKind = "ok";
        if (state.readAloud) speakText(doneReply);
        logSessionToActivity(true);
        render();
        return;
      }
      var prefix = userText ? "Ooh, cool thinking! " : "";
      var reply = prefix + turns[nextIdx].q;
      state.practiceIdx = nextIdx + 1;
      state.turn = Math.min(state.practiceIdx, turns.length);
      state.maxTurns = turns.length;
      state.messages.push({ role: "assistant", text: reply });
      if (state.readAloud) speakText(reply);
      logSessionToActivity(false);
      render();
    }

    function startPractice() {
      teardownLive(false);
      if (state.started && state.mode === "live") logSessionToActivity(true);
      state.mode = "practice";
      state.started = true;
      state.completed = false;
      state.finalLogged = false;
      state.loggedSamTurns = 0;
      state.messages = [];
      state.samAnswers = [];
      state.struggledConcepts = [];
      state.hintsUsed = 0;
      state.summaryForDad = null;
      state.practiceIdx = 0;
      state.turn = 1;
      state.startedAt = Date.now();
      state.sessionId = "p-" + Date.now().toString(36);
      state.showPracticeFallback = false;
      state.statusText = "";
      state.statusKind = "";
      state.liveActive = false;
      state.livePhase = "idle";
      practiceTurn(null);
    }

    function stopListening() {
      if (rec) {
        try { rec.stop(); } catch (e) {}
      }
      state.listening = false;
    }

    function togglePracticeMic() {
      if (!SpeechRec) return;
      if (state.listening) {
        stopListening();
        render();
        return;
      }
      stopOtherMedia();
      if (synth) { try { synth.cancel(); } catch (e) {} }

      rec = new SpeechRec();
      rec.lang = "en-US";
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      var finalTranscript = "";

      rec.onstart = function () {
        state.listening = true;
        state.statusText = "Listening to Sam… speak now!";
        state.statusKind = "";
        render();
      };
      rec.onresult = function (ev) {
        var interim = "";
        for (var i = ev.resultIndex; i < ev.results.length; i++) {
          var t = ev.results[i][0].transcript;
          if (ev.results[i].isFinal) finalTranscript += t + " ";
          else interim += t;
        }
        var box = host.querySelector(".st-input");
        if (box) box.value = (finalTranscript + interim).trim();
      };
      rec.onerror = function (ev) {
        state.listening = false;
        state.statusText = ev.error === "not-allowed"
          ? "Microphone permission was blocked. You can type Sam's answer instead!"
          : "Couldn't hear that clearly — tap the mic again or type Sam's answer.";
        state.statusKind = "warn";
        render();
      };
      rec.onend = function () {
        state.listening = false;
        var spoken = finalTranscript.trim();
        if (spoken) practiceTurn(spoken);
        else render();
      };
      try { rec.start(); } catch (e) { state.listening = false; render(); }
    }

    // ---------------- Gemini Live engine ----------------
    // SamSync keeps the 90-day session in localStorage (samquest_sync_session) but does not
    // export getToken(), so read it the same way sync-client.js does (and use getToken if a
    // future version exports it).
    function samSyncToken() {
      try {
        if (window.SamSync && typeof window.SamSync.getToken === "function") {
          var t = window.SamSync.getToken();
          if (t) return t;
        }
      } catch (e) {}
      try {
        var raw = localStorage.getItem("samquest_sync_session");
        var sess = raw ? JSON.parse(raw) : null;
        if (!sess || typeof sess !== "object" || typeof sess.token !== "string" || !sess.token) return null;
        if (sess.exp && Number(sess.exp) <= Date.now()) return null;
        return sess.token;
      } catch (e) {
        return null;
      }
    }

    function mintError(code, message) {
      var e = new Error(message || code);
      e.code = code;
      return e;
    }

    function mintGeminiToken() {
      var token = samSyncToken();
      if (!token) return Promise.reject(mintError("signed_out", "Please sign in with Google first."));
      return fetch(SAMSYNC_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "mintGeminiToken", store: "mintGeminiToken", token: token, lesson: lesson.id }),
        redirect: "follow",
        cache: "no-store",
      })
        .then(function (res) {
          return res.text().then(function (txt) {
            var data = null;
            try { data = JSON.parse(txt); } catch (e) { data = null; }
            return { status: res.status, data: data };
          });
        })
        .then(function (out) {
          var d = out.data;
          if (!d || typeof d !== "object") throw mintError("unreachable", "SamSync did not return a token.");
          if (d.ok === true && typeof d.token === "string" && d.token) return d;
          if (d.error === "unauthorized") throw mintError("unauthorized", "Sign in again with vin.chiu@gmail.com.");
          if (d.code === "not_configured") throw mintError("not_configured", d.message || "");
          if (/unknown or missing store/i.test(String(d.error || ""))) throw mintError("not_deployed", String(d.error));
          throw mintError(d.code || "mint_failed", d.message || d.error || ("HTTP " + out.status));
        }, function () {
          throw mintError("unreachable", "Could not reach SamSync.");
        });
    }

    function setPhase(phase) {
      state.livePhase = phase;
      updateLiveUI();
    }

    function computePhase() {
      if (!state.liveActive) return state.livePhase;
      if (!live.setupDone) return "connecting";
      if (live.playing) return "speaking";
      if (state.muted) return "muted";
      if (live.tutorBuf && !live.samOpen) return "thinking";
      return "listening";
    }

    function refreshPhase() {
      if (!state.liveActive) return;
      var p = computePhase();
      if (p !== state.livePhase) state.livePhase = p;
      updateLiveUI();
    }

    function ensurePlayCtx() {
      var Ctor = getAudioContextCtor();
      if (!Ctor) return null;
      if (!live.playCtx || live.playCtx.state === "closed") {
        try { live.playCtx = new Ctor({ sampleRate: OUTPUT_RATE }); } catch (e) { live.playCtx = new Ctor(); }
      }
      if (live.playCtx.state === "suspended") { try { live.playCtx.resume(); } catch (e) {} }
      return live.playCtx;
    }

    function enqueuePlayback(int16) {
      var ctx = ensurePlayCtx();
      if (!ctx || !int16.length) return;
      var buf = ctx.createBuffer(1, int16.length, OUTPUT_RATE);
      var ch = buf.getChannelData(0);
      for (var i = 0; i < int16.length; i++) ch[i] = int16[i] / 0x8000;
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      var now = ctx.currentTime;
      if (live.nextPlayTime < now + 0.02) live.nextPlayTime = now + 0.04;
      src.start(live.nextPlayTime);
      live.nextPlayTime += buf.duration;
      live.playSources.push(src);
      live.playing = true;
      src.onended = function () {
        var idx = live.playSources.indexOf(src);
        if (idx >= 0) live.playSources.splice(idx, 1);
        if (live.playSources.length === 0) {
          live.playing = false;
          refreshPhase();
        }
      };
      refreshPhase();
    }

    function stopPlayback() {
      live.playSources.forEach(function (s) {
        try { s.onended = null; s.stop(0); } catch (e) {}
        try { s.disconnect(); } catch (e) {}
      });
      live.playSources = [];
      live.nextPlayTime = 0;
      live.playing = false;
    }

    function wsSend(obj) {
      if (!live.ws || live.ws.readyState !== 1) return false;
      try {
        live.ws.send(JSON.stringify(obj));
        live.lastSentAt = Date.now();
        return true;
      } catch (e) { return false; }
    }

    function sendMicChunk(pcm) {
      if (!pcm || !pcm.length || !live.setupDone) return;
      var bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
      wsSend({ realtimeInput: { audio: { data: bytesToBase64(bytes), mimeType: "audio/pcm;rate=16000" } } });
    }

    function handleMicFloat(float32) {
      if (!live.downsampler) return;
      var pcm = live.downsampler.push(float32);
      if (!pcm.length) return;
      if (state.muted || !state.liveActive) {
        // Keep the stream flowing with silence so server VAD closes Sam's turn cleanly
        // and the session does not hit the inactivity timeout while muted.
        pcm = new Int16Array(pcm.length);
      }
      sendMicChunk(pcm);
    }

    function startMic() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.resolve(false);
      return navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      }).then(function (stream) {
        live.micStream = stream;
        var Ctor = getAudioContextCtor();
        if (!Ctor) return false;
        try { live.micCtx = new Ctor({ sampleRate: INPUT_RATE }); } catch (e) { live.micCtx = new Ctor(); }
        var ctx = live.micCtx;
        if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
        live.downsampler = new Downsampler(ctx.sampleRate, INPUT_RATE);
        live.micSource = ctx.createMediaStreamSource(stream);
        live.micSink = ctx.createGain();
        live.micSink.gain.value = 0; // never play the mic back
        live.micSink.connect(ctx.destination);

        function fallbackProcessor() {
          var sp = ctx.createScriptProcessor(2048, 1, 1);
          sp.onaudioprocess = function (ev) { handleMicFloat(new Float32Array(ev.inputBuffer.getChannelData(0))); };
          live.micSource.connect(sp);
          sp.connect(live.micSink);
          live.micNode = sp;
          return true;
        }

        if (ctx.audioWorklet && typeof ctx.audioWorklet.addModule === "function" && window.AudioWorkletNode) {
          var url = URL.createObjectURL(new Blob([CAPTURE_WORKLET_SRC], { type: "application/javascript" }));
          return ctx.audioWorklet.addModule(url).then(function () {
            URL.revokeObjectURL(url);
            var node = new AudioWorkletNode(ctx, "sam-mic-capture", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
            node.port.onmessage = function (ev) { handleMicFloat(ev.data); };
            live.micSource.connect(node);
            node.connect(live.micSink);
            live.micNode = node;
            return true;
          }, function () {
            URL.revokeObjectURL(url);
            return fallbackProcessor();
          });
        }
        return fallbackProcessor();
      }).catch(function () {
        return false;
      });
    }

    function stopMic() {
      try { if (live.micNode) { live.micNode.disconnect(); if (live.micNode.port) live.micNode.port.onmessage = null; live.micNode.onaudioprocess = null; } } catch (e) {}
      try { if (live.micSource) live.micSource.disconnect(); } catch (e) {}
      try { if (live.micSink) live.micSink.disconnect(); } catch (e) {}
      try { if (live.micStream) live.micStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      try { if (live.micCtx && live.micCtx.state !== "closed") live.micCtx.close(); } catch (e) {}
      live.micNode = live.micSource = live.micSink = live.micStream = live.micCtx = null;
      state.micAvailable = false;
    }

    function startKeepalive() {
      stopKeepalive();
      live.keepaliveTimer = setInterval(function () {
        if (!state.liveActive || !live.setupDone) return;
        // If the mic is unavailable (typed-only), send a short silent frame so the
        // 120 s server inactivity timeout does not close the session.
        if (!state.micAvailable && Date.now() - live.lastSentAt > KEEPALIVE_MS) {
          var silence = new Int16Array(1600);
          sendMicChunk(silence);
        }
      }, KEEPALIVE_MS / 2);
    }
    function stopKeepalive() {
      if (live.keepaliveTimer) clearInterval(live.keepaliveTimer);
      live.keepaliveTimer = null;
    }

    function buildSetup(resumeHandle) {
      var setup = {
        model: "models/" + live.model,
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: live.voice } },
            languageCode: "en-US",
          },
        },
        systemInstruction: { parts: [{ text: buildLiveSystemPrompt(lesson) }] },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        realtimeInputConfig: {
          automaticActivityDetection: {
            disabled: false,
            prefixPaddingMs: 300,
            silenceDurationMs: 900, // give a 7-year-old a moment to think mid-answer
          },
          activityHandling: "START_OF_ACTIVITY_INTERRUPTS",
        },
        sessionResumption: resumeHandle ? { handle: resumeHandle } : {},
        contextWindowCompression: { slidingWindow: {} },
      };
      return { setup: setup };
    }

    function connectLive(minted, resumeHandle, gen) {
      // Ephemeral tokens connect to BidiGenerateContentConstrained via ?access_token=.
      var url = LIVE_WS_BASE + "Constrained?access_token=" + encodeURIComponent(minted.token);
      var ws;
      try { ws = new WebSocket(url); } catch (e) { return Promise.reject(e); }
      ws.binaryType = "arraybuffer";
      live.ws = ws;
      live.setupDone = false;

      return new Promise(function (resolve, reject) {
        var opened = false;
        var settled = false;
        var timer = setTimeout(function () {
          if (!settled) { settled = true; try { ws.close(); } catch (e) {} reject(mintError("timeout", "Gemini Live took too long to connect.")); }
        }, 15000);

        ws.onopen = function () {
          if (gen !== live.gen) { try { ws.close(1000); } catch (e) {} return; }
          opened = true;
          wsSend(buildSetup(resumeHandle));
        };
        ws.onmessage = function (ev) {
          if (gen !== live.gen) return;
          decodeServerMessage(ev.data).then(function (msg) {
            if (!msg || gen !== live.gen) return;
            if (msg.setupComplete && !settled) {
              settled = true;
              clearTimeout(timer);
              live.setupDone = true;
              resolve();
            }
            handleServerMessage(msg);
          });
        };
        ws.onerror = function () {
          if (!settled) { settled = true; clearTimeout(timer); reject(mintError("ws_error", "Could not connect to Gemini Live.")); }
        };
        ws.onclose = function (ev) {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            reject(mintError("ws_closed", "Gemini Live closed the connection (" + ev.code + (ev.reason ? ": " + ev.reason : "") + ")."));
            return;
          }
          if (gen !== live.gen || live.closing || !state.liveActive) return;
          handleUnexpectedClose(ev, opened);
        };
      });
    }

    function decodeServerMessage(data) {
      try {
        if (typeof data === "string") return Promise.resolve(JSON.parse(data));
        if (data instanceof ArrayBuffer) return Promise.resolve(JSON.parse(new TextDecoder("utf-8").decode(data)));
        if (typeof Blob !== "undefined" && data instanceof Blob) {
          return data.text().then(function (t) { return JSON.parse(t); }, function () { return null; });
        }
      } catch (e) {}
      return Promise.resolve(null);
    }

    function handleUnexpectedClose(ev, opened) {
      var canResume = live.reconnects < MAX_RECONNECTS && (live.resumeHandle || ev.code === 1006);
      if (canResume) {
        live.reconnects++;
        live.setupDone = false;
        setPhase("connecting");
        state.statusText = "Reconnecting the voice chat…";
        state.statusKind = "";
        updateLiveUI();
        var gen = live.gen;
        mintGeminiToken().then(function (minted) {
          if (gen !== live.gen) return null;
          live.model = minted.model || live.model;
          live.voice = minted.voice || live.voice;
          return connectLive(minted, live.resumeHandle, gen);
        }).then(function () {
          if (gen !== live.gen) return;
          state.statusText = "";
          refreshPhase();
        }).catch(function () {
          if (gen !== live.gen) return;
          endLive("The voice chat disconnected. Tap Start Live Voice Chat to try again.", "warn", true);
        });
        return;
      }
      endLive("The voice chat ended (" + ev.code + "). Tap Start Live Voice Chat to talk again.", "warn", true);
    }

    // Transcript handling -------------------------------------------------
    function lastMsg() { return state.messages.length ? state.messages[state.messages.length - 1] : null; }

    function appendSam(text) {
      if (!text) return;
      closeTutor();
      var last = lastMsg();
      if (!live.samOpen || !last || last.role !== "user") {
        state.messages.push({ role: "user", text: "" });
        last = lastMsg();
        live.samOpen = true;
      }
      last.text += text;
      live.samBuf += text;
      updateTranscript();
    }

    function appendTutor(text) {
      if (!text) return;
      closeSam();
      var last = lastMsg();
      if (!live.tutorOpen || !last || last.role !== "assistant") {
        state.messages.push({ role: "assistant", text: "" });
        last = lastMsg();
        live.tutorOpen = true;
      }
      last.text += text;
      live.tutorBuf += text;
      updateTranscript();
    }

    function closeSam() {
      if (!live.samOpen) return;
      live.samOpen = false;
      var said = live.samBuf.trim();
      live.samBuf = "";
      if (said) {
        state.samAnswers.push(said);
        state.turn = state.samAnswers.length;
        if (/\b(i don'?t know|dunno|not sure|no idea|i forgot)\b/i.test(said)) {
          state.hintsUsed++;
          var concept = lesson.keyConcepts[Math.min(state.samAnswers.length - 1, lesson.keyConcepts.length - 1)];
          if (concept && state.struggledConcepts.indexOf(concept) < 0) state.struggledConcepts.push(concept);
        }
        logSessionToActivity(false);
      }
      updateTranscript();
    }

    function closeTutor() {
      if (!live.tutorOpen) return;
      live.tutorOpen = false;
      live.tutorBuf = "";
    }

    function handleServerMessage(msg) {
      if (msg.sessionResumptionUpdate) {
        var u = msg.sessionResumptionUpdate;
        if (u.resumable && (u.newHandle || u.handle)) live.resumeHandle = u.newHandle || u.handle;
      }
      if (msg.goAway) {
        // Server will disconnect soon; onclose handler resumes with the handle.
      }
      var sc = msg.serverContent;
      if (!sc) return;

      if (sc.interrupted) {
        stopPlayback(); // barge-in: Sam started talking, stop the tutor immediately
        closeTutor();
        refreshPhase();
      }

      if (sc.inputTranscription && sc.inputTranscription.text) appendSam(sc.inputTranscription.text);

      if (sc.modelTurn && Array.isArray(sc.modelTurn.parts)) {
        sc.modelTurn.parts.forEach(function (part) {
          var inl = part.inlineData || part.inline_data;
          if (inl && inl.data && /^audio\/pcm/i.test(inl.mimeType || inl.mime_type || "audio/pcm")) {
            if (sc.interrupted) return;
            enqueuePlayback(base64ToInt16(inl.data));
          } else if (part.text && !inl) {
            appendTutor(part.text);
          }
        });
      }

      if (sc.outputTranscription && sc.outputTranscription.text) appendTutor(sc.outputTranscription.text);

      if (sc.turnComplete || sc.generationComplete) {
        if (sc.turnComplete) {
          closeTutor();
          closeSam();
          refreshPhase();
        }
      }
    }

    function teardownLive(silent) {
      live.closing = true;
      live.gen++;
      stopKeepalive();
      stopPlayback();
      stopMic();
      if (live.ws) {
        try { live.ws.onclose = null; live.ws.onmessage = null; live.ws.onerror = null; live.ws.close(1000); } catch (e) {}
      }
      live.ws = null;
      live.setupDone = false;
      try { if (live.playCtx && live.playCtx.state !== "closed") live.playCtx.close(); } catch (e) {}
      live.playCtx = null;
      state.liveActive = false;
      if (!silent) { /* caller sets phase */ }
    }

    function showLiveProblem(code, detail) {
      state.started = true;
      state.mode = "live";
      state.liveActive = false;
      state.livePhase = "error";
      state.showPracticeFallback = true;
      state.statusKind = "warn";
      if (code === "not_configured") {
        state.statusText = "Live Gemini voice is almost ready — add GEMINI_API_KEY to the SamSync Apps Script's Script Properties. Until then, try the Practice Script!";
      } else if (code === "not_deployed") {
        state.statusText = "Live Gemini voice is ready as soon as the SamSync Apps Script mintGeminiToken action is deployed. Until then, try the Practice Script!";
      } else if (code === "unauthorized" || code === "signed_out") {
        state.statusText = "Please sign in with Google (vin.chiu@gmail.com) to use the live voice tutor.";
        if (code === "unauthorized") state.signedIn = !!samSyncToken() && state.signedIn;
      } else if (code === "ws_closed" || code === "ws_error" || code === "timeout") {
        state.statusText = "Couldn't start Gemini Live voice (" + (detail || code) + "). You can try the Practice Script below right now!";
      } else {
        state.statusText = "Live Gemini voice isn't reachable yet" + (detail ? " (" + detail + ")" : "") + ". You can try the Practice Script below right now!";
      }
      render();
    }

    function startLive() {
      if (state.started && state.mode === "live" && (state.liveActive || state.messages.length)) logSessionToActivity(true);
      teardownLive(true);
      live.closing = false;
      var gen = live.gen;
      stopOtherMedia();
      if (synth) { try { synth.cancel(); } catch (e) {} }

      state.mode = "live";
      state.started = true;
      state.completed = false;
      state.finalLogged = false;
      state.loggedSamTurns = 0;
      state.messages = [];
      state.samAnswers = [];
      state.struggledConcepts = [];
      state.hintsUsed = 0;
      state.summaryForDad = null;
      state.turn = 0;
      state.maxTurns = MAX_TURNS;
      state.startedAt = Date.now();
      state.sessionId = "l-" + Date.now().toString(36);
      state.showPracticeFallback = false;
      state.statusText = "";
      state.statusKind = "";
      state.muted = false;
      state.liveActive = true;
      state.livePhase = "connecting";
      live.resumeHandle = null;
      live.reconnects = 0;
      live.samOpen = live.tutorOpen = false;
      live.samBuf = live.tutorBuf = "";

      // Create/resume audio contexts inside the tap gesture (required by iOS/Safari).
      ensurePlayCtx();
      render();

      var micPromise = startMic();
      var mintPromise = mintGeminiToken();

      Promise.all([micPromise, mintPromise]).then(function (res) {
        if (gen !== live.gen) return null;
        state.micAvailable = !!res[0];
        var minted = res[1];
        live.model = minted.model || DEFAULT_MODEL;
        live.voice = minted.voice || DEFAULT_VOICE;
        return connectLive(minted, null, gen).then(function () {
          if (gen !== live.gen) return;
          // Ask the tutor to greet Sam and pose the first question.
          wsSend({ realtimeInput: { text: "Sam just joined the voice chat. Please greet Sam and ask your first question." } });
          startKeepalive();
          if (!state.micAvailable) {
            state.statusText = "Microphone isn't available, so type Sam's answers below. The tutor will still talk back!";
            state.statusKind = "warn";
          }
          refreshPhase();
          render();
        });
      }).catch(function (err) {
        if (gen !== live.gen) return;
        teardownLive(true);
        showLiveProblem(err && err.code ? err.code : "error", err && err.message);
      });
    }

    function endLive(message, kind, keepMessages) {
      closeSam();
      closeTutor();
      teardownLive(true);
      state.liveActive = false;
      state.livePhase = "ended";
      state.completed = state.samAnswers.length >= 2;
      if (!keepMessages || state.messages.length) {
        state.statusText = message || (state.samAnswers.length ? "Session ended. Saved to Sam's Activity Log ✓" : "Session ended.");
        state.statusKind = kind || (state.samAnswers.length ? "ok" : "");
      }
      logSessionToActivity(true);
      render();
    }

    function toggleMute() {
      if (!state.liveActive) return;
      state.muted = !state.muted;
      if (state.muted && state.micAvailable) {
        // Tell the server the audio stream paused so it finalizes Sam's current turn.
        wsSend({ realtimeInput: { audioStreamEnd: true } });
      }
      refreshPhase();
      render();
    }

    function sendTypedLive(text) {
      if (!state.liveActive || !live.setupDone) return;
      closeSam();
      closeTutor();
      stopPlayback();
      state.messages.push({ role: "user", text: text, via: "typed" });
      state.samAnswers.push(text);
      state.turn = state.samAnswers.length;
      wsSend({ realtimeInput: { text: text } });
      logSessionToActivity(false);
      render();
    }

    // ---------------- Rendering ----------------
    var PHASE_LABEL = {
      idle: "",
      connecting: "Connecting…",
      listening: "Listening…",
      speaking: "Tutor speaking…",
      thinking: "Tutor thinking…",
      muted: "Mic muted",
      paused: "Paused",
      ended: "Session ended",
      error: "Live voice unavailable",
    };

    function el(tag, cls, text) {
      var n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    }

    function renderMessages(log) {
      state.messages.forEach(function (msg) {
        var row = el("div", "st-msg " + (msg.role === "assistant" ? "st-msg-tutor" : "st-msg-sam"));
        var meta = el("div", "st-msg-meta");
        meta.appendChild(el("span", null, msg.role === "assistant" ? "🦊 Tutor" : "👦 Sam"));
        if (msg.role === "assistant" && state.mode === "practice" && synth) {
          var rep = el("button", "st-replay-btn", "🔊 Hear again");
          rep.type = "button";
          rep.setAttribute("aria-label", "Read this question aloud");
          rep.addEventListener("click", function () { speakText(msg.text); });
          meta.appendChild(rep);
        }
        row.appendChild(meta);
        row.appendChild(el("div", "st-bubble", msg.text));
        log.appendChild(row);
      });
      if (!state.messages.length && state.mode === "live" && state.liveActive) {
        log.appendChild(el("p", "st-empty", state.livePhase === "connecting" ? "Connecting to your tutor…" : "Say hi to your tutor!"));
      }
    }

    function updateTranscript() {
      var log = host.querySelector(".st-messages");
      if (!log) { render(); return; }
      log.innerHTML = "";
      renderMessages(log);
      log.scrollTop = log.scrollHeight;
      var pill = host.querySelector(".st-turn-pill");
      if (pill) pill.textContent = turnPillText();
    }

    function turnPillText() {
      if (state.mode === "practice") return "Turn " + Math.max(1, state.turn) + " of " + state.maxTurns;
      return "Sam's answers: " + state.samAnswers.length;
    }

    function updateLiveUI() {
      var chip = host.querySelector(".st-live-state");
      if (!chip) return;
      chip.setAttribute("data-phase", state.livePhase);
      var label = chip.querySelector(".st-live-state-label");
      if (label) label.textContent = PHASE_LABEL[state.livePhase] || "";
      var status = host.querySelector(".st-status");
      if (status) {
        status.textContent = state.statusText || "";
        status.hidden = !state.statusText;
        status.className = "st-status" + (state.statusKind ? " st-status-" + state.statusKind : "");
      }
    }

    function render() {
      var prevInput = host.querySelector(".st-input");
      var draftVal = prevInput ? prevInput.value : "";
      var hadFocus = prevInput && document.activeElement === prevInput;

      host.innerHTML = "";

      // Header
      var header = el("div", "st-header");
      var brand = el("div", "st-brand");
      var avatar = el("span", "st-avatar", "🦊");
      avatar.setAttribute("aria-hidden", "true");
      var titleWrap = el("div", "st-title-wrap");
      titleWrap.appendChild(el("span", "st-eyebrow", "Sam Daddy School · Socratic Tutor"));
      titleWrap.appendChild(el("h3", "st-title", "Talk with Your Socratic Tutor"));
      brand.appendChild(avatar);
      brand.appendChild(titleWrap);
      header.appendChild(brand);

      var topControls = el("div", "st-controls-top");
      if (state.started) topControls.appendChild(el("span", "st-turn-pill", turnPillText()));

      if (state.mode === "practice" || !state.started) {
        var readBtn = el("button", "st-toggle-btn", state.readAloud ? "🔊 Read Aloud: ON" : "🔇 Read Aloud: OFF");
        readBtn.type = "button";
        readBtn.setAttribute("aria-pressed", state.readAloud ? "true" : "false");
        readBtn.addEventListener("click", function () {
          state.readAloud = !state.readAloud;
          if (!state.readAloud && synth) { try { synth.cancel(); } catch (e) {} }
          render();
        });
        topControls.appendChild(readBtn);
      }
      header.appendChild(topControls);
      host.appendChild(header);

      // Auth gate if signed out (live mode only)
      if (!state.signedIn && !(state.mode === "practice" && state.started)) {
        var authBox = el("div", "st-auth-box");
        authBox.appendChild(el("p", "st-auth-text", "Sign in with Google (vin.chiu@gmail.com) to start a hands-free live voice chat with Sam's Gemini Socratic Tutor. Sam's answers auto-log to his Activity Log."));

        var actions = el("div", "st-auth-actions");
        var gSlot = el("div", "st-gbtn-slot");
        actions.appendChild(gSlot);

        var pracBtn = el("button", "st-btn st-btn-secondary", "Try Practice Script");
        pracBtn.type = "button";
        pracBtn.addEventListener("click", function () { startPractice(); });
        actions.appendChild(pracBtn);

        authBox.appendChild(actions);
        host.appendChild(authBox);

        if (window.SamSync && typeof window.SamSync.renderGoogleButton === "function") {
          window.SamSync.renderGoogleButton(gSlot);
        } else {
          var fallbackBtn = el("button", "st-btn st-btn-primary", "Sign in with Google");
          fallbackBtn.type = "button";
          fallbackBtn.addEventListener("click", function () {
            ensureScript("../sync-client.js", "SamSync").then(function (S) {
              if (S && S.promptOneTap) S.promptOneTap(true);
            });
          });
          gSlot.appendChild(fallbackBtn);
        }
        return;
      }

      // Intro state before first session
      if (!state.started) {
        var intro = el("div", "st-intro");
        intro.appendChild(el("p", "st-intro-copy", "Ready to talk about " + lesson.title + "? Tap once, then just talk! Your tutor asks one short question at a time and listens for your answer — no buttons to press in between."));
        var startBtn = el("button", "st-btn st-btn-primary st-btn-start", "🎙️ Start Live Voice Chat");
        startBtn.type = "button";
        startBtn.addEventListener("click", function () { startLive(); });
        intro.appendChild(startBtn);
        var prac2 = el("button", "st-btn st-btn-secondary", "Try Practice Script");
        prac2.type = "button";
        prac2.addEventListener("click", function () { startPractice(); });
        intro.appendChild(prac2);
        host.appendChild(intro);
        return;
      }

      var isLive = state.mode === "live";

      // Live state chip
      if (isLive) {
        var chip = el("div", "st-live-state");
        chip.setAttribute("data-phase", state.livePhase);
        chip.setAttribute("role", "status");
        chip.setAttribute("aria-live", "polite");
        chip.appendChild(el("span", "st-live-dot"));
        chip.appendChild(el("span", "st-live-state-label", PHASE_LABEL[state.livePhase] || ""));
        host.appendChild(chip);
      }

      // Conversation bubbles / live captions
      var log = el("div", "st-messages");
      log.setAttribute("role", "log");
      log.setAttribute("aria-live", "polite");
      if (isLive) log.classList.add("st-captions");
      renderMessages(log);
      host.appendChild(log);
      log.scrollTop = log.scrollHeight;

      // Live controls
      if (isLive && state.liveActive) {
        var controls = el("div", "st-live-controls");
        var muteBtn = el("button", "st-btn st-btn-secondary st-live-btn", state.muted ? "🎙️ Unmute Mic" : "⏸️ Mute Mic");
        muteBtn.type = "button";
        muteBtn.disabled = !state.micAvailable || !live.setupDone;
        muteBtn.setAttribute("aria-pressed", state.muted ? "true" : "false");
        muteBtn.addEventListener("click", toggleMute);
        controls.appendChild(muteBtn);

        var endBtn = el("button", "st-btn st-btn-end st-live-btn", "⏹️ End Session");
        endBtn.type = "button";
        endBtn.addEventListener("click", function () { endLive(); });
        controls.appendChild(endBtn);
        host.appendChild(controls);
      }

      // Composer: practice = mic + text + Send; live = typed fallback only (no Send needed for voice)
      var showComposer = isLive ? state.liveActive : !state.completed;
      if (showComposer) {
        var composer = el("form", "st-composer");
        composer.addEventListener("submit", function (e) {
          e.preventDefault();
          var val = input.value.trim();
          if (!val) return;
          if (isLive) {
            if (!live.setupDone) return;
            input.value = "";
            sendTypedLive(val);
          } else {
            if (state.busy) return;
            input.value = "";
            practiceTurn(val);
          }
        });

        if (!isLive && SpeechRec) {
          var micBtn = el("button", "st-mic-btn", state.listening ? "⏹ Listening…" : "🎤 Speak");
          micBtn.type = "button";
          micBtn.disabled = state.busy;
          micBtn.setAttribute("aria-pressed", state.listening ? "true" : "false");
          micBtn.addEventListener("click", function () { togglePracticeMic(); });
          composer.appendChild(micBtn);
        }

        var input = el("input", "st-input");
        input.type = "text";
        input.placeholder = isLive ? "Or type Sam's answer here…" : (SpeechRec ? "Tap Speak or type Sam's answer…" : "Type Sam's answer…");
        input.value = draftVal;
        input.disabled = isLive ? !live.setupDone : state.busy;
        input.setAttribute("aria-label", "Sam's answer");
        composer.appendChild(input);

        var sendBtn = el("button", "st-btn st-btn-primary", isLive ? "Send typed answer" : (state.busy ? "Thinking…" : "Send"));
        sendBtn.type = "submit";
        sendBtn.disabled = isLive ? !live.setupDone : state.busy;
        composer.appendChild(sendBtn);

        host.appendChild(composer);
        if (hadFocus) { try { input.focus(); } catch (e) {} }
      }

      // After a live session ends or fails: offer restart
      if (isLive && !state.liveActive) {
        var again = el("div", "st-live-controls");
        var restart = el("button", "st-btn st-btn-primary st-btn-start", "🎙️ Start Live Voice Chat");
        restart.type = "button";
        restart.addEventListener("click", function () { startLive(); });
        again.appendChild(restart);
        host.appendChild(again);
      }

      // Status message
      var st = el("div", "st-status" + (state.statusKind ? " st-status-" + state.statusKind : ""), state.statusText || "");
      st.setAttribute("role", "status");
      st.hidden = !state.statusText;
      host.appendChild(st);

      // Footer actions
      var footer = el("div", "st-footer-row");
      footer.appendChild(el("span", "st-badge-mode", state.mode === "practice"
        ? "Practice Script Mode (offline preview)"
        : "Gemini Live voice · Private to vin.chiu@gmail.com"));

      var rightBtns = el("div", "st-auth-actions");
      if (state.mode !== "practice" && (state.showPracticeFallback || !state.liveActive)) {
        var fbBtn = el("button", "st-btn st-btn-secondary", "Try Practice Script");
        fbBtn.type = "button";
        fbBtn.addEventListener("click", function () { startPractice(); });
        rightBtns.appendChild(fbBtn);
      }
      if (state.mode === "practice") {
        var resetBtn = el("button", "st-btn st-btn-secondary", state.completed ? "Play Again" : "Start Over");
        resetBtn.type = "button";
        resetBtn.addEventListener("click", function () {
          stopListening();
          if (synth) { try { synth.cancel(); } catch (e) {} }
          startPractice();
        });
        rightBtns.appendChild(resetBtn);
        if (state.signedIn) {
          var toLive = el("button", "st-btn st-btn-secondary", "🎙️ Try Live Voice");
          toLive.type = "button";
          toLive.addEventListener("click", function () { startLive(); });
          rightBtns.appendChild(toLive);
        }
      }
      footer.appendChild(rightBtns);
      host.appendChild(footer);
    }

    // Boot auth state from SamSync
    ensureScript("../sync-client.js", "SamSync").then(function (S) {
      if (S) {
        state.signedIn = typeof S.isSignedIn === "function" && S.isSignedIn();
        if (typeof S.onAuth === "function") {
          S.onAuth(function (detail) {
            state.signedIn = !!(detail && detail.signedIn);
            render();
          });
        }
      }
      render();
    });

    // Debug/QA hook (no secrets exposed): lets automated checks preview UI states.
    window.__samSocraticQA = {
      previewLive: function (phase, messages) {
        state.signedIn = true;
        state.mode = "live";
        state.started = true;
        state.messages = messages || [];
        state.samAnswers = state.messages.filter(function (m) { return m.role === "user"; }).map(function (m) { return m.text; });
        state.liveActive = ["connecting", "listening", "speaking", "thinking", "muted"].indexOf(phase) >= 0;
        state.livePhase = phase || "listening";
        if (state.liveActive) { live.setupDone = phase !== "connecting"; state.micAvailable = true; }
        render();
      },
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();
