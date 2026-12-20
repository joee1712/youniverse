import { useState, useEffect, useRef } from 'react'
import { useWorld } from '../model'
import { CloudRain, Volume2, LampDesk, Sun, Moon, Sunset } from 'lucide-react'

const modes = ['Auto', 'Morning', 'Sunset', 'Night']
const key = 'yh-light-v1'
function phase() {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', hourCycle: 'h23' }).format(
      new Date(),
    ),
  )
  return hour >= 6 && hour < 16 ? 1 : hour >= 16 && hour < 19 ? 2 : 3
}
export function useMood(town: boolean) {
  const { scenes } = useWorld()
  const [sky, setSky] = useState(0),
    [auto, tick] = useState(2),
    [rain, wet] = useState(false),
    [lamp, light] = useState(true),
    [audible, sound] = useState(false),
    [ready, loaded] = useState(false),
    [warn, warning] = useState(false)
  const ctx = useRef<AudioContext | null>(null)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '{}')
      if (modes[saved.sky]) setSky(saved.sky)
      wet(!!saved.rain)
      light(saved.lamp !== false)
    } catch {}
    loaded(true)
    tick(phase())
    const poll = setInterval(() => tick(phase()), 60000)
    return () => {
      clearInterval(poll)
      ctx.current?.close()
      ctx.current = null
    }
  }, [])
  useEffect(() => {
    if (ready)
      try {
        localStorage.setItem(key, JSON.stringify({ sky, rain, lamp }))
      } catch {}
  }, [ready, sky, rain, lamp])
  function toggleSound() {
    warning(false)
    if (audible) {
      sound(false)
      return
    }
    try {
      const c = (ctx.current ??= new AudioContext())
      if (!c) return
      c.resume().catch(() => {
        sound(false)
        warning(true)
      })
      wet(true)
      sound(true)
    } catch {
      warning(true)
    }
  }
  useEffect(() => {
    const c = ctx.current
    if (!c || !audible || !rain || town) return
    const b = c.createBuffer(2, 4 * c.sampleRate, c.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const buf = b.getChannelData(channel)
      for (let i = 0; i < buf.length; i++)
        buf[i] =
          (Math.random() * 2 - 1) *
          (0.8 +
            0.13 * Math.sin((2 * Math.PI * i) / buf.length) +
            0.07 * Math.sin((18 * Math.PI * i) / buf.length))
    }
    const src = c.createBufferSource(),
      low = c.createBiquadFilter(),
      gain = c.createGain()
    src.buffer = b
    src.loop = true
    low.type = 'lowpass'
    low.frequency.value = 1500
    gain.gain.value = 0.09
    src.connect(low).connect(gain).connect(c.destination)
    src.start()
    const visibility = () => gain.gain.setTargetAtTime(document.hidden ? 0 : 0.09, c.currentTime, 0.12)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      src.stop()
      gain.disconnect()
    }
  }, [audible, rain, town])
  const actual = sky || auto
  const Icon = [Sun, Sun, Sunset, Moon][actual]
  const scene = (
    <div
      aria-hidden
      className={'yweather yphase' + actual + (lamp ? ' lit' : ' dim') + (rain ? ' rainy' : '')}
    >
      <div className="ywindow">
        {actual === 1 && (
          <span
            className={
              'ydaySun' +
              (scenes.room === '/room.webp' ? ' ydWide' : '') +
              (scenes.mobile === '/mobile.webp' ? ' ydTall' : '')
            }
          />
        )}
        {rain
          ? Array.from({ length: 52 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 43) % 109) + '%',
                  animationDuration: 520 + ((i * 31) % 550) + 'ms',
                  animationDelay: -i * 131 + 'ms',
                }}
              />
            ))
          : null}
      </div>
      <div className="ylights" />
    </div>
  )
  const panel = (
    <div className="ystack">
      <div className={'yforecast sky' + actual}>
        <Icon size={40} />
        <strong>{modes[actual]}</strong>
        <span>{sky ? 'Manual light' : 'Cairo time'}</span>
      </div>
      <div className="row">
        {modes.map((m, i) => (
          <button
            key={m}
            className={'tab ' + (sky === i ? 'selected' : '')}
            aria-pressed={sky === i}
            onClick={() => setSky(i)}
          >
            {m}
          </button>
        ))}
      </div>
      <div className="ychoices">
        {[<LampDesk key="l" />, <CloudRain key="r" />, <Volume2 key="s" />].map((ico, i) => (
          <button
            key={i}
            aria-pressed={[lamp, rain, audible][i]}
            onClick={() => {
              if (i === 0) light(!lamp)
              else if (i === 1) {
                if (rain) sound(false)
                wet(!rain)
              } else toggleSound()
            }}
          >
            {ico}
            {['Lamps', 'Rain', 'Rain sound'][i]}
          </button>
        ))}
      </div>
      {warn && <p role="alert">Sound isn’t available on this device.</p>}
      <small>Light and rain are saved on this device. Turn sound on whenever you visit.</small>
    </div>
  )
  return { scene, panel }
}
