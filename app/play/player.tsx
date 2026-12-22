'use client'
import { useEffect, useRef, useState } from 'react'
import { Play, Pause, RotateCcw, RotateCw } from 'lucide-react'
import { position, time, until, lease, currentFilm, type Night } from './shared'
import type { usePlay } from './use-play'

export type YouTube = {
  playVideo: () => void
  pauseVideo: () => void
  seekTo: (t: number, seekAhead: boolean) => void
  getCurrentTime: () => number
  getDuration: () => number
  getPlayerState: () => number
  destroy: () => void
}
type API = { Player: new (el: HTMLElement, config: object) => YouTube }
let loading: Promise<API> | undefined
export function youtube() {
  const w = window as Window & { YT?: API; onYouTubeIframeAPIReady?: () => void }
  if (w.YT?.Player) return Promise.resolve(w.YT)
  if (loading) return loading
  loading = new Promise<API>((resolve, reject) => {
    const script = document.createElement('script'),
      previous = w.onYouTubeIframeAPIReady
    const fail = () => {
      loading = undefined
      reject(new Error('YouTube did not load.'))
    }
    const timer = window.setTimeout(fail, 16000)
    w.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer)
      if (w.YT) resolve(w.YT)
      previous?.()
    }
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      clearTimeout(timer)
      fail()
    }
    document.head.appendChild(script)
  })
  return loading
}
type Device = {
  loading: () => boolean
  play: () => void
  pause: () => void
  seek: (t: number) => void
  current: () => number
  playing: () => boolean
  length: () => number
}
type Op = 'play' | 'pause' | 'seek' | 'end'
type Props = {
  night: Night
  me: string
  url: string
  now: number
  tab: string
  send: ReturnType<typeof usePlay<Night>>['send']
  chooseFile: (file: File) => void
}
function FilePick({ choose }: { choose: (f: File) => void }) {
  return (
    <label className="dp-chip dp-file">
      Choose my copy
      <input
        type="file"
        accept="video/*"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) choose(f)
          e.target.value = ''
        }}
      />
    </label>
  )
}
export function Player({ night: n, me, url, now, tab, send, chooseFile }: Props) {
  const film = currentFilm(n)!
  const video = useRef<HTMLVideoElement>(null),
    holder = useRef<HTMLDivElement>(null)
  const [length, setLength] = useState(0),
    [error, fail] = useState(''),
    [gesture, tap] = useState(false)
  const [buffering, setBuffering] = useState('')
  const stall = useRef(0)
  const [scrub, drag] = useState<number | null>(null)
  const device = useRef<Device | null>(null),
    ignore = useRef(0),
    lastTry = useRef(0),
    pending = useRef(false)
  const ready = n.ready[me]?.tab === tab && now - n.ready[me].at < lease
  const both = ready && until(n) > now
  const countdown = both && n.playing ? Math.max(0, Math.ceil((n.start - now) / 1000)) : 0
  const running = both && n.playing && !countdown && (!film.duration || position(n, now) < film.duration)
  const at = position(n, now)
  const local = film.kind === 'local',
    yt = film.kind === 'youtube'
  const src = local ? url : film.src
  const latest = useRef({ ready, both, running, at, session: n.session, now })
  latest.current = { ready, both, running, at, session: n.session, now }
  function block(ms = 500) {
    ignore.current = performance.now() + ms
  }
  async function signal(op: Op, t: number) {
    if (!latest.current.both || pending.current) return
    pending.current = true
    block(650)
    try {
      await send({ type: 'control', op, at: Math.max(0, Math.min(86400, t)) }, n.session)
    } finally {
      pending.current = false
    }
  }
  function event(op: Op) {
    const d = device.current,
      s = latest.current
    if (!d) return
    if (!s.both) {
      if (op === 'play') {
        block()
        d.pause()
      }
      return
    }
    const pos = d.current()
    if (op === 'play') tap(false)
    if (op === 'play' && stall.current > 0) return
    if (pending.current || (op !== 'end' && performance.now() < ignore.current)) return
    if (op === 'end' && s.running) {
      void signal('end', pos)
      return
    }
    if (op === 'seek' && Math.abs(pos - s.at) > 0.7) {
      void signal('seek', pos)
      return
    }
    if (op === 'pause' && s.running) void signal('pause', pos)
    if (op === 'play' && !s.running && s.now >= n.start) void signal('play', pos)
    else if (op === 'play' && s.running && yt && Math.abs(pos - s.at) > 2) void signal('seek', pos)
  }
  const notify = useRef(event)
  notify.current = event
  useEffect(() => {
    if (!src) return
    let stopped = false,
      player: YouTube | undefined
    function read() {
      const s = device.current?.length()
      if (s && isFinite(s) && s > 0) setLength(s)
    }
    const timer = setInterval(read, 750)
    if (yt) {
      const mount = document.createElement('div')
      holder.current!.replaceChildren(mount)
      youtube()
        .then((api) => {
          if (stopped) return
          player = new api.Player(mount, {
            width: '100%',
            height: '100%',
            videoId: film.src,
            playerVars: { playsinline: 1, rel: 0, origin: location.origin },
            events: {
              onReady: ({ target: p }: { target: YouTube }) => {
                if (stopped) return
                device.current = {
                  loading: () => p.getPlayerState() === 3,
                  play: () => p.playVideo(),
                  pause: () => p.pauseVideo(),
                  seek: (t) => p.seekTo(t, true),
                  current: () => p.getCurrentTime(),
                  playing: () => [1, 3].includes(p.getPlayerState()),
                  length: () => p.getDuration(),
                }
                read()
              },
              onError: () => {
                if (!stopped) fail('This video can’t play here. Choose a different embeddable YouTube video.')
              },
              onAutoplayBlocked: () => {
                if (!stopped) tap(true)
              },
              onStateChange: ({ data }: { data: number }) => {
                if (stopped) return
                read()
                if (data === 1) notify.current('play')
                if (data === 2) notify.current('pause')
                if (data === 0) notify.current('end')
              },
            },
          })
        })
        .catch(() => {
          if (!stopped) fail('Could not load the YouTube player. Check your connection.')
        })
    } else {
      const v = video.current!
      device.current = {
        loading: () => v.seeking || (!v.paused && v.readyState < 3),
        play: () => {
          void v.play().catch((e) => {
            if (!stopped && e.name !== 'AbortError') tap(true)
          })
        },
        pause: () => v.pause(),
        seek: (t) => {
          v.currentTime = t
        },
        current: () => v.currentTime,
        playing: () => !v.paused,
        length: () => v.duration,
      }
      read()
    }
    return () => {
      stopped = true
      clearInterval(timer)
      device.current = null
      player?.destroy()
    }
  }, [src, yt])
  useEffect(() => {
    const d = device.current
    if (!d || !length || pending.current || scrub !== null || document.hidden) return
    const t = performance.now()
    if (!running) {
      stall.current = 0
      lastTry.current = 0
      if (buffering === 'Buffering…') setBuffering('')
      if (d.playing()) {
        block()
        d.pause()
      }
      if (ready && !d.loading() && Math.abs(d.current() - at) > 0.35 && t > ignore.current) {
        block(850)
        d.seek(at)
      }
      return
    }
    if (error) {
      void signal('pause', d.current())
      return
    }
    // Seeking on each poll during buffering can restart the download forever.
    if (d.loading() || gesture || (!d.playing() && lastTry.current && t - lastTry.current > 600)) {
      if (!stall.current) stall.current = t
      const waited = t - stall.current
      if (waited >= 9000) {
        setBuffering(
          gesture
            ? 'Paused for both. Tap Play to allow playback.'
            : 'Playback stalled. Paused for both. Retry or pick another video.',
        )
        stall.current = 0
        block(900)
        d.pause()
        void signal('pause', d.current())
        return
      }
      if (waited > 1400 && !gesture) setBuffering('Buffering…')
      if (gesture || d.loading()) return
    } else {
      stall.current = 0
      if (buffering) setBuffering('')
    }
    if (t < ignore.current) return
    if (!d.playing()) {
      if (t - lastTry.current < 1800 && lastTry.current > 0) return
      lastTry.current = t
      block(800)
      if (Math.abs(d.current() - at) > 0.55) d.seek(at)
      d.play()
    } else if (Math.abs(d.current() - at) > 1.6) {
      block(1400)
      d.seek(at)
    }
  }, [running, at, now, ready, length, gesture, scrub])
  useEffect(() => {
    const session = n.session
    function leave() {
      if (latest.current.ready) void send({ type: 'presence', op: 'leave' }, session, true)
    }
    function hidden() {
      if (document.hidden) {
        block()
        device.current?.pause()
        leave()
      }
    }
    const timer = setInterval(() => {
      if (!document.hidden && latest.current.ready) void send({ type: 'presence', op: 'renew' }, session)
    }, 9000)
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('pagehide', leave)
    return () => {
      clearInterval(timer)
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', hidden)
      leave()
    }
  }, [n.session, send])
  function toggle() {
    const d = device.current
    if (!d) return
    setBuffering('')
    stall.current = 0
    if (!ready) {
      block(900)
      // Prime playback within a touch gesture, then wait for both viewers.
      if (!yt) {
        d.play()
        d.pause()
      }
      void send({ type: 'ready', duration: length }, n.session)
    } else if (!both) void send({ type: 'presence', op: 'leave' }, n.session)
    else if (gesture && running) {
      tap(false)
      block(900)
      d.seek(at)
      d.play()
    } else if (running || countdown) {
      block()
      d.pause()
      void signal('pause', at)
    } else {
      block()
      tap(false)
      d.play()
      void signal('play', at)
    }
  }
  const mismatch = !!length && !!film.duration && Math.abs(length - film.duration) >= 2
  const seek = (t: number) => {
    drag(null)
    if (!both) return
    block(750)
    device.current?.seek(t)
    void signal('seek', t)
  }
  return (
    <>
      <div className="mn-screen">
        {yt ? (
          <div className="mn-embed" ref={holder} />
        ) : src ? (
          <video
            playsInline
            controls
            preload="metadata"
            ref={video}
            src={src}
            onLoadedMetadata={(e) => {
              if (isFinite(e.currentTarget.duration)) setLength(e.currentTarget.duration)
            }}
            onPlay={() => event('play')}
            onPause={(e) => {
              if (!e.currentTarget.ended) event('pause')
            }}
            onSeeked={() => event('seek')}
            onEnded={() => event('end')}
            onError={() => fail('Video unavailable. Try a direct MP4 that plays on both phones.')}
          />
        ) : (
          <div>
            <p>Pick the same version on each device.</p>
            <FilePick choose={chooseFile} />
          </div>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {!error && buffering && <small role="status">{buffering}</small>}
      {mismatch && <p role="alert">Durations differ. Pick the same cut.</p>}
      {local && src && !ready && <FilePick choose={chooseFile} />}
      <div className="mn-clock">
        <span>{time(scrub ?? at)}</span>
        <input
          type="range"
          aria-label="Seek together"
          min="0"
          max={length || 1}
          step="0.1"
          disabled={!both || !length}
          value={Math.min(scrub ?? at, length || 1)}
          onChange={(e) => drag(+e.target.value)}
          onPointerUp={(e) => seek(+e.currentTarget.value)}
          onPointerCancel={() => drag(null)}
          onKeyUp={(e) => seek(+e.currentTarget.value)}
          onBlur={() => drag(null)}
        />
        <span>{time(length || film.duration)}</span>
      </div>
      <div className="dp-row">
        <button
          className="dp-chip"
          disabled={!both}
          aria-label="Rewind 10 seconds"
          onClick={() => seek(Math.max(at - 10, 0))}
        >
          <RotateCcw size={16} />
          10
        </button>
        <button className="primary" disabled={!length || !!error || mismatch} onClick={toggle}>
          {running && !gesture ? <Pause size={18} /> : <Play size={18} />}
          {!ready
            ? 'I’m ready'
            : !both
              ? 'Unready'
              : countdown
                ? 'Starting · ' + countdown
                : running
                  ? gesture
                    ? 'Tap to sync'
                    : 'Pause'
                  : 'Play'}
        </button>
        <button
          className="dp-chip"
          disabled={!both}
          aria-label="Forward 10 seconds"
          onClick={() => seek(Math.min(at + 10, length))}
        >
          10
          <RotateCw size={16} />
        </button>
      </div>
      <small aria-live="polite">
        {error
          ? 'Choose another movie below.'
          : !src
            ? 'Your file stays on your device.'
            : !length
              ? 'Loading… For YouTube, tap the video once if needed.'
              : !ready
                ? 'Tap ready on both devices.'
                : !both
                  ? 'Waiting for your partner…'
                  : countdown
                    ? 'Lights down in ' + countdown + '…'
                    : gesture
                      ? 'Tap to enable playback here.'
                      : 'Watching together · use the shared controls'}
      </small>
    </>
  )
}
