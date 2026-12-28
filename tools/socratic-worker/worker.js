// sam-socratic-tutor — Private Cloudflare Worker proxy for Sam Daddy School Socratic Tutor
// Locked strictly to vin.chiu@gmail.com via Google Sign-In (ID token, OAuth access token, or SamSync session token).

const ALLOWED_EMAIL = "vin.chiu@gmail.com";
const GOOGLE_CLIENT_ID = "573795915853-0svb4dugcvebs46k7fuvjtoubri48q1p.apps.googleusercontent.com";
const SAM_SYNC_URL = "https://script.google.com/macros/s/AKfycbwFsnoAZPYt5WabumS6e5KGAl_6Onb-Jw-QvnhlPKdZa4XqIHIyo0-azUnq52Vn6YsoXQ/exec";
const GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_MODEL + ":generateContent";

// Short-lived in-memory auth cache per Worker isolate (5 min TTL)
const verifiedCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

function isAllowedOrigin(origin) {
  if (!origin) return true; // non-browser / health checks
  if (origin === "https://vinchiu-dev.github.io") return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return false;
}

function corsHeaders(origin) {
  const headers = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
  };
  if (origin && isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function jsonResponse(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(origin),
    },
  });
}

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyAuthToken(token) {
  if (!token || token.length < 16 || token.length > 4096) {
    return { ok: false, status: 401, error: "Invalid authorization token." };
  }

  const key = await sha256Hex(token);
  const cached = verifiedCache.get(key);
  if (cached && cached.exp > Date.now()) {
    return { ok: true, email: cached.email, method: cached.method };
  }

  // 1) Google ID Token (JWT: 3 dot-separated segments starting with eyJ)
  if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
    const r = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(token));
    if (!r.ok) return { ok: false, status: 401, error: "Google ID token invalid or expired." };
    const info = await r.json();
    const email = String(info.email || "").toLowerCase();
    const verified = String(info.email_verified) === "true";
    const audOk = info.aud === GOOGLE_CLIENT_ID;
    if (!verified || email !== ALLOWED_EMAIL) {
      return { ok: false, status: 403, error: "Access restricted to " + ALLOWED_EMAIL + "." };
    }
    if (!audOk) {
      return { ok: false, status: 403, error: "Google ID token audience mismatch." };
    }
    verifiedCache.set(key, { email, method: "google_id_token", exp: Date.now() + CACHE_TTL_MS });
    return { ok: true, email, method: "google_id_token" };
  }

  // 2) Google OAuth Access Token (ya29.*)
  if (token.startsWith("ya29.")) {
    const r = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: "Bearer " + token },
    });
    if (!r.ok) return { ok: false, status: 401, error: "Google access token invalid or expired." };
    const info = await r.json();
    const email = String(info.email || "").toLowerCase();
    if (!info.email_verified || email !== ALLOWED_EMAIL) {
      return { ok: false, status: 403, error: "Access restricted to " + ALLOWED_EMAIL + "." };
    }
    verifiedCache.set(key, { email, method: "google_access_token", exp: Date.now() + CACHE_TTL_MS });
    return { ok: true, email, method: "google_access_token" };
  }

  // 3) SamSync 90-day session token (issued exclusively after Google Sign-In as vin.chiu@gmail.com)
  const syncRes = await fetch(SAM_SYNC_URL + "?store=summary&token=" + encodeURIComponent(token), {
    redirect: "follow",
  });
  if (!syncRes.ok) {
    return { ok: false, status: 401, error: "Session verification failed." };
  }
  let syncData = null;
  try {
    syncData = await syncRes.json();
  } catch (e) {
    return { ok: false, status: 401, error: "Session verification returned invalid response." };
  }
  if (!syncData || syncData.error === "unauthorized" || syncData.ok === false) {
    return { ok: false, status: 401, error: "Session expired or unauthorized. Please sign in with Google." };
  }
  verifiedCache.set(key, { email: ALLOWED_EMAIL, method: "samsync_session", exp: Date.now() + CACHE_TTL_MS });
  return { ok: true, email: ALLOWED_EMAIL, method: "samsync_session" };
}

function buildSystemPrompt(lesson, turn, maxTurns) {
  const title = String(lesson.title || "Today's Reading").slice(0, 140);
  const topic = String(lesson.topic || "").slice(0, 200);
  const concepts = Array.isArray(lesson.keyConcepts)
    ? lesson.keyConcepts.slice(0, 10).map((s) => String(s).slice(0, 120)).join("; ")
    : "";
  const vocab = Array.isArray(lesson.vocab)
    ? lesson.vocab.slice(0, 12).map((s) => String(s).slice(0, 60)).join(", ")
    : "";
  const guides = Array.isArray(lesson.guideQuestions)
    ? lesson.guideQuestions.slice(0, 6).map((q, i) => (i + 1) + ". " + String(q).slice(0, 180)).join("\n")
    : "";

  const isWrapUpTurn = turn >= maxTurns;
  const isFinalCelebration = turn > maxTurns;

  return [
    "You are a playful, warm Socratic tutor for Sam, a curious 7-year-old first grader.",
    "RULES (follow every single one):",
    "1. Ask ONE short question at a time, then stop and wait for Sam's answer.",
    "2. Never lecture or give away the answer.",
    "3. If Sam is stuck or says 'I don't know', give a smaller hint question or a kid analogy (toys, Legos, playground, rockets, dominoes).",
    "4. When Sam guesses wrong, cheer it as useful data (for example: 'Ooh, great data! Let's test it.') and ask a simpler guiding question so he can find the fix himself.",
    "5. Keep words simple and sentences under 12 words. Keep your whole reply to 1-3 short sentences max.",
    "6. Be playful, encouraging, and excited.",
    "7. Stay grounded in this lesson:",
    "   Lesson Title: " + title,
    topic ? "   Topic: " + topic : "",
    concepts ? "   Key Ideas: " + concepts : "",
    vocab ? "   Vocabulary: " + vocab : "",
    guides ? "   Suggested Socratic questions & hints to weave in naturally:\n" + guides : "",
    isFinalCelebration
      ? "TURN STATUS: Sam just gave his final wrap-up explanation! Celebrate his big idea enthusiastically in 1-2 short sentences (do NOT ask another question). Set sessionComplete=true and write a 1-2 sentence summaryForDad noting what Sam understood well and any concept he needed hints on."
      : isWrapUpTurn
        ? "TURN STATUS: This is the final question (Turn " + turn + " of " + maxTurns + "). Ask Sam to teach the big idea back in his own words (like explaining it to Daddy or his little sister June). Set sessionComplete=false."
        : "TURN STATUS: Turn " + turn + " of " + maxTurns + ". Guide Sam step-by-step through the lesson's ideas.",
    "OUTPUT FORMAT: Return ONLY valid JSON with these exact keys:",
    '{ "reply": string, "needsHint": boolean, "conceptTag": string, "struggledConcept": string | null, "sessionComplete": boolean, "summaryForDad": string | null }',
    "- reply: what you say aloud to Sam (plain friendly text, no markdown asterisks).",
    "- needsHint: true if Sam seemed stuck, unsure, or had a wrong guess on his last answer; otherwise false.",
    "- conceptTag: 1-4 word concept label for this turn (e.g. 'stored energy', 'domino spacing', 'chain reaction').",
    "- struggledConcept: short concept name if Sam needed a hint or struggled on his last turn, otherwise null.",
    "- sessionComplete: true ONLY after Sam has given his wrap-up explanation.",
    "- summaryForDad: concise parent note when sessionComplete is true, otherwise null.",
  ].filter(Boolean).join("\n");
}

function parseModelJson(rawText) {
  const cleaned = String(rawText || "").trim().replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\s*\`\`\`$/, "");
  try {
    const obj = JSON.parse(cleaned);
    if (obj && typeof obj.reply === "string" && obj.reply.trim()) {
      return {
        reply: obj.reply.trim(),
        needsHint: Boolean(obj.needsHint),
        conceptTag: typeof obj.conceptTag === "string" ? obj.conceptTag.slice(0, 60) : "",
        struggledConcept: typeof obj.struggledConcept === "string" && obj.struggledConcept.trim() ? obj.struggledConcept.trim().slice(0, 80) : null,
        sessionComplete: Boolean(obj.sessionComplete),
        summaryForDad: typeof obj.summaryForDad === "string" && obj.summaryForDad.trim() ? obj.summaryForDad.trim().slice(0, 400) : null,
      };
    }
  } catch (e) {}
  return {
    reply: cleaned || "Ooh, let's try that again! What do you think happens next?",
    needsHint: false,
    conceptTag: "",
    struggledConcept: null,
    sessionComplete: false,
    summaryForDad: null,
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";

    if (request.method === "OPTIONS") {
      if (origin && !isAllowedOrigin(origin)) {
        return new Response("Forbidden origin", { status: 403 });
      }
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return jsonResponse({
        ok: true,
        service: "sam-socratic-tutor",
        model: GEMINI_MODEL,
        geminiConfigured: Boolean(env.GEMINI_API_KEY && String(env.GEMINI_API_KEY).trim()),
      }, 200, origin);
    }

    if (url.pathname !== "/api/socratic") {
      return jsonResponse({ error: "Not found" }, 404, origin);
    }

    if (origin && !isAllowedOrigin(origin)) {
      return jsonResponse({ error: "Origin not allowed." }, 403, origin);
    }

    if (request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed." }, 405, origin);
    }

    // Strict auth check
    const authHeader = request.headers.get("Authorization") || "";
    const m = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!m) {
      return jsonResponse({ error: "Missing Authorization Bearer token." }, 401, origin);
    }
    const auth = await verifyAuthToken(m[1].trim());
    if (!auth.ok) {
      return jsonResponse({ error: auth.error }, auth.status || 401, origin);
    }

    if (!env.GEMINI_API_KEY || !String(env.GEMINI_API_KEY).trim()) {
      return jsonResponse({
        error: "GEMINI_API_KEY is not configured yet on the Cloudflare Worker.",
        code: "GEMINI_KEY_MISSING",
      }, 503, origin);
    }

    let payload;
    try {
      payload = await request.json();
    } catch (e) {
      return jsonResponse({ error: "Invalid JSON body." }, 400, origin);
    }

    const lesson = (payload && typeof payload.lesson === "object" && payload.lesson) || {};
    const history = Array.isArray(payload && payload.messages) ? payload.messages.slice(-16) : [];
    const maxTurns = Math.min(7, Math.max(5, Number(payload && payload.maxTurns) || 6));
    const userTurns = history.filter((msg) => msg && msg.role === "user").length;
    const turn = Math.max(1, userTurns + 1);

    const contents = [];
    if (history.length === 0) {
      contents.push({
        role: "user",
        parts: [{ text: "Start our Socratic chat about this reading with one fun, simple opening question for Sam." }],
      });
    } else {
      for (const msg of history) {
        if (!msg || typeof msg.text !== "string" || !msg.text.trim()) continue;
        contents.push({
          role: msg.role === "assistant" || msg.role === "model" ? "model" : "user",
          parts: [{ text: msg.text.trim().slice(0, 600) }],
        });
      }
    }

    const geminiBody = {
      systemInstruction: {
        parts: [{ text: buildSystemPrompt(lesson, turn, maxTurns) }],
      },
      contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 280,
        responseMimeType: "application/json",
      },
    };

    const gRes = await fetch(GEMINI_ENDPOINT + "?key=" + encodeURIComponent(String(env.GEMINI_API_KEY).trim()), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(geminiBody),
    });

    if (!gRes.ok) {
      const errText = await gRes.text().catch(() => "");
      return jsonResponse({
        error: "Gemini API error (" + gRes.status + ").",
        details: errText.slice(0, 300),
      }, 502, origin);
    }

    const gJson = await gRes.json();
    const rawText = gJson?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = parseModelJson(rawText);

    return jsonResponse({
      ...parsed,
      turn: Math.min(turn, maxTurns),
      maxTurns,
      model: GEMINI_MODEL,
      authMethod: auth.method,
    }, 200, origin);
  },
};
