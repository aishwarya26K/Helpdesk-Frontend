'use client'

import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/lib/supabase'
import LoginForm from './LoginForm'
import type { Session } from '@supabase/supabase-js'

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface ChatMessage { role: 'user' | 'assistant'; content: string }
interface TicketData { category?: string; urgency?: string; summary?: string; order_id?: string | null }
interface UsageStats { lastReplyTokens: number; lastReplyCost: number; sessionCost: number }

function splitFooter(raw: string): { text: string; stats: UsageStats | null } {
  const match = raw.match(/\n\n\[(\d+) tokens · \$([\d.]+) · session: \$([\d.]+)\]$/)
  if (!match) return { text: raw, stats: null }
  return {
    text: raw.slice(0, match.index),
    stats: { lastReplyTokens: Number(match[1]), lastReplyCost: Number(match[2]), sessionCost: Number(match[3]) },
  }
}

function Icon({ name, className = 'size-5' }: { name: 'menu' | 'reset' | 'ticket' | 'chart' | 'send' | 'close' | 'logout' | 'spark'; className?: string }) {
  const paths = {
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    reset: <path d="M4 4v5h5M5.6 15.5A8 8 0 1 0 6 7.2L4 9" />,
    ticket: <path d="M3 9a3 3 0 0 0 0 6v3h18v-3a3 3 0 0 0 0-6V6H3v3Zm6-1v8" />,
    chart: <path d="M4 19V9m6 10V5m6 14v-7m4 7H2" />,
    send: <path d="m5 12 7-7 7 7M12 5v14" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    logout: <path d="M10 17l5-5-5-5m5 5H3m12-8h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />,
    spark: <path d="m12 3 1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3Zm6 11 .75 2.25L21 17l-2.25.75L18 20l-.75-2.25L15 17l2.25-.75L18 14Z" />,
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>{paths[name]}</svg>
}

const prompts = ['Where is my order?', 'I need help with a return', 'Update my account details', 'Talk to a support agent']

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
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const activeUserIdRef = useRef<string | null>(null)
  const userId = session?.user?.id

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      activeUserIdRef.current = data.session?.user.id ?? null
      setSession(data.session)
      setSessionLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      const nextUserId = newSession?.user.id ?? null

      // Supabase emits TOKEN_REFRESHED and repeated SIGNED_IN events when a tab
      // becomes active. Those events belong to the same user and must not clear
      // the in-memory conversation. Reset only for a real account transition.
      if (activeUserIdRef.current !== nextUserId) {
        setChat([]); setTicket(null); setStats(null); setText(''); setError('')
        activeUserIdRef.current = nextUserId
      }
      setSession(newSession)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!userId) return
    ;(async () => {
      try {
        const res = await fetch(`${API}/history`, { headers: { ...(await authHeader()) } })
        if (res.ok) setChat(await res.json())
      } catch { /* History is non-critical; keep the new-chat state if unavailable. */ }
    })()
  }, [userId])

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [chat, loading])
  useEffect(() => {
    if (!textareaRef.current) return
    textareaRef.current.style.height = 'auto'
    textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`
  }, [text])

  async function authHeader() {
    const { data } = await supabase.auth.getSession()
    return { Authorization: `Bearer ${data.session?.access_token}` }
  }

  async function handleReset() {
    setError(''); setSidebarOpen(false)
    try {
      const res = await fetch(`${API}/reset`, { method: 'POST', headers: { ...(await authHeader()) } })
      if (!res.ok) throw new Error(`Reset failed with status ${res.status}`)
      setChat([]); setTicket(null); setStats(null); setText(''); textareaRef.current?.focus()
    } catch (err) { setError(err instanceof Error ? err.message : 'We could not reset the conversation.') }
  }

  async function handleRaiseTicket() {
    setError(''); setTicket(null); setTicketLoading(true); setSidebarOpen(false)
    try {
      const res = await fetch(`${API}/ticket`, { method: 'POST', headers: { ...(await authHeader()) } })
      const data = await res.json()
      if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : `Ticket request failed with status ${res.status}`)
      setTicket(data)
    } catch (err) { setError(err instanceof Error ? err.message : 'We could not create the ticket.') }
    finally { setTicketLoading(false) }
  }

  async function sendMessage(question: string) {
    if (!question.trim() || loading) return
    setLoading(true); setError(''); setText('')
    setChat((prev) => [...prev, { role: 'user', content: question }, { role: 'assistant', content: '' }])
    let raw = ''
    try {
      const res = await fetch(`${API}/ask`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({ text: question }),
      })
      if (!res.ok) throw new Error(`Request failed with status ${res.status}`)
      const reader = res.body?.getReader()
      if (!reader) throw new Error('Response body is not readable')
      const decoder = new TextDecoder()
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        raw += decoder.decode(value, { stream: true })
        const parsed = splitFooter(raw)
        setChat((prev) => { const next = [...prev]; next[next.length - 1] = { ...next[next.length - 1], content: parsed.text }; return next })
        if (parsed.stats) setStats(parsed.stats)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The assistant could not respond. Please try again.')
      setChat((prev) => prev.at(-1)?.content === '' ? prev.slice(0, -1) : prev)
    } finally { setLoading(false); textareaRef.current?.focus() }
  }

  function handleSubmit(event: React.FormEvent) { event.preventDefault(); void sendMessage(text) }

  if (sessionLoading) return <div className="grid min-h-dvh place-items-center bg-white dark:bg-[#212121]" aria-label="Loading application"><div className="assistant-mark animate-pulse"><Icon name="spark" className="size-5" /></div></div>
  if (!session) return <LoginForm />

  const email = session.user.email ?? 'Support user'
  const initial = email.charAt(0).toUpperCase()

  return (
    <div className="h-dvh overflow-hidden bg-white text-[#0d0d0d] dark:bg-[#212121] dark:text-[#ececec]">
      <a href="#conversation" className="skip-link">Skip to conversation</a>
      {sidebarOpen && <button type="button" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-30 bg-black/40 md:hidden" />}

      <aside className={`sidebar ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`} aria-label="Chat navigation">
        <div className="flex min-h-0 flex-1 flex-col px-2 py-2">
          <div className="mb-3 flex items-center justify-between px-2 py-1.5">
            <div className="flex items-center gap-2.5"><div className="assistant-mark"><Icon name="spark" className="size-4" /></div><span className="text-sm font-semibold tracking-[-0.01em]">Helpdesk AI</span></div>
            <button type="button" onClick={() => setSidebarOpen(false)} className="icon-button mobile-nav-button" aria-label="Close sidebar"><Icon name="close" /></button>
          </div>
          <button type="button" onClick={handleReset} disabled={loading} className="sidebar-action" title="Clear this user’s saved conversation"><Icon name="reset" className="size-[18px]" /><span>Reset conversation</span></button>
          <div className="mt-5 min-h-0 flex-1 overflow-y-auto px-1">
            <p className="sidebar-label">Chats</p>
            <button type="button" className="sidebar-history-item" aria-current="page">{chat[0]?.content || 'Customer support'}</button>
          </div>
          <div className="space-y-1 border-t border-black/5 pt-2 dark:border-white/10">
            <button type="button" onClick={() => setShowStats((value) => !value)} disabled={!stats} className="sidebar-action"><Icon name="chart" className="size-[18px]" /><span>Usage details</span></button>
            <div className="group flex items-center gap-2 rounded-lg p-2">
              <div className="grid size-8 shrink-0 place-items-center rounded-full bg-[#10a37f] text-xs font-semibold text-white">{initial}</div>
              <span className="min-w-0 flex-1 truncate text-sm">{email}</span>
              <button type="button" onClick={() => supabase.auth.signOut()} className="icon-button opacity-60 group-hover:opacity-100" aria-label="Log out"><Icon name="logout" className="size-[18px]" /></button>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex h-dvh flex-col md:ml-[260px]">
        <header className="flex h-14 shrink-0 items-center justify-between px-3 md:px-5">
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setSidebarOpen(true)} className="icon-button mobile-nav-button" aria-label="Open navigation"><Icon name="menu" /></button>
            <div className="px-2.5 py-2 text-[15px] font-semibold">Helpdesk AI</div>
          </div>
          <button type="button" onClick={handleRaiseTicket} disabled={ticketLoading || chat.length === 0} className="header-ticket-button"><Icon name="ticket" className="size-4" /><span className="hidden sm:inline">{ticketLoading ? 'Creating…' : 'Create ticket'}</span></button>
        </header>

        <main id="conversation" className="relative min-h-0 flex-1 overflow-y-auto scroll-smooth" tabIndex={-1}>
          {chat.length === 0 ? (
            <section className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center px-5 pb-40 pt-16 text-center">
              <div className="assistant-mark mb-5 size-10"><Icon name="spark" className="size-5" /></div>
              <h1 className="text-balance text-[1.75rem] font-semibold tracking-[-0.035em] sm:text-[2rem]">How can I help today?</h1>
              <p className="mt-3 max-w-md text-pretty text-sm leading-6 text-[#6f6f6f] dark:text-[#b4b4b4]">Ask about an order, account, return, or product. I’ll help you find an answer or prepare a support ticket.</p>
              <div className="mt-9 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                {prompts.map((prompt) => <button key={prompt} type="button" onClick={() => void sendMessage(prompt)} className="prompt-card">{prompt}<span aria-hidden="true">→</span></button>)}
              </div>
            </section>
          ) : (
            <div className="mx-auto w-full max-w-3xl px-5 pb-44 pt-6 sm:px-8">
              {chat.map((message, index) => (
                <article key={index} className={`message-row ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {message.role === 'assistant' && <div className="assistant-mark mt-0.5 shrink-0"><Icon name="spark" className="size-4" /></div>}
                  <div className={message.role === 'user' ? 'user-message' : 'assistant-message'}>{message.content || (loading && index === chat.length - 1 ? <span className="typing-dots" aria-label="Assistant is responding"><i /><i /><i /></span> : null)}</div>
                </article>
              ))}
              {ticket && (
                <section className="ticket-result" aria-live="polite">
                  <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#e7f5f1] text-[#087f67] dark:bg-[#164b3e] dark:text-[#8de4cc]"><Icon name="ticket" className="size-[18px]" /></div>
                  <div className="min-w-0 flex-1"><h2 className="font-semibold">Support ticket created</h2><p className="mt-0.5 text-sm text-[#6f6f6f] dark:text-[#b4b4b4]">{[ticket.order_id && `Order #${ticket.order_id}`, ticket.category, ticket.urgency && `${ticket.urgency} priority`].filter(Boolean).join(' · ')}</p>{ticket.summary && <p className="mt-2 text-sm leading-6">{ticket.summary}</p>}</div>
                  <button type="button" onClick={() => setTicket(null)} className="icon-button" aria-label="Dismiss ticket"><Icon name="close" className="size-4" /></button>
                </section>
              )}
              <div ref={endRef} />
            </div>
          )}
        </main>

        <div className="composer-shell">
          <div className="mx-auto w-full max-w-3xl px-3 sm:px-5">
            {showStats && stats && <div className="usage-panel"><span>Session ${stats.sessionCost.toFixed(6)}</span><span>{stats.lastReplyTokens} tokens in last reply · ${stats.lastReplyCost.toFixed(6)}</span></div>}
            {error && <div className="error-banner" role="alert">{error}</div>}
            <form onSubmit={handleSubmit} className="composer">
              <label htmlFor="message" className="sr-only">Message Helpdesk AI</label>
              <textarea ref={textareaRef} id="message" rows={1} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendMessage(text) } }} placeholder="Message Helpdesk AI" className="min-h-12 max-h-40 flex-1 resize-none bg-transparent px-3 py-3.5 text-[15px] leading-5 outline-none placeholder:text-[#8e8e8e]" />
              <button type="submit" disabled={!text.trim() || loading} className="send-button" aria-label="Send message"><Icon name="send" className="size-[18px]" /></button>
            </form>
            <p className="px-3 py-2 text-center text-[11px] leading-4 text-[#8e8e8e]">Helpdesk AI can make mistakes. Check important order and account details.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
