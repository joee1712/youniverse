'use client'
import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react'
import { Heart, Music2, Search } from 'lucide-react'
import { useWorld } from '../model'
import { time } from '../play/shared'
import { Deck } from './deck'
import { VideoDeck } from './video-deck'
import { Walkie } from './walkie'
import {
  station,
  audius,
  filename,
  youtubeId,
  watchUrl,
  direct,
  type PickResult,
  type Song,
  emptyMix,
  send,
  activeUntil,
  type Mix,
  musicSource,
} from './shared'
import './radio.css'
type Row = { doc: Mix; rev: number; now: number }
const musicTabs = ['Listen', 'Room'] as const
type MusicTab = (typeof musicTabs)[number]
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
        const t = Date.now(),
          token = tab.current
        const row = await send<Row>(me, { ...action, tab: tab.current })
        if (!valid.current || token !== tab.current) return false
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
    revision.current = -1
    setMix(emptyMix())
    setOnline(false)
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
function Listen({ room: r, me, other }: { room: Room; me: string; other: string }) {
  const [results, setResults] = useState<PickResult | null>(null)
  const [looking, searching] = useState(false)
  const [joined, join] = useState(false)
  const [busy, wait] = useState(false)
  const [link, type] = useState('')
  const [message, show] = useState('')
  const pending = useRef(false)
  const alive = useRef(true)
  const host = useRef<HTMLElement>(null)
  const { mix: m, call, now, tab, online } = r
  const [allowed, allow] = useState('')
  const [active, spinning] = useState(false)
  const video = youtubeId(m.src)
  const [meta, setMeta] = useState({ id: '', title: '' })
  const [folded, fold] = useState(false)
  const song = video
    ? { src: m.src, name: meta.id === video && meta.title ? meta.title : 'YouTube' }
    : direct(m.src) || audius(m.src)
      ? { src: m.src, name: m.name || filename(m.src) || 'Audius' }
      : null
  const own = joined && m.seats[me]?.tab === tab.current
  const partner = Object.entries(m.seats).some(([key, s]) => key !== me && now() - s.seen < 25000)
  const running = m.playing && m.src === song?.src && activeUntil(m) > now()
  const accepted = !!song && (video || audius(song.src) || allowed === song.src)
  const mini = !!(video && own && (!folded || running))
  useEffect(() => {
    if (video && own && (running || !folded)) top()
    if (running) fold(false)
  }, [video, own, running, folded])
  useEffect(() => {
    fold(false)
  }, [m.src])
  function top() {
    const scroller = host.current?.closest('.body')
    if (scroller) scroller.scrollTop = 0
  }
  async function control(src: string, elapsed: number, playing: boolean, info?: Song) {
    if (!own || pending.current || !online) return false
    pending.current = true
    wait(true)
    r.warn('')
    try {
      return await call({
        type: 'control',
        serial: m.serial,
        src,
        elapsed,
        playing,
        name: info?.name,
        artist: info?.artist,
      })
    } finally {
      pending.current = false
      if (alive.current) wait(false)
    }
  }
  function leave(id: string) {
    void send(me, { type: 'seat', leave: true, tab: id }, true).catch(() => {})
  }
  async function enter() {
    wait(true)
    const id = tab.current
    if (await call({ type: 'seat', leave: false })) {
      if (alive.current && !document.hidden) join(true)
      else leave(id)
    }
    if (alive.current) wait(false)
  }
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useEffect(() => {
    if (!joined) return
    const id = tab.current
    const timer = setInterval(() => {
      if (!document.hidden) void call({ type: 'seat', leave: false })
    }, 9000)
    const hide = () => {
      if (document.hidden) join(false)
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      clearInterval(timer)
      leave(id)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [joined, call, me, tab])
  useEffect(() => {
    if (joined && m.seats[me] && m.seats[me].tab !== tab.current) join(false)
  }, [joined, m, me, tab])
  async function select(src: string, info?: Song) {
    if (await control(src, 0, false, info)) {
      fold(false)
      allow(src)
      type('')
      show('')
      setResults(null)
      top()
    }
  }
  async function choose(value = link) {
    const raw = value.trim()
    if (!raw || looking || busy || !own) return
    show('')
    setResults(null)
    const id = youtubeId(raw)
    if (id) return select(watchUrl(id))
    if (direct(raw)) return select(raw)
    searching(true)
    try {
      const response = await send<PickResult>(me, { type: 'lookup', query: raw, tab: tab.current })
      if (!alive.current) return
      if (response.exact && response.songs.length === 1)
        await select(response.songs[0].src, response.songs[0])
      else {
        setResults(response)
        type(response.query)
        if (!response.songs.length)
          show('No playable match on Audius. Try a different search or a direct audio link.')
      }
    } catch (e) {
      show(e instanceof Error ? e.message : 'Try another title.')
    } finally {
      if (alive.current) searching(false)
    }
  }
  return (
    <section className={'yr-pane' + (mini ? ' yr-mini' : '')} ref={host}>
      <div className={'yr-station ' + (active && own && running ? 'yr-live' : '')}>
        <div className="yr-disc">
          <Heart size={18} fill="currentColor" />
        </div>
        <b dir="auto">{song?.name || 'Listen together'}</b>
        {song && audius(song.src) && (
          <span className="yr-source">
            <bdi>{m.artist}</bdi>
            {m.artist ? ' · ' : ''}Audius
          </span>
        )}
        <small>{partner ? other + ' is here' : 'Waiting for ' + other}</small>
      </div>
      {!own ? (
        <>
          <button className="yr-btn yr-main" disabled={busy || !online} onClick={enter}>
            {busy ? 'Joining…' : 'Join listening room'}
          </button>
          <small>Both tap Join. Either of you can play, pause or seek.</small>
        </>
      ) : (
        <>
          {!song ? null : video ? (
            mini ? (
              <VideoDeck
                key={video}
                id={video}
                mix={m}
                now={now}
                online={online}
                busy={busy}
                spinning={spinning}
                onTitle={(title) => setMeta({ id: video, title })}
                control={(t, playing) => {
                  void control(song.src, t, playing)
                }}
                finish={() => {
                  void control(song.src, 0, false)
                }}
                hide={() => fold(true)}
              />
            ) : (
              <button className="yr-btn yr-main" onClick={() => fold(false)}>
                Show YouTube player
              </button>
            )
          ) : !accepted ? (
            <div className="yr-note">
              <small>Shared audio from {new URL(song.src).hostname}</small>
              <button className="yr-btn" onClick={() => allow(song.src)}>
                Enable this track
              </button>
            </div>
          ) : (
            <Deck
              key={song.src}
              src={song.src}
              spinning={spinning}
              mix={m}
              now={now}
              online={online}
              busy={busy}
              control={(t, playing) => {
                void control(song.src, t, playing)
              }}
              finish={() => {
                void control(song.src, 0, false)
              }}
            />
          )}
          <form
            className="yr-request"
            onSubmit={(e) => {
              e.preventDefault()
              void choose()
            }}
          >
            <label htmlFor="yr-link">Find a song</label>
            <div>
              <input
                id="yr-link"
                type="text"
                autoComplete="off"
                dir="auto"
                value={link}
                placeholder="Song name or link"
                maxLength={2048}
                disabled={busy || looking}
                onChange={(e) => {
                  setResults(null)
                  type(e.target.value)
                  show('')
                }}
              />
              <button
                className="yr-btn"
                aria-label={youtubeId(link) || direct(link) ? 'Load' : 'Find'}
                disabled={!link.trim() || !online || busy || looking}
              >
                <Search size={18} />
                {looking ? '…' : youtubeId(link) || direct(link) ? 'Load' : 'Find'}
              </button>
            </div>
            <small>Paste a YouTube link to play that video, or type a song name to search Audius.</small>
            {message && <small role="alert">{message}</small>}
          </form>
          {!!results?.suggestions?.length && (
            <section className="yr-results" aria-label="Other searches">
              <small>Search again by artist or title</small>
              {results.suggestions.map((q) => (
                <button
                  className="yr-btn"
                  type="button"
                  key={q}
                  disabled={busy || looking || !online}
                  onClick={() => {
                    type(q)
                    void choose(q)
                  }}
                >
                  <Search size={16} />
                  <bdi style={{ overflowWrap: 'anywhere', minWidth: 0 }}>{q}</bdi>
                </button>
              ))}
            </section>
          )}
          {results && results.songs.length > 0 && (
            <section className="yr-results" aria-label="Audius results">
              <small role="status">
                {results.origin ? results.origin + ' title · ' : ''}Choose a version on Audius
              </small>
              {results.songs.map((t) => (
                <button
                  key={t.src}
                  type="button"
                  className="yr-track"
                  disabled={busy || !online}
                  onClick={() => void select(t.src, t)}
                >
                  <Music2 size={17} />
                  <span>
                    <bdi>{t.name}</bdi>
                    <small dir="auto">{t.artist}</small>
                  </span>
                  <small>{time(t.seconds)}</small>
                </button>
              ))}
            </section>
          )}
          <button className="yr-link" onClick={() => join(false)}>
            Leave listening room
          </button>
        </>
      )}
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
  initial: MusicTab | 'Talk'
  looks?: import('../together/model').Snapshot['looks']
  quiet: () => void
  children: ReactNode
}) {
  const world = useWorld(),
    config = world.radio ?? station
  const talking = initial === 'Talk'
  const [mode, setMode] = useState<MusicTab>(talking ? 'Listen' : initial)
  const room = useMix(me, !preview && !talking && mode === 'Listen')
  if (talking) {
    return (
      <div className="yr-root">
        {!config.voice ? (
          <small>Walkie-Talkie is off.</small>
        ) : preview ? (
          <small>Open the published room to connect both accounts.</small>
        ) : (
          <Walkie me={me} other={other} limit={config.seconds} looks={looks} />
        )}
      </div>
    )
  }
  return (
    <div className="yr-root">
      <nav aria-label="Music">
        {musicTabs.map((k) => (
          <button
            key={k}
            aria-pressed={mode === k}
            onClick={() => {
              if (k === 'Listen') quiet()
              room.warn('')
              setMode(k)
            }}
          >
            {k}
          </button>
        ))}
      </nav>
      {mode === 'Room' ? (
        musicSource(world.music) === 'audio' ? (
          children
        ) : (
          <small>Room music needs an audio file.</small>
        )
      ) : preview ? (
        <small>Open the published room to connect both accounts.</small>
      ) : (
        <Listen room={room} me={me} other={other} />
      )}
      {room.error && (
        <button className="yr-link" onClick={() => room.warn('')}>
          {room.error} ×
        </button>
      )}
    </div>
  )
}
