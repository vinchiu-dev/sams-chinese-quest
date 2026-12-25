/* Sam's Quest — cross-device sync client with Google Sign-In (Dec 25, 2026).
 *
 * Vin asked: "can we do it so that only my google account can access this? i don't want it public".
 *
 * Every device reads and writes Sam's progress through one Google Apps Script web
 * app backed by the Drive folder "Sam's Quest Sync". The backend only answers data
 * requests that carry a 90-day session token issued after "Sign in with Google"
 * as vin.chiu@gmail.com. The session is stored in localStorage
 * (samquest_sync_session) so each device signs in once.
 *
 * While signed out the app keeps working locally (localStorage) and sends NO
 * requests to the data stores. After sign-in, queued local changes are flushed
 * and remote data is pulled and merged automatically.
 *
 * Stores: progress | trees | readings | activity | summary
 * Loaded by index.html, knowledge-trees/, readings/, activity.html and (on demand)
 * by activity-log.js on individual reading pages.
 */
(function () {
  "use strict";
  if (window.SamSync) return;

  var SYNC_URL = "https://script.google.com/macros/s/AKfycbwFsnoAZPYt5WabumS6e5KGAl_6Onb-Jw-QvnhlPKdZa4XqIHIyo0-azUnq52Vn6YsoXQ/exec";
  var GOOGLE_CLIENT_ID = "573795915853-0svb4dugcvebs46k7fuvjtoubri48q1p.apps.googleusercontent.com";
  var ALLOWED_EMAIL = "vin.chiu@gmail.com";
  var GIS_SRC = "https://accounts.google.com/gsi/client";
  var SESSION_KEY = "samquest_sync_session"; // { token, email, exp }
  var PENDING_KEY = "samquest_sync_pending"; // { store: true } — writes not yet confirmed (offline / signed out)
  var TIMEOUT_MS = 20000;

  function lsGet(k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  // ---------- session ----------
  function readSession() {
    var s = lsGet(SESSION_KEY, null);
    if (!s || typeof s !== "object" || typeof s.token !== "string" || !s.token) return null;
    if (s.exp && Number(s.exp) <= Date.now()) return null; // expired: treat as signed out
    return s;
  }
  function isSignedIn() { return !!readSession(); }
  function getToken() { var s = readSession(); return s ? s.token : null; }
  function getEmail() { var s = readSession(); return s ? (s.email || ALLOWED_EMAIL) : null; }
  function saveSession(s) { lsSet(SESSION_KEY, { token: s.token, email: s.email || ALLOWED_EMAIL, exp: Number(s.exp) || 0 }); }
  function clearSession() { lsDel(SESSION_KEY); }

  var state = { status: isSignedIn() ? "checking" : "signed_out", lastOk: 0, lastError: null };
  var listeners = [];
  var authListeners = [];
  var channels = {}; // store -> { getData, onMerged, delay, timer, dirty, inflight, waiters }

  function pendingMap() { var p = lsGet(PENDING_KEY, {}); return p && typeof p === "object" ? p : {}; }
  function setPending(store, on) {
    var p = pendingMap();
    if (on) p[store] = true; else delete p[store];
    lsSet(PENDING_KEY, p);
  }
  function isPending(store) { return !!pendingMap()[store]; }

  function setStatus(s, err) {
    if (!isSignedIn() && s !== "signed_out") s = "signed_out";
    state.status = s;
    state.lastError = err ? String(err && err.message || err) : null;
    if (s === "auto") state.lastOk = Date.now();
    listeners.forEach(function (fn) { try { fn(s, label()); } catch (e) {} });
    try { window.dispatchEvent(new CustomEvent("samsync", { detail: { status: s, label: label() } })); } catch (e) {}
  }
  function label() {
    if (!isSignedIn() || state.status === "signed_out") return "Sync: sign in";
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
  function onAuth(fn) {
    if (typeof fn !== "function") return function () {};
    authListeners.push(fn);
    return function () { authListeners = authListeners.filter(function (f) { return f !== fn; }); };
  }
  function fireAuth(signedIn, extra) {
    var detail = Object.assign({ signedIn: !!signedIn, email: getEmail() }, extra || {});
    authListeners.forEach(function (fn) { try { fn(detail); } catch (e) {} });
    try { window.dispatchEvent(new CustomEvent("sam-sync-auth", { detail: detail })); } catch (e) {}
    refreshAuthUis();
  }

  // Server said the session is missing/invalid/expired: forget it and show Sign in.
  function handleUnauthorized() {
    var had = !!lsGet(SESSION_KEY, null);
    clearSession();
    setStatus("signed_out");
    if (had) fireAuth(false, { reason: "unauthorized" });
    else refreshAuthUis();
  }
  function noteRenewal(d) {
    if (d && typeof d.renewedToken === "string" && d.renewedToken) {
      var s = readSession();
      var exp = tokenExp_(d.renewedToken) || (Date.now() + 90 * 24 * 60 * 60 * 1000);
      saveSession({ token: d.renewedToken, email: s ? s.email : ALLOWED_EMAIL, exp: exp });
    }
  }
  function tokenExp_(tok) {
    try {
      var p = String(tok).split(".")[0].replace(/-/g, "+").replace(/_/g, "/");
      while (p.length % 4) p += "=";
      var o = JSON.parse(decodeURIComponent(escape(atob(p))));
      return Number(o.exp) || 0;
    } catch (e) { return 0; }
  }
  function signedOutError() { var e = new Error("signed_out"); e.signedOut = true; return e; }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error("sync timeout")); }, ms);
      promise.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }

  // ---------- GET ----------
  function get(store, params) {
    var token = getToken();
    if (!token) { setStatus("signed_out"); return Promise.reject(signedOutError()); }
    var q = "store=" + encodeURIComponent(store) + "&cb=" + Date.now() + "&token=" + encodeURIComponent(token);
    if (params) Object.keys(params).forEach(function (k) { if (params[k] != null) q += "&" + encodeURIComponent(k) + "=" + encodeURIComponent(params[k]); });
    return withTimeout(fetch(SYNC_URL + "?" + q, { method: "GET", cache: "no-store", redirect: "follow" }), TIMEOUT_MS)
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (d) {
        if (d && d.error === "unauthorized") { handleUnauthorized(); throw signedOutError(); }
        if (!d || d.ok === false) throw new Error(d && d.error || "bad sync response");
        noteRenewal(d);
        setStatus("auto");
        return d;
      }, function (e) {
        if (!(e && e.signedOut)) setStatus("offline", e);
        throw e;
      });
  }

  // ---------- POST ----------
  // Content-Type text/plain keeps this a "simple" request (no CORS preflight,
  // which Apps Script cannot answer).
  function post(body, opts) {
    opts = opts || {};
    var token = getToken();
    if (!token) {
      if (body && body.store) setPending(body.store, true);
      setStatus("signed_out");
      return Promise.reject(signedOutError());
    }
    var text = JSON.stringify(Object.assign({}, body, { token: token }));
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
        if (d && d.error === "unauthorized") { handleUnauthorized(); throw signedOutError(); }
        if (!d || d.ok !== true) throw new Error(d && d.error || "sync write failed");
        noteRenewal(d);
        setStatus("auto");
        return d;
      }, function (e) {
        if (!(e && e.signedOut)) setStatus("offline", e);
        throw e;
      });
  }

  // Fire-and-forget write for tab close / app switch. keepalive lets the browser
  // finish the request after the page is gone; sendBeacon is the fallback.
  function postBeacon(body) {
    var token = getToken();
    if (!token) { if (body && body.store) setPending(body.store, true); return false; } // signed out: keep queued locally
    var text = JSON.stringify(Object.assign({}, body, { token: token }));
    try {
      if (window.fetch) {
        fetch(SYNC_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: text, keepalive: true, redirect: "follow" })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            if (d && d.error === "unauthorized") { handleUnauthorized(); return; }
            if (d && d.ok) { noteRenewal(d); if (body.store) setPending(body.store, false); setStatus("auto"); }
          })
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
    if (!isSignedIn()) return; // queued locally; flushed after sign-in
    ch.timer = setTimeout(function () { push(store); }, delay == null ? ch.delay : delay);
  }

  function push(store) {
    var ch = channels[store];
    if (!ch || !ch.getData) return Promise.resolve(null);
    clearTimeout(ch.timer);
    if (!isSignedIn()) { ch.dirty = true; setPending(store, true); return Promise.resolve(null); }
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
      ch.dirty = true; // keep pending; retried on next change, online, sign-in, or next open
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
      if (!isSignedIn()) return; // keep dirty + pending until sign-in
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
    if (!isSignedIn()) return;
    Object.keys(channels).forEach(function (s) { if (channels[s].dirty || isPending(s)) schedule(s, 500); });
  });
  // Another tab on this device signed in or out.
  window.addEventListener("storage", function (ev) {
    if (!ev || ev.key !== SESSION_KEY) return;
    if (isSignedIn()) { setStatus("checking"); afterSignIn(); }
    else { setStatus("signed_out"); fireAuth(false, { reason: "other_tab" }); }
  });

  // ---------- Google Identity Services (loaded lazily) ----------
  var gisPromise = null;
  var gisInitialized = false;
  function loadGis() {
    if (window.google && window.google.accounts && window.google.accounts.id) return Promise.resolve(window.google);
    if (gisPromise) return gisPromise;
    gisPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = GIS_SRC;
      s.async = true;
      s.defer = true;
      s.onload = function () {
        if (window.google && window.google.accounts && window.google.accounts.id) resolve(window.google);
        else reject(new Error("Google Sign-In unavailable"));
      };
      s.onerror = function () { gisPromise = null; reject(new Error("Google Sign-In failed to load")); };
      document.head.appendChild(s);
    });
    return gisPromise;
  }
  function initGis() {
    if (gisInitialized) return;
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: function (resp) { if (resp && resp.credential) handleCredential(resp.credential); },
      auto_select: false,
      cancel_on_tap_outside: true,
      context: "signin",
      itp_support: true,
      login_hint: ALLOWED_EMAIL
    });
    gisInitialized = true;
  }

  // Exchange the Google ID token for our 90-day session token.
  function handleCredential(credential) {
    return withTimeout(fetch(SYNC_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ store: "auth", idToken: credential }),
      redirect: "follow",
      cache: "no-store"
    }), TIMEOUT_MS)
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (d) {
        if (!d || d.ok !== true || !d.token) {
          authError = (d && d.error === "unauthorized") ? "Only " + ALLOWED_EMAIL + " can sync." : "Sign-in failed. Please try again.";
          setStatus("signed_out");
          refreshAuthUis();
          return null;
        }
        authError = null;
        saveSession({ token: d.token, email: d.email || ALLOWED_EMAIL, exp: d.exp });
        setStatus("checking");
        return afterSignIn();
      }, function (e) {
        authError = "Sign-in failed (offline?). Please try again.";
        refreshAuthUis();
        return null;
      });
  }

  // After sign-in: push queued local changes (server merges), then tell pages to re-pull.
  function afterSignIn() {
    // Push every registered store once: the server merges (newest timestamp wins /
    // unions), so local changes made while signed out or offline reach Drive.
    var pushes = Object.keys(channels).map(function (s) { channels[s].dirty = true; return push(s); });
    return Promise.all(pushes).then(function () {
      var all = null;
      return get("all").then(function (d) { all = d; }, function () { all = null; }).then(function () {
        fireAuth(true, { all: all });
        return all;
      });
    });
  }

  function renderGoogleButton(containerEl, opts) {
    if (!containerEl) return Promise.resolve(false);
    opts = opts || {};
    return loadGis().then(function () {
      initGis();
      containerEl.innerHTML = "";
      var w = Math.max(200, Math.min(320, Math.round(containerEl.getBoundingClientRect().width) || 240));
      window.google.accounts.id.renderButton(containerEl, {
        type: "standard", theme: "outline", size: "large", text: "signin_with",
        shape: "pill", logo_alignment: "left", width: opts.width || w
      });
      return true;
    }, function () {
      containerEl.innerHTML = "";
      var b = document.createElement("button");
      b.type = "button";
      b.className = "sam-sync-fallback-btn";
      b.textContent = "Sign in with Google";
      b.addEventListener("click", function () { promptOneTap(true); });
      containerEl.appendChild(b);
      return false;
    });
  }

  var oneTapShown = false;
  function promptOneTap(force) {
    if (isSignedIn()) return Promise.resolve(false);
    if (oneTapShown && !force) return Promise.resolve(false);
    oneTapShown = true;
    return loadGis().then(function () {
      initGis();
      try { window.google.accounts.id.prompt(); } catch (e) {}
      return true;
    }, function () { return false; });
  }

  function signOut() {
    clearSession();
    try { if (window.google && window.google.accounts && window.google.accounts.id) window.google.accounts.id.disableAutoSelect(); } catch (e) {}
    authError = null;
    setStatus("signed_out");
    fireAuth(false, { reason: "sign_out" });
  }

  // ---------- quiet auth UI (shared by all pages) ----------
  // SamSync.mountAuthUI(el) renders, inside el:
  //   signed in : "Sync: auto ✓ · Sign out"
  //   signed out: "Sync: sign in" + official Sign in with Google button
  var authError = null;
  var authUis = [];
  function mountAuthUI(el, opts) {
    if (!el) return null;
    opts = opts || {};
    el.classList.add("sam-sync-auth");
    if (authUis.indexOf(el) < 0) authUis.push(el);
    el.__samSyncOpts = opts;
    renderAuthUi(el);
    if (!isSignedIn() && opts.oneTap !== false) setTimeout(function () { promptOneTap(); }, 1500);
    return el;
  }
  function renderAuthUi(el) {
    var opts = el.__samSyncOpts || {};
    var signed = isSignedIn();
    var key = signed ? "in:" + label() : "out:" + (authError || "");
    if (el.__samSyncKey === key && el.firstChild) return;
    el.__samSyncKey = key;
    el.innerHTML = "";
    var lab = document.createElement("span");
    lab.className = "sam-sync-label";
    if (signed) {
      lab.textContent = label();
      lab.title = "Progress syncs automatically on every signed-in device (" + (getEmail() || ALLOWED_EMAIL) + ")";
      el.appendChild(lab);
      var out = document.createElement("button");
      out.type = "button";
      out.className = "sam-sync-signout";
      out.textContent = "Sign out";
      out.setAttribute("aria-label", "Sign out of sync on this device");
      out.addEventListener("click", function () { signOut(); });
      var dot = document.createElement("span");
      dot.className = "sam-sync-sep";
      dot.setAttribute("aria-hidden", "true");
      dot.textContent = " · ";
      el.appendChild(dot);
      el.appendChild(out);
    } else {
      lab.textContent = "Sync: sign in";
      lab.title = "Sign in with Google (" + ALLOWED_EMAIL + ") to sync this device";
      el.appendChild(lab);
      var btn = document.createElement("span");
      btn.className = "sam-sync-gbtn";
      el.appendChild(btn);
      renderGoogleButton(btn);
      if (authError) {
        var err = document.createElement("span");
        err.className = "sam-sync-error";
        err.setAttribute("role", "status");
        err.textContent = authError;
        el.appendChild(err);
      }
    }
    if (opts.onRender) { try { opts.onRender(signed); } catch (e) {} }
  }
  function refreshAuthUis() {
    authUis = authUis.filter(function (el) { return document.contains(el); });
    authUis.forEach(function (el) { try { renderAuthUi(el); } catch (e) {} });
  }
  onStatus(function () { refreshAuthUis(); });

  // Shared styles for the quiet auth UI — tokens only (design-tokens.css).
  (function injectCss() {
    try {
      if (document.getElementById("sam-sync-auth-css")) return;
      var css =
        ".sam-sync-auth{display:inline-flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:var(--space-050) var(--space-100);vertical-align:middle;max-width:100%}" +
        ".sam-sync-auth .sam-sync-label{white-space:nowrap}" +
        ".sam-sync-auth .sam-sync-signout{display:inline-flex;align-items:center;justify-content:center;min-height:var(--touch-min);min-width:var(--touch-min);padding:var(--space-0) var(--space-050);margin:var(--space-0);background:none;border:0;font:inherit;color:inherit;text-decoration:underline;text-underline-offset:var(--space-025);cursor:pointer}" +
        ".sam-sync-auth .sam-sync-gbtn{display:inline-flex;align-items:center;justify-content:center;min-height:var(--touch-min);max-width:100%}" +
        ".sam-sync-auth .sam-sync-gbtn>div{display:flex;align-items:center;min-height:var(--touch-min)}.sam-sync-auth .sam-sync-gbtn iframe{position:absolute!important;width:0!important;height:0!important;border:0;opacity:0;pointer-events:none}.sam-sync-auth .sam-sync-gbtn div[role=button]{min-height:var(--touch-min);display:flex;align-items:center;box-sizing:border-box}" +
        ".sam-sync-auth .sam-sync-fallback-btn{min-height:var(--touch-min);padding:var(--space-100) var(--space-200);border-radius:var(--radius-pill);border:1px solid var(--color-border);background:var(--color-surface);color:var(--color-text);font:inherit;font-size:var(--text-sm);cursor:pointer}" +
        ".sam-sync-auth .sam-sync-error{flex-basis:100%;color:var(--color-accent-warm);font-size:var(--text-xs)}" +
        ".sam-sync-auth .sam-sync-signout:focus-visible,.sam-sync-auth .sam-sync-fallback-btn:focus-visible{outline:3px solid var(--color-focus-ring);outline-offset:2px}";
      var st = document.createElement("style");
      st.id = "sam-sync-auth-css";
      st.textContent = css;
      (document.head || document.documentElement).appendChild(st);
    } catch (e) {}
  })();

  window.SamSync = {
    url: SYNC_URL,
    clientId: GOOGLE_CLIENT_ID,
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
    status: function () { return isSignedIn() ? state.status : "signed_out"; },
    label: label,
    isSignedIn: isSignedIn,
    getEmail: getEmail,
    signOut: signOut,
    renderGoogleButton: renderGoogleButton,
    promptOneTap: promptOneTap,
    mountAuthUI: mountAuthUI,
    onAuth: onAuth,
    handleCredential: handleCredential
  };
})();
