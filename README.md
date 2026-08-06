# HelpDesk Support Assistant — Frontend

Next.js + TypeScript frontend for the HelpDesk Support Assistant capstone
project. Talks to the FastAPI backend over HTTP/CORS.

Companion backend repo: (link to helpdesk-backend once created)

## Tech Stack
- Next.js + TypeScript (:3000)

## Progress
| Version | Feature | Status |
|---|---|---|
| v1 | Basic Q&A | ✅ |
| v2 | Conversation memory | ⬜ not started (no frontend changes expected) |
| v3 | Streaming + persona | ⬜ not started |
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
