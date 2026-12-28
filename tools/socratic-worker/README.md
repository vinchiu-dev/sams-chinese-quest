# Sam Daddy School — Socratic Tutor Cloudflare Worker

Private Cloudflare Worker proxy for Sam Daddy School's live Gemini Socratic Tutor.
Locked strictly to `vin.chiu@gmail.com` via Google Sign-In (ID token, OAuth access token, or SamSync session token) and CORS-restricted to `https://vinchiu-dev.github.io`.

## Deploy
```bash
cd tools/socratic-worker
npx wrangler deploy
npx wrangler secret put GEMINI_API_KEY
```

## Endpoints
- `GET /health` — returns `{ ok: true, model: "gemini-2.5-flash", geminiConfigured: boolean }`
- `POST /api/socratic` — requires `Authorization: Bearer <token>` for `vin.chiu@gmail.com`
