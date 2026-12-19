import { useRef, useState, useEffect } from 'react'
import { Plus, Minus, LocateFixed, MapPin, Heart } from 'lucide-react'
import { Place, send } from './content'
import { useWorld } from './model'

const empty: Place = { title: '', note: '', stamp: '', lat: 31, lng: 29, photo: null }
const world = (lat: number, lng: number, z: number) => {
  const size = 256 * 2 ** z
  return {
    x: (size * (lng + 180)) / 360,
    y: (size * (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI)) / 2,
  }
}
function location(x: number, y: number, z: number) {
  const size = 256 * 2 ** z
  return {
    lng: (((((x / size) * 360) % 360) + 360) % 360) - 180,
    lat: Math.max(-85, Math.min(85, (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / size))) * 180) / Math.PI)),
  }
}
export function MemoryMap({
  profile,
  preview = false,
  manage,
}: {
  profile: string
  preview?: boolean
  manage?: (places: Place[]) => void
}) {
  const { photos: pictures, pins: fixed } = useWorld()
  const coast = fixed[0] || empty
  const picture = (n: number) => pictures.find((p) => p.file === n)?.src

  const [pins, setPins] = useState<Place[]>([]),
    [selected, select] = useState<Place>(coast),
    [center, move] = useState({ lat: coast.lat, lng: coast.lng }),
    [z, zoom] = useState(9)
  const [draft, edit] = useState<Place | null>(null),
    [err, fail] = useState(''),
    [pending, setPending] = useState(false),
    [tileError, noTiles] = useState(false),
    [ask, confirmDelete] = useState(false)
  const viewport = useRef<HTMLDivElement>(null),
    drag = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null)
  const [size, resize] = useState({ w: 0, h: 0 })
  const db = async (action: string) => {
    setPending(true)
    fail('')
    try {
      if (manage) {
        if (action === 'save' && draft) {
          const item = { ...draft, id: draft.id || -Date.now() }
          manage([item, ...fixed.filter((p) => p.id !== item.id)])
          focus(item)
        }
        if (action === 'delete') {
          const rest = fixed.filter((p) => p.id !== selected.id)
          manage(rest)
          focus(rest[0] || empty)
        }
        return
      }
      const result = (await send(
        profile,
        action,
        action === 'save' ? { memory: draft, note: draft?.note } : { id: selected.id },
      )) as { places: Place[] }
      setPins(result.places)
      if (action === 'save') select(result.places.find((x: Place) => x.id === draft?.id) || result.places[0])
      if (action === 'delete') focus(coast)
      edit(null)
      confirmDelete(false)
    } catch {
      fail('Couldn’t sync our pins. Please try again.')
    } finally {
      setPending(false)
    }
  }
  useEffect(() => {
    if (!preview && !manage) db('places')
    const ro = new ResizeObserver(() => {
      const el = viewport.current
      if (el) resize({ w: el.clientWidth, h: el.clientHeight })
    })
    ro.observe(viewport.current!)
    return () => ro.disconnect()
  }, [])
  const origin = world(center.lat, center.lng, z),
    left = origin.x - size.w / 2,
    top = origin.y - size.h / 2
  const tiles = []
  const n = 2 ** z
  for (let i = Math.floor(left / 256); size.w && i < Math.ceil((left + size.w) / 256); i++) {
    for (let j = Math.max(0, Math.floor(top / 256)); j < Math.min(n, Math.ceil((top + size.h) / 256)); j++) {
      const key = [z, (i + n) % n, j].join('/')
      tiles.push(
        <img
          key={key}
          className="tile"
          alt=""
          draggable="false"
          style={{ left: i * 256 - left, top: j * 256 - top }}
          src={'https://tile.openstreetmap.org/' + key + '.png'}
          onError={(e) => {
            noTiles(true)
            e.currentTarget.style.visibility = 'hidden'
          }}
        />,
      )
    }
  }
  const focus = (p: Place) => {
    select(p)
    move({ lat: p.lat, lng: p.lng })
    confirmDelete(false)
    edit(null)
  }
  const pin = (p: Place) => {
    const pt = world(p.lat, p.lng, z)
    return (
      <button
        key={p.id || 0}
        className={'pin ' + (draft || p.id === selected.id ? 'focuspin' : '')}
        onClick={() => {
          if (!draft) focus(p)
        }}
        style={{ left: pt.x - left, top: pt.y - top }}
        aria-label={p.title || 'New place'}
      >
        <Heart size={23} fill="currentColor" />
      </button>
    )
  }
  return (
    <div className="stack mapUI">
      <div
        className="map"
        ref={viewport}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button,a')) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, ox: origin.x, oy: origin.y, moved: false }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y
          if (Math.hypot(dx, dy) > 4) d.moved = true
          if (d.moved) move(location(d.ox - dx, d.oy - dy, z))
        }}
        onPointerCancel={() => (drag.current = null)}
        onPointerUp={(e) => {
          if (!drag.current) return
          if (!drag.current.moved && draft) {
            const b = e.currentTarget.getBoundingClientRect()
            edit({ ...draft, ...location(left + e.clientX - b.left, top + e.clientY - b.top, z) })
          }
          drag.current = null
        }}
      >
        {tiles}
        {draft ? pin(draft) : [...fixed, ...pins].map(pin)}
        <div className="mapNav">
          <button aria-label="Zoom in" disabled={z >= 18} onClick={() => zoom(z + 1)}>
            <Plus />
          </button>
          <button aria-label="Zoom out" disabled={z <= 2} onClick={() => zoom(z - 1)}>
            <Minus />
          </button>
          <button aria-label="Center pin" onClick={() => move(draft || selected)}>
            <LocateFixed />
          </button>
        </div>
        <a target="_blank" rel="noreferrer" href="https://www.openstreetmap.org/copyright">
          © OpenStreetMap contributors
        </a>
      </div>
      {tileError && (
        <small>Some map tiles couldn’t load. You can still enter coordinates or open a place in Maps.</small>
      )}
      {err && (
        <button className="tab" onClick={() => db('places')}>
          {err}
        </button>
      )}
      {!draft ? (
        <>
          <div className="row placeOptions">
            {[...fixed, ...pins].map((p) => (
              <button
                className={'tab ' + (p.id === selected.id ? 'selected' : '')}
                key={p.id}
                onClick={() => focus(p)}
              >
                {p.title}
              </button>
            ))}
            <button
              className="primary"
              disabled={preview}
              onClick={() => {
                edit({ ...empty, ...center, stamp: '', photo: null, title: '', id: undefined, note: '' })
                confirmDelete(false)
              }}
            >
              <Plus size={17} />
              Add a place
            </button>
          </div>
          {selected.id && (
            <div className="memory">
              {selected.photo && (
                <img
                  alt={selected.title}
                  src={picture(selected.photo)}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                  key={selected.photo}
                />
              )}
              <div>
                <h3>{selected.title}</h3>
                <small>{selected.id === -1 ? 'City marker · approximate' : selected.stamp}</small>
                <p dir="auto">{selected.note}</p>
                <a
                  className="under"
                  target="_blank"
                  rel="noreferrer"
                  href={`https://www.google.com/maps/search/?api=1&query=${selected.lat},${selected.lng}`}
                >
                  Open in Google Maps
                </a>
              </div>
            </div>
          )}
          {selected.id && !preview && (manage || selected.id > 0) && (
            <div className="row">
              {ask ? (
                <>
                  <span>Remove this memory?</span>
                  <button className="tab" disabled={pending} onClick={() => db('delete')}>
                    Remove
                  </button>
                  <button className="tab" onClick={() => confirmDelete(false)}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <button className="tab" onClick={() => edit(selected)}>
                    Edit memory
                  </button>
                  <button className="tab" onClick={() => confirmDelete(true)}>
                    Delete
                  </button>
                </>
              )}
            </div>
          )}
        </>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            db('save')
          }}
        >
          <b>Tap the map to place the heart</b>
          <input
            aria-label="Place name"
            placeholder="Place name"
            required
            maxLength={60}
            value={draft.title}
            onChange={(e) => edit({ ...draft, title: e.target.value })}
          />
          <div className="pair">
            {(['lat', 'lng'] as const).map((k) => (
              <label key={k}>
                {k === 'lat' ? 'Latitude' : 'Longitude'}
                <input
                  key={draft[k]}
                  required
                  step="any"
                  type="number"
                  min={k === 'lat' ? -85 : -180}
                  max={k === 'lat' ? 85 : 180}
                  defaultValue={draft[k].toFixed(6)}
                  onBlur={(e) => {
                    if (e.target.validity.valid) {
                      const point = { ...draft, [k]: Number(e.target.value) }
                      edit(point)
                      move({ lat: point.lat, lng: point.lng })
                    }
                  }}
                />
              </label>
            ))}
          </div>
          <textarea
            placeholder="What happened here?"
            aria-label="Memory"
            dir="auto"
            maxLength={300}
            value={draft.note}
            onChange={(e) => edit({ ...draft, note: e.target.value })}
          />
          <div className="pair">
            <label>
              Date
              <input
                type="date"
                value={draft.stamp}
                onChange={(e) => edit({ ...draft, stamp: e.target.value })}
              />
            </label>
            <label>
              From our album
              <select
                value={draft.photo || ''}
                onChange={(e) => edit({ ...draft, photo: Number(e.target.value) || null })}
              >
                <option value="">No photo</option>
                {pictures.map((p, i) => (
                  <option key={p.file} value={p.file}>
                    {i + 1} · {p.caption}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="row">
            <button className="primary" disabled={!draft.title.trim() || pending || preview}>
              <MapPin size={18} />
              Save memory
            </button>
            <button type="button" className="secondary" onClick={() => edit(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
