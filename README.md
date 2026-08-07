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
| v4 | Token & cost tracking | ✅ (footer parsed out of the stream, shown via a Show/Hide usage panel) |
| v5 | Structured JSON tickets (JSON mode + schema validation) | ✅ |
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
