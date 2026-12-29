/* Sam's Chinese Quest — activity logger (Dec 24, 2026: Vin asked for an activity log
   with per-question timing, synced so Vin and agents can see where Sam is proficient,
   where he is slow/stuck, and what to focus on next).

   Plain script (no React). Loaded by index.html, activity.html and the reading pages.
   - Every attempt is appended to localStorage "samquest_activity_v1" (a queue).
   - Dec 25: every device (zero setup) uploads queued records through the Google
     Apps Script endpoint in sync-client.js into activity-YYYY-MM.json in the Drive
     folder "Sam's Quest Sync", and activity-summary.json is recomputed.
   - Also hosts the optional, gentle Focus Timer (never marks anything wrong). */
(function () {
  "use strict";
  if (window.SamActivity) return;

  var LS_LOG = "samquest_activity_v1";
  var LS_TOKEN = "samquest_gh_token";
  var LS_DEV = "samquest_activity_dev";
  var LS_FOCUS = "samquest_focus_timer";
  var OWNER = "vinchiu-dev", REPO = "sams-chinese-quest", BRANCH = "progress";
  var API = "https://api.github.com";
  var TZ = "America/New_York";
  var SLOW_MS = 15000, STUCK_MS = 30000;
  var MAX_LOCAL = 6000;
  var RAW = "https://raw.githubusercontent.com/";

  // ---------- Dec 25: sync link on every page ----------
  // Vin asked for all progress to sync across devices. Any page that loads this file
  // accepts the sync link as #sync=<token> or ?sync=<token>, stores it in the same
  // localStorage key the app uses (samquest_gh_token), and wipes it from the address bar.
  (function takeSyncTokenFromLink() {
    try {
      var m = (location.hash || "").match(/^#sync=([A-Za-z0-9_]+)$/);
      var q = new URLSearchParams(location.search || "");
      var qt = q.get("sync");
      var tok = m ? m[1] : (qt && /^[A-Za-z0-9_]+$/.test(qt) ? qt : "");
      if (!tok) return;
      lsSet(LS_TOKEN, tok);
      if (qt) q.delete("sync");
      var search = q.toString();
      history.replaceState(null, "", location.pathname + (search ? "?" + search : "") + (m ? "" : location.hash));
    } catch (e) {}
  })();
  var FOCUS_SECONDS = 28;

  // Make sure the shared sync client is available (reading lesson pages load this
  // file dynamically and don't include sync-client.js themselves).
  var syncClientReady = null;
  function ensureSyncClient() {
    if (window.SamSync) return Promise.resolve(window.SamSync);
    if (syncClientReady) return syncClientReady;
    syncClientReady = new Promise(function (resolve) {
      var inReadings = /\/readings\//.test(location.pathname);
      var s = document.createElement("script");
      s.src = (inReadings ? "../" : "") + "sync-client.js";
      s.onload = function () { resolve(window.SamSync || null); };
      s.onerror = function () { resolve(null); };
      document.head.appendChild(s);
    });
    return syncClientReady;
  }

  // ---------- helpers ----------
  function lsGet(k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function nyParts(d) {
    var f = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    var p = {}; f.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    if (p.hour === "24") p.hour = "00";
    return p;
  }
  function nyDate(d) { var p = nyParts(d); return p.year + "-" + p.month + "-" + p.day; }
  function nyIso(d) {
    var p = nyParts(d);
    var asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    var off = Math.round((asUTC - Math.floor(d.getTime() / 1000) * 1000) / 60000);
    var sign = off < 0 ? "-" : "+"; off = Math.abs(off);
    return p.year + "-" + p.month + "-" + p.day + "T" + p.hour + ":" + p.minute + ":" + p.second + sign + pad(Math.floor(off / 60)) + ":" + pad(off % 60);
  }
  function deviceId() {
    var d = lsGet(LS_DEV, "");
    if (!d) { d = Math.random().toString(36).slice(2, 8); lsSet(LS_DEV, d); }
    return d;
  }
  function token() { var t = lsGet(LS_TOKEN, ""); return typeof t === "string" ? t : ""; }
  function median(a) {
    if (!a.length) return null;
    var s = a.slice().sort(function (x, y) { return x - y; });
    var m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
  }
  function r2(x) { return x == null ? null : Math.round(x * 100) / 100; }
  function b64encode(str) { return btoa(unescape(encodeURIComponent(str))); }
  function b64decode(b64) { return decodeURIComponent(escape(atob(String(b64).replace(/\n/g, "")))); }

  // ---------- local queue ----------
  function loadLog() { var l = lsGet(LS_LOG, []); return Array.isArray(l) ? l : []; }
  function saveLog(l) {
    if (l.length > MAX_LOCAL) {
      // drop the oldest already-synced records first
      var synced = l.filter(function (r) { return r._s; }), uns = l.filter(function (r) { return !r._s; });
      synced = synced.slice(Math.max(0, synced.length - Math.max(0, MAX_LOCAL - uns.length)));
      l = synced.concat(uns).sort(function (a, b) { return a.t - b.t; });
    }
    lsSet(LS_LOG, l);
  }
  function clean(r) { var o = {}; Object.keys(r).forEach(function (k) { if (k !== "_s") o[k] = r[k]; }); return o; }

  // ---------- question clock ----------
  var clock = { key: null, at: Date.now(), active: false, meta: null };

  function questionShown(key, meta) {
    key = String(key);
    if (clock.active && clock.key === key) return; // re-render of the same question
    clock = { key: key, at: Date.now(), active: true, meta: meta || {} };
    focus.onQuestion(clock.meta);
  }
  function questionHidden() {
    clock.active = false;
    focus.onHide();
  }
  function takeMs() {
    var ms = Date.now() - clock.at;
    clock.at = Date.now();
    if (ms < 0) ms = 0;
    if (ms > 30 * 60000) ms = 30 * 60000; // cap absurd gaps (tab left open overnight)
    return ms;
  }

  function skillFor(subject, game, item, given) {
    if (given) return given;
    var k = String(item || "");
    if (k.indexOf("math:+") === 0) return "addition";
    if (k.indexOf("math:-") === 0) return "subtraction";
    if (k.indexOf("math:*") === 0 || k.indexOf("math:x") === 0) return "multiplication";
    if (k.indexOf("math:/") === 0) return "division";
    if (k.indexOf("math:bond") === 0) return "number bonds";
    if (k.indexOf("math:clock") === 0) return "telling time";
    if (k.indexOf("math:cmp") === 0) return "bigger or smaller";
    if (k.indexOf("math:skip") === 0) return "skip counting";
    if (k.indexOf("math:make10") === 0) return "make 10";
    if (k.indexOf("wk:") === 0) {
      var w = { bal: "missing number balance", down1: "counting down", backskip: "skip counting backwards", pv: "tens and ones", more: "more than", "3step": "three-step addition", tally: "how many more", clk: "time words (morning/afternoon)", pat: "patterns" };
      return "placement skills: " + (w[k.split(":")[1]] || k.split(":")[1]);
    }
    if (subject === "english") return game === "spelling" || game === "car-spelling" ? "english spelling" : "english vocabulary";
    if (subject === "chinese") return /sentence|build|swap|pickzh|meaning/.test(game || "") ? "chinese sentences" : "chinese words";
    return game || subject || "other";
  }

  // rec: { subject, game, item, prompt, skill, lesson?, source?, ok, ms?, attempts?, hintUsed?, self?, mode?, kind?, t?, date?, ts?, extra? }
  function log(rec) {
    try {
      rec = rec || {};
      var now = typeof rec.t === "number" ? new Date(rec.t) : new Date();
      var isAttempt = (rec.kind || "attempt") === "attempt";
      var ms = typeof rec.ms === "number" ? rec.ms : (isAttempt ? takeMs() : 0);
      var subject = rec.subject || "other";
      var game = rec.game || "";
      var item = rec.item == null ? "" : String(rec.item);
      var e = {
        id: rec.id || (deviceId() + "-" + now.getTime().toString(36) + "-" + Math.random().toString(36).slice(2, 6)),
        t: now.getTime(),
        ts: rec.ts || nyIso(now),
        date: rec.date || nyDate(now),
        kind: rec.kind || "attempt",
        source: rec.source || "app",
        subject: subject,
        game: game,
        item: item,
        skill: skillFor(subject, game, item, rec.skill),
        ok: rec.ok === undefined ? null : (rec.ok === null ? null : !!rec.ok),
        ms: Math.round(ms),
        sec: r2(ms / 1000),
      };
      if (rec.lesson != null && rec.lesson !== "") e.lesson = String(rec.lesson).slice(0, 140);
      if (rec.prompt != null && rec.prompt !== "") e.prompt = String(rec.prompt).slice(0, 160);
      if (rec.attempts != null) e.attempts = rec.attempts;
      if (rec.hintUsed) e.hintUsed = true;
      if (focus.nudged && e.kind === "attempt") e.nudged = true;
      if (rec.self) e.self = true;
      if (rec.mode) e.mode = rec.mode;
      if (rec.extra && typeof rec.extra === "object") Object.keys(rec.extra).forEach(function (k) { e[k] = rec.extra[k]; });
      if (e.kind === "attempt") {
        e.pace = e.ms > STUCK_MS ? "stuck" : e.ms > SLOW_MS ? "slow" : "ok";
      }
      var l = loadLog(); l.push(e); saveLog(l);
      if (e.source === "app") focus.onAnswered();
      scheduleSync(4000);
      try { window.dispatchEvent(new CustomEvent("samactivity", { detail: e })); } catch (x) {}
      return e;
    } catch (err) { return null; }
  }

  // ---------- Zero-config sync (Google Apps Script + Drive) ----------
  var syncTimer = null, syncing = false, syncAgain = false;
  function scheduleSync(delay) {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncNow, delay == null ? 4000 : delay);
  }
  function mergeRecords(a, b) {
    var seen = {}, out = [];
    a.concat(b).forEach(function (r) { if (r && r.id && !seen[r.id]) { seen[r.id] = 1; out.push(clean(r)); } });
    out.sort(function (x, y) { return (x.t || 0) - (y.t || 0); });
    return out;
  }

  // Upload this device's unsynced records (the server de-duplicates by id) and
  // refresh the summary. Resolves to the server's merged records for the months sent.
  function syncNow() {
    if (syncing) { syncAgain = true; return Promise.resolve(null); }
    syncing = true;
    return ensureSyncClient().then(function (S) {
      if (!S) throw new Error("sync client unavailable");
      var local = loadLog();
      var pending = local.filter(function (r) { return !r._s; });
      if (!pending.length) return null;
      var ids = {};
      pending.forEach(function (r) { ids[r.id] = 1; });
      var body = { store: "activity", records: pending.map(clean) };
      return S.post(body).then(function (res) {
        var l = loadLog();
        l.forEach(function (r) { if (ids[r.id]) r._s = 1; });
        saveLog(l);
        S.setPending("activity", false);
        return writeSummary(S).then(function () { return res; });
      });
    }).catch(function () {
      try { if (window.SamSync) window.SamSync.setPending("activity", true); } catch (e) {}
      return null; /* offline: keep queue, retry later */
    }).then(function (res) {
      syncing = false;
      if (syncAgain) { syncAgain = false; scheduleSync(2000); }
      return res;
    });
  }

  // ---------- summary ----------
  function stats(recs) {
    var att = recs.filter(function (r) { return (r.kind || "attempt") === "attempt"; });
    var graded = att.filter(function (r) { return r.ok === true || r.ok === false; });
    var correct = graded.filter(function (r) { return r.ok === true; }).length;
    var times = att.map(function (r) { return r.ms || 0; });
    var sum = times.reduce(function (a, b) { return a + b; }, 0);
    return {
      attempts: att.length,
      correct: correct,
      wrong: graded.length - correct,
      accuracy: graded.length ? r2(correct / graded.length) : null,
      avgSec: times.length ? r2(sum / times.length / 1000) : null,
      medianSec: times.length ? r2(median(times) / 1000) : null,
      slow: att.filter(function (r) { return (r.ms || 0) > SLOW_MS && (r.ms || 0) <= STUCK_MS; }).length,
      stuck: att.filter(function (r) { return (r.ms || 0) > STUCK_MS; }).length,
    };
  }
  function tierOf(s) {
    if (s.attempts < 3) return "not_enough_data";
    var acc = s.accuracy == null ? 1 : s.accuracy;
    var med = (s.medianSec || 0) * 1000;
    if (acc < 0.7 || med > STUCK_MS) return "needs_focus";
    if (acc >= 0.85 && med <= SLOW_MS) return "proficient";
    return "developing";
  }
  function groupBy(recs, fn) {
    var g = {};
    recs.forEach(function (r) { var k = fn(r); (g[k] = g[k] || []).push(r); });
    return g;
  }
  function summarize(all) {
    var recs = all.slice().sort(function (a, b) { return (a.t || 0) - (b.t || 0); });
    var attempts = recs.filter(function (r) { return (r.kind || "attempt") === "attempt"; });
    var days = {};
    Object.keys(groupBy(recs, function (r) { return r.date; })).sort().forEach(function (d) {
      var rs = recs.filter(function (r) { return r.date === d; });
      var s = stats(rs);
      s.bySubject = {};
      var gs = groupBy(rs.filter(function (r) { return (r.kind || "attempt") === "attempt"; }), function (r) { return r.subject; });
      Object.keys(gs).forEach(function (k) { s.bySubject[k] = stats(gs[k]); });
      s.readingsOpened = uniq(rs.filter(function (r) { return r.kind === "reading_open"; }).map(function (r) { return r.item; }));
      s.readingsMarkedRead = uniq(rs.filter(function (r) { return r.kind === "reading_done"; }).map(function (r) { return r.item; }));
      s.audioPlayed = uniq(rs.filter(function (r) { return r.kind === "audio_play"; }).map(function (r) { return r.item; }));
      s.audioFinished = uniq(rs.filter(function (r) { return r.kind === "audio_done"; }).map(function (r) { return r.item; }));
      days[d] = s;
    });
    function lessonOf(r) {
      return r.lesson || r.topic || r.set || r.skill || r.game || "general";
    }
    function sourceOf(r) {
      return r.source || "app";
    }
    function breakdown(keyFn) {
      var out = [];
      var g = groupBy(attempts, keyFn);
      Object.keys(g).forEach(function (k) {
        var list = g[k];
        var s = stats(list);
        s.tier = tierOf(s);
        s.lastDate = list[list.length - 1].date;
        s.subject = list[0].subject;
        s.source = sourceOf(list[0]);
        s.lesson = lessonOf(list[0]);
        s.missed = uniq(list.filter(function (r) { return r.ok === false; }).map(function (r) { return r.prompt || r.item; })).slice(0, 8);
        s.slowItems = uniq(list.filter(function (r) { return (r.ms || 0) > SLOW_MS; }).map(function (r) { return r.prompt || r.item; })).slice(0, 8);
        out.push([k, s]);
      });
      return out;
    }
    var skills = {}, games = {}, lessons = {};
    breakdown(function (r) { return r.subject + " / " + r.skill; }).forEach(function (x) { skills[x[0]] = x[1]; });
    breakdown(function (r) { return r.subject + " / " + r.game; }).forEach(function (x) { games[x[0]] = x[1]; });
    breakdown(function (r) { return sourceOf(r) + " / " + r.subject + " / " + lessonOf(r); }).forEach(function (x) { lessons[x[0]] = x[1]; });

    // recent window (last 14 days) drives tight feedback loop (repeat/dial back vs skip ahead)
    var cutoff = Date.now() - 14 * 86400000;
    var recent = attempts.filter(function (r) { return (r.t || 0) >= cutoff; });
    var sugg = [], skipAhead = [];
    var gles = groupBy(recent, function (r) { return sourceOf(r) + " / " + r.subject + " / " + lessonOf(r); });
    Object.keys(gles).forEach(function (k) {
      var list = gles[k];
      var s = stats(list); var tier = tierOf(s);
      var wrongItems = uniq(list.filter(function (r) { return r.ok === false; }).map(function (r) { return r.prompt || r.item; })).slice(0, 6);
      var slowItems = uniq(list.filter(function (r) { return (r.ms || 0) > SLOW_MS; }).map(function (r) { return r.prompt || r.item; })).slice(0, 6);
      var entry = {
        key: k,
        source: sourceOf(list[0]),
        subject: list[0].subject,
        lesson: lessonOf(list[0]),
        skill: list[0].subject + " / " + lessonOf(list[0]),
        tier: tier,
        attempts: s.attempts,
        accuracy: s.accuracy,
        medianSec: s.medianSec,
        slowCount: s.slow,
        stuckCount: s.stuck,
        missed: wrongItems,
        slow: slowItems
      };
      if (tier === "needs_focus" || tier === "developing") {
        var why = [];
        if (s.accuracy != null && s.accuracy < 0.85) why.push(Math.round(s.accuracy * 100) + "% correct");
        if (s.medianSec > 15) why.push("median " + s.medianSec + "s/q");
        if (s.stuck) why.push(s.stuck + " stuck (>30s)");
        entry.reason = why.join(", ") || "mixed results";
        entry.guidance = tier === "needs_focus"
          ? "Repeat or dial back — drill the missed/slow items below"
          : "Keep practicing until fast & automatic";
        sugg.push(entry);
      } else if (tier === "proficient") {
        entry.reason = Math.round((s.accuracy == null ? 1 : s.accuracy) * 100) + "% correct, median " + (s.medianSec || 0) + "s/q";
        entry.guidance = "Breezing through — safe to skip ahead";
        skipAhead.push(entry);
      }
    });
    sugg.sort(function (a, b) {
      var rank = { needs_focus: 0, developing: 1 };
      return rank[a.tier] - rank[b.tier] || (a.accuracy || 0) - (b.accuracy || 0) || (b.medianSec || 0) - (a.medianSec || 0);
    });
    skipAhead.sort(function (a, b) {
      return (b.accuracy || 0) - (a.accuracy || 0) || (a.medianSec || 0) - (b.medianSec || 0);
    });
    var proficient = Object.keys(skills).filter(function (k) { return skills[k].tier === "proficient"; });
    var now = new Date();
    return {
      version: 2,
      updated: nyIso(now),
      timezone: TZ,
      thresholds: { slowSec: SLOW_MS / 1000, stuckSec: STUCK_MS / 1000, proficient: "accuracy >= 85% and median <= 15s", needs_focus: "accuracy < 70% or median > 30s", developing: "everything else", minAttempts: 3 },
      totalRecords: recs.length,
      totalAttempts: attempts.length,
      days: days,
      skills: skills,
      games: games,
      lessons: lessons,
      proficientSkills: proficient,
      suggestedNextFocus: sugg.slice(0, 8),
      skipAhead: skipAhead.slice(0, 8),
      suggestionWindowDays: 14,
    };
  }
  function uniq(a) { var s = {}, o = []; a.forEach(function (x) { if (x != null && !s[x]) { s[x] = 1; o.push(x); } }); return o; }

  // Public read (no token needed): the progress branch is public.
  // Months that may hold records: those listed by the server plus months seen locally.
  function remoteMonths(S, listed) {
    var set = {};
    (listed || []).forEach(function (m) { if (/^\d{4}-\d{2}$/.test(m)) set[m] = 1; });
    loadLog().forEach(function (r) { var m = String(r.date || "").slice(0, 7); if (/^\d{4}-\d{2}$/.test(m)) set[m] = 1; });
    return Object.keys(set).sort();
  }
  function fetchRemoteAll() {
    return ensureSyncClient().then(function (S) {
      if (!S) return [];
      return S.get("all").then(function (all) {
        var months = remoteMonths(S, all && all.activityMonths);
        return Promise.all(months.map(function (m) {
          return S.get("activity", { month: m }).then(function (d) { return d && Array.isArray(d.records) ? d.records : []; }).catch(function () { return []; });
        }));
      }).then(function (arrs) { return mergeRecords([].concat.apply([], arrs), []); });
    });
  }
  function loadAll() {
    return fetchRemoteAll().catch(function () { return []; }).then(function (remote) {
      return mergeRecords(remote, loadLog());
    });
  }
  function writeSummary(S) {
    return fetchRemoteAll().then(function (remote) {
      var all = mergeRecords(remote, loadLog());
      var summary = summarize(all);
      return S.post({ store: "summary", data: summary }).then(function () { return summary; });
    }).catch(function () { return null; });
  }
  // ---------- focus timer popup (disabled per Vin Dec 27: don't show hints pop-up) ----------
  var focus = {
    nudged: false, left: FOCUS_SECONDS, tick: null, meta: null, el: null,
    enabled: function () { return false; },
    setEnabled: function () { this.onHide(); },
    ensureEl: function () {
      if (this.el || !document.body) return this.el;
      var box = document.createElement("div");
      box.id = "sam-focus-timer";
      box.setAttribute("aria-live", "polite");
      box.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:8px;z-index:9999;width:min(360px,92vw);font-family:inherit;display:none;";
      box.innerHTML =
        '<div style="background:rgba(255,253,247,.96);border:2px solid #E6E1D6;border-radius:16px;padding:6px 10px;box-shadow:0 4px 0 rgba(30,36,51,.08)">' +
        '<div style="display:flex;align-items:center;gap:8px">' +
        '<span data-ft="icon" style="font-size:16px">⏱️</span>' +
        '<div style="flex:1;height:10px;background:#EFEAE0;border-radius:999px;overflow:hidden"><div data-ft="bar" style="height:100%;width:100%;background:#3FA34D;border-radius:999px;transition:width 1s linear"></div></div>' +
        '<button data-ft="toggle" type="button" style="border:0;background:transparent;font-size:12px;font-weight:800;color:#5B6275;cursor:pointer">hide</button>' +
        '</div>' +
        '<div data-ft="nudge" style="display:none;margin-top:6px;font-size:14px;font-weight:800;color:#7A5800;background:#FFF6CC;border-radius:12px;padding:6px 10px"></div>' +
        '</div>';
      document.body.appendChild(box);
      var self = this;
      box.querySelector('[data-ft="toggle"]').addEventListener("click", function () { self.setEnabled(false); });
      this.el = box;
      return box;
    },
    hintFor: function (meta) {
      var s = (meta && (meta.skill || skillFor(meta.subject, meta.game, meta.item))) || "";
      var subj = meta && meta.subject;
      if (/addition/.test(s)) return "Start with the bigger number and count on. 🔢";
      if (/subtraction/.test(s)) return "Think: what plus this number makes the big one? 🤔";
      if (/bond|make 10/.test(s)) return "What goes with this number to make the total? 🧩";
      if (/multipl/.test(s)) return "Think of it as groups: skip count by that number. 🐇";
      if (/division/.test(s)) return "How many groups fit? Skip count to check. 🍪";
      if (/time/.test(s)) return "Look at the hour hand first, then the minute hand. 🕒";
      if (/bigger/.test(s)) return "Compare the tens first, then the ones. 👀";
      if (/skip|counting/.test(s)) return "Say the jumps out loud, one at a time. 🦘";
      if (subj === "english" && /spell/.test(s)) return "Break the word into chunks and sound each one. 🔤";
      if (subj === "english") return "Read the word slowly and think of the meaning. 📘";
      if (subj === "chinese" && /sentence/.test(s)) return "Start with the first word, then add one word at a time. 💬";
      if (subj === "chinese") return "Try saying the first sound, or picture the emoji. 🦊";
      if (/placement|tens|pattern/.test(s)) return "Look at the picture and count one piece at a time. 🖼️";
      return "Take it one small step at a time. You've got this! 💪";
    },
    onQuestion: function (meta) {
      this.meta = meta || {};
      this.nudged = false;
      clearInterval(this.tick);
      if (!this.enabled() || (meta && meta.focus === false)) { this.hideEl(); return; }
      this.left = FOCUS_SECONDS;
      this.ensureEl();
      this.render();
      var self = this;
      this.tick = setInterval(function () {
        if (document.hidden) return; // don't count time while the app is in the background
        self.left -= 1;
        if (self.left <= 0) {
          self.left = 0;
          clearInterval(self.tick);
          self.nudged = true;
        }
        self.render();
      }, 1000);
    },
    onAnswered: function () { clearInterval(this.tick); this.hideEl(); },
    onHide: function () { clearInterval(this.tick); this.hideEl(); },
    hideEl: function () { if (this.el) this.el.style.display = "none"; },
    render: function () {
      var el = this.ensureEl(); if (!el) return;
      if (!this.enabled() || !clock.active || (this.meta && this.meta.focus === false)) { el.style.display = "none"; return; }
      el.style.display = "block";
      var frac = this.left / FOCUS_SECONDS;
      var bar = el.querySelector('[data-ft="bar"]');
      bar.style.width = Math.round(frac * 100) + "%";
      bar.style.background = this.left === 0 ? "#F2B33D" : frac < 0.3 ? "#F2B33D" : "#3FA34D";
      var n = el.querySelector('[data-ft="nudge"]');
      if (this.left === 0) {
        n.style.display = "block";
        n.textContent = "💡 Need a first-step hint? " + this.hintFor(this.meta) + " No rush!";
        el.querySelector('[data-ft="icon"]').textContent = "💡";
      } else {
        n.style.display = "none";
        el.querySelector('[data-ft="icon"]').textContent = "⏱️";
      }
    },
  };

  // small floating "show timer" button when the timer is turned off, only on game pages
  function mountReenable() {}

  // ---------- lifecycle ----------
  function flush() {
    clearTimeout(syncTimer);
    var pending = loadLog().filter(function (r) { return !r._s; });
    if (!pending.length) return;
    // keepalive write so records logged just before closing the tab still arrive;
    // anything unconfirmed stays queued (_s unset) and is re-sent on the next open.
    try {
      if (window.SamSync) { window.SamSync.setPending("activity", true); window.SamSync.postBeacon({ store: "activity", records: pending.map(clean) }); return; }
    } catch (e) {}
    syncNow();
  }
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", function () { if (document.hidden) flush(); });
  window.addEventListener("online", function () { scheduleSync(1000); });
  // Dec 25: after Sign in with Google, upload records queued while signed out.
  window.addEventListener("sam-sync-auth", function (ev) {
    if (ev && ev.detail && ev.detail.signedIn === false) return;
    scheduleSync(500);
  });
  setTimeout(function () { scheduleSync(3000); }, 0);

  window.SamActivity = {
    log: log,
    questionShown: questionShown,
    questionHidden: questionHidden,
    loadLocal: function () { return loadLog().map(clean); },
    loadAll: loadAll,
    summarize: summarize,
    syncNow: syncNow,
    pendingCount: function () { return loadLog().filter(function (r) { return !r._s; }).length; },
    hasToken: function () { return true; }, // zero-config sync: every device can upload
    focus: focus,
    skillFor: skillFor,
    nyDate: nyDate,
    SLOW_MS: SLOW_MS, STUCK_MS: STUCK_MS,
    _mountReenable: mountReenable,
  };
})();
