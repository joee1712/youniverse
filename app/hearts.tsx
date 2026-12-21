'use client'

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Heart, FilePenLine } from 'lucide-react'
import { Sprite } from './art'
import type { Visitor } from './content'
import './hearts.css'

type Player = Visitor & { taps?: number; tapped?: number }
type Result = 'unsupported' | 'off' | 'blocked' | 'activate' | 'requested'
const key = 'yh-heart-vibration'
const feedback = 'yh:incoming-heart'
let preference: boolean | undefined

function isOn() {
  try {
    return localStorage.getItem(key) !== 'off'
  } catch {
    return preference ?? true
  }
}
function setPreference(value: boolean) {
  preference = value
  try {
    localStorage.setItem(key, value ? 'on' : 'off')
  } catch {
    /* session-only preference */
  }
}

function vibrate(test = false, count = 1): Result {
  if (typeof navigator.vibrate !== 'function') return 'unsupported'
  if (!test && !isOn()) return 'off'
  if (document.hidden) return 'blocked'
  if (navigator.userActivation?.hasBeenActive === false) return 'activate'
  const pattern = Array.from({ length: Math.min(3, count) }, () => [170, 100, 240, 210])
    .flat()
    .slice(0, -1)
  try {
    return navigator.vibrate(test ? 450 : pattern) ? 'requested' : 'blocked'
  } catch {
    return 'blocked'
  }
}

function resultText(result: Result, test: boolean) {
  switch (result) {
    case 'off':
      return 'Vibration is off on this device.'
    case 'unsupported':
      return 'This browser does not support vibration.'
    case 'activate':
      return 'Tap Test vibration on this phone first.'
    case 'blocked':
      return 'Vibration blocked. Open this site directly and tap Test vibration.'
    case 'requested':
      return test
        ? 'Test requested. No buzz? Check vibration, silent mode and Do Not Disturb.'
        : 'Heartbeat received · vibration requested'
  }
}

// Sound is opt-in for this open room only. Start the audio context from a user tap.
let sound: AudioContext | null = null
const soundState = 'yh:heartbeat-sound'
function announceSound() {
  window.dispatchEvent(new Event(soundState))
}
function quietSound() {
  const old = sound
  sound = null
  if (old) {
    old.onstatechange = null
    void old.close().catch(() => {})
  }
  announceSound()
}
function playHeartbeat() {
  const ctx = sound
  if (!ctx || ctx.state !== 'running' || document.hidden) return
  // Two rounded thumps with a midrange overtone for small phone speakers.
  for (const [delay, pitch, level] of [
    [0, 190, 0.32],
    [0.22, 158, 0.26],
  ]) {
    const start = ctx.currentTime + delay + 0.01
    for (const harmonic of [1, 2]) {
      const tone = ctx.createOscillator()
      const gain = ctx.createGain()
      tone.type = 'sine'
      tone.frequency.setValueAtTime(pitch * 1.42 * harmonic, start)
      tone.frequency.exponentialRampToValueAtTime(pitch * 0.75 * harmonic, start + 0.12)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(level / (harmonic * harmonic), start + 0.014)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.185)
      tone.connect(gain).connect(ctx.destination)
      tone.onended = () => {
        tone.disconnect()
        gain.disconnect()
      }
      tone.start(start)
      tone.stop(start + 0.2)
    }
  }
}
function SoundControl() {
  const [state, setState] = useState('off')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const sync = () => setState(sound?.state ?? 'off')
    sync()
    window.addEventListener(soundState, sync)
    return () => window.removeEventListener(soundState, sync)
  }, [])
  async function toggle() {
    setFailed(false)
    if (sound?.state === 'running') {
      quietSound()
      return
    }
    try {
      const ctx = sound ?? new AudioContext()
      sound = ctx
      ctx.onstatechange = announceSound
      announceSound()
      if (ctx.state !== 'running') await ctx.resume()
      if (sound !== ctx) return
      announceSound()
      playHeartbeat()
    } catch {
      quietSound()
      setFailed(true)
    }
  }
  return (
    <div>
      <button className="tab" aria-pressed={state === 'running'} onClick={toggle}>
        <Heart size={16} fill={state === 'running' ? 'currentColor' : 'none'} />
        {state === 'running'
          ? 'Heartbeat sound on'
          : state === 'off'
            ? 'Enable heartbeat sound'
            : 'Resume heartbeat sound'}
      </button>
      <small style={{ marginTop: 8 }}>
        {failed
          ? 'Audio unavailable. Tap to try again.'
          : state === 'running'
            ? 'Listen for two beats when your partner taps. Tap to mute.'
            : 'Tap to preview and enable sound until you reload.'}
      </small>
    </div>
  )
}

// Each visible page counts only new taps. A sustained press updates pulse, not taps.
export function usePartnerBeat(
  peer: Player | undefined,
  now: number,
  me: string,
  name: string,
  inside: boolean,
  tell: (message: string) => void,
) {
  const cursor = useRef<{ me: string; count: number; pulse: number; now: number } | null>(null)
  const visibleSince = useRef(0)
  useEffect(() => {
    function resume() {
      if (!document.hidden) visibleSince.current = performance.now()
    }
    document.addEventListener('visibilitychange', resume)
    return () => {
      document.removeEventListener('visibilitychange', resume)
      quietSound()
    }
  }, [])
  useEffect(() => {
    if (!now || document.hidden) return
    const count = peer?.taps ?? 0,
      pulse = peer?.pulse ?? 0
    const last = cursor.current
    if (last && last.me === me && now < last.now) return
    cursor.current = { me, count, pulse, now }
    if (!last || last.me !== me || !peer) return
    // Older room routes return only the press timestamp. Avoid buzzing on hold refreshes.
    const legacy = typeof peer.taps !== 'number'
    const stamp = legacy ? pulse : peer.tapped
    const fresh = legacy
      ? pulse > last.pulse && (!last.pulse || pulse - last.pulse > 2400)
      : count > last.count
    if (!fresh || !stamp || now - stamp > 7500) return
    if (visibleSince.current && now - stamp > performance.now() - visibleSince.current + 100) return
    const result = vibrate(false, legacy ? 1 : count - last.count)
    if (result !== 'unsupported') window.dispatchEvent(new CustomEvent(feedback, { detail: result }))
    if (sound?.state === 'running') {
      try {
        playHeartbeat()
      } catch {
        quietSound()
      }
    }
    if (!inside) tell('Two Hearts · ' + name + ' sent you a heartbeat!')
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
  const [status, showStatus] = useState('')
  function testBuzz() {
    setPreference(true)
    setBuzz(true)
    showStatus(resultText(vibrate(true), true))
  }
  const timer = useRef<number | null>(null)
  function stop() {
    if (timer.current !== null) clearInterval(timer.current)
    timer.current = null
    setDown(false)
  }
  useEffect(() => {
    setCanBuzz(typeof navigator.vibrate === 'function')
    setBuzz(isOn())
    function report(event: Event) {
      showStatus(resultText((event as CustomEvent<Result>).detail, false))
    }
    window.addEventListener(feedback, report)
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', stop)
    return () => {
      window.removeEventListener(feedback, report)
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
        <div className="row" style={{ rowGap: 6 }}>
          <label>
            <input
              type="checkbox"
              checked={buzz}
              onChange={(e) => {
                const on = e.currentTarget.checked
                setPreference(on)
                setBuzz(on)
                showStatus(
                  on ? 'Tap Test vibration to check this device.' : 'Vibration is off on this device.',
                )
                if (!on)
                  try {
                    navigator.vibrate?.(0)
                  } catch {}
              }}
            />{' '}
            Vibrate on incoming beats
          </label>
          <button className="under" onClick={testBuzz}>
            {buzz ? 'Test vibration' : 'Enable & test vibration'}
          </button>
        </div>
      ) : (
        <small>This browser does not support vibration.</small>
      )}
      {status && canBuzz && <small role="status">{status}</small>}
      <SoundControl />
      {children}
      <button onClick={terms} className="yh-agreement">
        <FilePenLine size={17} /> Terms &amp; Conditions
      </button>
    </div>
  )
}
