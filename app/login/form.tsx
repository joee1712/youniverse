'use client'
import { useState } from 'react'
import { Logo, Sprite } from '../art'
export default function Login({ ready, local }: { ready: boolean; local: boolean }) {
  const [msg, set] = useState(''),
    [busy, wait] = useState(false)
  return (
    <main className="loginY">
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          wait(true)
          set('')
          try {
            const r = await fetch('/api/signin', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
            })
            const data = await r.json()
            if (!r.ok) set(data.error || 'Try again')
            else
              location.replace(data.role === 'admin' && location.search.includes('admin=1') ? '/admin' : '/')
          } catch {
            set('Connection failed. Try again.')
          } finally {
            wait(false)
          }
        }}
      >
        <div className="brand">
          <div>
            <Sprite name="heart" />
            <Logo />
          </div>
        </div>
        {local ? (
          <a className="secondary" href="/">
            Local preview
          </a>
        ) : !ready ? (
          <p dir="rtl">الموقع محتاج إعداد Supabase. راجع ملف README في المشروع.</p>
        ) : (
          <>
            <label>
              Email
              <input required name="email" autoComplete="email" type="email" />
            </label>
            <label>
              Password
              <input required name="password" autoComplete="current-password" type="password" />
            </label>
            <button disabled={busy} className="primary">
              {busy ? 'Opening…' : 'Enter our room'}
            </button>
            {msg && <p role="alert">{msg}</p>}
          </>
        )}
      </form>
    </main>
  )
}
