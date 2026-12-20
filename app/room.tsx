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
import { send, labels, profiles, quick, type View, type State } from './content'
import { Booth } from './booth'
import { Album, Cinema, Letters, Laptop, MusicButton, Wish } from './extras'
import { MemoryMap } from './map'

import { Model } from './model'
import type { World } from './world'
import { Gift, Compass } from 'lucide-react'
import Together from './together'
import type { Page as TogetherPage } from './together/model'
const time = (date: number) =>
  new Date(date).toLocaleString('en-GB', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
function show(id: View) {
  return id === 'town' ? 'Explore the city' : id === 'home' ? 'Back home' : labels[id]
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
  world,
  role,
  preview,
}: {
  world: World
  role: 'local' | 'admin' | 'partner'
  preview: boolean
}) {
  const { room, city, scenes } = world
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
    world.names[profiles.indexOf(key)] || (key === profiles[0] ? 'Player 1' : 'Player 2')
  const fixed = role === 'partner' ? profiles[1] : profiles[0]
  const sandbox = role === 'local' || preview
  const [openedGift, chooseGift] = useState(0)

  const [town, setTown] = useState(false),
    [view, setView] = useState<View | null>(null),
    [profile, setProfile] = useState(fixed),
    [init, setInit] = useState(false)
  const [alerts, enableAlerts] = useState(false),
    [alertsPossible, showAlerts] = useState(false)
  const [data, setData] = useState(initial),
    [error, setError] = useState(false),
    [holding, hold] = useState(false),
    [busy, setBusy] = useState(false),
    [written, write] = useState(''),
    [sent, delivered] = useState(false)
  const [toast, say] = useState(''),
    [pet, purr] = useState(0),
    [hints, hint] = useState(true),
    [quiet, still] = useState(false),
    [playing, play] = useState(false),
    [vol, volume] = useState(0.48),
    [songOk, allow] = useState(true),
    [fullscreen, full] = useState(false)
  const meow = useRef<HTMLAudioElement | null>(null)
  const audio = useRef<HTMLAudioElement>(null),
    releaseTimer = useRef(0),
    toastTimer = useRef(0),
    recent = useRef(0),
    liveProfile = useRef(''),
    lastSeen = useRef(0),
    fromOS = useRef(false),
    holdActive = useRef(false),
    lastRead = useRef(0),
    linkedAt = useRef(0)
  const other = profiles[Number(profile === profiles[0])],
    peer = data.users.find((p) => p.profile === other),
    self = data.users.find((p) => p.profile === profile)
  const online = !!peer && !error && data.now - peer.seen < 33000
  const peerBeat = !!peer && online && data.now - peer.pulse < 4200
  const together = !!self?.linked && data.now - self.linked < 7000 && !error
  const received = data.posts.filter((p) => p.sender === other && !p.opened)
  const tell = useCallback((message: string) => {
    say(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => say(''), 3400)
  }, [])
  useEffect(() => {
    if ('Notification' in window) {
      showAlerts(true)
      enableAlerts(Notification.permission === 'granted' && localStorage.getItem('yh-alerts') === 'yes')
    }
    const first = sessionStorage.getItem('yh-player') || localStorage.getItem('yh-last') || profiles[0]
    setProfile(sandbox && profiles.includes(first) ? first : fixed)
    hint(localStorage.getItem('yh-hint') !== 'off')
    still(localStorage.getItem('yh-quiet') === 'on')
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
            tell(
              nick(letter.sender) +
                (letter.kind === 'hug'
                  ? ' sent you a hug!'
                  : letter.kind === 'letter'
                    ? ' misses you!'
                    : ' sent you flowers!'),
            )
            if (
              alerts &&
              document.hidden &&
              'Notification' in window &&
              Notification.permission === 'granted'
            )
              try {
                new Notification('Youniverse', { body: 'You have a new note in your mailbox.' })
              } catch {}
          }
        }
        return true
      } catch {
        if (action !== 'together' && action !== 'hug' && liveProfile.current === profile) setError(true)
        return false
      }
    },
    [profile, tell, alerts],
  )
  useEffect(() => {
    if (!init || preview) return
    liveProfile.current = profile
    lastSeen.current = 0
    lastRead.current = 0
    recent.current = 0
    linkedAt.current = 0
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
    const id = setInterval(
      () => {
        if (view === 'sync' || !document.hidden || alerts) update('poll')
      },
      view === 'sync' ? 1000 : 5200,
    )
    return () => clearInterval(id)
  }, [init, view, update])
  useEffect(() => {
    if (view === 'inbox' && received[0] && received[0].id > lastRead.current) {
      lastRead.current = received[0].id
      update('read', { id: lastRead.current }).then((ok) => {
        if (!ok) lastRead.current = 0
      })
    }
  }, [view, data, update])
  useEffect(() => {
    if (together && self && linkedAt.current !== self.linked) {
      linkedAt.current = self.linked
      if (view !== 'sync') tell('Two hearts connected!')
      if (!quiet) navigator.vibrate?.([90, 80, 100])
    }
  }, [together, self, view, tell, quiet])
  function startHold() {
    if (holdActive.current) return
    holdActive.current = true
    hold(true)
    update('pulse')
    releaseTimer.current = window.setInterval(() => update('pulse'), 1400)
  }
  const stopHold = useCallback(() => {
    if (!holdActive.current) return
    holdActive.current = false
    hold(false)
    clearInterval(releaseTimer.current)
    update('release')
  }, [update])
  useEffect(() => {
    window.addEventListener('blur', stopHold)
    return () => {
      window.removeEventListener('blur', stopHold)
      clearInterval(releaseTimer.current)
    }
  }, [stopHold])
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
    allow(true)
    play(!playing)
  }
  function open(id: View) {
    stopHold()
    write('')
    delivered(false)
    say('')
    if (id === 'town' || id === 'home') {
      setTown(id === 'town')
      setView(null)
      fromOS.current = false
      return
    }
    if (id === 'cat') {
    purr((n) => n + 1)
    const sound = (meow.current ??= new Audio('/meow.mp3'))
    sound.currentTime = 0
    sound.play().catch(() => say('Could not play the meow.'))
    return
    }
    fromOS.current = view === 'os'
    setView(id)
  }
  function close() {
    stopHold()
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
  async function toggleAlerts() {
    if (alerts) {
      enableAlerts(false)
      localStorage.setItem('yh-alerts', 'no')
      return
    }
    try {
      if ((await Notification.requestPermission()) === 'granted') {
        localStorage.setItem('yh-alerts', 'yes')
        enableAlerts(true)
        return
      }
    } catch {}
    showAlerts(false)
  }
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
      <main className={`shell ${quiet ? 'quiet' : ''} ${town ? 'cityScene' : 'roomScene'}`}>
        <audio ref={audio} src={world.music} loop preload="none" />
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
                  : 'Our room by the sea, with a sleeping kitten and a view of the lighthouse'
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
          {(town ? city : room).map(([key, x, y, mx, my, w, h, hidden]) => (
            <button
              onClick={() => open(key)}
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
                } as CSSProperties
              }
            >
              <span className="beacon">
                <Spark />
              </span>
              <span className="tip">{show(key)}</span>
              {key === 'cat' && pet > 0 && (
                <span className="purr" key={pet}>
                  {['Purr… ♥', 'Meow!', 'Zzz…', '♡ ♡ ♡'][(pet - 1) % 4]}
                </span>
              )}
            </button>
          ))}
        </div>
        <Together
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
          <nav className="dock yfive" aria-label="Our activities">
            {quick.map((key) => (
              <button key={key} onClick={() => open(key)}>
                <Sprite name={key} />
                <span>{labels[key]}</span>
                {key === 'sync' && online && <i className="liveDot" title={nick(other) + ' is here'} />}
              </button>
            ))}
            <button onClick={() => explore('explore')} aria-label="Explore">
              <Compass className="sprite ycompass" />
              <span>Explore</span>
            </button>
          </nav>
        </div>
        {toast && !view && !activity && (
          <button
            role="status"
            className="toast"
            onClick={() => open(toast.startsWith('Two') ? 'sync' : 'inbox')}
          >
            {toast}
          </button>
        )}
        {view && (
          <Panel title={labels[view]} key={view} exit={close} view={view}>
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
                  {profiles.map((name) => (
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
                        {p.kind === 'hug'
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
              <div className={'stack duet ' + (together ? 'joined' : '')}>
                <div className="hearts">
                  <div className={holding ? 'pulse' : ''}>
                    <Sprite name="heart" />
                    {nick(profile)}
                  </div>
                  <div className={peerBeat ? 'pulse' : ''}>
                    <Sprite name="heart" />
                    {nick(other)}
                  </div>
                </div>
                <h3 aria-live="polite">
                  {together
                    ? 'Our hearts are connected!'
                    : peerBeat
                      ? nick(other) + ' is holding!'
                      : holding
                        ? 'Waiting for ' + nick(other) + '…'
                        : online
                          ? nick(other) + ' is here!'
                          : nick(other) + ' is away'}
                </h3>
                <p>
                  {together
                    ? 'One little moment, just the two of us.'
                    : 'Choose different profiles on the two devices, then hold both hearts at the same time.'}
                </p>
                <button
                  className="primary hold"
                  aria-pressed={holding}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId)
                    startHold()
                  }}
                  onPointerUp={stopHold}
                  onPointerCancel={stopHold}
                  onLostPointerCapture={stopHold}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault()
                      startHold()
                    }
                  }}
                  onKeyUp={stopHold}
                  onBlur={stopHold}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  <Heart fill="currentColor" size={20} />
                  {holding ? 'Holding…' : 'Hold my heart'}
                </button>
                <small>
                  {self?.linked ? 'Last connected ' + time(self.linked) + ' · ' : ''}
                  <button className="under" onClick={() => open('guest')}>
                    {sandbox ? 'Switch profile' : 'My profile'}
                  </button>
                </small>
              </div>
            )}
            {view === 'settings' && (
              <div className="stack settingsBox">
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
                {alertsPossible && (
                  <label>
                    Message alerts while the site is open
                    <input type="checkbox" checked={alerts} onChange={toggleAlerts} />
                  </label>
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
            {view === 'camera' && <Booth />}
            {view === 'map' && <MemoryMap profile={profile} preview={preview} />}
            {view === 'album' && <Album />}
            {view === 'movie' && <Cinema />}
            {view === 'os' && <Laptop open={open} />}
            {view === 'letters' && <Letters />}
            {view === 'music' && musicPanel}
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
