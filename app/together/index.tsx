'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  HeartHandshake, X,
} from 'lucide-react'
import { profiles, type State } from '../content'
import { Sprite } from '../art'
import { useMood } from './mood'
import { Pixel } from './pixels'
import { alertText } from '../alert-text'
import { useWorld } from '../model'
import { Hearts, Hold } from '../daily/hold'
import { HugScene } from './cuddle'
import { Notes, Closet, Cafe, Garden, Observatory, type Info } from './activities'
import { titles, roomTTL, emptyLife, type Snapshot, type Page, type Intent } from './model'
import './together.css'
import { ThursdayBox, RoomChest, useBox } from '../thursday'
import { Studio } from '../play/draw'
import { Terms } from '../terms'
import { OurTime } from './counter'

type Props = {
  me: string
  nick: (name: string) => string
  state: State & { life?: Snapshot }
  town: boolean
  init: boolean
  preview: boolean
  quiet: boolean
  error: boolean
  update: (action: string, args?: object) => Promise<boolean>
  page: Page | null
  go: (page: Page | null) => void
  voice: boolean
  otherPanel: boolean
}
const fallback: Snapshot = { ...emptyLife(), today: '', here: [] }
function Popup({ page, go, children }: { page: Page; go: Props['go']; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className={'modal ypanel y-' + page}
      aria-labelledby="together-title"
      onCancel={(e) => {
        e.preventDefault()
        go(null)
      }}
      onClick={(e) => {
        if (e.target === dialog.current) go(null)
      }}
    >
      <article>
        <header>
          <Sprite name="heart" />
          <h2 id="together-title">{titles[page]}</h2>
          <button aria-label="Close" onClick={() => go(null)}>
            <X size={19} />
          </button>
        </header>
        <div className="body">{children}</div>
      </article>
    </dialog>
  )
}
function Hug({ data, me, act, nick }: Info) {
  const [body, type] = useState(''),
    [sent, show] = useState(false)
  const other = profiles.find((p) => p !== me)!
  return (
    <div className="ystack">
      <HugScene data={data} />
      {sent ? (
        <>
          <h3>Hug sent to {nick(other)}!</h3>
          <small>It’s waiting in their mailbox.</small>
          <button className="tab" onClick={() => show(false)}>
            Another hug
          </button>
        </>
      ) : (
        <>
          <textarea
            maxLength={300}
            aria-label="Optional note"
            placeholder="Add a few words, if you like…"
            dir="auto"
            value={body}
            onChange={(e) => type(e.target.value)}
          />
          <button
            className="primary"
            onClick={async () => {
              if (await act({ kind: 'hug', note: body.trim() })) {
                show(true)
                type('')
              }
            }}
          >
            <HeartHandshake size={19} />
            Hug {nick(other)}
          </button>
        </>
      )}
    </div>
  )
}

export default function Together({
  me,
  nick,
  state,
  town,
  init,
  preview,
  quiet,
  error,
  update,
  page,
  go,
  voice,
  otherPanel,
}: Props) {
  const away = town || page === 'draw' || page === 'sky' || page === 'garden' || page === 'cafe'
  const mood = useMood(away)
  const box = useBox(me, init && !preview, page === 'box', !town)
  const data = state.life || fallback
  const [busy, setBusy] = useState(false),
    [failure, complain] = useState(''),
    [hidden, hide] = useState(true),
    [stale, expire] = useState(true)
  const [hug, receive] = useState(0)
  const alerts = useWorld().notify[profiles.indexOf(me)]
  const partner = profiles.find(p => p !== me)!
  const thought = state.posts.find(p => p.sender === partner && p.kind === 'thinking' && !p.opened)
  const glowing = alerts && thought && state.now - thought.sent < 7000
  const seq = useRef(0),
    tab = useRef(''),
    lock = useRef(false)
  useEffect(() => {
    complain('')
  }, [page, me])
  useEffect(() => {
    if (!init || preview) return
    if (!tab.current) tab.current = crypto.randomUUID()
    function presence(active: boolean) {
      return { tab: tab.current, seq: ++seq.current, active }
    }
    function leave() {
      hide(true)
      const payload = JSON.stringify({ profile: me, action: 'depart', presence: presence(false) })
      const body = new Blob([payload], { type: 'application/json' })
      if (!navigator.sendBeacon?.('/api/room', body))
        fetch('/api/room', { method: 'POST', body, keepalive: true }).catch(() => {})
    }
    function visit() {
      hide(document.hidden)
      if (document.hidden) return leave()
      update('visit', { presence: presence(!away) })
    }
    visit()
    window.addEventListener('pagehide', leave)
    window.addEventListener('pageshow', visit)
    document.addEventListener('visibilitychange', visit)
    const id = setInterval(() => {
      if (!document.hidden) visit()
    }, 8000)
    return () => {
      clearInterval(id)
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('pageshow', visit)
      document.removeEventListener('visibilitychange', visit)
      leave()
    }
  }, [me, away, init, preview, update])
  useEffect(() => {
    if (!state.now) return
    expire(false)
    const id = setTimeout(() => expire(true), roomTTL)
    return () => clearTimeout(id)
  }, [state.now])
  useEffect(() => {
    if (!init || preview || hidden || page || otherPanel || !alerts) return
    const msg = state.posts.find((p) => p.sender !== me && p.kind === 'hug' && !p.opened)
    if (!msg) return
    const key = 'yh-hug-' + me
    try {
      if (Number(localStorage.getItem(key)) >= msg.id) return
      localStorage.setItem(key, String(msg.id))
    } catch {}
    receive(msg.id)
    if (!quiet) navigator.vibrate?.([75, 75, 125])
  }, [state.posts, me, init, preview, quiet, hidden, page, otherPanel, alerts])
  useEffect(() => {
    if (hug) {
      const timer = setTimeout(() => receive(0), 4100)
      return () => clearTimeout(timer)
    }
  }, [hug])
  const act = async (event: Intent) => {
    if (lock.current || preview) return false
    lock.current = true
    setBusy(true)
    complain('')
    try {
      const ok =
        event.kind === 'hug' ? await update('hug', { note: event.note }) : await update('together', { event })
      if (!ok) {
        complain('Couldn’t save. Check the latest changes and try again.')
        void update('poll')
      }
      return ok
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const info = { data, me, nick, act } // Interactions now use the painted objects.
  const localPanel = page === 'terms' || page === 'time' || page === 'box' || page === 'light'
  return (
    <>
      <div className="yland">
        {!town && mood.scene}
        {!town && <RoomChest data={box.data} open={() => go('box')} />}
        {!town && (
          <>
            {!preview &&
              !hidden &&
              !error &&
              !stale &&
              profiles.map(
                (p, i) =>
                  data.here.includes(p) &&
                  data.looks[p]?.visible !== false && (
                    (p === me ? (
                      <button key={p} className={'yguest seat' + i} aria-label="Our Wardrobe" onClick={() => go('closet')}>
                        <span dir="auto">{nick(p)}</span>
                        <Pixel index={i} look={data.looks[p]} radio={voice} />
                        {glowing && <Hearts key={thought.id} />}
                      </button>
                    ) : (
                      <Hold key={p} className={'yguest seat' + i} label={'Tap to hug ' + nick(p) + ' or hold to send Thinking of You'}
                        tap={() => go('hug')} send={() => update('thinking')}>
                        <span dir="auto">{nick(p)}</span>
                        <Pixel index={i} look={data.looks[p]} radio={voice} />
                      </Hold>
                    ))
                  ),
              )}
          </>
        )}
      </div>
      {!!hug && !otherPanel && !page && (
        <button
          key={hug}
          className="yhugpop"
          onClick={() => {
            receive(0)
            go('hug')
          }}
        >
          <HugScene data={data} />
          <span dir="ltr">{alertText('hug', profiles.indexOf(partner), nick(partner))}</span>
        </button>
      )}
      {page && (
        <Popup page={page} go={go} key={page}>
          {(page === 'cafe' || page === 'garden') && <div className={'yart y' + page} />}
          {failure && (
            <p role="alert" className="warning">
              {failure}
            </p>
          )}
          {preview && !localPanel && (
            <small>Preview only · open the room to play together.</small>
          )}
          {!state.life && !preview && !localPanel && (
            <small>{error ? 'Offline. Reconnecting…' : 'Connecting…'}</small>
          )}
          <fieldset
            disabled={busy || ((preview || !state.life) && !localPanel)}
            className="yfield"
          >
            {page === 'box' ? (
              <ThursdayBox key={me} box={box} preview={preview} other={nick(profiles.find(p => p !== me)!)} />
            ) : page === 'terms' ? (
              <Terms me={me} nick={nick} preview={preview} />
            ) : page === 'time' ? (
              <OurTime />
            ) : page === 'draw' ? (
              !preview && <Studio me={me} />
            ) : page === 'light' ? (
              mood.panel
            ) : page === 'notes' ? (
              <Notes {...info} />
            ) : page === 'closet' ? (
              <Closet key={state.life ? me : 'loading'} {...info} />
            ) : page === 'cafe' ? (
              <Cafe key={data.round?.id || 0} {...info} />
            ) : page === 'garden' ? (
              <Garden {...info} />
            ) : page === 'sky' ? (
              <Observatory {...info} />
            ) : (
              <Hug {...info} />
            )}
          </fieldset>
        </Popup>
      )}
    </>
  )
}
