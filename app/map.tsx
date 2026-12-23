import { useRef, useState, useEffect } from 'react'
import { Plus, Minus, LocateFixed, MapPin, Heart, ImagePlus } from 'lucide-react'
import { Place, send } from './content'
import { useWorld } from './model'
import { prepareMapPhoto, saveMapPhoto } from './map-image'
import styles from './map-photo.module.css'
import { useMapLink } from './map-link-field'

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
  const picture = (place: Place) =>
    place.mapImage
      ? '/api/map-photo?scope=' +
        (place.id && place.id < 0 ? 'studio' : 'shared') +
        '&id=' +
        encodeURIComponent(place.mapImage)
      : pictures.find((p) => p.file === place.photo)?.src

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
  const fileInput = useRef<HTMLInputElement>(null)
  const [attachment, attach] = useState<Blob | null>(null)
  const [thumbnail, show] = useState('')
  const [preparing, prepare] = useState(false)
  const [notice, report] = useState('')
  const locked = pending || preparing
  const maps = useMapLink(({ lat, lng }) => {
    edit((current) => current && { ...current, lat, lng })
    move({ lat, lng })
    zoom(16)
  })
  const image = draft && (attachment ? thumbnail : picture(draft))
  useEffect(() => {
    if (!attachment) {
      show('')
      return
    }
    const url = URL.createObjectURL(attachment)
    show(url)
    return () => URL.revokeObjectURL(url)
  }, [attachment])
  function clearFile() {
    attach(null)
    report('')
  }
  async function chooseImage(file: File) {
    if (!draft || locked) return
    report('')
    prepare(true)
    try {
      const blob = await prepareMapPhoto(file)
      attach(blob)
      edit((current) => current && { ...current, photo: null, mapImage: null })
    } catch (error) {
      report(error instanceof Error ? error.message : 'Try another photo.')
    } finally {
      prepare(false)
    }
  }
  const db = async (action: string) => {
    if (action === 'save' && maps.blocked) return
    if (action !== 'places' && (locked || preview)) return
    report('')
    setPending(true)
    fail('')
    try {
      if (manage) {
        if (action === 'save' && draft) {
          const mapImage = attachment ? (await saveMapPhoto(attachment)).mapImage : draft.mapImage
          const item = { ...draft, mapImage, id: draft.id || -Date.now() }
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
      const result = (
        action === 'save' && attachment && draft
          ? await saveMapPhoto(attachment, { profile, action, memory: draft, note: draft.note })
          : await send(
              profile,
              action,
              action === 'save' ? { memory: draft, note: draft?.note } : { id: selected.id },
            )
      ) as { places: Place[] }
      setPins(result.places)
      if (action === 'save') focus(result.places.find((x) => x.id === draft?.id) || result.places[0])
      if (action === 'delete') focus(fixed[0] || result.places[0] || empty)
      if (action === 'places' && !fixed.length && result.places.length) focus(result.places[0])
    } catch (error) {
      if (action === 'save') report(error instanceof Error ? error.message : 'Could not save. Please retry.')
      else fail('Couldn’t sync our pins. Please try again.')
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
    maps.reset()
    clearFile()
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
          if (!drag.current.moved && draft && !locked) {
            maps.reset()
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
              disabled={preview || locked}
              onClick={() => {
                clearFile()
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
              {picture(selected) && (
                <img
                  alt={selected.title}
                  src={picture(selected)}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                  key={picture(selected)}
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
                  <button
                    className="tab"
                    disabled={locked}
                    onClick={() => {
                      clearFile()
                      edit(selected)
                    }}
                  >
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
            if (draft.title.trim() && !locked) void db('save')
          }}
        >
          <fieldset
            className="stack"
            style={{ width: '100%', minWidth: 0, margin: 0, padding: 0, border: 0 }}
            disabled={locked}
          >
            {maps.field}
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
                    key={maps.version + '-' + draft[k]}
                    required
                    step="any"
                    type="number"
                    min={k === 'lat' ? -85 : -180}
                    max={k === 'lat' ? 85 : 180}
                    defaultValue={draft[k].toFixed(6)}
                    onChange={() => maps.reset()}
                    onBlur={(e) => {
                      if (e.target.validity.valid) {
                        const value = Number(e.target.value)
                        if (value === Number(draft[k].toFixed(6))) return
                        maps.reset()
                        const point = { ...draft, [k]: value }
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
            <div className={'pair ' + styles.pair}>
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
                  value={attachment || draft.mapImage ? 'device' : draft.photo || ''}
                  onChange={(e) => {
                    clearFile()
                    edit({ ...draft, photo: Number(e.target.value) || null, mapImage: null })
                  }}
                >
                  <option value="">No photo</option>
                  {(attachment || draft.mapImage) && (
                    <option disabled value="device">
                      Uploaded photo
                    </option>
                  )}
                  {pictures.map((p, i) => (
                    <option key={p.file} value={p.file}>
                      {i + 1} · {p.caption}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className={styles.picker}>
              {image && <img className={styles.preview} alt="Memory preview" src={image} />}
              <input
                hidden
                ref={fileInput}
                type="file"
                accept="image/*"
                aria-label="Choose a photo from your device"
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0]
                  e.currentTarget.value = ''
                  if (file) void chooseImage(file)
                }}
              />
              <button type="button" className="secondary" onClick={() => fileInput.current?.click()}>
                <ImagePlus size={18} />
                {preparing ? 'Preparing…' : image ? 'Change photo' : 'Upload photo'}
              </button>
              {(attachment || draft.mapImage || draft.photo) && (
                <button
                  type="button"
                  className="tab"
                  onClick={() => {
                    clearFile()
                    edit({ ...draft, photo: null, mapImage: null })
                  }}
                >
                  Remove photo
                </button>
              )}
              <small>Uploads stay on this map. Your album stays the same.</small>
            </div>
            {notice && (
              <small role="alert" style={{ color: '#9c2654' }}>
                {notice}
              </small>
            )}
            <div className="row">
              <button className="primary" disabled={!draft.title.trim() || locked || preview || maps.blocked}>
                <MapPin size={18} />
                {pending ? 'Saving…' : 'Save memory'}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  maps.reset()
                  clearFile()
                  edit(null)
                }}
              >
                Cancel
              </button>
            </div>
          </fieldset>
        </form>
      )}
    </div>
  )
}
