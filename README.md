# HelpDesk Support Assistant — Frontend

Next.js + TypeScript frontend for the HelpDesk Support Assistant capstone
project. Talks to the FastAPI backend over HTTP/CORS.

Companion backend repo: https://github.com/aishwarya26K/Helpdesk-Backend

## Tech Stack
- Next.js + TypeScript (:3000)
- Deploy: Vercel (git push deploys)

## Progress
| Version | Feature | Status |
|---|---|---|
| v1 | Basic Q&A | ✅ |
| v2 | Conversation memory | ✅ (no frontend changes required — memory is server-side) |
| v3 | Streaming + persona | ✅ |
| v4 | Token & cost tracking | ✅ (footer parsed out of the stream, shown via a Show/Hide usage panel) |
| v5 | Structured JSON tickets (JSON mode + schema validation) | ✅ |
| v6 | Supabase Auth + per-user history in Postgres | ✅ |
| v7 | Redis & concurrency | ✅ (no frontend changes required) |
| v8 | Production deployment | ✅ API URL via env, deployed on Vercel |

**Live:** https://helpdesk-frontend-rho-six.vercel.app
(backend: https://helpdesk-backend-bx4x.onrender.com)

## Running locally

```
npm install
npm run dev
```

Requires the backend running (locally `http://localhost:8000`), and a
`.env.local` with:
```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
NEXT_PUBLIC_API_URL=http://localhost:8000
```
(the `anon` public key — safe for the browser, still governed by RLS;
never the `service_role` key, which is backend-only.)

`NEXT_PUBLIC_API_URL` is the backend base URL — all fetch calls read it
instead of a hardcoded `localhost`, so the same build points at the
deployed Render backend in production just by changing the env var.

## Features

- Ask a question, get a live-typed streamed response — reads `/ask`'s
  `text/plain` body via `res.body.getReader()` and a `TextDecoder`,
  appending each chunk to the UI as it arrives.
- **Reset** button clears the displayed conversation and calls the
  backend's `POST /reset` to clear server-side history.
- **History on load** — on login/mount the app fetches `GET /history`
  and repopulates the chat bubbles, so a page refresh keeps the visible
  conversation (React state alone is wiped on reload; the turns live
  server-side in Postgres/Redis per user).
- **Chat history view** — messages render as a scrollable list of
  alternating bubbles (user right-aligned/dark, assistant
  left-aligned/bordered) inside a fixed-height container, instead of
  a single growing answer box.
- **Usage stats** — the `[N tokens · $cost · session: $total]` footer
  the backend appends to each streamed reply is parsed out of the
  visible text (`splitFooter()`) rather than shown inline, and
  surfaced through a **Show/Hide usage** toggle instead of cluttering
  every message.
- **Raise ticket** button — `POST /ticket`, renders the result as a
  friendly card (🎫 *Ticket created for order #…*, category/urgency,
  one-line summary) instead of raw JSON, with a ✕ button to dismiss
  it. A `422` from failed schema validation is caught and shown in
  the error banner instead of a blank/broken card.
- **Supabase Auth login (v6)** — the whole app is gated behind a
  `LoginForm` (email/password via `supabase.auth.signInWithPassword`)
  until a session exists; a **Log out** button calls
  `supabase.auth.signOut()`. Every fetch to `/ask`, `/ticket`, and
  `/reset` attaches `Authorization: Bearer <access_token>` from the
  current Supabase session — the backend now requires this on every
  route. Local chat/ticket/usage-stats state is cleared whenever the
  logged-in user changes, so switching accounts starts a visibly
  clean slate instead of showing the previous user's leftover UI
  state.

## v8 — Production deployment

Deployed on **Vercel** (git push = deploy). Two things make the same
build work in prod:

- **`NEXT_PUBLIC_API_URL`** — every call to `/ask`, `/ticket`, `/reset`
  targets `${process.env.NEXT_PUBLIC_API_URL}/...` instead of a
  hardcoded `http://localhost:8000`. Set to the deployed Render backend
  URL in Vercel's env settings; stays `http://localhost:8000` in local
  `.env.local`.
- **Supabase public keys** — `NEXT_PUBLIC_SUPABASE_URL` /
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` set in Vercel env (public, RLS-safe).

The backend's `FRONTEND_URL` must equal this Vercel domain or CORS
blocks every request. Env vars prefixed `NEXT_PUBLIC_` are inlined into
the browser bundle at build time — a change requires a redeploy.
