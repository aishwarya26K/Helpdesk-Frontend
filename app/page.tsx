'use client'

import { useState } from 'react'

export default function Home() {
  const [text, setText] = useState('')
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleReset() {
    setError('')
    try {
      const res = await fetch('http://localhost:8000/reset', { method: 'POST' })
      if (!res.ok) {
        throw new Error(`Reset failed with status ${res.status}`)
      }
      setAnswer('')
      setText('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset')
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) return

    setLoading(true)
    setError('')
    setAnswer('')

    try {
      const res = await fetch('http://localhost:8000/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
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
        const delta = decoder.decode(value, { stream: true })
        setAnswer((prev) => prev + delta)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 dark:bg-black">
      <main className="w-full max-w-xl">
        <h1 className="mb-6 text-2xl font-semibold text-black dark:text-zinc-50">
          HelpDesk Support Assistant
        </h1>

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

        {error && (
          <p className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>
        )}

        {answer && (
          <div className="mt-6 rounded-md border border-zinc-200 bg-white p-4 text-black dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-50">
            {answer}
          </div>
        )}
      </main>
    </div>
  )
}
