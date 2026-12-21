'use client'
import { useRef, useState, useEffect } from 'react'
import { Play, Pause } from 'lucide-react'
import { time } from '../play/shared'
import { position, activeUntil, type Mix } from './shared'

type Props = {
  src: string
  mix: Mix
  now: () => number
  online: boolean
  busy: boolean
  control: (t: number, play: boolean) => void
  finish: () => void
  spinning: (on: boolean) => void
}

export function Deck({ src, mix, now, online, busy, control, finish, spinning }: Props) {
  const audio = useRef<HTMLAudioElement>(null)
  const [length, duration] = useState(0),
    [at, progress] = useState(0),
    [seek, drag] = useState<number | null>(null)
  const [locked, lock] = useState(false),
    [error, fail] = useState(false)
  const ended = useRef(-1)
  const run = online && mix.playing && mix.src === src && activeUntil(mix) > now()
  function play() {
    const el = audio.current
    if (!el || document.hidden) return
    void el
      .play()
      .then(() => lock(false))
      .catch((e) => {
        if (el !== audio.current || e.name === 'AbortError') return
        if (e.name === 'NotAllowedError') lock(true)
        else fail(true)
      })
  }
  useEffect(() => {
    const el = audio.current!
    el.src = src
    const hide = () => {
      if (document.hidden) el.pause()
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      el.pause()
      el.removeAttribute('src')
      el.load()
      spinning(false)
    }
  }, [src, spinning])
  useEffect(() => {
    const el = audio.current!
    function adjust() {
      if (document.hidden || !online || error) {
        el.pause()
        return
      }
      if (busy) return
      const t = mix.src === src ? position(mix, now()) : 0
      const live = run && activeUntil(mix) > now()
      if (!live) el.pause()
      if (el.readyState >= 1 && Number.isFinite(el.duration) && el.duration > 0) {
        duration(el.duration)
        if (t >= el.duration) {
          el.pause()
          progress(el.duration)
          if (live && ended.current !== mix.serial) {
            ended.current = mix.serial
            finish()
          }
          return
        }
        if (seek === null && Math.abs(el.currentTime - t) > (el.paused ? 0.18 : 0.8)) el.currentTime = t
      }
      if (live && el.paused && !locked && !el.error && !el.ended) play()
    }
    adjust()
    const timer = setInterval(adjust, 550)
    el.addEventListener('loadedmetadata', adjust)
    return () => {
      clearInterval(timer)
      el.removeEventListener('loadedmetadata', adjust)
    }
  }, [mix, run, now, busy, locked, online, error, src, finish, seek])
  function commit(t: number) {
    drag(null)
    if (!online || busy || !length) return
    if (audio.current) audio.current.currentTime = t
    progress(t)
    control(t, run)
  }
  return (
    <>
      <audio
        ref={audio}
        preload="metadata"
        playsInline
        onPlaying={() => spinning(true)}
        onPause={() => spinning(false)}
        onWaiting={() => spinning(false)}
        onTimeUpdate={(e) => progress(e.currentTarget.currentTime)}
        onError={(e) => {
          if (e.currentTarget.getAttribute('src')) {
            fail(true)
            spinning(false)
          }
        }}
      />
      <div className="yr-seek">
        <small>{time(seek ?? at)}</small>
        <input
          type="range"
          aria-label="Seek together"
          max={length || 1}
          step=".1"
          min="0"
          value={seek ?? at}
          disabled={!length || busy || !online || error}
          onChange={(e) => drag(Number(e.target.value))}
          onPointerCancel={() => drag(null)}
          onPointerUp={(e) => commit(Number(e.currentTarget.value))}
          onBlur={() => drag(null)}
          onKeyUp={(e) => {
            if (seek !== null) commit(Number(e.currentTarget.value))
          }}
        />
        <small>{time(length)}</small>
      </div>
      <div className="yr-actions">
        <button
          className="yr-btn yr-main"
          disabled={busy || !online || (!run && error)}
          onClick={() => {
            if (run) audio.current?.pause()
            else play()
            const t = mix.src === src ? position(mix, now()) : 0
            control(length && t >= length ? 0 : t, !run)
          }}
        >
          {run ? <Pause size={17} /> : <Play size={17} />}
          {run ? 'Pause' : 'Play'}
        </button>
      </div>
      {locked && run && (
        <button className="yr-btn" onClick={play}>
          Tap to enable audio
        </button>
      )}
      {error && (
        <div role="alert" className="yr-note">
          Couldn’t play this recording. Retry or choose a different version.
          <button
            className="yr-link"
            onClick={() => {
              fail(false)
              audio.current?.load()
            }}
          >
            Retry
          </button>
        </div>
      )}
    </>
  )
}
