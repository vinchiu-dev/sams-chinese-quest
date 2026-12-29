/* Chinese lesson progress: localStorage + srs ride-along + Activity Log.
   Sync uses the same Google Sign-In SamSync client as the rest of the app. */
(function (global) {
  var KEY = "samquest_zh_lessons";
  var SRS = "samquest_srs";

  function lsGet(k, fb) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; }
  }
  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  function load() {
    var d = lsGet(KEY, {});
    return d && typeof d === "object" && !Array.isArray(d) ? d : {};
  }
  function save(all) { lsSet(KEY, all); }
  function entry(id) {
    var all = load();
    if (!all[id] || typeof all[id] !== "object") all[id] = { t: 0 };
    return all;
  }
  function touchSrs(id, rec) {
    var srs = lsGet(SRS, {}) || {};
    var key = "zhlesson:" + id;
    var prev = srs[key] || {};
    srs[key] = {
      lvl: rec.done ? 5 : (prev.lvl || 1),
      seen: (prev.seen || 0) + 1,
      right: prev.right || 0,
      wrong: prev.wrong || 0,
      last: rec.t || Date.now(),
      lesson: rec
    };
    lsSet(SRS, srs);
  }
  function mark(id, patch) {
    var all = entry(id);
    var cur = all[id];
    Object.keys(patch || {}).forEach(function (k) { cur[k] = patch[k]; });
    cur.t = Date.now();
    all[id] = cur;
    save(all);
    touchSrs(id, cur);
    bumpAppSync();
    return cur;
  }
  function bumpAppSync() {
    try {
      if (global.SamSync && global.SamSync.isSignedIn && global.SamSync.isSignedIn()) {
        pullThenPush();
      }
    } catch (e) {}
  }

  var SYNC_DEFAULTS = {
    trouble: [], archived: [], starredSentences: [], hiddenWords: [], practiceDays: [],
    en_starred: [], en_mastered: [], customWords: [], en_myWords: [], wodHistory: [],
    srs: {}, chipLog: [], dayCount: {}, spokenCount: {}, wordOfDay: null,
    goalClaimed: "", wodDone: "", spokenClaimed: "", math_missed: [],
    math_sets: ["add10"], car_deck: "math", car_gap: 6, car_len: 12, pool: null,
    math_make10: { at: 0, fam: {} }, soundOn: true, zh_slow: false, freezes: [],
    zh_lessons: {}
  };
  var PREFS = ["math_sets", "car_deck", "car_gap", "car_len", "soundOn", "zh_slow"];
  var TIMED = ["trouble", "pool", "starredSentences", "hiddenWords", "archived", "en_starred", "math_missed", "chips"];

  function collectProgress() {
    var out = {};
    Object.keys(SYNC_DEFAULTS).forEach(function (k) {
      var raw = null;
      try { raw = localStorage.getItem("samquest_" + k); } catch (e) {}
      out[k] = raw ? JSON.parse(raw) : SYNC_DEFAULTS[k];
    });
    TIMED.forEach(function (k) {
      var raw = null;
      try { raw = localStorage.getItem("samquest_" + k + "_at"); } catch (e) {}
      out[k + "_at"] = raw ? JSON.parse(raw) : 0;
    });
    try {
      var chips = localStorage.getItem("samquest_chips");
      out.chips = chips ? JSON.parse(chips) : 0;
    } catch (e) { out.chips = 0; }
    PREFS.forEach(function (k) {
      try { if (localStorage.getItem("samquest_" + k) === null) delete out[k]; } catch (e) {}
    });
    out.zh_lessons = load();
    return out;
  }

  function mergeSrs(remote) {
    if (!remote || !remote.srs) return;
    var local = lsGet(SRS, {}) || {};
    Object.keys(remote.srs).forEach(function (k) {
      if (!local[k] || (remote.srs[k].last || 0) > (local[k].last || 0)) local[k] = remote.srs[k];
    });
    lsSet(SRS, local);
    Object.keys(local).forEach(function (k) {
      if (k.indexOf("zhlesson:") !== 0) return;
      var id = k.slice("zhlesson:".length);
      var rec = local[k] && local[k].lesson;
      if (!rec) return;
      var all = load();
      if (!all[id] || (rec.t || 0) > (all[id].t || 0)) {
        all[id] = rec;
        save(all);
      }
    });
  }

  var registered = false;
  function ensureChannel() {
    if (registered || !global.SamSync) return;
    registered = true;
    global.SamSync.register("progress", {
      delay: 1500,
      getData: function () { return { store: "progress", data: collectProgress() }; },
      onMerged: function (res) { if (res && res.data) mergeSrs(res.data); }
    });
  }
  function pullThenPush() {
    if (!global.SamSync) return Promise.resolve();
    ensureChannel();
    return global.SamSync.get("progress").then(function (remote) {
      if (remote) mergeSrs(remote);
      if (global.SamSync.isSignedIn()) global.SamSync.schedule("progress");
    }).catch(function () {});
  }

  function log(rec) {
    try { if (global.SamActivity) global.SamActivity.log(rec); } catch (e) {}
  }

  global.ZhLessonProgress = {
    load: load,
    mark: mark,
    log: log,
    pullThenPush: pullThenPush,
    collectProgress: collectProgress
  };

  if (global.SamSync) {
    pullThenPush();
    global.addEventListener("sam-sync-auth", function () { pullThenPush(); });
  }
})(window);
