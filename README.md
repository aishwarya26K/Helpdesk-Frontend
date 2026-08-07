# HelpDesk Support Assistant — Frontend

Next.js + TypeScript frontend for the HelpDesk Support Assistant capstone
project. Talks to the FastAPI backend over HTTP/CORS.

Companion backend repo: https://github.com/aishwarya26K/Helpdesk-Backend

## Tech Stack
- Next.js + TypeScript (:3000)

## Progress
| Version | Feature | Status |
|---|---|---|
| v1 | Basic Q&A | ✅ |
| v2 | Conversation memory | ✅ (no frontend changes required — memory is server-side) |
| v3 | Streaming + persona | ✅ |
| v4 | Token & cost tracking | ⬜ not started |
| v5 | Structured output | ⬜ not started |
| v6 | Auth & per-user history | ⬜ not started |
| v7 | Redis & concurrency | ⬜ not started |
| v8 | Production deployment | ⬜ not started |

## Running locally

```
npm install
npm run dev
```

Requires the backend running at `http://localhost:8000`.

## Features

- Ask a question, get a live-typed streamed response — reads `/ask`'s
  `text/plain` body via `res.body.getReader()` and a `TextDecoder`,
  appending each chunk to the UI as it arrives.
- **Reset** button clears the displayed conversation and calls the
  backend's `POST /reset` to clear server-side history.
