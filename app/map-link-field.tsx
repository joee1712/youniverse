import { useEffect, useRef, useState } from 'react'
import { Link2, X } from 'lucide-react'
import { mapPoint, shortLink, pastedLocation, type MapPoint } from './map-link'
import styles from './map-link.module.css'

type Phase = 'idle' | 'looking' | 'ok' | 'center' | 'bad' | 'offline'
const hints: Record<Phase, string> = {
  idle: 'Paste a Google Maps link or coordinates, or tap the map.',
  looking: 'Finding this place…',
  ok: 'Heart moved. Check the pin before saving.',
  center: 'This link shows the map center. Tap the map to adjust the heart.',
  bad: 'Couldn’t find a pin. Share a single place, paste latitude, longitude or tap the map.',
  offline: 'Couldn’t open the short link. Try again or paste coordinates.',
}

export function useMapLink(apply: (point: MapPoint) => void) {
  const [value, setValue] = useState('')
  const [phase, status] = useState<Phase>('idle')
  const [version, refresh] = useState(0)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  function reset() {
    request.current?.abort()
    request.current = null
    setValue('')
    status('idle')
  }
  function change(text: string) {
    reset()
    setValue(text)
    const raw = pastedLocation(text)
    if (!raw) return
    const controller = new AbortController()
    request.current = controller
    status('looking')
    const timer = setTimeout(async () => {
      if (controller.signal.aborted) return
      let result = mapPoint(raw)
      const url = shortLink(raw)
      if (!result && url) {
        const deadline = setTimeout(() => {
          if (request.current === controller) {
            controller.abort()
            status('offline')
          }
        }, 12500)
        try {
          const res = await fetch('/api/map-link', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url }),
            signal: controller.signal,
          })
          if (res.status === 401) {
            location.replace('/login')
            return
          }
          if (!res.ok && res.status !== 422 && res.status !== 400) throw Error()
          if (res.ok) {
            const data = await res.json()
            if (
              Number.isFinite(data.lat) &&
              Number.isFinite(data.lng) &&
              Math.abs(data.lat) <= 85 &&
              Math.abs(data.lng) <= 180
            )
              result = { lat: data.lat, lng: data.lng, approximate: data.approximate === true }
          }
        } catch {
          if (!controller.signal.aborted) status('offline')
          return
        } finally {
          clearTimeout(deadline)
        }
      }
      if (controller.signal.aborted) return
      if (!result) return status('bad')
      apply(result)
      refresh((n) => n + 1)
      status(result.approximate ? 'center' : 'ok')
    }, 250)
    controller.signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
  }
  const failed = phase === 'bad' || phase === 'offline'
  return {
    reset,
    version,
    blocked: failed || phase === 'looking',
    field: (
      <div className={styles.box}>
        <label>
          <span>
            <Link2 size={16} aria-hidden="true" />
            Google Maps link
          </span>
          <input
            inputMode="url"
            type="text"
            dir="ltr"
            placeholder="Paste link or coordinates"
            maxLength={8192}
            value={value}
            onChange={(e) => change(e.currentTarget.value)}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            aria-invalid={failed}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                e.currentTarget.blur()
              }
            }}
          />
        </label>
        {value && (
          <button type="button" className={styles.clear} onClick={reset} aria-label="Clear link">
            <X size={17} />
          </button>
        )}
        <small role="status" data-phase={phase}>
          {hints[phase]}{' '}
          {phase === 'offline' && (
            <button className="under" type="button" onClick={() => change(value)}>
              Retry
            </button>
          )}
        </small>
      </div>
    ),
  }
}
