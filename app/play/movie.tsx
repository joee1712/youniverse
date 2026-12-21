'use client'
import { useRef, useState, useEffect } from 'react'
import {
  Bookmark,
  Film as Reel,
  MessageCircle,
  Send,
  Star,
  Clapperboard,
  ListVideo,
  History,
  FolderOpen,
} from 'lucide-react'
import { profiles } from '../content'
import { useWorld } from '../model'
import { Pixel } from '../together/pixels'
import type { Look } from '../together/model'
import { usePlay, useNames, useTick } from './use-play'
import { time, currentFilm, lease, reactions, until, type Night } from './shared'
import { Player } from './player'
import './play.css'
const sections = ['Pick a film', 'Chat', 'Watchlist', 'History']
const icons = [Clapperboard, MessageCircle, ListVideo, History]
export function MovieNight({ me, looks }: { me: string; looks?: Record<string, Look> }) {
  const { films } = useWorld(),
    name = useNames()
  const { row, send, tab, problem, clock, warn } = usePlay<Night>('cinema', me, 720)
  const now = useTick(clock)
  const [page, go] = useState(0),
    [link, put] = useState(''),
    [title, edit] = useState(''),
    [message, type] = useState('')
  const [selected, choose] = useState<{ id: string; url: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [localFile, file] = useState<{ src: string; duration: number } | null>(null)
  const [localTitle, setTitle] = useState('')
  const urls = useRef(new Set<string>()),
    feed = useRef<HTMLDivElement>(null),
    top = useRef<HTMLDivElement>(null)
  const opened = useRef(0),
    pending = useRef(false)
  const n = row?.doc
  const film = n ? currentFilm(n) : null
  const last = n?.chat.at(-1)
  useEffect(() => {
    if (!opened.current && n) opened.current = clock() - 1000
  }, [n, clock])
  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight
  }, [last?.id, page])
  useEffect(
    () => () => {
      for (const u of urls.current) URL.revokeObjectURL(u)
      urls.current.clear()
    },
    [],
  )
  useEffect(() => {
    for (const u of urls.current)
      if (u !== selected?.url && u !== localFile?.src) {
        URL.revokeObjectURL(u)
        urls.current.delete(u)
      }
  }, [localFile, selected])
  useEffect(() => {
    if (film) top.current?.scrollIntoView({ block: 'start' })
  }, [n?.session])
  if (!n) return <p>{problem || 'Opening the cinema…'}</p>
  const session = n.session
  async function add(what: Parameters<typeof send>[0], save = false) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    const ok = await send(what, session)
    pending.current = false
    setBusy(false)
    if (ok) {
      put('')
      edit('')
      go(save ? 2 : 1)
      if (!save) top.current?.scrollIntoView({ block: 'start' })
    }
  }
  function take(f: File, join: boolean) {
    const src = URL.createObjectURL(f)
    urls.current.add(src)
    if (join && film) {
      choose({ url: src, id: film.id })
      file(null)
      return
    }
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.playsInline = true
    v.onloadedmetadata = () => {
      if (!urls.current.has(src)) return
      if (!Number.isFinite(v.duration) || v.duration <= 0) {
        warn('Select a seekable video.')
        return
      }
      file({ src, duration: v.duration })
      warn('')
    }
    v.onerror = () => {
      if (urls.current.has(src)) warn('This phone could not open the selected video. Try MP4.')
    }
    v.src = src
  }
  async function startLocal() {
    if (!localFile || busy) return
    setBusy(true)
    const ok = await send({ type: 'local', title: localTitle, duration: localFile.duration }, session)
    if (ok) {
      choose({ id: 'session-' + (session + 1), url: localFile.src })
      file(null)
      setTitle('')
      go(1)
    }
    setBusy(false)
  }
  const list =
    page === 2
      ? n.films.filter((f) => f.saved)
      : n.films.filter((f) => f.watched).sort((a, b) => b.watched! - a.watched!)
  const live = n.playing && until(n) > now
  const msg = (body: string, reaction = false) =>
    send({ type: 'say', body, id: crypto.randomUUID(), reaction }, session)
  const path =
    selected && (selected.id === film?.id || selected.id === 'session-' + session) ? selected.url : ''
  return (
    <div ref={top} className={'dp-stack mn-night' + (live ? ' mn-dim' : '')}>
      <section className="mn-house">
        <div className="mn-sign">
          <span>★</span> {film?.title || 'Our Movie Night'} <span>★</span>
        </div>
        {!film ? (
          <div className="mn-screen mn-blank">
            <Reel size={34} />
            <strong>Two seats, one screen</strong>
            <small>Choose a movie together below</small>
          </div>
        ) : (
          <Player
            key={session + '-' + path}
            me={me}
            night={n}
            send={send}
            url={path}
            chooseFile={(f) => take(f, true)}
            now={now}
            tab={tab}
          />
        )}
        <div className="mn-seats">
          {profiles.map((p, i) => (
            <div key={p} className={n.ready[p]?.at > now - lease ? 'mn-here' : ''}>
              <Pixel index={i} look={looks?.[p]} />
              <b dir="auto">{name(p)}</b>
            </div>
          ))}
          {n.chat
            .filter((m) => m.reaction && m.at >= opened.current && now - m.at < 2400)
            .slice(-4)
            .map((m, i) => (
              <span key={m.id} className="mn-float" style={{ left: 15 + i * 20 + '%' }}>
                {m.body}
              </span>
            ))}
        </div>
      </section>
      {problem && <p role="alert">{problem}</p>}
      <div className="mn-react">
        {reactions.map((r) => (
          <button aria-label={'React ' + r} key={r} onClick={() => msg(r, true)}>
            {r}
          </button>
        ))}
      </div>
      <nav className="mn-tabs" aria-label="Cinema options">
        {sections.map((s, i) => {
          const Icon = icons[i]
          return (
            <button key={s} aria-pressed={page === i} onClick={() => go(i)}>
              <Icon size={17} />
              {s}
            </button>
          )
        })}
      </nav>
      {page === 0 ? (
        <div className="dp-box">
          <input
            type="url"
            placeholder="YouTube or direct HTTPS video"
            aria-label="Video link"
            value={link}
            onChange={(e) => put(e.target.value)}
            maxLength={2048}
          />
          <input
            dir="auto"
            maxLength={100}
            placeholder="Movie title (optional)"
            value={title}
            onChange={(e) => edit(e.target.value)}
          />
          <div className="dp-row">
            {[false, true].map((save) => (
              <button
                key={String(save)}
                className={save ? 'dp-chip' : 'primary'}
                disabled={busy || !link.trim()}
                onClick={() => add({ type: 'add', title, link: link.trim(), save }, save)}
              >
                {save ? (
                  <>
                    <Bookmark size={15} />
                    Watchlist
                  </>
                ) : (
                  'Watch now'
                )}
              </button>
            ))}
          </div>
          <small>Use a link you trust. Both viewers will see it.</small>
          <div className="mn-divider">From your devices</div>
          {film?.kind === 'local' && live ? (
            <small>Pause and leave the current screening to change files.</small>
          ) : (
            <>
              <label className="dp-chip dp-file">
                <FolderOpen size={18} /> Start a local movie
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => {
                    if (e.target.files?.[0]) take(e.target.files[0], false)
                    e.target.value = ''
                  }}
                />
              </label>
              <small>One person starts a session. The other picks the same cut above. No file upload.</small>
              {localFile && (
                <>
                  <input
                    placeholder="Name this local movie"
                    maxLength={80}
                    dir="auto"
                    value={localTitle}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <button className="primary" disabled={busy} onClick={startLocal}>
                    Start session · {time(localFile.duration)}
                  </button>
                </>
              )}
            </>
          )}
          {!!films.length && (
            <>
              <div className="mn-divider">From our dashboard</div>
              {films.map((f, i) => (
                <button
                  className="dp-chip"
                  key={i}
                  disabled={busy}
                  onClick={() => add({ type: 'add', title: f.name, link: f.src, save: false })}
                >
                  <Reel size={15} />
                  {f.name}
                </button>
              ))}
            </>
          )}
        </div>
      ) : page === 1 ? (
        <div className="dp-box">
          <div className="mn-feed" ref={feed} role="log">
            {!n.chat.length ? (
              <small>Just us two. Say hello!</small>
            ) : (
              n.chat.map((m) => (
                <p key={m.id} className={m.sender === me ? 'mn-mine' : ''}>
                  <b>{name(m.sender)}</b> <span dir="auto">{m.body}</span>
                </p>
              ))
            )}
          </div>
          <form
            className="dp-row"
            onSubmit={(e) => {
              e.preventDefault()
              if (message.trim()) {
                const copy = message.trim()
                type('')
                void msg(copy).then((ok) => {
                  if (!ok) type((v) => v || copy)
                })
              }
            }}
          >
            <input
              placeholder="Message…"
              dir="auto"
              value={message}
              onChange={(e) => type(e.target.value)}
              maxLength={240}
            />
            <button className="primary" aria-label="Send message" disabled={!message.trim()}>
              <Send size={17} />
            </button>
          </form>
        </div>
      ) : (
        <>
          {!list.length && (
            <small>
              {page === 2 ? 'Save a link from Pick a film.' : 'Start watching together to add a movie here.'}
            </small>
          )}
          {list.map((f) => (
            <section className="dp-box" key={f.id}>
              <b dir="auto">{f.title}</b>
              <small>
                {f.kind === 'local' ? 'On device' : f.kind === 'youtube' ? 'YouTube' : 'Video'} ·{' '}
                {new Date(f.watched || f.at).toLocaleDateString('en-GB')}
              </small>
              <div className="dp-row">
                <button
                  className="dp-chip"
                  disabled={busy}
                  onClick={() => {
                    if (f.id === film?.id) {
                      go(1)
                      top.current?.scrollIntoView({ block: 'start' })
                    } else void add({ type: 'select', id: f.id })
                  }}
                >
                  {f.id === film?.id
                    ? 'Current movie'
                    : f.seconds > 0 && f.seconds < f.duration
                      ? 'Resume · ' + time(f.seconds)
                      : 'Watch'}
                </button>
                <button
                  className="dp-chip"
                  onClick={() => send({ type: 'bookmark', id: f.id, saved: !f.saved }, session)}
                >
                  {f.saved ? 'Remove bookmark' : 'Save for later'}
                </button>
              </div>
              {f.watched &&
                page === 3 &&
                profiles.map((p) => (
                  <div className="dp-row mn-rating" key={p}>
                    <small>{name(p)}</small>
                    {[1, 2, 3, 4, 5].map((k) => (
                      <button
                        disabled={p !== me}
                        aria-label={name(p) + ' · ' + k + ' stars'}
                        key={k}
                        onClick={() => send({ type: 'rate', id: f.id, value: k }, session)}
                      >
                        <Star size={18} fill={f.ratings[p] >= k ? '#ffb23d' : 'none'} />
                      </button>
                    ))}
                  </div>
                ))}
            </section>
          ))}
        </>
      )}
    </div>
  )
}
