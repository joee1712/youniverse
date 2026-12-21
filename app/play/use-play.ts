'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Action, Area } from './shared'
import { profiles } from '../content'
import { useWorld } from '../model'

export function useNames() {
  const { names } = useWorld()
  return (p: string) => names[profiles.indexOf(p)] || p
}
export function usePlay<T>(area: Area, profile: string, delay: number, enabled = true) {
  const [row, set] = useState<{ doc: T; rev: number } | null>(null)
  const [problem, warn] = useState(''),
    [down, offline] = useState(false)
  const ref = useRef({ tab: '', rev: -1, offset: 0, latest: 0, active: true })
  const clock = useCallback(() => Date.now() + ref.current.offset, [])
  const send = useCallback(
    async (action: Action, session = 0, keepalive = false) => {
      const current = ref.current
      if (!current.tab) current.tab = crypto.randomUUID()
      const t = Date.now()
      try {
        const res = await fetch('/api/play', {
          method: 'POST',
          keepalive,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ area, profile, session, tab: current.tab, action, since: current.rev }),
        })
        if (res.status === 401) {
          location.replace('/login')
          return false
        }
        const result = await res.json()
        if (!current.active) return false
        if (!res.ok) {
          warn(result.error || 'Could not save. Try again.')
          return false
        }
        if (result.now >= current.latest) {
          const estimate = result.now - (Date.now() + t) / 2
          current.offset =
            current.latest && Math.abs(current.offset - estimate) < 1200
              ? current.offset * 0.85 + estimate * 0.15
              : estimate
          current.latest = result.now
        }
        if (result.doc && result.rev >= current.rev) {
          current.rev = result.rev
          set({ rev: result.rev, doc: result.doc })
        }
        offline(false)
        if (!['poll', 'presence'].includes(action.type)) warn('')
        return true
      } catch {
        if (current.active) offline(true)
        return false
      }
    },
    [profile, area],
  )
  useEffect(() => {
    if (!enabled) return
    const cur = ref.current
    cur.active = true
    let stopped = false,
      timer = 0
    async function poll() {
      if (!document.hidden) await send({ type: 'poll' })
      if (!stopped) timer = window.setTimeout(poll, delay)
    }
    function reload() {
      if (!document.hidden) void send({ type: 'poll' })
    }
    void poll()
    document.addEventListener('visibilitychange', reload)
    return () => {
      stopped = true
      cur.active = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', reload)
    }
  }, [send, delay, enabled])
  return {
    row,
    send,
    clock,
    tab: ref.current.tab,
    problem: down ? 'Connection interrupted. Reconnecting…' : problem,
    warn,
  }
}
export function useTick(clock: () => number, ms = 250) {
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) tick((i) => i + 1)
    }, ms)
    return () => clearInterval(timer)
  }, [ms])
  return clock()
}
