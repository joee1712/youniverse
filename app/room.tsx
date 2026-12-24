'use client'
import { useState, useRef, useEffect, useCallback, type CSSProperties } from 'react'
import {
  Settings,
  ChevronDown,
  X,
  Mail,
  Music2,
  VolumeX,
  Check,
  Heart,
  Maximize,
  Minimize,
  Monitor,
  House,
  MapPin,
  Flower2,
} from 'lucide-react'
import { Sprite, Spark, Logo } from './art'
import { alertText } from './alert-text'
import { send, sendThought, labels, profiles, type View, type State } from './content'
import { CameraBook } from './daily/camera'
import { PetBook } from './daily/pet'
import { newPet } from './daily/pet-model'
import { Hold } from './daily/hold'
import { Album } from './books/album'
import { Journal } from './books/journal'
import { Cinema, Letters, Laptop, MusicButton, Wish } from './extras'
import { MemoryMap } from './map'

import { Model } from './model'
import type { World } from './world'
import { useMemo } from 'react'
import { withScenes, label, activities, isActivity, portraitSize, type SceneKey } from './scene-map'
import './scene-map.css'
import { Gift } from 'lucide-react'
import { Kitten } from './pet/Kitten'
import { Dock } from './pet/Dock'
import Together from './together'
import { RadioPanel } from './radio'
import { musicSource } from './radio/shared'
import { MovieNight } from './play/movie'
import { Hearts, usePartnerBeat } from './hearts'
import { MobileSettings, useMobileRoom } from './mobile'
import type { Page as TogetherPage } from './together/model'
const time = (date: number) =>
  new Date(date).toLocaleString('en-GB', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
function show(id: SceneKey) {
  return id === 'town' ? 'Explore the city' : id === 'home' ? 'Back home' : label(id)
}
function Panel({
  title,
  exit,
  children,
  view,
}: {
  title: string
  exit: () => void
  children: React.ReactNode
  view: View
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-labelledby="title"
      className={'modal ' + view}
      onCancel={(e) => {
        e.preventDefault()
        exit()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) exit()
      }}
    >
      <article>
        <header>
          <Sprite name="heart" />
          <h2 id="title">{title}</h2>
          <button aria-label="Close" onClick={exit}>
            <X size={22} />
          </button>
        </header>
        <div className="body">{children}</div>
      </article>
    </dialog>
  )
}
const initial: State = { now: 0, users: [], posts: [] }
export default function Room({
  world: savedWorld,
  role,
  preview,
}: {
  world: World
  role: 'local' | 'admin' | 'partner'
  preview: boolean
}) {
  const world = useMemo(() => withScenes(savedWorld), [savedWorld])
  const { room, city, scenes } = world
  const [radioTab, setRadioTab] = useState<'Listen' | 'Talk'>('Listen')
  const [activity, explore] = useState<TogetherPage | null>(null)
  const [gifts, setGifts] = useState(world.gifts)
  useEffect(() => {
    if (preview) return
    const timer = setInterval(async () => {
      if (document.hidden) return
      try {
        const res = await fetch('/api/gifts')
        if (res.ok) {
          const next: World['gifts'] = await res.json()
          setGifts(next)
          chooseGift((i) => (i < next.length ? i : 0))
          if (!next.length) setView((v) => (v === 'gift' ? null : v))
        }
      } catch {}
    }, 60000)
    return () => clearInterval(timer)
  }, [preview])
  const nick = (key: string) =>
    world.names[profiles.indexOf(key)] || key
  const fixed = role === 'partner' ? profiles[1] : profiles[0]
  const sandbox = role === 'local' || preview
  const [openedGift, chooseGift] = useState(0)

  const [town, setTown] = useState(false),
    [view, setView] = useState<View | null>(null),
    [profile, setProfile] = useState(fixed),
    [init, setInit] = useState(false)
  const [data, setData] = useState(initial),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(false),
    [written, write] = useState(''),
    [sent, delivered] = useState(false)
  const [toast, say] = useState(''),
    [roam, setRoam] = useState(true),
    [meows, setMeows] = useState(true),
    [hints, hint] = useState(false),
    [quiet, still] = useState(false),
    [playing, play] = useState(false),
    [vol, volume] = useState(0.48),
    [songOk, allow] = useState(true),
    [fullscreen, full] = useState(false)
  const life = (data as State & {life?: import('./together/model').Snapshot}).life
  const catBed = room.find(([key]) => key === 'cat')
  const audio = useRef<HTMLAudioElement>(null),
    toastTimer = useRef(0),
    recent = useRef(0),
    liveProfile = useRef(''),
    lastSeen = useRef(0),
    fromOS = useRef(false),
    lastRead = useRef(0)
  const other = profiles[Number(profile === profiles[0])],
    peer = data.users.find((p) => p.profile === other),
    self = data.users.find((p) => p.profile === profile)
  const online = !!peer && !error && data.now - peer.seen < 33000
  const received = data.posts.filter((p) => p.sender === other && !p.opened)
  const tell = useCallback((message: string) => {
    say(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => say(''), 3400)
  }, [])
  useEffect(() => {
    const first = sessionStorage.getItem('yh-player') || localStorage.getItem('yh-last') || profiles[0]
    setProfile(sandbox && profiles.includes(first) ? first : fixed)
    hint(localStorage.getItem('yh-hint') === 'on')
    still(localStorage.getItem('yh-quiet') === 'on')
    setRoam(localStorage.getItem('yh-cat-roam') !== 'off')
    setMeows(localStorage.getItem('yh-cat-voice') !== 'off')
    setInit(true)
    const listen = () => full(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', listen)
    return () => {
      document.removeEventListener('fullscreenchange', listen)
      clearTimeout(toastTimer.current)
    }
  }, [])
  const update = useCallback(
    async (action: string, extra: object = {}) => {
      if (!preview && action === 'thinking') return sendThought(profile)
      try {
        if (preview) return false
        const next = (await send(profile, action, extra)) as State
        if (liveProfile.current !== profile) return false
        if (next.now >= recent.current) {
          recent.current = next.now
          setData(next)
          setError(false)
          const letter = next.posts.find((p) => p.sender !== profile && !p.opened)
          if (letter && world.notify[profiles.indexOf(profile)] && letter.id > lastSeen.current) {
            lastSeen.current = letter.id
            // The hug has its own animated alert.
            if (letter.kind !== 'hug') {
              const kind = letter.kind === 'thinking' ? 'thinking' : letter.kind === 'bouquet' ? 'bouquet' : 'letter'
              tell(alertText(kind, profiles.indexOf(letter.sender), nick(letter.sender)))
            }
          }
        }
        return true
      } catch {
        if (action !== 'together' && action !== 'hug' && action !== 'thinking' && liveProfile.current === profile) setError(true)
        return false
      }
    },
    [profile, tell],
  )
  useEffect(() => {
    if (!init || preview) return
    liveProfile.current = profile
    lastSeen.current = 0
    lastRead.current = 0
    recent.current = 0
    setData(initial)
    setError(false)
    sessionStorage.setItem('yh-player', profile)
    localStorage.setItem('yh-last', profile)
    // Together sends the heartbeat with this tab’s room visibility.
    return () => {
      liveProfile.current = ''
    }
  }, [profile, init, update])
  useEffect(() => {
    if (!init || preview) return
    let stopped = false
    let timer = 0
    async function poll() {
      if (!document.hidden) await update('poll')
      if (!stopped) timer = window.setTimeout(poll, view === 'sync' ? 650 : 3800)
    }
    if (view === 'sync') void poll()
    else timer = window.setTimeout(poll, 3800)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [init, view, preview, update])
  useEffect(() => {
    if (view === 'inbox' && received[0] && received[0].id > lastRead.current) {
      lastRead.current = received[0].id
      update('read', { id: lastRead.current }).then((ok) => {
        if (!ok) lastRead.current = 0
      })
    }
  }, [view, data, update])
  const heartName = (key: string) => world.names[profiles.indexOf(key)] || key
  usePartnerBeat(peer, data.now, profile, heartName(other), view === 'sync', tell)
  useEffect(() => {
    const a = audio.current!
    a.volume = vol
    if (playing && view !== 'movie')
      a.play().catch(() => {
        play(false)
        allow(false)
      })
    else a.pause()
  }, [vol, playing, view])
  function music() {
    if (musicSource(world.music) !== 'audio') {
      open('music')
      return
    }
    allow(true)
    play(!playing)
  }
  function open(id: View) {
    if (id === 'music') { setRadioTab('Listen'); play(false) }
    write('')
    delivered(false)
    say('')
    if (id === 'town' || id === 'home') {
      setTown(id === 'town')
      setView(null)
      fromOS.current = false
      return
    }
    fromOS.current = view === 'os'
    setView(id)
  }
  function close() {
    setView(fromOS.current ? 'os' : null)
    fromOS.current = false
  }
  async function post() {
    if (busy) return
    setBusy(true)
    const ok = await update(view === 'miss' ? 'letter' : 'bouquet', { note: written.trim() })
    if (ok) delivered(true)
    setBusy(false)
  }
  function pick(name: string) {
    setProfile(name)
    setView(null)
    say('')
  }
  const openMail = useCallback(() => {
    explore(null)
    fromOS.current = false
    setView('inbox')
  }, [])
  const ring = (data as State & { ring?: number }).ring
  const [dismissed, dismiss] = useState(0)
  const ringing = !!ring && ring > dismissed && !!world.notify[profiles.indexOf(profile)] && world.radio?.voice !== false
  useEffect(() => {
    if (!ring) return
    const id = window.setTimeout(() => dismiss(ring), Math.max(0, 30000 - (data.now - ring)))
    return () => clearTimeout(id)
  }, [ring, data.now])
  const openTalk = useCallback(() => {
    if (world.radio?.voice === false) return
    explore(null)
    fromOS.current = false
    say('')
    play(false)
    setRadioTab('Talk')
    setView('music')
    if (ring) dismiss(ring)
  }, [ring, world.radio?.voice])
  useMobileRoom(role, preview, openMail)
  useEffect(() => {
    if (preview) return
    const openBox = () => {
      setView(null)
      setTown(false)
      fromOS.current = false
      explore('box')
    }
    const receive = (e: MessageEvent) => {
      if (e.data?.type === 'yh-open-talk') openTalk()
      else if (e.data?.type === 'yh-open-box') openBox()
    }
    const url = new URL(location.href)
    if (url.searchParams.get('talk') === '1') {
      url.searchParams.delete('talk')
      history.replaceState(history.state, '', url)
      openTalk()
    } else if (url.searchParams.get('box') === '1') {
      url.searchParams.delete('box')
      history.replaceState(history.state, '', url)
      openBox()
    }
    navigator.serviceWorker?.addEventListener('message',receive)
    return () => navigator.serviceWorker?.removeEventListener('message',receive)
  }, [preview, openTalk])
  async function fit() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      tell('Full screen isn’t available on this browser.')
    }
  }
  const musicPanel = (
    <div className="stack">
      <MusicButton music={playing} toggle={music} />
      <label>
        Music volume{' '}
        <input
          aria-label="Music volume"
          type="range"
          min="0"
          max="1"
          step=".02"
          value={vol}
          onChange={(e) => volume(Number(e.target.value))}
        />
      </label>
      {!songOk && <small>Tap play again to enable sound.</small>}
    </div>
  )
  return (
    <Model.Provider value={world}>
      <main className={`shell illustrated ${quiet ? 'quiet' : ''} ${town ? 'cityScene' : 'roomScene'}`}>
        <audio ref={audio} src={musicSource(world.music) === 'audio' ? world.music : undefined} loop preload="none" />
        <div key={town ? 'city' : 'room'} className="land">
          <picture>
            <source media="(max-aspect-ratio: 4/5)" srcSet={town ? scenes.town : scenes.mobile} />
            <img
              className="scene"
              src={town ? scenes.city : scenes.room}
              draggable={false}
              fetchPriority="high"
              alt={
                town
                  ? 'Our seaside town under the moon'
                  : 'Our room by the sea, with a view of the lighthouse'
              }
            />
          </picture>
          <div className="shine" aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 73) % 97) + 1 + '%',
                  top: ((i * 31) % 91) + 4 + '%',
                  animationDelay: -i * 0.79 + 's',
                }}
              />
            ))}
          </div>
          {(town ? city : room).filter(([id]) => id !== 'cat').map(([key, x, y, mx, my, w, h, hidden]) => (
            <button
              onClick={() => isActivity(key) ? explore(activities[key]) : open(key)}
              key={key}
              aria-label={show(key)}
              className={'spot ' + key + (!hints || hidden ? ' subtle' : '')}
              style={
                {
                  '--x': x + '%',
                  '--y': y + '%',
                  '--mx': mx + '%',
                  '--my': my + '%',
                  '--w': w + '%',
                  '--h': h + '%',
                  '--mw': portraitSize(town, key)[0] + '%',
                  '--mh': portraitSize(town, key)[1] + '%',
                } as CSSProperties
              }
            >
              <span className="beacon">
                <Spark />
              </span>
              <span className="tip">{show(key)}</span>
            </button>
          ))}
        </div>
        {!town && catBed && (
          <Kitten bed={[catBed[1], catBed[2], catBed[3], catBed[4]]}
            open={() => open('cat')} name={life?.pet?.name ?? ''} accessory={life?.pet?.accessory ?? 0}
            roam={roam && !quiet} sound={meows} paused={!!view || !!activity}
            fail={() => tell('Could not play the meow.')} />
        )}
        <Together
          voice={world.radio?.voice ?? true}
          me={profile}
          nick={nick}
          state={data}
          town={town}
          init={init}
          preview={preview}
          quiet={quiet}
          error={error}
          update={update}
          page={activity}
          go={explore}
          otherPanel={!!view}
        />
        <div className="hud">
          <div className="brand">
            <div>
              <Sprite name="heart" />
              <Logo />
            </div>
            <button
              className="location"
              onClick={() => open(town ? 'home' : 'town')}
              aria-label={town ? 'Return to the room' : 'Go to the city'}
            >
              {town ? <MapPin size={15} /> : <House size={15} />}
              {town ? world.cityName : world.roomName}
            </button>
          </div>
          <div className="toolbar">
            <button
              className="hudBtn person"
              onClick={() => open('guest')}
              aria-label={'Switch profile, currently ' + nick(profile)}
            >
              <Sprite name={profile} />
              <span>{nick(profile)}</span>
              <ChevronDown size={15} />
            </button>
            <button
              className="hudBtn"
              onClick={() => open('inbox')}
              aria-label={'Mailbox, ' + received.length + ' unread'}
            >
              <Mail />
              {received.length > 0 && <b className="badge">{received.length}</b>}
            </button>
            <button
              className={'hudBtn ' + (playing ? 'on' : '')}
              aria-label={playing ? 'Pause music' : 'Play music'}
              onClick={music}
            >
              {playing ? <Music2 /> : <VolumeX />}
            </button>
            <button className="hudBtn" aria-label="Settings" onClick={() => open('settings')}>
              <Settings />
            </button>
          </div>
        </div>
        {preview && (
          <a className="previewLabel" href="/admin">
            معاينة المسودة · رجوع للإدارة
          </a>
        )}
        {!!gifts.length && (
          <button className="presentY hudBtn" aria-label="Open surprises" onClick={() => open('gift')}>
            <Gift />
            <b className="badge">{gifts.length}</b>
          </button>
        )}
        <div className="controls">
          <Dock hug={() => explore('hug')} hearts={() => open('sync')} terms={() => explore('terms')}
            talk={openTalk}
            voice={world.radio?.voice !== false} here={online ? nick(other) : ''} />
        </div>
        {ringing && !view && !activity && (
          <button className="toast" dir="ltr" onClick={openTalk}>
            <span role="status">{alertText('walkie', profiles.indexOf(other), nick(other))}</span>
          </button>
        )}
        {toast && !ringing && !view && !activity && (
          <button
            role="status"
            dir="auto"
            className="toast"
            onClick={() => open(toast.startsWith('Two') ? 'sync' : 'inbox')}
          >
            {toast}
          </button>
        )}
        {view && (
          <Panel title={view === 'movie' ? 'Our Movie Night' : view === 'music' && radioTab === 'Talk' ? 'Walkie-Talkie' : labels[view]} key={view} exit={close} view={view}>
            {view === 'gift' && gifts[openedGift] && (
              <div className="stack">
                <div className="row">
                  {gifts.map((g, i) => (
                    <button
                      key={i}
                      className={'tab ' + (openedGift === i ? 'selected' : '')}
                      onClick={() => chooseGift(i)}
                    >
                      {g.title}
                    </button>
                  ))}
                </div>
                {gifts[openedGift].image && (
                  <img className="giftImage" alt="" src={gifts[openedGift].image} />
                )}
                <h3>{gifts[openedGift].title}</h3>
                <p dir="auto" className="letter">
                  {gifts[openedGift].note}
                </p>
              </div>
            )}
            {view === 'guest' && (
              <div className="stack">
                <div className="profiles">
                  {profiles.map((name) => name !== profile && !preview ? (
                    <Hold key={name} className="" label={'Hold to send Thinking of You to ' + nick(name)}
                      tap={() => {if (sandbox) pick(name)}} send={() => update('thinking')}>
                      <Sprite name={name} />
                      {nick(name)}
                    </Hold>
                  ) : (
                    <button
                      className={name === profile ? 'chosen' : ''}
                      disabled={!sandbox && name !== fixed}
                      onClick={() => pick(name)}
                      key={name}
                    >
                      <Sprite name={name} />
                      {nick(name)}
                      {name === profile && <Check size={17} />}
                    </button>
                  ))}
                </div>
                <button
                  className="secondary"
                  onClick={() => {
                    setView(null)
                    explore('closet')
                  }}
                >
                  Our Wardrobe
                </button>
                {!preview && <small>Hold {nick(other)}’s profile to send “Thinking of You” ♥</small>}
                <p>
                  {sandbox
                    ? 'Choose who you’re playing as on this device.'
                    : 'Your profile is linked to your account.'}
                </p>
                <small>
                  {online
                    ? nick(other) + ' is here too.'
                    : error
                      ? 'Room offline. Reconnecting…'
                      : nick(other) + ' is away.'}
                </small>
              </div>
            )}
            {(view === 'miss' || view === 'vase') && (
              <div className="stack compose">
                {view === 'miss' ? <Sprite name="miss" /> : <Flower2 size={72} color="#bc496d" />}
                {sent ? (
                  <>
                    <h3>Delivered to {nick(other)}’s mailbox</h3>
                    <p>{online ? 'You’re both here.' : 'It’ll be waiting when they visit.'}</p>
                    <button className="primary" onClick={close}>
                      Done
                    </button>
                  </>
                ) : (
                  <>
                    <h3>
                      {view === 'miss' ? 'I miss you, ' + nick(other) + '!' : 'Flowers for ' + nick(other)}
                    </h3>
                    <textarea
                      aria-label="Optional message"
                      dir="auto"
                      value={written}
                      onChange={(e) => write(e.target.value)}
                      placeholder="Add a little note (optional)"
                      maxLength={300}
                    />
                    <button onClick={post} className="primary" disabled={busy || preview}>
                      {busy ? 'Sending…' : view === 'miss' ? 'Send a little love' : 'Send flowers'}
                      <Heart size={16} fill="currentColor" />
                    </button>
                    <small>
                      From {nick(profile)} ·{' '}
                      <button className="under" onClick={() => open('guest')}>
                        {sandbox ? 'Switch profile' : 'My profile'}
                      </button>
                    </small>
                  </>
                )}
              </div>
            )}
            {view === 'inbox' && (
              <div className="stack">
                {!data.posts.length ? (
                  <>
                    <Sprite name="miss" />
                    <h3>Your mailbox is quiet</h3>
                    <button className="primary" onClick={() => open('miss')}>
                      Write to {nick(other)}
                    </button>
                  </>
                ) : (
                  data.posts.map((p) => (
                    <div key={p.id} className={'post ' + (p.sender === profile ? 'outgoing' : '')}>
                      <b>
                        {p.sender === profile ? 'You' : nick(p.sender)} ·{' '}
                        {p.kind === 'thinking' ? 'Thinking of you ♥' : p.kind === 'hug'
                          ? 'Virtual hug ♥'
                          : p.kind === 'letter'
                            ? 'I miss you ♥'
                            : 'Flowers for you ✿'}
                      </b>
                      {p.note && <p dir="auto">{p.note}</p>}
                      <small>
                        {time(p.sent)}
                        {p.sender === profile ? (p.opened ? ' · Opened' : ' · Delivered') : ''}
                      </small>
                    </div>
                  ))
                )}
                <div className="row">
                  <button className="secondary" onClick={() => open('miss')}>
                    I Miss You
                  </button>
                  <button className="secondary" onClick={() => open('vase')}>
                    Send flowers
                  </button>
                  <button
                    className="secondary"
                    onClick={() => {
                      setView(null)
                      explore('hug')
                    }}
                  >
                    Virtual Hug
                  </button>
                </div>
              </div>
            )}
            {view === 'sync' && (
              <Hearts
                key={profile}
                mine={heartName(profile)}
                theirs={heartName(other)}
                self={self}
                peer={peer}
                online={online}
                now={data.now}
                error={error}
                preview={preview}
                update={update}
                terms={() => {
                  setView(null)
                  fromOS.current = false
                  explore('terms')
                }}
              >
                <small>
                  {self?.linked ? 'Last connected ' + time(self.linked) + ' · ' : ''}
                  <button className="under" onClick={() => open('guest')}>
                    {sandbox ? 'Switch profile' : 'My profile'}
                  </button>
                </small>
              </Hearts>
            )}
            {view === 'settings' && (
              <div className="stack settingsBox">
                {!preview && <MobileSettings role={role} allowed={world.notify[profiles.indexOf(profile)]} />}
                <div className="row">
                  <button className="secondary" onClick={() => open('os')}>
                    <Monitor size={18} />
                    Love OS
                  </button>
                  <button className="secondary" onClick={() => open(town ? 'home' : 'town')}>
                    {town ? <House size={18} /> : <MapPin size={18} />}
                    {town ? world.roomName : world.cityName}
                  </button>
                </div>
                {musicPanel}
                {role !== 'partner' && (
                  <a className="secondary" href="/admin">
                    لوحة التحكم
                  </a>
                )}
                {!sandbox && (
                  <form action="/api/signout" method="post">
                    <button className="under">Sign out</button>
                  </form>
                )}
                <label>
                  Show sparkles on objects
                  <input
                    type="checkbox"
                    checked={hints}
                    onChange={() => {
                      hint(!hints)
                      localStorage.setItem('yh-hint', hints ? 'off' : 'on')
                    }}
                  />
                </label>
                <label>
                  Let the cat wander
                  <input type="checkbox" checked={roam && !quiet} disabled={quiet} onChange={() => {
                    setRoam(!roam)
                    localStorage.setItem('yh-cat-roam', roam ? 'off' : 'on')
                  }} />
                </label>
                <label>
                  Cat sounds
                  <input type="checkbox" checked={meows} onChange={() => {
                    setMeows(!meows)
                    localStorage.setItem('yh-cat-voice', meows ? 'off' : 'on')
                  }} />
                </label>
                <label>
                  Reduce motion
                  <input
                    type="checkbox"
                    checked={quiet}
                    onChange={() => {
                      still(!quiet)
                      localStorage.setItem('yh-quiet', quiet ? 'off' : 'on')
                    }}
                  />
                </label>
                {typeof document !== 'undefined' && document.fullscreenEnabled && (
                  <button className="secondary" onClick={fit}>
                    {fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}Full screen
                  </button>
                )}
                <button className="under" onClick={() => open('guest')}>
                  Playing as {nick(profile)} · {sandbox ? 'Switch' : 'Profile'}
                </button>
              </div>
            )}
            {view === 'camera' && <CameraBook profile={profile} nick={nick} preview={preview} />}
            {view === 'cat' && (
              <PetBook pet={life?.pet ?? newPet(data.now)} today={life?.today ?? ''} me={profile} nick={nick}
                preview={preview} send={event => update('together', {event})} />
            )}
            {view === 'map' && <MemoryMap profile={profile} preview={preview} />}
            {view === 'album' && <Album profile={profile} preview={preview} map={() => open('map')} />}
            {view === 'journal' && <Journal key={profile} profile={profile} preview={preview} />}
            {view === 'movie' && (preview ? <Cinema /> : <MovieNight me={profile} looks={(data as State & {life?: import('./together/model').Snapshot}).life?.looks} />)}
            {view === 'os' && <Laptop open={open} />}
            {view === 'letters' && <Letters />}
            {view === 'music' && (
              <RadioPanel initial={radioTab} looks={(data as State & {life?: import('./together/model').Snapshot}).life?.looks} me={profile} other={nick(other)} preview={preview} quiet={() => play(false)}>
                {musicPanel}
              </RadioPanel>
            )}
            {(view === 'water' || view === 'sky') && <Wish />}
            {error && ['inbox', 'miss', 'sync', 'vase'].includes(view) && (
              <p className="warning" role="alert">
                Can’t reach the shared room. Reconnecting…
              </p>
            )}
          </Panel>
        )}
      </main>
    </Model.Provider>
  )
}
