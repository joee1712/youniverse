'use client'
import { useEffect, useRef, useState } from 'react'
import { Heart, Play, Pause } from 'lucide-react'
import { youtube, type YouTube } from '../play/player'
import { time } from '../play/shared'
import { activeUntil, position, watchUrl, type Mix } from './shared'

type Props = {
  id: string
  spinning: (value: boolean) => void
  onTitle: (value: string) => void
  hide: () => void
  mix: Mix
  now: () => number
  online: boolean
  busy: boolean
  control: (elapsed: number, playing: boolean) => void
  finish: () => void
}
export function youtubeError(code: number) {
  if (code === 101 || code === 150) return 'The owner has disabled embedding. Try a different upload.'
  if (code === 100) return 'This video is private or no longer available.'
  if (code === 153) return 'YouTube couldn’t verify this player. Try the published site in Safari or Chrome.'
  if (code === 2) return 'This video link is invalid. Paste a link to one song.'
  return 'YouTube couldn’t play this video. Retry or choose a different song.'
}

export function VideoDeck(props: Props) {
  const { id, mix, now, online, busy, control } = props
  const holder = useRef<HTMLDivElement>(null)
  const [length, duration] = useState(0),
    [at, progress] = useState(0),
    [seek, drag] = useState<number | null>(null)
  const [ready, setReady] = useState(false),
    [locked, lock] = useState(false),
    [error, fail] = useState('')
  const [retry, reload] = useState(0)
  const [videoVisible, showVideo] = useState(false)
  const cover = !videoVisible && !error
  const run = mix.playing && mix.src === watchUrl(id) && activeUntil(mix) > now()
  const latest = useRef(props)
  latest.current = props
  const commands = useRef<{ play: () => void; pause: () => void; seek: (v: number) => void }>(null)
  const busySeek = useRef(false)
  useEffect(() => {
    let yt: YouTube | undefined,
      disposed = false,
      usable = false,
      blocked = false,
      broken = false
    let visible = false,
      until = 0,
      lastPlay = -Infinity,
      lastSeek = -Infinity,
      ended = -1,
      oldSerial = -1
    let prevTime = -1,
      prevRead = 0,
      triggered = false
    let timeout = 0,
      bufferingSince = 0
    const frame = holder.current
    const state = () => yt?.getPlayerState() ?? -1
    const current = () => Math.max(0, yt?.getCurrentTime() || 0)
    const length = () => yt?.getDuration() || 0
    const target = () => {
      const { mix, now, online } = latest.current
      const t = now()
      const selected = mix.src === watchUrl(id)
      return {
        at: selected ? position(mix, t) : 0,
        play: !!(selected && online && mix.playing && activeUntil(mix) > t),
      }
    }
    function problem(message: string) {
      if (disposed) return
      clearTimeout(timeout)
      broken = true
      latest.current.spinning(false)
      fail(message)
      if (usable) pause()
    }
    function block() {
      if (disposed) return
      blocked = true
      lock(true)
    }
    function pause() {
      until = performance.now() + 650
      yt?.pauseVideo()
    }
    function play() {
      if (!usable || broken || disposed || document.hidden || !visible) return
      until = performance.now() + 900
      lastPlay = performance.now()
      blocked = false
      lock(false)
      yt?.playVideo()
    }
    function jump(t: number) {
      if (!usable || !Number.isFinite(t) || !visible || document.hidden || disposed || broken) return
      until = performance.now() + 900
      lastSeek = performance.now()
      yt?.seekTo(t, true)
      prevTime = -1
    }
    function finish() {
      const l = latest.current
      if (!target().play || l.busy || ended === l.mix.serial || disposed || broken) return
      ended = l.mix.serial
      l.finish()
    }
    function adjust() {
      if (!usable || disposed || broken) return
      const l = latest.current
      const s = state(),
        t = current(),
        total = length(),
        stamp = performance.now()
      if (Number.isFinite(total) && total > 0) duration(total)
      l.spinning(s === 1 && visible && !document.hidden)
      const desired = target()
      progress(!desired.play && s !== 1 && s !== 2 ? desired.at : t)
      const change = oldSerial !== l.mix.serial
      if (change) {
        bufferingSince = 0
        if (desired.play && !blocked) lastPlay = -Infinity
        oldSerial = l.mix.serial
        triggered = false
        ended = -1
        prevTime = -1
        if (!desired.play) {
          blocked = false
          lock(false)
        }
      }
      if (desired.play && visible && !document.hidden && !blocked && s === 3) {
        if (!bufferingSince) bufferingSince = stamp
        if (stamp - bufferingSince > 20000) {
          problem('YouTube is still buffering. Check your connection, retry, or choose a different song.')
          return
        }
      } else bufferingSince = 0
      if (document.hidden || !l.online || !visible) {
        if (s === 1 || s === 3) pause()
        prevTime = -1
        return
      }
      if (l.busy || (triggered && stamp < until) || busySeek.current) return
      triggered = false
      if (total > 0 && Number.isFinite(total) && desired.play && desired.at >= total) {
        if (s === 1) pause()
        finish()
        return
      }
      const gap = Math.abs(desired.at - t)
      // Only publish local jumps. A correction received from the peer must not echo back.
      if (
        !change &&
        stamp > until &&
        prevTime >= 0 &&
        stamp - prevRead < 1000 &&
        Math.abs(t - prevTime) > 1.65 &&
        gap > 1.25 &&
        (s === 1 || s === 2)
      ) {
        until = stamp + 750
        prevTime = -1
        l.control(t, desired.play)
        return
      }
      prevTime = t
      prevRead = stamp
      if (!desired.play && (s === 1 || (change && s === 3))) pause()
      if (total > 0 && gap > (desired.play ? 1.4 : 0.35) && s !== 3 && (change || stamp - lastSeek > 1600)) {
        // Seeking an unstarted YouTube video can start it. Defer that until Play.
        if ((desired.play && !blocked) || (!desired.play && (s === 2 || s === 1))) jump(desired.at)
        else progress(desired.at)
      }
      if (desired.play && s !== 1 && s !== 3 && !blocked && stamp - lastPlay > 1400) {
        if (!change && lastPlay > 0 && (s === -1 || s === 5)) {
          block()
          return
        }
        play()
      }
    }
    function ready() {
      if (disposed || broken) return
      clearTimeout(timeout)
      usable = true
      setReady(true)
      commands.current = {
        play: () => {
          if (Math.abs(current() - target().at) > 1.2 && length() > 0) jump(target().at)
          play()
        },
        pause,
        seek: jump,
      }
      adjust()
    }
    function native(code: number) {
      if (!usable || disposed || broken || !yt) return
      latest.current.spinning(code === 1 && visible && !document.hidden)
      if (code === 0) {
        finish()
        return
      }
      if (code !== 1 && code !== 2) return
      if (code === 1) {
        lastPlay = -Infinity
        blocked = false
        lock(false)
      }
      const desired = target(),
        l = latest.current
      if (document.hidden || !visible) {
        if (code === 1) pause()
        return
      }
      if (l.busy || !l.online || busySeek.current || performance.now() < until || oldSerial !== l.mix.serial)
        return
      if ((code === 1) !== desired.play) {
        triggered = true
        until = performance.now() + 700
        l.control(current(), code === 1)
      }
    }
    let observer: IntersectionObserver | undefined
    const hide = () => {
      if (document.hidden && usable) pause()
    }
    if (frame) {
      const mount = document.createElement('div')
      frame.replaceChildren(mount)
      observer = new IntersectionObserver(
        ([entry]) => {
          visible = entry.intersectionRatio > 0.5
          adjust()
        },
        { threshold: [0, 0.5, 0.51, 1] },
      )
      observer.observe(frame)
      timeout = window.setTimeout(
        () => problem('YouTube took too long to respond. Check your connection and retry.'),
        23000,
      )
      youtube()
        .then((api) => {
          if (disposed || broken) return
          yt = new api.Player(mount, {
            videoId: id,
            width: 200,
            height: 200,
            playerVars: { playsinline: 1, origin: location.origin, controls: 0, rel: 0 },
            events: {
              onReady: ({ target: p }: { target: YouTube & { getVideoData?: () => { title?: string } } }) => {
                if (disposed) return
                yt = p
                latest.current.onTitle(p.getVideoData?.()?.title || '')
                ready()
              },
              onAutoplayBlocked: block,
              onError: ({ data }: { data: number }) => problem(youtubeError(data)),
              onStateChange: ({ data }: { data: number }) => native(data),
            },
          })
        })
        .catch(() => problem('Could not load YouTube. Check your connection and retry.'))
    }
    const timer = window.setInterval(adjust, 350)
    document.addEventListener('visibilitychange', hide)
    return () => {
      disposed = true
      clearInterval(timer)
      clearTimeout(timeout)
      observer?.disconnect()
      document.removeEventListener('visibilitychange', hide)
      commands.current = null
      yt?.destroy()
      frame?.replaceChildren()
      latest.current.spinning(false)
    }
  }, [id, retry])
  function commit(t: number) {
    busySeek.current = false
    drag(null)
    if (!ready || !online || busy) return
    if (run) commands.current?.seek(t)
    progress(t)
    control(t, run)
  }
  return (
    <>
      <div className={'yr-turntable' + (cover ? ' yr-record-view' : '')}>
        <div ref={holder} className="yr-screen" inert={cover} />
        {cover && (
          <div className="yr-sleeve" aria-hidden="true">
            <div className="yr-disc">
              <Heart size={27} fill="currentColor" />
            </div>
          </div>
        )}
      </div>
      {error ? (
        <div role="alert" className="yr-note">
          {error}
          <button
            className="yr-link"
            onClick={() => {
              setReady(false)
              fail('')
              lock(false)
              reload((v) => v + 1)
            }}
          >
            Retry
          </button>
        </div>
      ) : !ready ? (
        <small>Connecting to YouTube…</small>
      ) : null}
      {locked && run && (
        <button className="yr-btn" onClick={() => commands.current?.play()}>
          Tap to enable playback
        </button>
      )}
      <div className="yr-seek">
        <small>{time(seek ?? at)}</small>
        <input
          aria-label="Seek together"
          type="range"
          min="0"
          max={length || 1}
          step=".1"
          disabled={!length || busy || !online || !!error}
          value={seek ?? at}
          onChange={(e) => {
            busySeek.current = true
            drag(Number(e.target.value))
          }}
          onPointerCancel={() => {
            busySeek.current = false
            drag(null)
          }}
          onPointerUp={(e) => commit(Number(e.currentTarget.value))}
          onKeyUp={(e) => {
            if (busySeek.current) commit(Number(e.currentTarget.value))
          }}
          onBlur={() => {
            busySeek.current = false
            drag(null)
          }}
        />
        <small>{time(length)}</small>
      </div>
      <div className="yr-actions">
        <button
          className="yr-btn yr-main"
          disabled={busy || !online || (!run && (!ready || !!error))}
          onClick={() => {
            const pos = run ? position(mix, now()) : mix.src === watchUrl(id) ? mix.elapsed : 0
            if (run) commands.current?.pause()
            else commands.current?.play()
            control(length && pos >= length ? 0 : pos, !run)
          }}
        >
          {run ? <Pause size={17} /> : <Play size={17} />}
          {run ? 'Pause' : 'Play'}
        </button>
        {!error && (
          <button className="yr-link" onClick={() => showVideo((value) => !value)}>
            {cover ? 'Show video' : 'Show record'}
          </button>
        )}
        {!run && !cover && (
          <button className="yr-link" disabled={busy} onClick={props.hide}>
            Hide player
          </button>
        )}
      </div>
    </>
  )
}
