'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault()
    setError(''); setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(error.message)
    setLoading(false)
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-white px-5 py-12 text-[#0d0d0d] dark:bg-[#212121] dark:text-[#ececec]">
      <div className="w-full max-w-[360px]">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="assistant-mark mb-5 size-11">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5"><path d="m12 3 1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3Zm6 11 .75 2.25L21 17l-2.25.75L18 20l-.75-2.25L15 17l2.25-.75L18 14Z" /></svg>
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.04em]">Welcome back</h1>
          <p className="mt-2 text-sm text-[#6f6f6f] dark:text-[#b4b4b4]">Sign in to continue to Helpdesk AI</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email address</label>
            <input id="email" type="email" autoComplete="email" required placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} className="auth-input" />
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium">Password</label>
            <input id="password" type="password" autoComplete="current-password" required placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} className="auth-input" />
          </div>
          {error && <p className="error-banner" role="alert">{error}</p>}
          <button type="submit" disabled={loading} className="auth-submit">{loading ? 'Signing in…' : 'Continue'}</button>
        </form>
        <p className="mt-8 text-center text-xs leading-5 text-[#8e8e8e]">Access is limited to authorized support users.</p>
      </div>
    </main>
  )
}
