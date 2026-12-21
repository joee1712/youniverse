import { memo, useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { useWorld } from '../model'
import { Sprite } from '../art'
import './counter.css'

// Year-month-day and 24-hour time in Cairo.
const start = '2025-12-22T00:00:00'
const units = ['Year', 'Month', 'Day', 'Hour', 'Minute', 'Second']
const cairo = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Cairo', year: 'numeric', month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23',
})
const caption = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric',
})

// Compare the two Cairo calendar readings without applying the viewer's timezone.
function civilTime(now: number) {
  const parts = Object.fromEntries(cairo.formatToParts(now).map(p => [p.type, Number(p.value)]))
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
}

function elapsed(startTime: number, current: number) {
  const from = new Date(Math.min(startTime, current))
  const to = new Date(Math.max(startTime, current))
  const year = from.getUTCFullYear(), month = from.getUTCMonth()
  // Count complete calendar months. Clamp the 29th–31st to the last day of shorter months.
  function milestone(n: number) {
    const lastDay = new Date(Date.UTC(year, month + n + 1, 0)).getUTCDate()
    return Date.UTC(year, month + n, Math.min(from.getUTCDate(), lastDay),
      from.getUTCHours(), from.getUTCMinutes(), from.getUTCSeconds())
  }
  let whole = (to.getUTCFullYear() - year) * 12 + to.getUTCMonth() - month
  if (milestone(whole) > to.getTime()) whole--
  const seconds = Math.floor((to.getTime() - milestone(whole)) / 1000)
  return {
    values: [Math.floor(whole / 12), whole % 12, Math.floor(seconds / 86400),
      Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60],
    days: Math.floor((to.getTime() - from.getTime()) / 86400000),
    future: current < startTime,
  }
}

function useTime(seconds: boolean) {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const refresh = () => {
      clearTimeout(timer)
      if (document.hidden) return
      const stamp = Date.now()
      setNow(civilTime(stamp))
      const interval = seconds ? 1000 : 60000
      timer = setTimeout(refresh, interval - stamp % interval + 10)
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('pageshow', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('pageshow', refresh)
    }
  }, [seconds])
  const anniversaryDate = useWorld().anniversary
  const first = Date.parse(anniversaryDate ? anniversaryDate + 'T00:00:00Z' : start + 'Z')
  const diff = now === null ? null : elapsed(first, now)
  const anniversary = diff && !diff.future && diff.values[0] > 0 && !diff.values[1] && !diff.values[2]
  const total = !diff ? 'Our time together' : anniversary ? 'Happy anniversary!' :
    diff.days.toLocaleString('en-US') + (diff.days === 1 ? ' day' : ' days') + (diff.future ? ' to go' : ' together')
  return { diff, first, total }
}

function Kitten({ light }: { light?: boolean }) {
  const ink = '#48263e', fur = light ? '#fff9e4' : '#9885a0'
  const shade = light ? '#f4c7ac' : '#71617f'
  return (
    <g fill={fur} stroke={ink} strokeWidth="1.1" strokeLinejoin="round">
      <g className="ot-tail">
        <path d="M8 23H3v-2H1v-4h-3v1h-1v5h2v2h3v1h6Z" fill={shade}/>
        <path d="M-2.4 19v3h2v-3Z" fill={fur} stroke="none"/>
      </g>
      <path d="M8 13H19v4h2v8h-2v1H6v-1H4v-6h2v-3h2Z"/>
      <path fill={shade} stroke="none" d="M5 20h2v3h12v2H6v-1H5Z"/>
      <path d="M9 25v-2h1v-1h2v3m3 0v-3h2v1h1v2" />
      <g className="ot-head">
        <path d="M2 11V9h1V2h1V1h2v1h2v1h2v1h6V3h2V2h2V1h2v8h1v6h-1v2h-2v1h-3v1H7v-1H4v-1H2v-2H1v-4Z"/>
        <g stroke="none">
          <path fill={shade} d="M2 12h1v3h2v1h3v1h11v-1h2v-1h1v1h-1v1h-4v1H7v-1H4v-1H3v-2H2Z"/>
          <path fill="#f68e98" d="M4 3h2v1h2v1H6v1H4Zm17 0h-1v1h-2v1h1v1h2Z"/>
          <path fill="#ff939e" d="M5 13h4v2H5zm13 0h4v2h-4Z"/>
          <g fill={ink} className="ot-eyes">
            <path d="M8 10h2v3H8zm10 0h2v3h-2Z"/>
            <path fill="white" d="M8 10h1v1H8zm10 0h1v1h-1Z"/>
          </g>
          <path fill={ink} d="M11 13h1v1h1v-1h1v1h1v-1h1v1h-1v1h-1v-1h-1v1h-1v-1h-1Z"/>
          {!light && <path fill={shade} d="M10 4h2v2h-2zm4 0h2v3h-2Z"/>}
        </g>
        {light && <path fill="#ff6f93" strokeWidth=".8" d="M3 4V1h3v1h1v1h1V2h2V1h2v4h-1v1H9V5H6v1H4V5H3Z"/>}
      </g>
    </g>
  )
}

const Cats = memo(function Cats() {
  return (
    <span className="ot-cats" aria-hidden="true">
      <svg viewBox="0 0 76 42" shapeRendering="crispEdges">
        <path fill="#ad506e47" d="M12 38h52v2H12zm6 2h40v1H18z"/>
        <g transform="translate(15 12)"><Kitten /></g>
        <g transform="translate(61 12) scale(-1 1)"><Kitten light /></g>
      </svg>
      <Sprite name="heart" />
    </span>
  )
})

export function ClockLink({ open }: { open: () => void }) {
  const { total } = useTime(false)
  return (
    <button className="ot-link" onClick={open}>
      <Cats />
      <span>Our Time<small>{total}</small></span>
      <ChevronRight size={20} aria-hidden />
    </button>
  )
}

export function OurTime() {
  const { names } = useWorld()
  const { diff, first, total } = useTime(true)
  return (
    <section className="ot-clock">
      <div className="ot-scene">
        <div className="ot-constellation" aria-hidden="true">
          <span>✦</span><span>♥</span><span>✧</span><span>✦</span><span>♥</span><span>✧</span>
        </div>
        <Cats />
        {names[0] && names[1] &&
          <h3><bdi>{names[0]}</bdi> <i>♥</i> <bdi>{names[1]}</bdi></h3>}
        <time dateTime={new Date(first).toISOString().slice(0,10)}>{diff?.future ? 'Starting ' : 'Since '}{caption.format(first)}</time>
      </div>
      <div className="ot-grid" role="timer" aria-label="Our time together">
        {units.map((unit, i) => {
          const value = diff?.values[i]
          return <div key={unit} className="ot-tile">
            <strong>{value === undefined ? '–' : String(value).padStart(2,'0')}</strong>
            <span>{unit}{value === 1 ? '' : 's'}</span>
          </div>
        })}
      </div>
      <div className="ot-total"><Sprite name="heart" />{total}<Sprite name="heart" /></div>
    </section>
  )
}
