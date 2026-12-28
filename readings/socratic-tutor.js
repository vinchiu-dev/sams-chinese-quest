/* socratic-tutor.js — Live voice + text Gemini Socratic Tutor for Sam Daddy School
 * Powered by private Cloudflare Worker locked to vin.chiu@gmail.com.
 * Auto-logs session turns, Sam's answers, and trouble spots to Sam's Drive Activity Log.
 */
(function () {
  "use strict";
  if (window.__samSocraticInit) return;
  window.__samSocraticInit = true;

  var WORKER_URL = "https://sam-socratic-tutor.easymassagechair.workers.dev/api/socratic";
  var MAX_TURNS = 6;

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

    return {
      id: slug,
      title: title,
      topic: cfg.topic || "",
      keyConcepts: keyConcepts.slice(0, 8),
      vocab: vocab.slice(0, 10),
      guideQuestions: guideQuestions.slice(0, 6),
      practiceScript: Array.isArray(cfg.practiceScript) ? cfg.practiceScript : null,
    };
  }

  // ---------- Speech Synthesis (Read Aloud) ----------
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

  // ---------- Speech Recognition (Voice Input) ----------
  var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;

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
      mode: "live", // "live" | "practice"
      practiceIdx: 0,
      turn: 0,
      maxTurns: MAX_TURNS,
      completed: false,
      logged: false,
      messages: [], // { role: "assistant"|"user", text: string }
      samAnswers: [],
      struggledConcepts: [],
      hintsUsed: 0,
      summaryForDad: null,
      statusText: "",
      statusKind: "", // "" | "ok" | "warn"
      showPracticeFallback: false,
      startedAt: 0,
    };

    var rec = null;

    function logSessionToActivity(final) {
      if (state.logged) return;
      if (state.samAnswers.length === 0) return;
      if (!final && state.samAnswers.length < 2) return;
      state.logged = true;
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
          mode: state.mode,
          extra: {
            turnsCompleted: state.samAnswers.length,
            maxTurns: state.maxTurns,
            samAnswers: state.samAnswers.slice(0, 10),
            struggledConcepts: state.struggledConcepts.slice(0, 10),
            hintsUsed: state.hintsUsed,
            summaryForDad: state.summaryForDad,
            completed: state.completed,
          },
        });
      });
    }

    window.addEventListener("pagehide", function () { logSessionToActivity(false); });

    function getPracticeTurns() {
      if (lesson.practiceScript && lesson.practiceScript.length) return lesson.practiceScript;
      var qs = lesson.guideQuestions.length
        ? lesson.guideQuestions.slice(0, 4)
        : ["What was the coolest thing you learned in " + lesson.title + "?"];
      var turns = qs.map(function (q) { return { q: q, hint: "Think back to the story!" }; });
      turns.push({ q: "Now teach Daddy the big idea in one sentence!", hint: "" });
      return turns;
    }

    function sendTurnToWorker(userText) {
      if (state.busy) return;
      if (userText) {
        state.messages.push({ role: "user", text: userText });
        state.samAnswers.push(userText);
      }

      if (state.mode === "practice") {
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
        render();
        return;
      }

      var token = window.SamSync && typeof window.SamSync.getToken === "function" ? window.SamSync.getToken() : null;
      if (!token) {
        state.signedIn = false;
        state.statusText = "Please sign in with Google to chat with Gemini.";
        state.statusKind = "warn";
        render();
        return;
      }

      state.busy = true;
      state.statusText = "Thinking of the next question…";
      state.statusKind = "";
      state.showPracticeFallback = false;
      render();

      fetch(WORKER_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + token,
        },
        body: JSON.stringify({
          lesson: {
            id: lesson.id,
            title: lesson.title,
            topic: lesson.topic,
            keyConcepts: lesson.keyConcepts,
            vocab: lesson.vocab,
            guideQuestions: lesson.guideQuestions,
          },
          messages: state.messages,
          maxTurns: state.maxTurns,
        }),
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            return { ok: res.ok, status: res.status, data: data };
          });
        })
        .then(function (out) {
          state.busy = false;
          if (!out.ok) {
            if (out.status === 401 || out.status === 403) {
              state.statusText = out.data.error || "Sign in with vin.chiu@gmail.com to use the live Gemini tutor.";
              state.statusKind = "warn";
            } else if (out.data && out.data.code === "GEMINI_KEY_MISSING") {
              state.statusText = "Live Gemini is almost ready — add GEMINI_API_KEY to the Cloudflare Worker to unlock live AI replies.";
              state.statusKind = "warn";
              state.showPracticeFallback = true;
            } else {
              state.statusText = "Live Gemini backend isn't reachable yet (" + (out.status || "offline") + "). You can try the Practice Script below right now!";
              state.statusKind = "warn";
              state.showPracticeFallback = true;
            }
            render();
            return;
          }

          var d = out.data || {};
          if (d.needsHint) state.hintsUsed++;
          if (d.struggledConcept && state.struggledConcepts.indexOf(d.struggledConcept) < 0) {
            state.struggledConcepts.push(d.struggledConcept);
          }
          if (d.turn) state.turn = d.turn;
          if (d.maxTurns) state.maxTurns = d.maxTurns;
          if (d.summaryForDad) state.summaryForDad = d.summaryForDad;

          var replyText = d.reply || "What do you think happens next?";
          state.messages.push({ role: "assistant", text: replyText });
          if (state.readAloud) speakText(replyText);

          if (d.sessionComplete) {
            state.completed = true;
            state.statusText = "Awesome job, Sam! Logged to your Activity Log ✓";
            state.statusKind = "ok";
            logSessionToActivity(true);
          } else {
            state.statusText = "";
            state.statusKind = "";
          }
          render();
        })
        .catch(function () {
          state.busy = false;
          state.statusText = "Live Gemini backend isn't reachable yet. You can try the Practice Script below right now!";
          state.statusKind = "warn";
          state.showPracticeFallback = true;
          render();
        });
    }

    function startChat(mode) {
      state.mode = mode || "live";
      state.started = true;
      state.completed = false;
      state.logged = false;
      state.messages = [];
      state.samAnswers = [];
      state.struggledConcepts = [];
      state.hintsUsed = 0;
      state.summaryForDad = null;
      state.practiceIdx = 0;
      state.turn = 1;
      state.startedAt = Date.now();
      state.showPracticeFallback = false;
      sendTurnToWorker(null);
    }

    function stopListening() {
      if (rec) {
        try { rec.stop(); } catch (e) {}
      }
      state.listening = false;
    }

    function toggleMic(inputEl) {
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
        if (spoken) {
          sendTurnToWorker(spoken);
        } else {
          render();
        }
      };
      try { rec.start(); } catch (e) { state.listening = false; render(); }
    }

    function render() {
      var prevInput = host.querySelector(".st-input");
      var draftVal = prevInput ? prevInput.value : "";

      host.innerHTML = "";

      // Header
      var header = document.createElement("div");
      header.className = "st-header";

      var brand = document.createElement("div");
      brand.className = "st-brand";
      var avatar = document.createElement("span");
      avatar.className = "st-avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = "🦊";
      var titleWrap = document.createElement("div");
      titleWrap.className = "st-title-wrap";
      var eyebrow = document.createElement("span");
      eyebrow.className = "st-eyebrow";
      eyebrow.textContent = "Sam Daddy School · Socratic Tutor";
      var title = document.createElement("h3");
      title.className = "st-title";
      title.textContent = "Talk with Your Socratic Tutor";
      titleWrap.appendChild(eyebrow);
      titleWrap.appendChild(title);
      brand.appendChild(avatar);
      brand.appendChild(titleWrap);
      header.appendChild(brand);

      var topControls = document.createElement("div");
      topControls.className = "st-controls-top";

      if (state.started) {
        var turnPill = document.createElement("span");
        turnPill.className = "st-turn-pill";
        turnPill.textContent = "Turn " + Math.max(1, state.turn) + " of " + state.maxTurns;
        topControls.appendChild(turnPill);
      }

      var readBtn = document.createElement("button");
      readBtn.type = "button";
      readBtn.className = "st-toggle-btn";
      readBtn.setAttribute("aria-pressed", state.readAloud ? "true" : "false");
      readBtn.textContent = state.readAloud ? "🔊 Read Aloud: ON" : "🔇 Read Aloud: OFF";
      readBtn.addEventListener("click", function () {
        state.readAloud = !state.readAloud;
        if (!state.readAloud && synth) { try { synth.cancel(); } catch (e) {} }
        render();
      });
      topControls.appendChild(readBtn);
      header.appendChild(topControls);
      host.appendChild(header);

      // Auth gate if signed out
      if (!state.signedIn && state.mode === "live") {
        var authBox = document.createElement("div");
        authBox.className = "st-auth-box";
        var p = document.createElement("p");
        p.className = "st-auth-text";
        p.textContent = "Sign in with Google (vin.chiu@gmail.com) to start a live voice & text chat with Sam's Gemini Socratic Tutor. Sam's answers auto-log to his Activity Log.";
        authBox.appendChild(p);

        var actions = document.createElement("div");
        actions.className = "st-auth-actions";
        var gSlot = document.createElement("div");
        gSlot.className = "st-gbtn-slot";
        actions.appendChild(gSlot);

        var pracBtn = document.createElement("button");
        pracBtn.type = "button";
        pracBtn.className = "st-btn st-btn-secondary";
        pracBtn.textContent = "Try Practice Script";
        pracBtn.addEventListener("click", function () { startChat("practice"); });
        actions.appendChild(pracBtn);

        authBox.appendChild(actions);
        host.appendChild(authBox);

        if (window.SamSync && typeof window.SamSync.renderGoogleButton === "function") {
          window.SamSync.renderGoogleButton(gSlot);
        } else {
          var fallbackBtn = document.createElement("button");
          fallbackBtn.type = "button";
          fallbackBtn.className = "st-btn st-btn-primary";
          fallbackBtn.textContent = "Sign in with Google";
          fallbackBtn.addEventListener("click", function () {
            ensureScript("../sync-client.js", "SamSync").then(function (S) {
              if (S && S.promptOneTap) S.promptOneTap(true);
            });
          });
          gSlot.appendChild(fallbackBtn);
        }
        return;
      }

      // Intro state before first turn
      if (!state.started) {
        var intro = document.createElement("div");
        intro.className = "st-intro";
        var copy = document.createElement("p");
        copy.className = "st-intro-copy";
        copy.textContent = "Ready to talk about " + lesson.title + "? I'll ask one short question at a time — use the big mic button to answer out loud, or type below!";
        intro.appendChild(copy);

        var startBtn = document.createElement("button");
        startBtn.type = "button";
        startBtn.className = "st-btn st-btn-primary";
        startBtn.textContent = "🎤 Start Socratic Chat";
        startBtn.addEventListener("click", function () { startChat("live"); });
        intro.appendChild(startBtn);
        host.appendChild(intro);
        return;
      }

      // Conversation bubbles
      var log = document.createElement("div");
      log.className = "st-messages";
      log.setAttribute("role", "log");
      log.setAttribute("aria-live", "polite");

      state.messages.forEach(function (msg) {
        var row = document.createElement("div");
        row.className = "st-msg " + (msg.role === "assistant" ? "st-msg-tutor" : "st-msg-sam");

        var meta = document.createElement("div");
        meta.className = "st-msg-meta";
        var who = document.createElement("span");
        who.textContent = msg.role === "assistant" ? "🦊 Tutor" : "👦 Sam";
        meta.appendChild(who);

        if (msg.role === "assistant" && synth) {
          var rep = document.createElement("button");
          rep.type = "button";
          rep.className = "st-replay-btn";
          rep.setAttribute("aria-label", "Read this question aloud");
          rep.textContent = "🔊 Hear again";
          rep.addEventListener("click", function () { speakText(msg.text); });
          meta.appendChild(rep);
        }

        var bubble = document.createElement("div");
        bubble.className = "st-bubble";
        bubble.textContent = msg.text;

        row.appendChild(meta);
        row.appendChild(bubble);
        log.appendChild(row);
      });
      host.appendChild(log);
      log.scrollTop = log.scrollHeight;

      // Composer (Mic + Text + Send)
      if (!state.completed) {
        var composer = document.createElement("form");
        composer.className = "st-composer";
        composer.addEventListener("submit", function (e) {
          e.preventDefault();
          var val = input.value.trim();
          if (!val || state.busy) return;
          input.value = "";
          sendTurnToWorker(val);
        });

        if (SpeechRec) {
          var micBtn = document.createElement("button");
          micBtn.type = "button";
          micBtn.className = "st-mic-btn";
          micBtn.disabled = state.busy;
          micBtn.setAttribute("aria-pressed", state.listening ? "true" : "false");
          micBtn.textContent = state.listening ? "⏹ Listening…" : "🎤 Speak";
          micBtn.addEventListener("click", function () { toggleMic(input); });
          composer.appendChild(micBtn);
        }

        var input = document.createElement("input");
        input.type = "text";
        input.className = "st-input";
        input.placeholder = SpeechRec ? "Tap Speak or type Sam's answer…" : "Type Sam's answer…";
        input.value = draftVal;
        input.disabled = state.busy;
        input.setAttribute("aria-label", "Sam's answer");
        composer.appendChild(input);

        var sendBtn = document.createElement("button");
        sendBtn.type = "submit";
        sendBtn.className = "st-btn st-btn-primary";
        sendBtn.disabled = state.busy;
        sendBtn.textContent = state.busy ? "Thinking…" : "Send";
        composer.appendChild(sendBtn);

        host.appendChild(composer);
      }

      // Status message
      if (state.statusText) {
        var st = document.createElement("div");
        st.className = "st-status" + (state.statusKind ? " st-status-" + state.statusKind : "");
        st.setAttribute("role", "status");
        st.textContent = state.statusText;
        host.appendChild(st);
      }

      // Footer actions
      var footer = document.createElement("div");
      footer.className = "st-footer-row";

      var badge = document.createElement("span");
      badge.className = "st-badge-mode";
      badge.textContent = state.mode === "practice"
        ? "Practice Script Mode (offline preview)"
        : "Powered by Gemini · Private to vin.chiu@gmail.com";
      footer.appendChild(badge);

      var rightBtns = document.createElement("div");
      rightBtns.className = "st-auth-actions";

      if (state.showPracticeFallback && state.mode !== "practice") {
        var fbBtn = document.createElement("button");
        fbBtn.type = "button";
        fbBtn.className = "st-btn st-btn-secondary";
        fbBtn.textContent = "Try Practice Script";
        fbBtn.addEventListener("click", function () { startChat("practice"); });
        rightBtns.appendChild(fbBtn);
      }

      var resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "st-btn st-btn-secondary";
      resetBtn.textContent = state.completed ? "Play Again" : "Start Over";
      resetBtn.addEventListener("click", function () {
        stopListening();
        if (synth) { try { synth.cancel(); } catch (e) {} }
        startChat(state.mode);
      });
      rightBtns.appendChild(resetBtn);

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
            if (state.signedIn && state.mode === "practice" && !state.started) state.mode = "live";
            render();
          });
        }
      }
      render();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();
