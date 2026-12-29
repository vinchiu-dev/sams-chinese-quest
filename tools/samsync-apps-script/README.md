# SamSync Apps Script — Gemini Live token minting for the Socratic Tutor

This folder holds the SamSync Google Apps Script web app code (the backend behind
`https://script.google.com/macros/s/AKfycbwFsnoAZPYt5WabumS6e5KGAl_6Onb-Jw-QvnhlPKdZa4XqIHIyo0-azUnq52Vn6YsoXQ/exec`)
with one new action, **`mintGeminiToken`**, which lets Sam's Socratic Tutor start a
hands-free **Gemini Live** voice chat without any Cloudflare Worker.

The browser never sees `GEMINI_API_KEY`. It asks SamSync for a short-lived Gemini
ephemeral token, and SamSync only mints one when the request carries a valid SamSync
session token, which is only ever issued to **vin.chiu@gmail.com**.

## What `mintGeminiToken` does

Request (POST, `Content-Type: text/plain;charset=utf-8`, same as other SamSync writes):

```json
{ "action": "mintGeminiToken", "token": "<SamSync session token>" }
```

Responses:

| Case | Response |
| --- | --- |
| Valid session, key configured | `{ "ok": true, "token": "auth_tokens/…", "model": "gemini-live-1", "voice": "Aoede", "expireTime": "…", "newSessionExpireTime": "…" }` |
| Missing / invalid / expired session, or a different Google account | `{ "ok": false, "error": "unauthorized" }` |
| `GEMINI_API_KEY` not set in Script Properties | `{ "ok": false, "code": "not_configured", "message": "…" }` |
| Gemini rejected the token request | `{ "ok": false, "code": "mint_failed", "message": "…" }` (the key is redacted) |

Server-side call made by the script:

```
POST https://generativelanguage.googleapis.com/v1beta/auth_tokens
x-goog-api-key: <GEMINI_API_KEY>
{ "uses": 1, "expireTime": "<now + 30 min>", "newSessionExpireTime": "<now + 2 min>" }
```

The tutor then opens
`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=<token>`.

## Deploy steps (one time)

1. Open <https://script.google.com>, then open the **Sam's Quest Sync** project
   (the one deployed at the URL above).
2. Replace the contents of `Code.gs` with [`Code.gs`](./Code.gs) from this folder.
   It is the existing sync code plus the `mintGeminiToken` action; all existing
   sync routes are unchanged.
3. Click **Project Settings** (gear icon) → **Script Properties** → **Add script property**:
   - Property: `GEMINI_API_KEY`
   - Value: your Gemini API key from <https://aistudio.google.com/apikey>
4. Click **Deploy** → **Manage deployments** → pencil icon (edit) → **Version: New version** → **Deploy**.
   Editing the existing deployment keeps the same `/exec` URL, so nothing else needs to change.
   (Do not create a brand-new deployment, or the URL would change.)
5. Open any reading page, for example
   <https://vinchiu-dev.github.io/sams-chinese-quest/readings/domino-physics.html>,
   sign in with Google as vin.chiu@gmail.com, and tap **🎙️ Start Live Voice Chat**.
   Allow the microphone when the browser asks.

Until step 4 is done, the tutor shows a friendly banner saying live voice is ready
as soon as the `mintGeminiToken` action is deployed, and **Try Practice Script** still works.

## Notes

- Tokens are single-use (`uses: 1`), must start a session within 2 minutes, and stay
  valid for messages for 30 minutes. If the connection drops, the tutor mints a fresh token
  and resumes the same conversation with Gemini's session-resumption handle.
- To change the tutor voice, edit `GEMINI_LIVE_VOICE` (for example `Kore` or `Puck`).
