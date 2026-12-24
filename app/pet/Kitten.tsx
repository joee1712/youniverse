'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { advance, floor, nextVoice, start, wake } from './routine'
import { Accessory } from '../daily/pet'
import css from '../daily/daily.module.css'
import './paws.css'

export function Kitten({ bed, roam, sound, paused, fail, open, name, accessory }: {
  name: string
  accessory: number
  open: () => void
  bed: number[]
  roam: boolean
  sound: boolean
  paused: boolean
  fail: () => void
}) {
  const [cat, setCat] = useState(start)
  const [taps, pet] = useState(0)
  const [greeting,greet] = useState(false)
  useEffect(()=>{
    let seen = false
    try {seen = !!sessionStorage.getItem('yh-cat-greeted');sessionStorage.setItem('yh-cat-greeted','1')}catch{}
    if (!seen) {
      setCat(s=>wake(s))
      greet(true)
    }
    const timer=window.setTimeout(()=>greet(false),4200)
    return ()=>clearTimeout(timer)
  },[])
  const [hidden, hide] = useState(false)
  const [reduced, reduce] = useState(false)
  const voice = useRef<HTMLAudioElement | null>(null)
  const last = useRef(-1)
  useEffect(() => {
    const pref = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      reduce(pref.matches)
      hide(document.hidden)
      if (document.hidden) voice.current?.pause()
    }
    update()
    document.addEventListener('visibilitychange', update)
    pref.addEventListener('change', update)
    return () => {
      document.removeEventListener('visibilitychange', update)
      pref.removeEventListener('change', update)
      voice.current?.pause()
    }
  }, [])
  const move = roam && !reduced
  useEffect(() => {
    if (!move) setCat(start)
  }, [move])
  useEffect(() => {
    const moving = cat.pose === 'walk' || cat.pose === 'jump'
    if (hidden || (paused && !moving)) return
    const timeout = window.setTimeout(() => {
      const next = advance(cat, matchMedia('(max-aspect-ratio: 4/5)').matches, move)
      setCat(next)
    }, cat.delay)
    return () => clearTimeout(timeout)
  }, [cat, hidden, paused, move])
  function tap() {
    greet(false)
    if (cat.pose !== 'nap') open()
    setCat(wake(cat))
    pet(n => n + 1)
    if (!sound) return
    last.current = nextVoice(last.current)
    voice.current?.pause()
    const clip = new Audio('/youniverse/mew-' + last.current + '.mp3')
    voice.current = clip
    clip.volume = 0.65
    clip.play().catch(() => { if (voice.current === clip && !clip.paused) fail() })
  }
  const [x, y, mx, my] = cat.at === 'bed'
    ? [bed[0], bed[1] + 3.3, bed[2], bed[3] + 2.3]
    : floor[cat.at]
  const style = {
    '--px': x + '%', '--py': y + '%', '--pmx': mx + '%', '--pmy': my + '%',
    '--travel': cat.pose === 'walk' || cat.pose === 'jump' ? cat.delay + 'ms' : '0ms',
  } as CSSProperties
  return (
    <div className="yland paws-path">
      <button type="button" className={'paws-cat ' + cat.pose} style={style}
        data-place={cat.at} aria-label={cat.pose === 'nap' ? 'Wake the cat' : 'Our Pet'} onClick={tap}>
        <span className="paws-shadow" />
        <span className="paws-body" style={{ scale: cat.right ? '-1 1' : '1 1' }}><i /><Accessory choice={accessory} pose={cat.pose} /></span>
        {greeting && <span className={css.hello}>Meow! ♥</span>}
        {name && <span className={css.petlabel} dir="auto">{name}</span>}
        {taps > 0 && <b key={taps} aria-hidden="true">♥</b>}
      </button>
    </div>
  )
}
