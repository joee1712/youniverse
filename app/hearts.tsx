'use client'

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Heart, FilePenLine } from 'lucide-react'
import { Sprite } from './art'
import type { Visitor } from './content'
import './hearts.css'

type Player = Visitor & { taps?: number; tapped?: number }

// Listen throughout the room, even if the recipient hasn't opened Two Hearts.
export function usePartnerBeat(
  peer: Player | undefined,
  now: number,
  me: string,
  name: string,
  inside: boolean,
  tell: (message: string) => void,
) {
  const cursor = useRef<{ me: string; count: number } | null>(null)
  useEffect(() => {
    function reset() {
      cursor.current = null
    }
    document.addEventListener('visibilitychange', reset)
    return () => document.removeEventListener('visibilitychange', reset)
  }, [])
  useEffect(() => {
    if (!now || document.hidden) return
    const count = peer?.taps ?? 0
    const last = cursor.current
    cursor.current = { me, count }
    if (!last || last.me !== me || count <= last.count || !peer?.tapped || now - peer.tapped > 7500) return
    if (!inside) tell('Two Hearts · ' + name + ' sent you a heartbeat!')
    try {
      if (localStorage.getItem('yh-heart-vibration') !== 'off') {
        const pulses = Math.min(count - last.count, 4)
        navigator.vibrate?.(
          Array.from({ length: pulses }, () => [80, 70, 110, 160])
            .flat()
            .slice(0, -1),
        )
      }
    } catch {
      /* Visual pulses still work on unsupported devices. */
    }
  }, [peer, now, me, name, inside, tell])
}

type Props = {
  mine: string
  theirs: string
  self?: Player
  peer?: Player
  online: boolean
  now: number
  error: boolean
  preview: boolean
  update: (action: string, extra?: object) => Promise<boolean>
  terms: () => void
  children: ReactNode
}

export function Hearts({
  mine,
  theirs,
  self,
  peer,
  online,
  now,
  error,
  preview,
  update,
  terms,
  children,
}: Props) {
  const [down, setDown] = useState(false)
  const [canBuzz, setCanBuzz] = useState(false)
  const [buzz, setBuzz] = useState(true)
  const timer = useRef<number | null>(null)
  function stop() {
    if (timer.current !== null) clearInterval(timer.current)
    timer.current = null
    setDown(false)
  }
  useEffect(() => {
    setCanBuzz(typeof navigator.vibrate === 'function')
    setBuzz(localStorage.getItem('yh-heart-vibration') !== 'off')
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', stop)
    return () => {
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', stop)
      if (timer.current !== null) clearInterval(timer.current)
    }
  }, [])
  function start() {
    if (timer.current !== null || preview) return
    setDown(true)
    void update('pulse')
    timer.current = window.setInterval(() => void update('pulse', { repeat: true }), 1100)
  }
  const press: ButtonHTMLAttributes<HTMLButtonElement> = {
    disabled: preview,
    'aria-pressed': down,
    onPointerDown(e) {
      if (!e.isPrimary || e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      start()
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onLostPointerCapture: stop,
    onBlur: stop,
    onContextMenu(e) {
      e.preventDefault()
    },
    onKeyDown(e) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        if (!e.repeat) start()
      }
    },
    onKeyUp(e) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        stop()
      }
    },
    onClick(e) {
      if (e.detail === 0 && timer.current === null) void update('pulse')
    },
  }
  const together = !error && !!self?.linked && now - self.linked < 4000
  const sent = down || (!error && !!self?.pulse && now - self.pulse < 2600)
  const received = online && !!peer?.pulse && now - peer.pulse < 2600
  return (
    <div className="stack yh-duet">
      <button className={'yh-pair' + (together ? ' yh-linked' : '')} aria-label="Send a heartbeat" {...press}>
        <span className={sent ? 'yh-beating' : ''}>
          <Sprite name="heart" />
        </span>
        <span className={received ? 'yh-beating' : ''}>
          <Sprite name="heart" />
        </span>
      </button>
      <div className="yh-names">
        <b dir="auto">{mine}</b>
        <b dir="auto">{theirs}</b>
      </div>
      <h3 aria-live="polite">
        {preview
          ? 'Preview only'
          : error
            ? 'Reconnecting…'
            : together
              ? 'Our hearts are connected!'
              : received
                ? theirs + ' sent a heartbeat!'
                : sent
                  ? 'Heartbeat sent ♥'
                  : online
                    ? theirs + ' is here!'
                    : theirs + ' is away'}
      </h3>
      <p>
        {together
          ? 'One little moment, just the two of us.'
          : 'Tap to send a heartbeat. Tap together or hold to bring both hearts closer.'}
      </p>
      <button className="primary hold" {...press}>
        <Heart fill="currentColor" size={19} />
        {down ? 'Holding…' : 'Tap or hold my heart'}
      </button>
      {canBuzz ? (
        <label>
          <input
            type="checkbox"
            checked={buzz}
            onChange={(e) => {
              setBuzz(e.target.checked)
              localStorage.setItem('yh-heart-vibration', e.target.checked ? 'on' : 'off')
            }}
          />{' '}
          Vibrate on incoming beats
        </label>
      ) : (
        <small>Visual beats only · vibration unavailable</small>
      )}
      {children}
      <button onClick={terms} className="yh-agreement">
        <FilePenLine size={17} /> Terms &amp; Conditions
      </button>
    </div>
  )
}
