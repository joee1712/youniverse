'use client'
import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react'
import {
  Radio as Antenna,
  Heart,
  Play,
  Pause,
  ExternalLink,
  SkipForward,
  SkipBack,
  Disc3,
  Music2,
} from 'lucide-react'
import { useWorld } from '../model'
import { time } from '../play/shared'
import { Walkie } from './walkie'
import {
  station,
  mobileLink,
  player,
  emptyMix,
  send,
  position,
  activeUntil,
  type Mix,
  type Track,
  type Station,
} from './shared'
import './radio.css'
type Row = { doc: Mix; rev: number; now: number }
type Mode = 'Anghami' | 'Listen' | 'Talk' | 'Room'
function useMix(me: string, enabled: boolean) {
  const [mix, setMix] = useState(emptyMix),
    [error, warn] = useState(''),
    [online, setOnline] = useState(false)
  const revision = useRef(-1),
    offset = useRef(0),
    valid = useRef(true),
    tab = useRef('')
  const now = useCallback(() => Date.now() + offset.current, [])
  const call = useCallback(
    async (action: object) => {
      try {
        const t = Date.now()
        const row = await send<Row>(me, { ...action, tab: tab.current })
        if (!valid.current) return false
        if (row.rev >= revision.current) {
          offset.current = row.now - (t + Date.now()) / 2
          if (row.rev > revision.current) {
            setMix(row.doc)
            revision.current = row.rev
          }
        }
        setOnline(true)
        return true
      } catch (e) {
        if (valid.current) {
          warn(e instanceof Error ? e.message : 'Please retry.')
          setOnline(false)
        }
        return false
      }
    },
    [me],
  )
  useEffect(() => {
    valid.current = true
    tab.current = crypto.randomUUID()
    return () => {
      valid.current = false
    }
  }, [me])
  useEffect(() => {
    if (!enabled) return
    let disposed = false,
      timer: ReturnType<typeof setTimeout>
    async function tick() {
      if (!document.hidden) await call({ type: 'poll' })
      if (!disposed) timer = setTimeout(tick, 1000)
    }
    void tick()
    return () => {
      disposed = true
      clearTimeout(timer)
    }
  }, [call, enabled])
  return { mix, now, tab, call, error, warn, online }
}
type Room = ReturnType<typeof useMix>
function Anghami({ config, me, preview }: { config: Station; me: string; preview: boolean }) {
  const url = player(config.playlist)
  const [show, setShow] = useState(preview)
  const remember = 'yh-widget-' + me + '-' + config.playlist
  useEffect(() => {
    try {
      setShow(preview || sessionStorage.getItem(remember) === 'open')
    } catch {}
  }, [remember, preview])
  function reveal(value: boolean) {
    setShow(value)
    try {
      if (value) sessionStorage.setItem(remember, 'open')
      else sessionStorage.removeItem(remember)
    } catch {}
  }
  if (!config.playlist) return <small>Add a playlist in Music settings.</small>
  return (
    <section className="yr-pane">
      <div className="yr-title">
        <Disc3 size={24} />
        <b dir="auto">{config.title}</b>
        <Heart size={17} fill="currentColor" />
      </div>
      {!show && (
        <div className="yr-station">
          <div className="yr-disc">
            <Heart size={18} fill="currentColor" />
          </div>
          <b>Our playlist</b>
          <small>
            Sign in on Anghami, then come back and open the playlist. Already signed in? Open it below.
          </small>
        </div>
      )}
      <div className="yr-actions">
        <a className="yr-btn" href={config.playlist} target="_blank" rel="noopener noreferrer">
          Log in on Anghami <ExternalLink size={15} />
        </a>
        {!show && url ? (
          <button className="yr-btn yr-main" onClick={() => reveal(true)}>
            Show playlist
          </button>
        ) : (
          <a
            className="yr-btn yr-main"
            href={mobileLink(config.playlist)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open in app <ExternalLink size={15} />
          </a>
        )}
      </div>
      {url && show && (
        <iframe
          title={'Anghami · ' + config.title}
          src={url}
          allow="autoplay; encrypted-media"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
      <small>Anghami playback is separate on each phone. Use Listen for synced audio from your room.</small>
      {url && show && (
        <button className="yr-link" onClick={() => reveal(false)}>
          Close player
        </button>
      )}
    </section>
  )
}
function Listen({ room: r, me, other, tracks }: { room: Room; me: string; other: string; tracks: Track[] }) {
  const audio = useRef<HTMLAudioElement>(null),
    current = useRef(''),
    [joined, join] = useState(false),
    [busy, wait] = useState(false)
  const [length, duration] = useState(0),
    [at, progress] = useState(0),
    [drag, seek] = useState<number | null>(null),
    [locked, unlock] = useState(false),
    [failed, fail] = useState(false)
  const { mix: m, call, now, tab } = r
  const index = Math.max(
    0,
    tracks.findIndex((t) => t.src === m.src),
  )
  const song = tracks[index]
  const running = m.playing && m.src === song.src && activeUntil(m) > now()
  const partner = Object.entries(m.seats).some(([key, s]) => key !== me && now() - s.seen < 25000)
  const endedSerial = useRef(-1)
  const own = joined && m.seats[me]?.tab === tab.current
  const control = (src: string, elapsed: number, playing: boolean) => {
    if (!own || busy) return
    wait(true)
    void call({ type: 'control', serial: m.serial, src, elapsed, playing }).finally(() => wait(false))
  }
  function attempt() {
    const el = audio.current!
    void el
      .play()
      .then(() => unlock(false))
      .catch((e) => {
        if (e.name === 'NotAllowedError') unlock(true)
      })
  }
  function prime() {
    const el = audio.current!
    if (!el.paused) return
    void el.play().catch(() => {})
    el.pause()
  }
  async function enter() {
    prime()
    wait(true)
    const id = tab.current
    if (await call({ type: 'seat', leave: false })) {
      if (audio.current) join(true)
      else void send(me, { type: 'seat', leave: true, tab: id }, true).catch(() => {})
    }
    wait(false)
  }
  useEffect(() => {
    if (!joined) return
    const id = tab.current
    const leave = () => {
      void send(me, { type: 'seat', leave: true, tab: id }, true).catch(() => {})
    }
    const timer = setInterval(() => {
      if (!document.hidden) void call({ type: 'seat', leave: false })
    }, 9000)
    const hide = () => {
      if (document.hidden) {
        audio.current?.pause()
        join(false)
      }
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      clearInterval(timer)
      leave()
      document.removeEventListener('visibilitychange', hide)
    }
  }, [joined, call, me, tab])
  useEffect(() => {
    if (joined && m.seats[me] && m.seats[me].tab !== tab.current) join(false)
  }, [joined, m, me, tab])
  useEffect(() => {
    const el = audio.current!
    if (current.current !== song.src) {
      current.current = song.src
      duration(0)
      progress(0)
      fail(false)
      unlock(false)
      el.src = song.src
    }
    function adjust() {
      if (!own || !r.online || !running || activeUntil(m) <= now()) {
        el.pause()
        if (!own || !r.online) return
      }
      const t = m.src === song.src ? position(m, now()) : 0
      if (el.readyState >= 1 && Number.isFinite(el.duration)) {
        if (t >= el.duration) {
          el.pause()
          progress(el.duration)
          if (running && activeUntil(m) > now() && !busy && endedSerial.current !== m.serial) {
            endedSerial.current = m.serial
            const next = tracks[index + 1]
            void call({
              type: 'control',
              serial: m.serial,
              src: next?.src || song.src,
              elapsed: 0,
              playing: !!next,
            }).then((ok) => {
              if (!ok) endedSerial.current = -1
            })
          }
          return
        }
        if (Math.abs(el.currentTime - t) > (el.paused ? 0.18 : 0.75)) el.currentTime = t
      }
      if (running && activeUntil(m) > now() && el.paused && !locked && !el.ended && !el.error) attempt()
    }
    adjust()
    el.addEventListener('loadedmetadata', adjust)
    const timer = setInterval(adjust, 800)
    return () => {
      clearInterval(timer)
      el.removeEventListener('loadedmetadata', adjust)
    }
  }, [song.src, m, own, running, locked, r.online, now, busy, call, index, tracks])
  useEffect(() => {
    const el = audio.current!
    return () => {
      el.pause()
      el.removeAttribute('src')
      el.load()
      current.current = ''
    }
  }, [])
  function move(n: number) {
    control(tracks[(index + n + tracks.length) % tracks.length].src, 0, running)
  }
  return (
    <section className="yr-pane">
      <div className={'yr-station ' + (running && own && !locked && !failed ? 'yr-live' : '')}>
        <div className="yr-disc">
          <Heart size={18} fill="currentColor" />
        </div>
        <b dir="auto">{song.name}</b>
        <small>{partner ? other + ' is here' : 'Waiting for ' + other}</small>
      </div>
      <audio
        ref={audio}
        preload="metadata"
        playsInline
        onLoadedMetadata={(e) =>
          duration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)
        }
        onTimeUpdate={(e) => progress(e.currentTarget.currentTime)}
        onError={(e) => {
          if (e.currentTarget.getAttribute('src')) fail(true)
        }}
      />
      {!own ? (
        <button className="yr-btn yr-main" disabled={busy || !r.online} onClick={enter}>
          Join listening room
        </button>
      ) : (
        <>
          <div className="yr-seek">
            <small>{time(drag ?? at)}</small>
            <input
              aria-label="Seek together"
              type="range"
              min="0"
              max={length || 1}
              step=".1"
              disabled={!length || busy}
              value={drag ?? at}
              onChange={(e) => seek(Number(e.target.value))}
              onPointerCancel={() => seek(null)}
              onPointerUp={(e) => {
                control(song.src, Number(e.currentTarget.value), running)
                seek(null)
              }}
              onKeyUp={(e) => {
                control(song.src, Number(e.currentTarget.value), running)
                seek(null)
              }}
            />
            <small>{time(length)}</small>
          </div>
          <div className="yr-actions">
            <button className="yr-btn" disabled={busy} aria-label="Previous" onClick={() => move(-1)}>
              <SkipBack size={19} />
            </button>
            <button
              className="yr-btn yr-main"
              disabled={busy || failed}
              onClick={() => {
                if (!running) prime()
                control(song.src, at >= length && length ? 0 : at, !running)
              }}
            >
              {running ? <Pause size={17} /> : <Play size={17} />}
              {running ? 'Pause' : 'Play'}
            </button>
            <button className="yr-btn" disabled={busy} aria-label="Next" onClick={() => move(1)}>
              <SkipForward size={19} />
            </button>
          </div>
          {locked && running && (
            <button className="yr-btn" onClick={attempt}>
              Tap to enable audio
            </button>
          )}
        </>
      )}
      {failed && <small role="alert">This file could not play. Choose another track or check its URL.</small>}
      <small>
        Both tap Join. Either of you can play, pause or seek. This queue uses audio from your dashboard.
      </small>
      {tracks.map((t, i) => (
        <button
          key={i}
          aria-pressed={index === i}
          disabled={!own || busy}
          className="yr-track"
          onClick={() => {
            prime()
            control(t.src, 0, true)
          }}
        >
          <span>{String(i + 1).padStart(2, '0')}</span>
          <bdi>{t.name}</bdi>
          <Music2 size={16} />
        </button>
      ))}
    </section>
  )
}
export function RadioPanel({
  me,
  other,
  preview,
  initial,
  looks,
  quiet,
  children,
}: {
  me: string
  other: string
  preview: boolean
  initial: Mode
  looks?: import('../together/model').Snapshot['looks']
  quiet: () => void
  children: ReactNode
}) {
  const world = useWorld(),
    config = world.radio ?? station
  const [mode, setMode] = useState<Mode>(initial === 'Talk' && !config.voice ? 'Room' : initial)
  const room = useMix(me, !preview && mode === 'Listen')
  const tabs: Mode[] = ['Anghami', 'Listen', ...(config.voice ? ['Talk' as const] : []), 'Room']
  const tracks = config.tracks.length ? config.tracks : [{ name: world.track, src: world.music }]
  return (
    <div className="yr-root">
      {initial !== 'Talk' && <nav aria-label="Music and voice">
        {tabs.map((k) => (
          <button
            key={k}
            aria-pressed={mode === k}
            onClick={() => {
              if (k !== 'Room') quiet()
              room.warn('')
              setMode(k)
            }}
          >
            {k === 'Talk' && <Antenna size={15} />}
            {k}
          </button>
        ))}
      </nav>}
      {mode === 'Room' ? (
        children
      ) : mode === 'Anghami' ? (
        <Anghami me={me} config={config} preview={preview} />
      ) : preview ? (
        <small>Open the published room to connect both accounts.</small>
      ) : mode === 'Talk' ? (
        <Walkie me={me} other={other} limit={config.seconds} looks={looks} />
      ) : (
        <Listen room={room} me={me} other={other} tracks={tracks} />
      )}
      {room.error && (
        <button className="yr-link" onClick={() => room.warn('')}>
          {room.error} ×
        </button>
      )}
    </div>
  )
}
