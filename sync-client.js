/* Sam's Quest — zero-config cross-device sync client (Dec 25, 2026).
 *
 * Vin asked: "can cross device sync w/o having to manually copy link for another
 * device or do anything manually? i just want to open the app from another device
 * and have the data sync automatically."
 *
 * Every device reads and writes Sam's progress through one Google Apps Script web
 * app backed by the Drive folder "Sam's Quest Sync". No token, no #sync= link,
 * no per-device setup. The server merges every write (newest timestamp wins per
 * item, unions for additive sets), so two devices never clobber each other.
 *
 * Stores: progress | trees | readings | activity | summary
 * Loaded by index.html, knowledge-trees/, readings/, activity.html and (on demand)
 * by activity-log.js on individual reading pages.
 */
(function () {
  "use strict";
  if (window.SamSync) return;

  var SYNC_URL = "https://script.google.com/macros/s/AKfycbwFsnoAZPYt5WabumS6e5KGAl_6Onb-Jw-QvnhlPKdZa4XqIHIyo0-azUnq52Vn6YsoXQ/exec";
  var PENDING_KEY = "samquest_sync_pending"; // { store: true } — writes not yet confirmed (offline etc.)
  var TIMEOUT_MS = 20000;

  var state = { status: "checking", lastOk: 0, lastError: null };
  var listeners = [];
  var channels = {}; // store -> { getData, onMerged, delay, timer, dirty, inflight, waiters }

  function lsGet(k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pendingMap() { var p = lsGet(PENDING_KEY, {}); return p && typeof p === "object" ? p : {}; }
  function setPending(store, on) {
    var p = pendingMap();
    if (on) p[store] = true; else delete p[store];
    lsSet(PENDING_KEY, p);
  }
  function isPending(store) { return !!pendingMap()[store]; }

  function setStatus(s, err) {
    state.status = s;
    state.lastError = err ? String(err && err.message || err) : null;
    if (s === "auto") state.lastOk = Date.now();
    listeners.forEach(function (fn) { try { fn(s, label()); } catch (e) {} });
    try { window.dispatchEvent(new CustomEvent("samsync", { detail: { status: s, label: label() } })); } catch (e) {}
  }
  function label() {
    if (state.status === "offline") return "Sync: offline";
    if (state.status === "checking") return "Sync: auto";
    return "Sync: auto ✓";
  }
  function onStatus(fn) {
    if (typeof fn !== "function") return function () {};
    listeners.push(fn);
    try { fn(state.status, label()); } catch (e) {}
    return function () { listeners = listeners.filter(function (f) { return f !== fn; }); };
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error("sync timeout")); }, ms);
      promise.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }

  // ---------- GET ----------
  function get(store, params) {
    var q = "store=" + encodeURIComponent(store) + "&cb=" + Date.now();
    if (params) Object.keys(params).forEach(function (k) { if (params[k] != null) q += "&" + encodeURIComponent(k) + "=" + encodeURIComponent(params[k]); });
    return withTimeout(fetch(SYNC_URL + "?" + q, { method: "GET", cache: "no-store", redirect: "follow" }), TIMEOUT_MS)
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (d) {
        if (!d || d.ok === false) throw new Error(d && d.error || "bad sync response");
        setStatus("auto");
        return d;
      }, function (e) {
        setStatus("offline", e);
        throw e;
      });
  }

  // ---------- POST ----------
  // Content-Type text/plain keeps this a "simple" request (no CORS preflight,
  // which Apps Script cannot answer).
  function post(body, opts) {
    opts = opts || {};
    var text = JSON.stringify(body);
    var init = {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: text,
      redirect: "follow",
      cache: "no-store"
    };
    if (opts.keepalive) init.keepalive = true;
    return withTimeout(fetch(SYNC_URL, init), TIMEOUT_MS)
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (d) {
        if (!d || d.ok !== true) throw new Error(d && d.error || "sync write failed");
        setStatus("auto");
        return d;
      }, function (e) {
        setStatus("offline", e);
        throw e;
      });
  }

  // Fire-and-forget write for tab close / app switch. keepalive lets the browser
  // finish the request after the page is gone; sendBeacon is the fallback.
  function postBeacon(body) {
    var text = JSON.stringify(body);
    try {
      if (window.fetch) {
        fetch(SYNC_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: text, keepalive: true, redirect: "follow" })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) { if (d && d.ok) { if (body.store) setPending(body.store, false); setStatus("auto"); } })
          .catch(function () {});
        return true;
      }
    } catch (e) {}
    try {
      if (navigator.sendBeacon) return navigator.sendBeacon(SYNC_URL, new Blob([text], { type: "text/plain;charset=utf-8" }));
    } catch (e) {}
    return false;
  }

  // ---------- debounced per-store channels ----------
  // register(store, { getData: fn -> POST body (or null to skip), onMerged: fn(response), delay })
  function register(store, opts) {
    var ch = channels[store] || (channels[store] = { timer: null, dirty: false, inflight: null, waiters: [], delay: 1500 });
    ch.getData = opts.getData;
    ch.onMerged = opts.onMerged || null;
    if (opts.delay != null) ch.delay = opts.delay;
    return ch;
  }

  function schedule(store, delay) {
    var ch = channels[store];
    if (!ch) return;
    ch.dirty = true;
    setPending(store, true);
    clearTimeout(ch.timer);
    ch.timer = setTimeout(function () { push(store); }, delay == null ? ch.delay : delay);
  }

  function push(store) {
    var ch = channels[store];
    if (!ch || !ch.getData) return Promise.resolve(null);
    clearTimeout(ch.timer);
    if (ch.inflight) { ch.again = true; return ch.inflight; }
    var body;
    try { body = ch.getData(); } catch (e) { body = null; }
    if (!body) { ch.dirty = false; return Promise.resolve(null); }
    ch.dirty = false;
    var p = post(body).then(function (res) {
      setPending(store, false);
      if (ch.onMerged) { try { ch.onMerged(res); } catch (e) {} }
      return res;
    }, function () {
      ch.dirty = true; // keep pending; retried on next change, online, or next open
      return null;
    }).then(function (res) {
      ch.inflight = null;
      var ws = ch.waiters; ch.waiters = [];
      ws.forEach(function (w) { w(res); });
      if (ch.again) { ch.again = false; schedule(store, 300); }
      return res;
    });
    ch.inflight = p;
    return p;
  }

  // Resolves with the POST response (or null on failure) once this store is pushed.
  function pushAndWait(store) {
    var ch = channels[store];
    if (!ch) return Promise.resolve(null);
    return new Promise(function (resolve) {
      ch.waiters.push(resolve);
      push(store).then(function () {
        // if a push was already inflight, our waiter is resolved when it finishes
        if (!ch.inflight && ch.waiters.indexOf(resolve) >= 0) {
          ch.waiters = ch.waiters.filter(function (w) { return w !== resolve; });
          resolve(null);
        }
      });
    });
  }

  function flush(store, useBeacon) {
    var stores = store ? [store] : Object.keys(channels);
    stores.forEach(function (s) {
      var ch = channels[s];
      if (!ch || !ch.dirty) return;
      clearTimeout(ch.timer);
      if (useBeacon) {
        var body = null;
        try { body = ch.getData(); } catch (e) {}
        if (body) { ch.dirty = false; postBeacon(body); }
      } else {
        push(s);
      }
    });
  }

  function dirtyStores() {
    return Object.keys(channels).filter(function (s) { return channels[s].dirty || isPending(s); });
  }

  // ---------- lifecycle: never lose a change when leaving ----------
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush(null, true);
  });
  window.addEventListener("pagehide", function () { flush(null, true); });
  window.addEventListener("online", function () {
    Object.keys(channels).forEach(function (s) { if (channels[s].dirty || isPending(s)) schedule(s, 500); });
  });

  window.SamSync = {
    url: SYNC_URL,
    get: get,
    post: post,
    postBeacon: postBeacon,
    register: register,
    schedule: schedule,
    push: push,
    pushAndWait: pushAndWait,
    flush: flush,
    dirtyStores: dirtyStores,
    isPending: isPending,
    setPending: setPending,
    onStatus: onStatus,
    status: function () { return state.status; },
    label: label
  };
})();
