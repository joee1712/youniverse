import { useState, useEffect } from 'react'
import { MapPin, ImagePlus, RotateCw, ZoomIn, ZoomOut } from 'lucide-react'
import { send, type Place } from '../content'
import { useWorld } from '../model'
import { memoryPhoto } from './photograph'
import { Paper } from './paper'
import styles from './books.module.css'

export function Album({ profile, preview, map }: { profile: string; preview: boolean; map: () => void }) {
  const { pins, photos } = useWorld()
  const [shared, set] = useState<Place[] | null>(null)
  const [error, fail] = useState(false)
  const [retry, refresh] = useState(0)
  const [index, choose] = useState(0)
  const [zoom, enlarge] = useState(false)
  const [broken, missing] = useState(false)
  useEffect(() => {
    let live = true
    if (preview) {
      set([])
      return
    }
    fail(false)
    send(profile, 'places')
      .then((data) => {
        if (live) set(data.places)
      })
      .catch(() => {
        if (live) fail(true)
      })
    return () => {
      live = false
    }
  }, [preview, profile, retry])
  const pages = [...(shared || []), ...pins]
    .filter((p) => !!memoryPhoto(p, photos))
    .sort((a, b) => (b.stamp || '').localeCompare(a.stamp || ''))
  const position = Math.min(index, pages.length - 1)
  const item = pages[position]
  function turn(n: number) {
    choose(n - 1)
    enlarge(false)
    missing(false)
  }
  if (!shared && !error) return <p role="status">Opening our album…</p>
  return (
    <>
      {error && (
        <div className={styles.issue} role="alert">
          Couldn’t load shared memories.{' '}
          <button onClick={() => refresh((n) => n + 1)}>
            <RotateCw size={14} /> Retry
          </button>
        </div>
      )}
      {!item ? (
        !error && (
          <div className="stack">
            <ImagePlus size={34} />
            <p>Save a photo in Our Map to make the first page.</p>
            <button className="primary" onClick={map}>
              <MapPin size={17} />
              Our Map
            </button>
          </div>
        )
      ) : (
        <Paper swipe={!zoom} page={position + 1} count={pages.length} turn={turn}>
          <div className={styles.date}>
            <MapPin size={14} />
            {item.stamp ? (
              <time dateTime={item.stamp}>
                {/^\d{4}-\d\d-\d\d$/.test(item.stamp) && Number.isFinite(Date.parse(item.stamp))
                  ? new Date(item.stamp + 'T12:00:00Z').toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      timeZone: 'UTC',
                    })
                  : item.stamp}
              </time>
            ) : (
              'Undated'
            )}
          </div>
          <h3 className={styles.title} dir="auto">
            {item.title}
          </h3>
          {item.note && (
            <p className={styles.caption} dir="auto">
              {item.note}
            </p>
          )}
          {broken ? (
            <button className="secondary" onClick={() => missing(false)}>
              Reload photo
            </button>
          ) : (
            <button
              className={styles.print}
              aria-label={zoom ? 'Fit photo' : 'Enlarge photo'}
              aria-pressed={zoom}
              onClick={() => enlarge(!zoom)}
            >
              <span className={styles.crop}>
                <img src={memoryPhoto(item, photos)} alt={item.title} onError={() => missing(true)} />
              </span>
              <span className={styles.glass}>{zoom ? <ZoomOut size={17} /> : <ZoomIn size={17} />}</span>
            </button>
          )}
        </Paper>
      )}
    </>
  )
}
