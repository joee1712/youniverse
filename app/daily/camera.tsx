import { useEffect, useRef, useState } from 'react'
import {
  Aperture,
  Camera,
  SwitchCamera,
  Check,
  Heart,
  Images,
  LockKeyhole,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'
import { Booth } from '../booth'
import { profiles } from '../content'
import { prepareMapPhoto } from '../map-image'
import css from './daily.module.css'

type Album = { today: string; rev: number; own: boolean; other: boolean; days: string[]; missed: string[] }
const format = (d: string, month = false) =>
  new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    day: month ? undefined : 'numeric',
    month: 'long',
    year: 'numeric',
  })
async function request(
  profile: string,
  action: 'list' | 'share' | 'withdraw',
  day?: string,
  blob?: Blob,
): Promise<Album> {
  const details = JSON.stringify({ action, day, profile })
  const form = new FormData()
  if (blob) {
    form.append('image', blob, 'snap.jpg')
    form.append('details', details)
  }
  const res = await fetch('/api/snaps', {
    method: 'POST',
    body: blob ? form : details,
    headers: blob ? undefined : { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(blob ? 60000 : 15000),
  })
  if (res.status === 401) location.replace('/login')
  const data = await res.json()
  if (!res.ok) throw Error(data.error || 'Could not sync. Please retry.')
  return data
}

export function CameraBook({
  profile,
  preview,
  nick,
}: {
  profile: string
  preview: boolean
  nick: (p: string) => string
}) {
  const [snap, select] = useState(true)
  return (
    <div className={css.camera}>
      <nav className={css.tabs} aria-label="Camera">
        <button aria-pressed={snap} onClick={() => select(true)}>
          <Aperture size={17} /> Daily Snap
        </button>
        <button aria-pressed={!snap} onClick={() => select(false)}>
          <Images size={17} /> Photo Booth
        </button>
      </nav>
      {snap ? (
        preview ? (
          <p>Open the published room to share a photo.</p>
        ) : (
          <Daily key={profile} profile={profile} nick={nick} />
        )
      ) : (
        <Booth />
      )}
    </div>
  )
}

function Daily({ profile, nick }: { profile: string; nick: (p: string) => string }) {
  const [data, set] = useState<Album>()
  const [month, choose] = useState('')
  const [selected, select] = useState('')
  const [zoom, expand] = useState(-1)
  const [busy, wait] = useState(false)
  const [error, warn] = useState('')
  const [offline, fail] = useState(false)
  const [confirm, ask] = useState('')
  const [lens, openLens] = useState<Facing | null>(null)
  const [preview, show] = useState<{ url: string; day: string; blob: Blob; facing?: Facing }>()
  const [retry, reload] = useState(0)
  const gallery = useRef<HTMLInputElement>(null)
  const locked = useRef(false)
  const mine = profiles.indexOf(profile),
    other = nick(profiles[1 - mine])
  function accept(next: Album) {
    set((old) => (old && (old.rev > next.rev || old.today > next.today) ? old : next))
    fail(false)
  }
  useEffect(() => {
    let active = true,
      pending = false
    async function refresh() {
      if (document.hidden || pending || locked.current) return
      pending = true
      try {
        const next = await request(profile, 'list')
        if (active) accept(next)
      } catch {
        if (active) fail(true)
      } finally {
        pending = false
      }
    }
    void refresh()
    const id = window.setInterval(refresh, 5000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      active = false
      clearInterval(id)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [profile, retry])
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url)
    },
    [preview],
  )
  useEffect(() => {
    if (data?.own) openLens(null)
    if (data && preview && (data.today !== preview.day || data.own)) show(undefined)
  }, [data, preview])
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  async function prepare(file?: File) {
    if (!file || locked.current || !data) return
    locked.current = true
    wait(true)
    warn('')
    try {
      const blob = await prepareMapPhoto(file)
      if (alive.current) show({ blob, day: data.today, url: URL.createObjectURL(blob) })
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Please try another photo.')
    } finally {
      locked.current = false
      wait(false)
    }
  }
  async function submit(day: string, blob?: Blob) {
    if (locked.current) return
    locked.current = true
    wait(true)
    warn('')
    try {
      accept(await request(profile, blob ? 'share' : 'withdraw', day, blob))
      show(undefined)
      ask('')
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Please retry.')
      reload((n) => n + 1)
    } finally {
      locked.current = false
      wait(false)
    }
  }
  if (!data)
    return offline ? (
      <button className="secondary" onClick={() => reload((n) => n + 1)}>
        Retry
      </button>
    ) : (
      <p>Opening our camera…</p>
    )
  if (lens && !data.own)
    return (
      <DailyLens
        key={lens}
        facing={lens}
        close={() => openLens(null)}
        switchLens={() => openLens(lens === 'user' ? 'environment' : 'user')}
        done={(blob) => {
          show({ blob, day: data.today, url: URL.createObjectURL(blob), facing: lens })
          openLens(null)
        }}
      />
    )
  const months = Array.from(new Set(data.days.map((d) => d.slice(0, 7))))
  const dates = data.days.filter((d) => d.startsWith(month))
  const day = month ? (dates.includes(selected) ? selected : dates[0]) : data.today
  const pair = data.days.includes(day)
  const title = month ? format(month + '-01', true) : format(data.today)
  const remove = (d: string) =>
    confirm === d ? (
      <div className={css.line}>
        <button className="tab" disabled={busy} onClick={() => ask('')}>
          Cancel
        </button>
        <button className="secondary" disabled={busy} onClick={() => submit(d)}>
          Remove my snap
        </button>
      </div>
    ) : (
      <button className="under" disabled={busy} onClick={() => ask(d)}>
        <Trash2 size={14} /> {d === data.today ? 'Withdraw my snap' : format(d)}
      </button>
    )
  return (
    <div className={css.col}>
      <div className={css.line}>
        <strong>{title}</strong>
        <select
          aria-label="Monthly albums"
          className={css.month}
          value={month}
          onChange={(e) => {
            choose(e.target.value)
            select('')
            expand(-1)
            ask('')
          }}
        >
          <option value="">Today</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {format(m + '-01', true)}
            </option>
          ))}
        </select>
      </div>
      {month && (
        <div className={css.dates}>
          {dates.map((d) => (
            <button
              key={d}
              aria-pressed={d === day}
              onClick={() => {
                select(d)
                expand(-1)
              }}
            >
              {Number(d.slice(-2))}
            </button>
          ))}
        </div>
      )}
      {pair ? (
        <div className={css.col}>
          <div className={css.pair}>
            {profiles.map((p, i) => (
              <button
                key={p}
                className={css.print}
                onClick={() => expand(zoom === i ? -1 : i)}
                aria-label={'Enlarge ' + nick(p)}
              >
                <img src={'/api/snaps?day=' + day + '&slot=' + i} alt={nick(p)} />
                <b dir="auto">{nick(p)}</b>
              </button>
            ))}
          </div>
          {zoom !== -1 && (
            <button className={css.zoom} onClick={() => expand(-1)} aria-label="Close enlarged photo">
              <img src={'/api/snaps?day=' + day + '&slot=' + zoom} alt={nick(profiles[zoom])} />
              <X size={19} />
            </button>
          )}
          <small>
            <Heart size={13} fill="currentColor" />{' '}
            {month ? format(day) : 'Today’s pair is in your monthly album.'}
          </small>
        </div>
      ) : (
        <>
          <div className={css.pair}>
            {profiles.map((p, i) => {
              const own = i === mine,
                ready = own ? data.own : data.other
              return (
                <div key={p} className={css.print}>
                  {own && preview ? (
                    <img src={preview.url} alt="Your preview" />
                  ) : (
                    <div className={css.closed} data-ready={ready}>
                      {ready ? <LockKeyhole /> : <Camera />}
                      <small>{ready ? 'Sealed' : own ? 'Your turn' : 'Waiting'}</small>
                    </div>
                  )}
                  <b dir="auto">{nick(p)}</b>
                </div>
              )
            })}
          </div>
          <p>
            {data.own
              ? 'Waiting for ' + other + '. Both photos will open together.'
              : data.other
                ? other + ' shared a snap. Add yours to reveal both.'
                : 'One photo each. Both open when you’ve both shared.'}
          </p>
          {!data.own ? (
            <>
              <input
                hidden
                ref={gallery}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  void prepare(e.currentTarget.files?.[0])
                  e.currentTarget.value = ''
                }}
              />
              {preview ? (
                <div className={css.line}>
                  <button
                    className="tab"
                    disabled={busy}
                    onClick={() => {
                      openLens(preview.facing ?? null)
                      show(undefined)
                    }}
                  >
                    Retake
                  </button>
                  <button className="primary" disabled={busy} onClick={() => submit(preview.day, preview.blob)}>
                    <Check size={16} /> Share snap
                  </button>
                </div>
              ) : (
                <div className={css.line}>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => {
                      warn('')
                      openLens('user')
                    }}
                  >
                    <Camera size={16} /> Take photo
                  </button>
                  <button className="secondary" disabled={busy} onClick={() => gallery.current?.click()}>
                    Choose
                  </button>
                </div>
              )}
            </>
          ) : (
            remove(data.today)
          )}
          <small>Resets at midnight in Cairo. Only pairs go into the album.</small>
          {data.missed.length > 0 && (
            <details>
              <summary>Unpaired snaps ({data.missed.length})</summary>
              <small>Remove a photo that stayed sealed.</small>
              {data.missed.map((d) => (
                <div key={d}>{remove(d)}</div>
              ))}
            </details>
          )}
        </>
      )}
      {busy && <small role="status">Preparing your snap…</small>}
      {offline && (
        <button className="under" onClick={() => reload((n) => n + 1)}>
          <RefreshCw size={14} /> Reconnect
        </button>
      )}
      {error && (
        <p className="warning" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

type Facing = 'user' | 'environment'

// The same flag drives both the live view and the exported pixels. Never mirror a
// gallery file, which already contains the orientation chosen by its owner.
async function captureFrame(video: HTMLVideoElement, selfie: boolean) {
  const w = video.videoWidth,
    h = video.videoHeight
  if (!w || !h || video.readyState < 2) throw Error('No frame')
  const canvas = document.createElement('canvas')
  try {
    const ratio = Math.min(1, 1800 / Math.max(w, h))
    canvas.width = Math.max(1, Math.round(w * ratio))
    canvas.height = Math.max(1, Math.round(h * ratio))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('No canvas')
    if (selfie) ctx.setTransform(-1, 0, 0, 1, canvas.width, 0)
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.9, 0.8, 0.65, 0.5]) {
      const file = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (file?.size && file.size <= 2 * 1024 * 1024) return file
    }
    throw Error('Photo too large')
  } finally {
    canvas.width = canvas.height = 0
  }
}

function DailyLens({
  facing,
  switchLens,
  close,
  done,
}: {
  facing: Facing
  switchLens: () => void
  close: () => void
  done: (blob: Blob) => void
}) {
  const video = useRef<HTMLVideoElement>(null)
  const active = useRef(false)
  const [selfie, mirror] = useState(facing === 'user')
  const [state, change] = useState<'starting' | 'ready' | 'saving' | 'failed'>('starting')
  const [error, warn] = useState('')
  useEffect(() => {
    const el = video.current!
    let cancelled = false
    let stream: MediaStream | undefined
    active.current = true
    function stop() {
      stream?.getTracks().forEach((t) => t.stop())
      if (stream && el.srcObject === stream) el.srcObject = null
    }
    function fail() {
      if (cancelled) return
      cancelled = true
      active.current = false
      stop()
      change('failed')
    }
    function hide() {
      if (document.hidden) fail()
    }
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } },
          audio: false,
        })
        if (cancelled) {
          stop()
          return
        }
        const track = stream.getVideoTracks()[0]
        const side = track.getSettings?.().facingMode || facing
        mirror(side === 'user')
        track.addEventListener('ended', fail, { once: true })
        el.muted = true
        el.srcObject = stream
        await el.play()
        if (!cancelled) change('ready')
      } catch {
        fail()
      }
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', fail)
    void start()
    return () => {
      cancelled = true
      active.current = false
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', fail)
      stop()
    }
  }, [facing])
  async function shoot() {
    if (state !== 'ready' || !video.current) return
    warn('')
    change('saving')
    try {
      const blob = await captureFrame(video.current, selfie)
      if (active.current) done(blob)
    } catch {
      if (active.current) {
        warn('Couldn’t capture the photo. Tap the shutter again.')
        change('ready')
      }
    }
  }
  return (
    <div className={css.col}>
      <div className={css.lens}>
        <video
          ref={video}
          muted
          playsInline
          autoPlay
          disablePictureInPicture
          aria-label="Daily Snap camera"
          data-selfie={selfie}
        />
        {state === 'starting' && <span role="status">Opening camera…</span>}
        {state === 'failed' && (
          <span role="alert">Camera unavailable. Allow camera access or go back and choose a photo.</span>
        )}
      </div>
      <div className={css.controls}>
        <button type="button" className="under" onClick={close}>
          Back
        </button>
        <button
          type="button"
          className={css.shutter}
          aria-label="Capture snap"
          disabled={state !== 'ready'}
          onClick={shoot}
        >
          <Camera size={25} />
        </button>
        <button type="button" aria-label="Switch camera" disabled={state === 'saving'} onClick={switchLens}>
          <SwitchCamera size={24} />
        </button>
      </div>
      {error && <small role="alert">{error}</small>}
    </div>
  )
}
