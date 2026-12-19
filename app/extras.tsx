import { useState } from 'react'
import { View, labels } from './content'
import { useWorld } from './model'
import { Sprite } from './art'
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Play,
  Volume2,
  VolumeX,
  Mail,
  Map,
  Monitor,
  Building2,
  Images,
  Film,
  Flower2,
  Home,
  Inbox,
} from 'lucide-react'
export function Album() {
  const { photos: pictures } = useWorld()
  const [i, set] = useState(0),
    [zoom, full] = useState(false),
    [err, fail] = useState(false)
  if (!pictures.length) return <p>No photos yet.</p>
  const pic = pictures[i]
  function nav(n: number) {
    fail(false)
    set((i + n + pictures.length) % pictures.length)
  }
  return (
    <div className="stack">
      <button
        className={'photo ' + (zoom ? 'wide' : '')}
        onClick={() => full(!zoom)}
        aria-label="Toggle full photo"
      >
        {err ? (
          <span>Photo unavailable</span>
        ) : (
          <img onError={() => fail(true)} src={pic.src} alt={pic.caption} />
        )}
      </button>
      <b dir="auto">{pic.caption}</b>
      <div className="row">
        <button className="tab" onClick={() => nav(-1)} aria-label="Previous photo">
          <ChevronLeft />
        </button>
        <small>
          {i + 1} / {pictures.length}
        </small>
        <button className="tab" onClick={() => nav(1)} aria-label="Next photo">
          <ChevronRight />
        </button>
      </div>
      <div className="thumbs">
        {pictures.map((p, k) => (
          <button
            className={k === i ? 'current' : ''}
            key={p.file}
            onClick={() => nav(k - i)}
            aria-label={'Photo ' + (k + 1)}
          >
            <img src={p.src} alt="" loading="lazy" />
          </button>
        ))}
      </div>
    </div>
  )
}
export function Cinema() {
  const { films: movies } = useWorld()
  const [i, set] = useState(0),
    [err, fail] = useState(false)
  if (!movies.length) return <p>No films yet.</p>
  return (
    <div className="stack">
      <video
        className="film"
        key={i}
        controls
        playsInline
        preload="none"
        poster={movies[i].poster}
        src={movies[i].src}
        onError={() => fail(true)}
      />
      {err && (
        <a target="_blank" rel="noreferrer" className="under" href={movies[i].src}>
          Open video
        </a>
      )}
      <div className="row">
        {movies.map((m, k) => (
          <button
            key={k}
            className={'tab ' + (k === i ? 'selected' : '')}
            onClick={() => {
              fail(false)
              set(k)
            }}
          >
            <Play size={16} />
            {m.name}
          </button>
        ))}
      </div>
    </div>
  )
}
export function Letters() {
  const { letters } = useWorld()
  const [i, set] = useState(-1)
  if (!letters.length) return <p>No letters yet.</p>
  return i >= 0 ? (
    <div className="stack">
      <Sprite name="miss" />
      <h3>Open when {letters[i][0]}</h3>
      <p className="letter" dir="auto">
        {letters[i][1]}
      </p>
      <button className="secondary" onClick={() => set(-1)}>
        All letters
      </button>
    </div>
  ) : (
    <div className="letterGrid">
      {letters.map(([name], k) => (
        <button key={k} onClick={() => set(k)}>
          <Sprite name="miss" />
          {name}
        </button>
      ))}
    </div>
  )
}
const apps: [View, typeof Home, string][] = [
  ['album', Images, '#f7c2e3'],
  ['movie', Film, '#e8d6fc'],
  ['letters', Mail, '#ffe5a7'],
  ['inbox', Inbox, '#aeede9'],
  ['camera', Monitor, '#efc8ff'],
  ['map', Map, '#ceefb4'],
  ['vase', Flower2, '#ffc1be'],
  ['town', Building2, '#fad7b4'],
  ['home', Home, '#ffe597'],
]
export function Laptop({ open }: { open: (v: View) => void }) {
  const world = useWorld()
  return (
    <div
      className="desktop"
      style={{
        backgroundImage:
          'linear-gradient(#24144480,#21113892),url(' + JSON.stringify(world.scenes.room) + ')',
      }}
    >
      {apps.map(([key, Icon, color]) => (
        <button onClick={() => open(key)} key={key}>
          <span style={{ background: color }}>
            <Icon size={27} />
          </span>
          {labels[key]}
        </button>
      ))}
    </div>
  )
}
export function MusicButton({ music, toggle }: { music: boolean; toggle: () => void }) {
  return (
    <button className="secondary" onClick={toggle}>
      {music ? <Volume2 size={20} /> : <VolumeX size={20} />}
      {music ? 'Pause' : 'Play'} {useWorld().track}
    </button>
  )
}
export function Wish() {
  const [w, set] = useState(''),
    [saved, save] = useState(() => localStorage.getItem('yh-wish') || '')
  return (
    <div className="stack">
      <Heart fill="#ff769e" size={48} />
      {saved ? (
        <>
          <p className="letter" dir="auto">
            {saved}
          </p>
          <button
            className="secondary"
            onClick={() => {
              set(saved)
              save('')
            }}
          >
            Edit my wish
          </button>
        </>
      ) : (
        <>
          <textarea
            aria-label="My wish"
            dir="auto"
            placeholder="One thing I hope we do together…"
            value={w}
            maxLength={260}
            onChange={(e) => set(e.target.value)}
          />
          <button
            disabled={!w.trim()}
            className="primary"
            onClick={() => {
              localStorage.setItem('yh-wish', w)
              save(w)
            }}
          >
            Save my wish
          </button>
        </>
      )}
      <small>This wish is kept on this device.</small>
    </div>
  )
}
