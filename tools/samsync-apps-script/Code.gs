/**
 * Sam's Quest — zero-config cross-device sync backend (Google Apps Script web app).
 *
 * Storage: JSON files in the Google Drive folder "Sam's Quest Sync".
 *   progress.json            game progress (same shape as progress.json on the GitHub "progress" branch)
 *   trees-status.json        Knowledge Tree check-offs  { version, updatedAt, note, statuses: { nodeId: { s, t, title?, tree? } } }
 *   readings-status.json     reading read/archived check-offs { version, updatedAt, note, items: { lessonId: { read, t } } }
 *   activity-YYYY-MM.json    activity log for one month { month, updatedAt, records: [ { id, t, date, ... } ] }
 *   activity-summary.json    activity summary (same shape as activity/summary.json)
 *
 * Deploy: Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
 *        (The URL itself is reachable, but every data route requires a signed session token.)
 *
 * Auth (Dec 25, 2026): Vin asked that only his Google account can access the sync data.
 *   POST { "store": "auth", "idToken": "<Google ID token from Sign in with Google>" }
 *     -> verifies the ID token with Google (audience = our OAuth Web Client ID, email =
 *        vin.chiu@gmail.com, email verified, not expired) and returns a 90-day HMAC-signed
 *        session token { ok, token, email, exp }.
 *   Every data GET needs &token=<session token>; every data POST needs "token" in the body.
 *   Without a valid token the response is { ok: false, error: "unauthorized" } and no Drive
 *   file is read or written. Only GET ?store=ping is public and returns no data.
 *   A valid token with < 30 days left gets a fresh "renewedToken" in the response.
 *
 * GET  ?store=progress | trees | readings | summary | all   (+ &token=...)
 *      ?store=activity&month=YYYY-MM          (month defaults to the current month, America/New_York)
 *      ?store=activity&months=1               (also lists which months exist)
 *      ?store=ping
 * POST body JSON (send as Content-Type: text/plain;charset=utf-8 to avoid a CORS preflight):
 *      { "store": "progress", "data": { ...progress... } }
 *      { "store": "trees",    "data": { "statuses": { ... } } }      (or "nodes")
 *      { "store": "readings", "data": { "items": { ... } } }         (or "lessons")
 *      { "store": "activity", "month": "YYYY-MM", "records": [ ... ], "summary": { ... } }   (summary optional)
 *      { "store": "summary",  "data": { ... } }
 *      { "store": "batch", "progress": {...}, "trees": {...}, "readings": {...},
 *        "activity": { "records": [...] }  OR  [ ... ], "summary": {...} }               (any subset)
 *      "data" may also be called "payload".
 * Response: { ok: true, store, data: <merged> }  (batch: { ok, store: "batch", results: { store: merged } })
 *           { ok: false, error: "..." }
 *
 * Gemini Live voice tutor (Dec 28, 2026):
 *   POST { "action": "mintGeminiToken", "token": "<SamSync session token>" }
 *     -> checks the session token (only vin.chiu@gmail.com) and mints a short-lived
 *        Gemini Live ephemeral token via POST https://generativelanguage.googleapis.com/v1beta/auth_tokens
 *        using GEMINI_API_KEY from Script Properties. Returns
 *        { ok: true, token: "auth_tokens/...", model, voice, expireTime, newSessionExpireTime }.
 *        If GEMINI_API_KEY is missing: { ok: false, code: "not_configured" }.
 *        The Gemini API key is never returned to the browser.
 */

var FOLDER_ID = "1vfA3eWb5w6IdW6RzulwOvKaw-ipFTd80"; // Drive folder "Sam's Quest Sync"
var TZ = "America/New_York";
var MAX_BYTES = 500 * 1024;
var WRITE_STORES = ["progress", "trees", "readings", "activity", "summary"];
var READ_STORES = ["progress", "trees", "readings", "activity", "summary", "all", "ping"];

// ---- Google Sign-In lock (only ALLOWED_EMAIL may read or write sync data) ----
var GOOGLE_CLIENT_ID = "573795915853-0svb4dugcvebs46k7fuvjtoubri48q1p.apps.googleusercontent.com";
var ALLOWED_EMAIL = "vin.chiu@gmail.com";
var SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
var RENEW_BEFORE_MS = 30 * 24 * 60 * 60 * 1000; // renew active devices when < 30 days remain
var HMAC_PROP = "SAM_SYNC_HMAC_SECRET";

var FILES = {
  progress: "progress.json",
  trees: "trees-status.json",
  readings: "readings-status.json",
  summary: "activity-summary.json"
};

var TREES_NOTE = "Sam's Knowledge Tree check-offs. statuses[nodeId] = {s: not_started|growing|solid, t: ms timestamp}. Newest t per node wins. Node ids match knowledge-trees/data.json on main.";
var READINGS_NOTE = "Sam's reading library read/archived check-offs. items[lessonId] = {read: bool, t: ms}. Newest t per lesson wins. Lesson ids match readings/library.json on main.";

// ---------------------------------------------------------------------------
// HTTP entry points
// ---------------------------------------------------------------------------

function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    var store = String(p.store || "all").toLowerCase();
    if (store === "ping") return json_({ ok: true, authRequired: true, service: "sams-quest-sync" });
    // Everything else requires a valid session token — checked BEFORE any Drive access.
    var session = verifySessionToken_(p.token);
    if (!session) return unauthorized_();
    if (READ_STORES.indexOf(store) < 0) return withRenewal_({ ok: false, error: "unknown store: " + store, stores: READ_STORES }, session);
    if (store === "all") {
      return json_({
        ok: true,
        store: "all",
        progress: readStore_("progress"),
        trees: readStore_("trees"),
        readings: readStore_("readings"),
        summary: readStore_("summary"),
        activityMonths: listActivityMonths_()
      }, session);
    }
    if (store === "activity") {
      var month = validMonth_(p.month) ? p.month : currentMonth_();
      var out = readActivity_(month);
      out.ok = true;
      out.store = "activity";
      if (p.months) out.months = listActivityMonths_();
      return withRenewal_(out, session);
    }
    return withRenewal_(readStore_(store), session);
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function doPost(e) {
  var lock = null;
  var locked = false;
  try {
    var raw = e && e.postData && e.postData.contents;
    if (!raw && e && e.parameter && e.parameter.payload) raw = e.parameter.payload; // fallback
    if (!raw) return unauthorized_();
    if (byteLength_(raw) > MAX_BYTES) return json_({ ok: false, error: "payload too large (max 500 KB)" });

    var body;
    try { body = JSON.parse(raw); } catch (pe) { return unauthorized_(); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return unauthorized_();

    var store = String(body.store || (e.parameter && e.parameter.store) || "").toLowerCase();
    if (store === "auth") return json_(handleAuth_(body));

    // Gemini Live ephemeral token for the Socratic voice tutor (requires a valid session token).
    var action = String(body.action || "").toLowerCase();
    if (action === "mintgeminitoken" || store === "mintgeminitoken") {
      var mintSession = verifySessionToken_(body.token);
      if (!mintSession) return unauthorized_();
      return withRenewal_(mintGeminiToken_(), mintSession);
    }

    // Every data write requires a valid session token — checked BEFORE any Drive access or lock.
    var session = verifySessionToken_(body.token);
    if (!session) return unauthorized_();

    if (store !== "batch" && WRITE_STORES.indexOf(store) < 0) {
      return withRenewal_({ ok: false, error: "unknown or missing store: " + store, stores: WRITE_STORES.concat(["batch"]) }, session);
    }

    lock = LockService.getScriptLock();
    lock.waitLock(15000);
    locked = true;

    if (store === "batch") {
      var results = {};
      WRITE_STORES.forEach(function (s) {
        if (body[s] === undefined || body[s] === null) return;
        results[s] = writeStore_(s, body[s], body);
      });
      if (!Object.keys(results).length) return withRenewal_({ ok: false, error: "batch has no stores" }, session);
      return withRenewal_({ ok: true, store: "batch", results: results }, session);
    }

    var data = pickData_(body, store);
    var merged = writeStore_(store, data, body);
    var resp = { ok: true, store: store, data: merged };
    if (store === "activity" && merged && merged.summary) { resp.summary = merged.summary; resp.data = merged.activity; }
    return withRenewal_(resp, session);
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  } finally {
    if (locked && lock) { try { lock.releaseLock(); } catch (x) {} }
  }
}

// ---------------------------------------------------------------------------
// Write dispatch (called while holding the script lock)
// ---------------------------------------------------------------------------

function pickData_(body, store) {
  if (body.data !== undefined) return body.data;
  if (body.payload !== undefined) return body.payload;
  if (store === "activity") return body; // records / month / summary live at top level
  if (body[store] !== undefined) return body[store];
  // Bare object: strip envelope keys.
  var copy = {};
  Object.keys(body).forEach(function (k) { if (k !== "store" && k !== "month" && k !== "token") copy[k] = body[k]; });
  return copy;
}

function writeStore_(store, data, body) {
  if (store === "progress") {
    if (!isObj_(data)) throw new Error("progress data must be an object");
    var mp = mergeProgress_(readJson_(FILES.progress) || {}, data);
    writeJson_(FILES.progress, mp);
    return mp;
  }
  if (store === "trees") {
    var mt = mergeTrees_(readJson_(FILES.trees), data);
    writeJson_(FILES.trees, mt);
    return mt;
  }
  if (store === "readings") {
    var mr = mergeReadings_(readJson_(FILES.readings), data);
    writeJson_(FILES.readings, mr);
    return mr;
  }
  if (store === "summary") {
    if (!isObj_(data)) throw new Error("summary data must be an object");
    var ms = mergeSummary_(readJson_(FILES.summary), data);
    writeJson_(FILES.summary, ms);
    return ms;
  }
  if (store === "activity") {
    return writeActivity_(data, body);
  }
  throw new Error("unknown store: " + store);
}

function readStore_(store) {
  var d = readJson_(FILES[store]);
  if (d) return d;
  if (store === "trees") return { version: 1, updatedAt: null, note: TREES_NOTE, statuses: {} };
  if (store === "readings") return { version: 1, updatedAt: null, note: READINGS_NOTE, items: {} };
  return {};
}

// ---------------------------------------------------------------------------
// progress.json merge — mirrors mergeRemoteProgress() in index.html.
// "stored" plays the role of the device's local copy, "incoming" the remote copy,
// except for un-timestamped preferences, where the newest writer (incoming) wins.
// ---------------------------------------------------------------------------

var TIMED_KEYS = ["trouble", "pool", "starredSentences", "hiddenWords", "archived", "en_starred", "math_missed", "chips"];
var UNION_KEYS = ["practiceDays", "en_mastered", "freezes"];
var PREF_KEYS = ["math_sets", "car_deck", "car_gap", "car_len", "soundOn", "zh_slow"];
var TODAY_MARKERS = ["goalClaimed", "wodDone", "spokenClaimed"];

function mergeProgress_(stored, incoming) {
  stored = isObj_(stored) ? stored : {};
  var out = clone_(stored);
  var today = todayKey_();

  // Unknown / future keys: keep stored, add anything only the incoming copy has.
  Object.keys(incoming).forEach(function (k) {
    if (out[k] === undefined && incoming[k] !== undefined) out[k] = clone_(incoming[k]);
  });

  // additive-only sets: union
  UNION_KEYS.forEach(function (k) {
    if (!Array.isArray(incoming[k])) return;
    var base = Array.isArray(stored[k]) ? stored[k] : [];
    var merged = unionArray_(base, incoming[k]);
    if (k === "practiceDays") { merged.sort(); merged = merged.slice(-400); }
    out[k] = merged;
  });

  // sets/values where removals or redemptions matter: newest timestamp wins the whole value
  TIMED_KEYS.forEach(function (k) {
    if (incoming[k] === undefined) return;
    var at = k + "_at";
    var iAt = num_(incoming[at]);
    var sAt = num_(stored[at]);
    if (stored[k] === undefined || iAt > sAt) {
      out[k] = clone_(incoming[k]);
      if (incoming[at] !== undefined || stored[at] !== undefined) out[at] = Math.max(iAt, sAt);
    } else {
      out[at] = Math.max(iAt, sAt);
    }
  });

  // legacy fallback if neither copy has a chips_at timestamp yet
  if (typeof incoming.chips === "number" && !incoming.chips_at && !stored.chips_at &&
      (typeof stored.chips !== "number" || incoming.chips > stored.chips)) {
    out.chips = incoming.chips;
  }

  // custom word lists: add anything not already present
  addNew_(out, stored, incoming, "customWords", function (w) { return (w.hanzi || "") + "|" + (w.pinyin || "") + "|" + (w.en || ""); });
  addNew_(out, stored, incoming, "en_myWords", function (w) { return String(w.word || "").toLowerCase(); });
  addNew_(out, stored, incoming, "wodHistory", function (w) { return (w.pinyin || "") + "|" + (w.en || ""); });

  if (Array.isArray(incoming.chipLog) && incoming.chipLog.length) {
    var mine = Array.isArray(stored.chipLog) ? stored.chipLog : [];
    var keyOf = function (x) { return (x.at || 0) + "|" + x.amount + "|" + (x.note || ""); };
    var seen = {};
    mine.forEach(function (x) { seen[keyOf(x)] = 1; });
    var log = mine.concat(incoming.chipLog.filter(function (x) { return x && !seen[keyOf(x)]; }));
    log.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
    out.chipLog = log.slice(0, 100);
  }

  // today's counters: keep today's value, whichever copy is further along
  ["dayCount", "spokenCount"].forEach(function (k) {
    var s = stored[k], i = incoming[k];
    var sToday = isObj_(s) && s.date === today;
    var iToday = isObj_(i) && i.date === today;
    if (sToday && iToday) out[k] = num_(i.n) > num_(s.n) ? clone_(i) : clone_(s);
    else if (iToday) out[k] = clone_(i);
    else if (sToday) out[k] = clone_(s);
    else if (isObj_(i) && (!isObj_(s) || String(i.date || "") > String(s.date || ""))) out[k] = clone_(i);
  });

  TODAY_MARKERS.forEach(function (k) {
    if (incoming[k] === today) out[k] = incoming[k];
    else if (stored[k] === today) out[k] = stored[k];
    else if (typeof incoming[k] === "string" && incoming[k] > String(stored[k] || "")) out[k] = incoming[k];
  });

  // word of the day: whatever was set today, on any device
  if (isObj_(incoming.wordOfDay) && incoming.wordOfDay.date === today) out.wordOfDay = clone_(incoming.wordOfDay);
  else if (isObj_(stored.wordOfDay) && stored.wordOfDay.date === today) out.wordOfDay = clone_(stored.wordOfDay);

  // spaced repetition: most recently touched record per item
  if (isObj_(incoming.srs)) {
    var srs = isObj_(stored.srs) ? clone_(stored.srs) : {};
    Object.keys(incoming.srs).forEach(function (k) {
      var inc = incoming.srs[k];
      if (!srs[k] || num_(inc && inc.last) > num_(srs[k].last)) srs[k] = clone_(inc);
    });
    out.srs = srs;
  }

  // preferences (no timestamps): the device that just wrote wins
  PREF_KEYS.forEach(function (k) {
    if (incoming[k] !== undefined && incoming[k] !== null) out[k] = clone_(incoming[k]);
  });

  // Make-10 automaticity: newest snapshot wins
  if (isObj_(incoming.math_make10)) {
    var sm = isObj_(stored.math_make10) ? stored.math_make10 : null;
    if (!sm || num_(incoming.math_make10.at) > num_(sm.at)) out.math_make10 = clone_(incoming.math_make10);
  }

  // Chinese Lessons hub: newest timestamp per lesson wins
  if (isObj_(incoming.zh_lessons)) {
    var zl = isObj_(stored.zh_lessons) ? clone_(stored.zh_lessons) : {};
    Object.keys(incoming.zh_lessons).forEach(function (id) {
      var rec = incoming.zh_lessons[id];
      if (!isObj_(rec)) return;
      if (!zl[id] || num_(rec.t) > num_(zl[id].t)) zl[id] = clone_(rec);
    });
    out.zh_lessons = zl;
  }

  // Optional "today" block, if a future client adds one: newest updatedAt / at wins.
  if (incoming.today !== undefined) {
    var st = stored.today;
    if (st === undefined || stampOf_(incoming.today) >= stampOf_(st)) out.today = clone_(incoming.today);
  }

  return out;
}

function addNew_(out, stored, incoming, k, keyOf) {
  if (!Array.isArray(incoming[k]) || !incoming[k].length) return;
  var mine = Array.isArray(stored[k]) ? stored[k] : [];
  var seen = {};
  mine.forEach(function (x) { if (x && typeof x === "object") seen[keyOf(x)] = 1; });
  out[k] = mine.concat(incoming[k].filter(function (x) {
    if (!x || typeof x !== "object") return false;
    var key = keyOf(x);
    if (seen[key]) return false;
    seen[key] = 1;
    return true;
  }));
}

// ---------------------------------------------------------------------------
// trees / readings merge — newest timestamp per id wins
// ---------------------------------------------------------------------------

function mergeTrees_(storedDoc, incoming) {
  var stored = statusMap_(storedDoc, ["statuses", "nodes"]);
  var inc = statusMap_(incoming, ["statuses", "nodes"]);
  if (!inc) throw new Error("trees data must contain a statuses (or nodes) map");
  var out = clone_(stored);
  Object.keys(inc).forEach(function (id) {
    var v = normTree_(inc[id]);
    if (!v) return;
    var cur = normTree_(out[id]);
    if (!cur || v.t > cur.t) {
      // keep title/tree labels if the newer record doesn't carry them
      if (cur) {
        if (v.title === undefined && cur.title !== undefined) v.title = cur.title;
        if (v.tree === undefined && cur.tree !== undefined) v.tree = cur.tree;
      }
      out[id] = v;
    } else if (isObj_(out[id])) {
      if (out[id].title === undefined && v.title !== undefined) out[id].title = v.title;
      if (out[id].tree === undefined && v.tree !== undefined) out[id].tree = v.tree;
    }
  });
  var doc = isObj_(storedDoc) ? clone_(storedDoc) : {};
  delete doc.nodes;
  doc.version = doc.version || 1;
  doc.updatedAt = new Date().toISOString();
  doc.note = doc.note || TREES_NOTE;
  doc.statuses = out;
  return doc;
}

function normTree_(v) {
  var ORDER = ["not_started", "growing", "solid"];
  if (typeof v === "string") return ORDER.indexOf(v) >= 0 ? { s: v, t: 0 } : null;
  if (!isObj_(v)) return null;
  var s = v.s !== undefined ? v.s : v.status;
  if (ORDER.indexOf(s) < 0) return null;
  var o = clone_(v);
  o.s = s;
  o.t = num_(v.t !== undefined ? v.t : v.updatedAt);
  return o;
}

function mergeReadings_(storedDoc, incoming) {
  var stored = statusMap_(storedDoc, ["items", "lessons"]) || {};
  var inc = statusMap_(incoming, ["items", "lessons"]);
  if (!inc) throw new Error("readings data must contain an items (or lessons) map");
  var out = clone_(stored);
  Object.keys(inc).forEach(function (id) {
    var v = normReading_(inc[id]);
    if (!v) return;
    var cur = normReading_(out[id]);
    if (!cur || v.t > cur.t) out[id] = v;
  });
  var doc = isObj_(storedDoc) ? clone_(storedDoc) : {};
  delete doc.lessons;
  doc.version = doc.version || 1;
  doc.updatedAt = new Date().toISOString();
  doc.note = doc.note || READINGS_NOTE;
  doc.items = out;
  return doc;
}

function normReading_(v) {
  if (typeof v === "boolean") return { read: v, t: 0 };
  if (!isObj_(v)) return null;
  var o = clone_(v);
  o.read = !!(v.read !== undefined ? v.read : v.done);
  o.t = num_(v.t !== undefined ? v.t : v.updatedAt);
  return o;
}

function statusMap_(doc, keys) {
  if (!isObj_(doc)) return null;
  for (var i = 0; i < keys.length; i++) {
    if (isObj_(doc[keys[i]])) return doc[keys[i]];
  }
  // bare map (no envelope) — only if it doesn't look like an envelope
  if (doc.version === undefined && doc.updatedAt === undefined && doc.note === undefined) return doc;
  return null;
}

// ---------------------------------------------------------------------------
// activity log
// ---------------------------------------------------------------------------

function writeActivity_(data, body) {
  var records = [];
  var month = null;
  var summary = body && body.summary;
  if (Array.isArray(data)) records = data;
  else if (isObj_(data)) {
    if (Array.isArray(data.records)) records = data.records;
    else if (Array.isArray(data.activity)) records = data.activity;
    if (validMonth_(data.month)) month = data.month;
    if (summary === undefined && data.summary !== undefined) summary = data.summary;
  } else if (data !== undefined && data !== null) {
    throw new Error("activity data must be an array of records or { records: [...] }");
  }
  if (!month && body && validMonth_(body.month)) month = body.month;

  // Bucket records by month (record.date, else record.ts, else the given/current month).
  var buckets = {};
  records.forEach(function (r) {
    if (!isObj_(r) || !r.id) return;
    var m = String(r.date || r.ts || "").slice(0, 7);
    if (!validMonth_(m)) m = month || currentMonth_();
    (buckets[m] = buckets[m] || []).push(r);
  });
  if (!Object.keys(buckets).length && month) buckets[month] = [];

  var written = {};
  Object.keys(buckets).sort().forEach(function (m) {
    var name = activityFile_(m);
    var existing = readActivity_(m).records;
    var merged = dedupeRecords_(existing, buckets[m]);
    writeJson_(name, { month: m, updatedAt: new Date().toISOString(), records: merged });
    written[m] = merged;
  });

  var primary = month || Object.keys(written).sort().pop() || currentMonth_();
  var result = { month: primary, records: written[primary] || readActivity_(primary).records };
  if (Object.keys(written).length > 1) result.months = written;

  if (summary !== undefined && summary !== null) {
    if (!isObj_(summary)) throw new Error("summary must be an object");
    var ms = mergeSummary_(readJson_(FILES.summary), summary);
    writeJson_(FILES.summary, ms);
    return { activity: result, summary: ms };
  }
  return result;
}

function readActivity_(month) {
  var d = readJson_(activityFile_(month));
  var recs = [];
  if (Array.isArray(d)) recs = d;
  else if (isObj_(d) && Array.isArray(d.records)) recs = d.records;
  return { month: month, records: recs };
}

function dedupeRecords_(existing, incoming) {
  var seen = {};
  var out = [];
  existing.concat(incoming).forEach(function (r) {
    if (!isObj_(r) || !r.id || seen[r.id]) return;
    seen[r.id] = 1;
    var c = clone_(r);
    delete c._s;
    out.push(c);
  });
  out.sort(function (a, b) { return num_(a.t) - num_(b.t); });
  return out;
}

function listActivityMonths_() {
  var months = [];
  var it = folder_().getFiles();
  while (it.hasNext()) {
    var n = it.next().getName();
    var m = /^activity-(\d{4}-\d{2})\.json$/.exec(n);
    if (m && months.indexOf(m[1]) < 0) months.push(m[1]);
  }
  return months.sort();
}

function activityFile_(month) { return "activity-" + month + ".json"; }

// Summary is recomputed client-side from all records; keep whichever was computed later.
function mergeSummary_(stored, incoming) {
  if (!isObj_(stored) || !Object.keys(stored).length) return clone_(incoming);
  var sT = Date.parse(stored.updated || stored.updatedAt || "") || 0;
  var iT = Date.parse(incoming.updated || incoming.updatedAt || "") || 0;
  if (sT && iT && iT < sT) return clone_(stored);
  return clone_(incoming);
}

// ---------------------------------------------------------------------------
// Drive helpers
// ---------------------------------------------------------------------------

var _folder = null;
function folder_() {
  if (!_folder) _folder = DriveApp.getFolderById(FOLDER_ID);
  return _folder;
}

function findFile_(name) {
  var it = folder_().getFilesByName(name);
  var best = null;
  while (it.hasNext()) {
    var f = it.next();
    if (f.isTrashed && f.isTrashed()) continue;
    if (!best || f.getLastUpdated() > best.getLastUpdated()) best = f;
  }
  return best;
}

function readJson_(name) {
  var f = findFile_(name);
  if (!f) return null;
  var txt = f.getBlob().getDataAsString("UTF-8");
  if (!txt || !txt.trim()) return null;
  try { return JSON.parse(txt); } catch (e) { throw new Error(name + " in Drive is not valid JSON"); }
}

function writeJson_(name, obj) {
  var txt = JSON.stringify(obj, null, 2);
  var f = findFile_(name);
  if (f) f.setContent(txt);
  else folder_().createFile(name, txt, "application/json");
}


// ---------------------------------------------------------------------------
// Google Sign-In auth: ID-token verification + HMAC-signed 90-day session tokens
// ---------------------------------------------------------------------------

function unauthorized_() { return json_({ ok: false, error: "unauthorized" }); }

// Secret used to sign session tokens. Generated once and kept in Script Properties
// (never hardcoded). Changing/deleting it signs every device out.
function getHmacSecret_() {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty(HMAC_PROP);
  if (!secret) {
    secret = Utilities.getUuid() + "-" + Utilities.getUuid();
    props.setProperty(HMAC_PROP, secret);
  }
  return secret;
}

function b64url_(bytesOrString) {
  return String(Utilities.base64EncodeWebSafe(bytesOrString)).replace(/=+$/, "");
}

function signPayload_(payloadB64) {
  return b64url_(Utilities.computeHmacSha256Signature(payloadB64, getHmacSecret_(), Utilities.Charset.UTF_8));
}

// Constant-time string comparison (no early exit on the first differing character).
function constantTimeEqual_(a, b) {
  a = String(a); b = String(b);
  var diff = a.length ^ b.length;
  var n = Math.max(a.length, b.length);
  for (var i = 0; i < n; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function mintSessionToken_(email) {
  var now = Date.now();
  var payload = { email: String(email).toLowerCase(), iat: now, exp: now + SESSION_TTL_MS, v: 1 };
  var payloadB64 = b64url_(Utilities.newBlob(JSON.stringify(payload)).getBytes());
  return payloadB64 + "." + signPayload_(payloadB64);
}

// Returns { email, exp } for a valid token, otherwise null.
function verifySessionToken_(token) {
  try {
    if (!token || typeof token !== "string" || token.length > 2048) return null;
    var parts = token.split(".");
    if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
    if (!/^[A-Za-z0-9_-]+$/.test(parts[0]) || !/^[A-Za-z0-9_-]+$/.test(parts[1])) return null;
    var expected = signPayload_(parts[0]);
    if (!constantTimeEqual_(expected, parts[1])) return null;
    var payload = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString("UTF-8"));
    if (!payload || typeof payload !== "object") return null;
    if (String(payload.email || "").toLowerCase() !== ALLOWED_EMAIL) return null;
    var exp = Number(payload.exp);
    if (!isFinite(exp) || !(exp > Date.now())) return null;
    return { email: ALLOWED_EMAIL, exp: exp };
  } catch (e) {
    return null;
  }
}

// Adds renewedToken to a response when the caller's valid token expires in < 30 days.
function withRenewal_(obj, session) {
  try {
    if (session && obj && typeof obj === "object" && !Array.isArray(obj) &&
        session.exp - Date.now() < RENEW_BEFORE_MS) {
      obj = clone_(obj);
      obj.renewedToken = mintSessionToken_(ALLOWED_EMAIL);
    }
  } catch (e) {}
  return json_(obj);
}

// POST { store: "auth", idToken } — exchange a Google ID token for a session token.
function handleAuth_(body) {
  var fail = { ok: false, error: "unauthorized" };
  try {
    var idToken = body && body.idToken;
    if (!idToken || typeof idToken !== "string" || idToken.length > 4096) return fail;
    var resp = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idToken), { muteHttpExceptions: true });
    if (!resp || resp.getResponseCode() !== 200) return fail;
    var info = JSON.parse(resp.getContentText());
    if (!info || typeof info !== "object") return fail;
    if (info.aud !== GOOGLE_CLIENT_ID) return fail;
    if (info.iss && info.iss !== "accounts.google.com" && info.iss !== "https://accounts.google.com") return fail;
    if (String(info.email || "").toLowerCase() !== ALLOWED_EMAIL) return fail;
    if (!(info.email_verified === true || info.email_verified === "true")) return fail;
    if (!(Number(info.exp) * 1000 > Date.now())) return fail;
    var token = mintSessionToken_(ALLOWED_EMAIL);
    var session = verifySessionToken_(token);
    return { ok: true, token: token, email: ALLOWED_EMAIL, exp: session ? session.exp : Date.now() + SESSION_TTL_MS };
  } catch (e) {
    return fail;
  }
}

// ---------------------------------------------------------------------------
// Gemini Live ephemeral tokens (hands-free Socratic voice tutor)
// ---------------------------------------------------------------------------

var GEMINI_KEY_PROP = "GEMINI_API_KEY";
var GEMINI_LIVE_MODEL = "gemini-live-1"; // Stable (GA) Live model on BidiGenerateContent, Dec 2026
var GEMINI_LIVE_VOICE = "Aoede";         // warm, natural prebuilt voice
var GEMINI_TOKEN_URL = "https://generativelanguage.googleapis.com/v1beta/auth_tokens";
var GEMINI_TOKEN_TTL_MIN = 30;           // session may keep sending messages for 30 minutes
var GEMINI_NEW_SESSION_MIN = 2;          // token must start its session within 2 minutes

function isoUtc_(ms) {
  return Utilities.formatDate(new Date(ms), "UTC", "yyyy-MM-dd'T'HH:mm:ss'Z'");
}

// Returns a plain object (withRenewal_ serializes it).
function mintGeminiToken_() {
  var key = "";
  try { key = String(PropertiesService.getScriptProperties().getProperty(GEMINI_KEY_PROP) || "").trim(); } catch (e) { key = ""; }
  if (!key) {
    return { ok: false, code: "not_configured", message: "GEMINI_API_KEY is not set in the SamSync Apps Script Script Properties." };
  }
  var now = Date.now();
  var expireMs = now + GEMINI_TOKEN_TTL_MIN * 60 * 1000;
  var newSessionMs = now + GEMINI_NEW_SESSION_MIN * 60 * 1000;
  var payload = {
    uses: 1,
    expireTime: isoUtc_(expireMs),
    newSessionExpireTime: isoUtc_(newSessionMs)
  };
  var resp;
  try {
    resp = UrlFetchApp.fetch(GEMINI_TOKEN_URL, {
      method: "post",
      contentType: "application/json",
      headers: { "x-goog-api-key": key },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
  } catch (e) {
    return { ok: false, code: "mint_failed", message: "Could not reach the Gemini API." };
  }
  var code = resp.getResponseCode();
  var data = null;
  try { data = JSON.parse(resp.getContentText()); } catch (e) { data = null; }
  if (code !== 200 || !data || typeof data.name !== "string" || !data.name) {
    var msg = data && data.error && data.error.message ? String(data.error.message) : ("HTTP " + code);
    // Never echo anything that could contain the key.
    msg = msg.split(key).join("[redacted]").slice(0, 200);
    return { ok: false, code: "mint_failed", message: "Gemini token request failed: " + msg };
  }
  return {
    ok: true,
    token: data.name,
    model: GEMINI_LIVE_MODEL,
    voice: GEMINI_LIVE_VOICE,
    expireTime: data.expireTime || payload.expireTime,
    newSessionExpireTime: data.newSessionExpireTime || payload.newSessionExpireTime
  };
}

// ---------------------------------------------------------------------------
// utils
// ---------------------------------------------------------------------------

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function isObj_(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
function num_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function clone_(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
function stampOf_(v) { return isObj_(v) ? num_(v.updatedAt || v.at || v.t) : 0; }
function validMonth_(m) { return typeof m === "string" && /^\d{4}-\d{2}$/.test(m); }
function byteLength_(s) { return Utilities.newBlob(String(s)).getBytes().length; }

function unionArray_(a, b) {
  var seen = {};
  var out = [];
  a.concat(b).forEach(function (x) {
    var k = typeof x === "string" ? "s:" + x : "j:" + JSON.stringify(x);
    if (seen[k]) return;
    seen[k] = 1;
    out.push(x);
  });
  return out;
}

function todayKey_() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd"); }
function currentMonth_() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM"); }
