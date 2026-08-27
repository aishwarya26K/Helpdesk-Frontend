'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import LoginForm from './LoginForm'
import type { Session } from '@supabase/supabase-js'
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface TicketData {
  category?: string
  urgency?: string
  summary?: string
  order_id?: string | null
}

interface UsageStats {
  lastReplyTokens: number
  lastReplyCost: number
  sessionCost: number
}

// The backend appends a footer like "\n\n[182 tokens · $0.000051 · session: $0.000093]"
// to the end of each streamed reply. Strip it out of what's displayed, and pull the
// numbers out separately so the UI can show them on demand instead of inline.
function splitFooter(raw: string): { text: string; stats: UsageStats | null } {
  const match = raw.match(/\n\n\[(\d+) tokens · \$([\d.]+) · session: \$([\d.]+)\]$/)
  if (!match) return { text: raw, stats: null }
  return {
    text: raw.slice(0, match.index),
    stats: {
      lastReplyTokens: Number(match[1]),
      lastReplyCost: Number(match[2]),
      sessionCost: Number(match[3]),
    },
  }
}

export default function Home() {
  const [text, setText] = useState('')
  const [chat, setChat] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [ticket, setTicket] = useState<TicketData | null>(null)
  const [ticketLoading, setTicketLoading] = useState(false)
  const [stats, setStats] = useState<UsageStats | null>(null)
  const [showStats, setShowStats] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [sessionLoading, setSessionLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setSessionLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  // Local UI state (chat bubbles, ticket card, usage stats) is scoped to whichever
  // user is currently logged in on the BACKEND (Postgres, filtered by user_id) — but
  // this frontend React state has no such scoping on its own. Without this, switching
  // accounts (logout -> login as someone else) leaves the previous user's chat bubbles
  // on screen, making it look like the two accounts share history when they don't.
  useEffect(() => {
    setChat([])
    setTicket(null)
    setStats(null)
    setText('')
    setError('')
    if (!session) return
    // Repopulate chat bubbles from the backend (Postgres source of truth) so a
    // page refresh doesn't lose the visible conversation — React state alone is
    // wiped on reload, but the turns still live server-side per user_id.
    ;(async () => {
      try {
        const res = await fetch(`${API}/history`, { headers: { ...(await authHeader()) } })
        if (res.ok) setChat(await res.json())
      } catch {
        // non-fatal: just start with an empty view
      }
    })()
  }, [session?.user?.id])

  // Every backend route now requires a verified Supabase JWT (v6). This reads the
  // current session's access token and returns it as an Authorization header.
  async function authHeader() {
    const { data } = await supabase.auth.getSession()
    return { Authorization: `Bearer ${data.session?.access_token}` }
  }

  async function handleReset() {
    setError('')
    try {
      const res = await fetch(`${API}/reset`, {
        method: 'POST',
        headers: { ...(await authHeader()) },
      })
      if (!res.ok) {
        throw new Error(`Reset failed with status ${res.status}`)
      }
      setChat([])
      setTicket(null)
      setStats(null)
      setText('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset')
    }
  }

  async function handleRaiseTicket() {
    setError('')
    setTicket(null)
    setTicketLoading(true)
    try {
      const res = await fetch(`${API}/ticket`, {
        method: 'POST',
        headers: { ...(await authHeader()) },
      })
      const data = await res.json()

      if (!res.ok) {
        // FastAPI validation errors return { detail: ... } on 422
        throw new Error(
          typeof data.detail === 'string' ? data.detail : `Ticket request failed with status ${res.status}`
        )
      }

      setTicket(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to raise ticket')
    } finally {
      setTicketLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) return

    const question = text
    setLoading(true)
    setError('')
    setText('')
    setChat((prev) => [
      ...prev,
      { role: 'user', content: question },
      { role: 'assistant', content: '' },
    ])

    let raw = ''

    try {
      const res = await fetch(`${API}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeader()) },
        body: JSON.stringify({ text: question }),
      })

      if (!res.ok) {
        throw new Error(`Request failed with status ${res.status}`)
      }

      const reader = res.body?.getReader()
      if (!reader) {
        throw new Error('Response body is not readable')
      }
      const decoder = new TextDecoder()

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        raw += decoder.decode(value, { stream: true })

        const { text: displayText, stats: parsedStats } = splitFooter(raw)
        setChat((prev) => {
          const next = [...prev]
          const last = next[next.length - 1]
          next[next.length - 1] = { ...last, content: displayText }
          return next
        })
        if (parsedStats) setStats(parsedStats)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  // Gate the whole app behind auth: no session, no chat. Wait for the initial
  // getSession() check before deciding, to avoid a login-form flash on refresh.
  if (sessionLoading) return null
  if (!session) return <LoginForm />

  return (
    <div className="flex min-h-screen flex-col items-center bg-zinc-50 px-4 py-10 dark:bg-black">
      <main className="w-full max-w-xl">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-black dark:text-zinc-50">
            HelpDesk Support Assistant
          </h1>
          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm text-black dark:border-zinc-700 dark:text-zinc-50"
          >
            Log out
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ask a question..."
            className="flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 text-black outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-md bg-black px-4 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black"
          >
            {loading ? 'Asking...' : 'Ask'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={loading}
            className="rounded-md border border-zinc-300 px-4 py-2 text-black disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-50"
          >
            Reset
          </button>
        </form>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={handleRaiseTicket}
            disabled={ticketLoading}
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm text-black disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-50"
          >
            {ticketLoading ? 'Raising ticket...' : 'Raise ticket'}
          </button>
          <button
            type="button"
            onClick={() => setShowStats((v) => !v)}
            disabled={!stats}
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm text-black disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-50"
          >
            {showStats ? 'Hide usage' : 'Show usage'}
          </button>
        </div>

        {showStats && stats && (
          <div className="mt-3 rounded-md border border-zinc-200 bg-white p-3 text-sm text-black dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50">
            <p>Session cost so far: <strong>${stats.sessionCost.toFixed(6)}</strong></p>
            <p className="text-zinc-600 dark:text-zinc-400">
              Last reply: {stats.lastReplyTokens} tokens · ${stats.lastReplyCost.toFixed(6)}
            </p>
          </div>
        )}

        {error && (
          <p className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>
        )}

        {chat.length > 0 && (
          <div className="mt-6 flex max-h-[60vh] flex-col gap-3 overflow-y-auto rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
            {chat.map((msg, i) => (
              <div
                key={i}
                className={
                  msg.role === 'user'
                    ? 'max-w-[85%] self-end whitespace-pre-wrap rounded-md bg-black px-4 py-2 text-white dark:bg-white dark:text-black'
                    : 'max-w-[85%] self-start whitespace-pre-wrap rounded-md border border-zinc-200 bg-white px-4 py-2 text-black dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50'
                }
              >
                {msg.content}
              </div>
            ))}
          </div>
        )}

        {ticket && (
          <div className="relative mt-6 rounded-md border border-zinc-200 bg-white p-4 pr-10 text-black dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50">
            <button
              type="button"
              onClick={() => setTicket(null)}
              aria-label="Hide ticket"
              className="absolute right-2 top-2 rounded px-2 py-1 text-zinc-500 hover:text-black dark:text-zinc-400 dark:hover:text-white"
            >
              ✕
            </button>
            <p className="font-semibold">
              🎫 Ticket created{ticket.order_id ? ` for order #${ticket.order_id}` : ''}
            </p>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {ticket.category} · {ticket.urgency} priority
            </p>
            {ticket.summary && <p className="mt-2 text-sm">{ticket.summary}</p>}
          </div>
        )}
      </main>
    </div>
  )
}
