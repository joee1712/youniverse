'use client'
import { useEffect, useState, useRef, type ReactNode } from 'react'
import {
  House,
  Building2,
  Images,
  Film,
  Mail,
  MapPin,
  Gift,
  Music,
  Users,
  Monitor,
  Smartphone,
  Eye,
  CloudUpload,
  Save,
  Trash2,
  Plus,
  Upload,
  Check,
  LogOut,
  RotateCcw,
  Grip,
  BookOpen,
  ExternalLink,
  Download,
  ChevronUp,
  ChevronDown,
} from 'lucide-react'
import { Logo, Sprite } from '../art'
import { type World, type Edition } from '../world'
import { room, city, withScenes, restoreArtwork, label as placeLabel } from '../scene-map'
import { labels, profiles } from '../content'
import { RadioEditor, MoviePreview } from '../radio/editor'
import { musicSource } from '../radio/shared'
import { MemoryMap } from '../map'
import { Model } from '../model'
import './studio.css'

const sections = [
  ['room', 'الأوضة', House],
  ['city', 'المدينة', Building2],
  ['photos', 'ألبوم الصور', Images],
  ['films', 'السينما', Film],
  ['letters', 'الجوابات', Mail],
  ['pins', 'خريطة الذكريات', MapPin],
  ['gifts', 'المفاجآت', Gift],
  ['music', 'الموسيقى', Music],
  ['names', 'الحسابات والتنبيهات', Users],
] as const
type Section = (typeof sections)[number][0]
const types = {
  image: 'image/jpeg,image/png,image/webp,image/gif',
  audio: 'audio/mpeg,audio/mp4,audio/ogg,audio/wav',
  video: 'video/mp4,video/webm,video/quicktime',
}
function Field({
  label,
  value,
  on,
  multi = false,
  max = 140,
  type = 'text',
}: {
  label: string
  value: string
  on: (v: string) => void
  multi?: boolean
  max?: number
  type?: string
}) {
  return (
    <label className="edField">
      {label}
      {multi ? (
        <textarea dir="auto" value={value} rows={5} maxLength={max} onChange={(e) => on(e.target.value)} />
      ) : (
        <input type={type} dir="auto" value={value} maxLength={max} onChange={(e) => on(e.target.value)} />
      )}
    </label>
  )
}
function UploadBox({
  title,
  kind = 'image',
  on,
  local,
  busy,
}: {
  title: string
  kind?: keyof typeof types
  on: (v: string) => void
  local: boolean
  busy: (v: boolean) => void
}) {
  const [note, report] = useState(''),
    [working, wait] = useState(false)
  async function load(file: File) {
    if (!types[kind].split(',').includes(file.type)) return report('اختار صيغة مدعومة.')
    if (file.size > 40 * 1024 * 1024 || !file.size) return report('اختار ملف حجمه لحد 40 MB.')
    report('')
    busy(true)
    wait(true)
    try {
      const response = await fetch('/api/media', {
        method: 'POST',
        headers: { 'x-yh-type': file.type },
        body: local ? file : null,
      })
      const r = await response.json()
      if (!response.ok) throw Error()
      if (r.upload) {
        const body = new FormData()
        body.append('cacheControl', '1800')
        body.append('', file)
        const upload = await fetch(r.upload, { method: 'PUT', body, headers: { 'x-upsert': 'false' } })
        if (!upload.ok) throw Error()
      }
      on(r.src)
    } catch {
      report('الرفع ما اكتملش. راجع الاتصال وإعدادات التخزين.')
    } finally {
      busy(false)
      wait(false)
    }
  }
  return (
    <div>
      <label className="edUpload">
        <Upload size={16} />
        {working ? 'جاري الرفع…' : title}
        <input
          type="file"
          accept={types[kind]}
          aria-label={title}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) load(f)
            e.target.value = ''
          }}
        />
      </label>
      {note && <p role="alert">{note}</p>}
    </div>
  )
}
function ListEdit({
  titles,
  current,
  on,
  add,
  children,
  remove,
  move,
  images,
}: {
  titles: string[]
  current: number
  on: (i: number) => void
  add: () => void
  remove: () => void
  move: (i: number) => void
  children: ReactNode
  images?: string[]
}) {
  const [search, find] = useState('')
  return (
    <div className="editorCols">
      <div className="edCard itemList">
        <div className="edLine">
          <h3>المحتوى ({titles.length})</h3>
          <button
            className="edDark"
            onClick={() => {
              find('')
              add()
            }}
          >
            <Plus />
            إضافة
          </button>
        </div>
        <input
          type="search"
          placeholder="ابحث في القائمة"
          aria-label="ابحث في القائمة"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <div className="scrollList">
          {titles.map(
            (title, i) =>
              title.toLowerCase().includes(search.toLowerCase()) && (
                <button key={i} className={i === current ? 'active' : ''} onClick={() => on(i)}>
                  {images?.[i] ? <img alt="" loading="lazy" src={images[i]} /> : <BookOpen />}
                  <span dir="auto">{title || 'عنصر جديد'}</span>
                </button>
              ),
          )}
        </div>
      </div>
      <div className="edCard edStack">
        {titles.length > 0 ? (
          <>
            <div className="edLine">
              <strong>تعديل العنصر {current + 1}</strong>
              <div className="edActions">
                <button title="لأعلى" aria-label="لأعلى" disabled={!current} onClick={() => move(-1)}>
                  <ChevronUp />
                </button>
                <button
                  title="لأسفل"
                  aria-label="لأسفل"
                  disabled={current === titles.length - 1}
                  onClick={() => move(1)}
                >
                  <ChevronDown />
                </button>
                <button
                  className="remove"
                  onClick={() => {
                    if (confirm('تشيل العنصر من المسودة؟ الملف المرفوع هيفضل في التخزين.')) remove()
                  }}
                >
                  <Trash2 />
                  إزالة
                </button>
              </div>
            </div>
            {children}
          </>
        ) : (
          <p>اضغط إضافة علشان تبدأ.</p>
        )}
      </div>
    </div>
  )
}
const localDate = (iso: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const shortTime = (n: number) =>
  new Date(n).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })
export default function Studio({ initial, local }: { initial: Edition; local: boolean }) {
  const [ed, setEdition] = useState(() => ({ ...initial, world: withScenes(initial.world) })),
    [w, setWorld] = useState(ed.world)
  const [tab, choose] = useState<Section>('room'),
    [mobile, phone] = useState(false),
    [current, pick] = useState(0),
    [busy, setBusy] = useState(false),
    [note, report] = useState(''),
    [saving, saveMode] = useState(''),
    [mounted, ready] = useState(false)
  const dirty = w !== ed.world,
    sel = sections.find((s) => s[0] === tab)!
  const isRoom = tab === 'room',
    type = isRoom ? 'room' : 'city',
    scene = mobile ? (isRoom ? 'mobile' : 'town') : type,
    spots = w[type],
    at = spots[current] || spots[0]
  const x = mobile ? 3 : 1,
    y = mobile ? 4 : 2
  const board = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ready(true)
  }, [])
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty || busy) e.preventDefault()
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty, busy])
  function edit(change: (o: World) => void) {
    setWorld((last) => {
      const next = structuredClone(last)
      change(next)
      return next
    })
    report('')
  }
  function upload(title: string, on: (src: string) => void, kind: keyof typeof types = 'image') {
    return <UploadBox {...{ title, on, kind, local, busy: setBusy }} />
  }
  function save(action: 'save' | 'publish' | 'discard') {
    if (
      action === 'publish' &&
      !confirm(local ? 'تظهر النسخة دي في المعاينة المحلية؟' : 'تنشر كل التعديلات على الموقع دلوقتي؟')
    )
      return
    if (action === 'discard' && !confirm('ترجع للمحتوى المنشور وتلغي كل تغييرات المسودة؟')) return
    setBusy(true)
    saveMode(action)
    report('')
    fetch('/api/studio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, world: w, version: ed.version }),
    })
      .then(async (r) => {
        const data = await r.json()
        if (!r.ok)
          throw Error(r.status === 401 ? 'سجّل الدخول تاني في صفحة جديدة.' : data.error || 'تعذّر الحفظ.')
        const world = withScenes(data.world)
        setWorld(world)
        setEdition({ ...data, world })
        if (action === 'discard') pick(0)
        report(
          action === 'discard'
            ? 'رجعنا للمحتوى المنشور'
            : action === 'publish'
              ? local
                ? 'اتنشرت على جهازك فقط'
                : 'تم النشر. افتح الأوضة لمشاهدة التعديلات.'
              : 'المسودة محفوظة. تقدر تعاينها دلوقتي.',
        )
      })
      .catch((e) => report(e.message))
      .finally(() => {
        setBusy(false)
        saveMode('')
      })
  }
  function go(k: Section) {
    if (busy) return
    choose(k)
    pick(0)
    report('')
    window.scrollTo(0, 0)
  }
  function drag(e: React.PointerEvent, n: number) {
    const box = board.current!.getBoundingClientRect()
    const px = Math.round(1000 * Math.min(0.99, Math.max(0.01, (e.clientX - box.left) / box.width))) / 10
    const py = Math.round(1000 * Math.min(0.99, Math.max(0.01, (e.clientY - box.top) / box.height))) / 10
    edit((d) => {
      d[type][n][x] = px
      d[type][n][y] = py
    })
  }
  function collection(
    key: 'photos' | 'films' | 'letters' | 'gifts',
    titles: string[],
    children: ReactNode,
    images?: string[],
  ) {
    const add = () => {
      const now = Date.now()
      edit((d) => {
        if (key === 'photos') d.photos.unshift({ file: now, caption: '', src: '' })
        if (key === 'films') d.films.unshift({ name: 'فيديو جديد', src: '', poster: '' })
        if (key === 'letters') d.letters.unshift(['you miss me', ''])
        if (key === 'gifts') d.gifts.unshift({ title: 'هدية ليكي', note: '', image: '', when: '' })
      })
      pick(0)
    }
    const remove = () => {
      edit((d) => {
        if (key === 'photos') for (const p of d.pins) if (p.photo === d.photos[current].file) p.photo = null
        d[key].splice(current, 1)
      })
      pick(Math.max(0, current - 1))
    }
    const move = (delta: number) => {
      edit((d) => {
        const items = d[key] as unknown[]
        items.splice(current + delta, 0, ...items.splice(current, 1))
      })
      pick(current + delta)
    }
    return (
      <ListEdit key={key} {...{ current, on: pick, titles, add, remove, move, images }}>
        {children}
      </ListEdit>
    )
  }
  const photo = w.photos[current],
    film = w.films[current],
    letter = w.letters[current],
    gift = w.gifts[current]
  return (
    <Model.Provider value={w}>
      <div className="studio" dir="rtl" lang="ar">
        <aside className="sideY">
          <div className="brand" dir="ltr">
            <div>
              <Sprite name="heart" />
              <Logo />
            </div>
          </div>
          <div className="identity">
            <Sprite name={profiles[0]} />
            <div>
              <strong>{w.names[0] || profiles[0]}</strong>
              <span>مدير الموقع</span>
            </div>
          </div>
          <nav>
            {sections.map(([key, name, I]) => (
              <button className={key === tab ? 'active' : ''} key={key} onClick={() => go(key)}>
                <I />
                {name}
              </button>
            ))}
          </nav>
          <div className="footY">
            <a href="/" target="_blank" rel="noreferrer">
              <ExternalLink />
              افتح الموقع
            </a>
            {!local && (
              <form action="/api/signout" method="post">
                <button>
                  <LogOut />
                  خروج
                </button>
              </form>
            )}
          </div>
        </aside>
        <main className="studioBody">
          <div className="edBar">
            <div>
              <b>
                {dirty
                  ? 'تغييرات لسه متحفظتش'
                  : ed.hasDraft
                    ? 'مسودة محفوظة'
                    : ed.released
                      ? 'النسخة منشورة'
                      : 'النسخة الأصلية'}
              </b>
              <small>
                {local ? 'حفظ محلي على الجهاز' : 'Supabase · حفظ سحابي'}
                {mounted && ed.saved ? ' · ' + shortTime(ed.saved) : ''}
              </small>
            </div>
            <div className="edActions">
              <button
                className="edOutline"
                disabled={busy || dirty}
                title={dirty ? 'احفظ المسودة الأول' : 'معاينة المسودة'}
                onClick={() => window.open('/?preview=1', '_blank', 'noopener')}
              >
                <Eye />
                معاينة
              </button>
              <button className="edDark" disabled={busy || !dirty} onClick={() => save('save')}>
                <Save />
                {saving === 'save' ? 'بيتحفظ…' : 'حفظ المسودة'}
              </button>
              <button
                className="edPink"
                disabled={busy || (!dirty && !ed.hasDraft)}
                onClick={() => save('publish')}
              >
                <CloudUpload />
                {local ? 'نشر محلي' : 'نشر'}
              </button>
            </div>
          </div>
          {note && (
            <div role="status" className="edNote">
              <Check />
              {note}
            </div>
          )}
          <div className="edContent">
            <div className="edLine edHeading">
              <div>
                <small>لوحة التحكم</small>
                <h1>{sel[1]}</h1>
              </div>
              <div className="edActions">
                {(dirty || ed.hasDraft) && (
                  <button disabled={busy} onClick={() => save('discard')}>
                    <RotateCcw />
                    إلغاء المسودة
                  </button>
                )}
                <a className="edOutline" href="/" target="_blank" rel="noreferrer">
                  <ExternalLink />
                  الموقع
                </a>
              </div>
            </div>
            <fieldset disabled={busy}>
              {(tab === 'room' || tab === 'city') && (
                <>
                  <section className="edCard">
                    <div className="edLine">
                      <div className="edActions choiceY">
                        <button onClick={() => phone(false)} className={!mobile ? 'chosen' : ''}>
                          <Monitor />
                          كمبيوتر
                        </button>
                        <button onClick={() => phone(true)} className={mobile ? 'chosen' : ''}>
                          <Smartphone />
                          موبايل
                        </button>
                      </div>
                      <button className="edOutline" onClick={() => {
                        if (confirm('ترجع رسمة Youniverse الجديدة ونقطها للمقاس ده بس؟ باقي المحتوى هيفضل زي ما هو.'))
                          edit(d => restoreArtwork(d, type, mobile))
                      }}><RotateCcw />استعادة الرسمة ونقطها</button>
                      {upload('تغيير الخلفية', (src) =>
                        edit((d) => {
                          d.scenes[scene] = src
                        }),
                      )}
                    </div>
                    <div className="workspaceY">
                      <div className="stageWrap">
                        <div ref={board} className={'stageY ' + (mobile ? 'narrow' : '')} style={{aspectRatio: mobile ? '941/1672' : '1672/941'}} dir="ltr">
                          <img draggable={false} src={w.scenes[scene]} alt={sel[1]} />
                          {spots.map((s, i) => (
                            <button
                              key={s[0]}
                              title={placeLabel(s[0])}
                              aria-label={placeLabel(s[0])}
                              onPointerDown={(e) => {
                                pick(i)
                                e.currentTarget.setPointerCapture(e.pointerId)
                              }}
                              onPointerMove={(e) => {
                                if (e.currentTarget.hasPointerCapture(e.pointerId) && e.buttons) drag(e, i)
                              }}
                              onClick={() => pick(i)}
                              className={current === i ? 'chosen' : ''}
                              style={{ left: s[x] + '%', top: s[y] + '%' }}
                            >
                              {i + 1}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="edStack">
                        <h3>
                          <Grip />
                          أماكن التفاعل
                        </h3>
                        <p>اسحب النقطة لمكانها في الرسمة. الموبايل والكمبيوتر لكل واحد توزيع مستقل.</p>
                        <label className="edField">
                          العنصر
                          <select value={current} onChange={(e) => pick(+e.target.value)}>
                            {spots.map((s, i) => (
                              <option key={s[0]} value={i}>
                                {i + 1} · {placeLabel(s[0])}
                              </option>
                            ))}
                          </select>
                        </label>
                        {([x, y] as const).map((k, i) => (
                          <label key={k} className="edField">
                            {i ? 'من فوق' : 'من الشمال'} · {at[k]}%
                            <input
                              type="range"
                              dir="ltr"
                              min="1"
                              max="99"
                              step=".1"
                              value={at[k]}
                              onChange={(e) => {
                                const n = +e.target.value
                                edit((d) => {
                                  d[type][current][k] = n
                                })
                              }}
                            />
                          </label>
                        ))}
                        <label className="checkY">
                          <input
                            type="checkbox"
                            checked={!at[7]}
                            onChange={() =>
                              edit((d) => {
                                d[type][current][7] = !d[type][current][7]
                              })
                            }
                          />
                          إظهار اللمعة
                        </label>
                        <button
                          className="edOutline"
                          onClick={() =>
                            edit((d) => {
                              const ref = (isRoom ? room : city)[current]
                              d[type][current][x] = ref[x]
                              d[type][current][y] = ref[y]
                            })
                          }
                        >
                          <RotateCcw />
                          المكان الأصلي
                        </button>
                      </div>
                    </div>
                  </section>
                  <section className="edCard edStack">
                    <Field
                      label="الاسم الظاهر في الموقع"
                      value={isRoom ? w.roomName : w.cityName}
                      max={40}
                      on={(v) =>
                        edit((d) => {
                          if (isRoom) d.roomName = v
                          else d.cityName = v
                        })
                      }
                    />
                    <div className="edLine">
                      <p>الخلفية بتتغيّر للمقاس المختار بس. استخدم صورة أفقية للكمبيوتر وطولية للموبايل.</p>
                      <button
                        className="edOutline"
                        onClick={() =>
                          edit((d) => {
                            d.scenes[scene] = '/' + scene + '.webp'
                          })
                        }
                      >
                        الخلفية الأصلية
                      </button>
                    </div>
                  </section>
                </>
              )}
              {tab === 'photos' &&
                collection(
                  'photos',
                  w.photos.map((p) => p.caption),
                  photo && (
                    <>
                      {photo.src && <img className="mediaY" src={photo.src} alt="معاينة الصورة" />}
                      {upload('رفع صورة', (src) =>
                        edit((d) => {
                          d.photos[current].src = src
                        }),
                      )}
                      <Field
                        label="رابط الصورة"
                        max={2048}
                        value={photo.src}
                        on={(v) =>
                          edit((d) => {
                            d.photos[current].src = v
                          })
                        }
                      />
                      <Field
                        label="الكابشن"
                        multi
                        max={500}
                        value={photo.caption}
                        on={(v) =>
                          edit((d) => {
                            d.photos[current].caption = v
                          })
                        }
                      />
                    </>
                  ),
                  w.photos.map((p) => p.src),
                )}
              {tab === 'films' &&
                collection(
                  'films',
                  w.films.map((f) => f.name),
                  film && (
                    <>
                      {film.src && (
                        <MoviePreview src={film.src} poster={film.poster} />
                      )}
                      <Field
                        label="اسم الفيديو"
                        value={film.name}
                        on={(v) =>
                          edit((d) => {
                            d.films[current].name = v
                          })
                        }
                      />
                      <div className="edActions">
                        {upload(
                          'رفع فيديو',
                          (src) =>
                            edit((d) => {
                              d.films[current].src = src
                            }),
                          'video',
                        )}
                        {upload('رفع غلاف', (v) =>
                          edit((d) => {
                            d.films[current].poster = v
                          }),
                        )}
                      </div>
                      <Field
                        label="رابط يوتيوب أو فيديو مباشر"
                        max={2048}
                        value={film.src}
                        on={(v) =>
                          edit((d) => {
                            d.films[current].src = v
                          })
                        }
                      />
                      <Field
                        label="رابط الغلاف"
                        max={2048}
                        value={film.poster}
                        on={(v) =>
                          edit((d) => {
                            d.films[current].poster = v
                          })
                        }
                      />
                    </>
                  ),
                  w.films.map((f) => f.poster),
                )}
              {tab === 'letters' &&
                collection(
                  'letters',
                  w.letters.map((l) => l[0]),
                  letter && (
                    <>
                      <Field
                        label="Open when…"
                        value={letter[0]}
                        on={(v) =>
                          edit((d) => {
                            d.letters[current][0] = v
                          })
                        }
                      />
                      <Field
                        label="نص الجواب"
                        multi
                        max={8000}
                        value={letter[1]}
                        on={(v) =>
                          edit((d) => {
                            d.letters[current][1] = v
                          })
                        }
                      />
                    </>
                  ),
                )}
              {tab === 'pins' && (
                <div className="edCard edStack">
                  <p>
                    ضيف مكان أو عدّل العلامات الأساسية. بعد حفظ العلامة، احفظ المسودة أو انشرها. الأماكن اللي
                    بتضيفوها من الأوضة نفسها بتتسجل مباشرة في الخريطة المشتركة.
                  </p>
                  <div dir="ltr">
                    <MemoryMap
                      profile={profiles[0]}
                      manage={(pins) =>
                        edit((d) => {
                          d.pins = pins
                        })
                      }
                    />
                  </div>
                </div>
              )}
              {tab === 'gifts' &&
                collection(
                  'gifts',
                  w.gifts.map((g) => g.title),
                  gift && (
                    <>
                      <Field
                        label="عنوان المفاجأة"
                        value={gift.title}
                        on={(v) =>
                          edit((d) => {
                            d.gifts[current].title = v
                          })
                        }
                      />
                      <Field
                        label="الرسالة"
                        multi
                        max={6000}
                        value={gift.note}
                        on={(v) =>
                          edit((d) => {
                            d.gifts[current].note = v
                          })
                        }
                      />
                      <Field
                        label="وقت الفتح بتوقيت جهازك"
                        type="datetime-local"
                        value={mounted ? localDate(gift.when) : ''}
                        on={(v) =>
                          edit((d) => {
                            d.gifts[current].when = v ? new Date(v).toISOString() : ''
                          })
                        }
                      />
                      <p>
                        لو سيبت الوقت فاضي، الهدية هتظهر بعد النشر. المعاينة بتعرض كل الهدايا حتى اللي لسه
                        ميعادها مجاش.
                      </p>
                      {gift.image && (
                        <>
                          <img alt="" className="mediaY" src={gift.image} />
                          <button
                            onClick={() =>
                              edit((d) => {
                                d.gifts[current].image = ''
                              })
                            }
                          >
                            إزالة الصورة
                          </button>
                        </>
                      )}
                      {upload('إضافة صورة', (src) =>
                        edit((d) => {
                          d.gifts[current].image = src
                        }),
                      )}
                    </>
                  ),
                )}
              {tab === 'music' && (
                <div className="edStack">
                  <RadioEditor value={w.radio} save={(value) => edit(d => { d.radio = value })} />
                <div className="edCard edStack">
                  <h3>موسيقى الأوضة</h3>
                  <Field
                    label="اسم المقطوعة"
                    value={w.track}
                    on={(v) =>
                      edit((d) => {
                        d.track = v
                      })
                    }
                  />
                  {musicSource(w.music)==='audio' ?
                    <audio key={w.music} controls src={w.music} /> :
                    <p role="alert">موسيقى الأوضة محتاجة ملف صوت. اختار موسيقى الخلفية من تحت.</p>}
                  <div className="edActions">
                    {upload(
                      'تغيير الموسيقى',
                      (src) =>
                        edit((d) => {
                          d.music = src
                        }),
                      'audio',
                    )}
                    <button
                      className="edOutline"
                      onClick={() =>
                        edit((d) => {
                          d.music = '/dusk.mp3'
                          d.track = 'Dusk by the sea'
                        })
                      }
                    >
                      الموسيقى الأصلية
                    </button>
                  </div>
                  <Field
                    label="رابط صوت مباشر"
                    max={2048}
                    value={w.music}
                    on={(v) =>
                      edit((d) => {
                        d.music = v
                      })
                    }
                  />
                </div>
                </div>
              )}
              {tab === 'names' && (
                <>
                  <section className="edCard edStack">
                    <Field type="date" label="بداية عدّاد Our Time بتوقيت القاهرة" value={w.anniversary ?? ''}
                      on={v => edit(d => { if (v) d.anniversary = v; else delete d.anniversary })} />
                    <p>سيب التاريخ فاضي لاستخدام التاريخ الأصلي. الاسم الفاضي بيستخدم اسم الحساب.</p>
                  </section>
                  <div className="accountGrid">
                    {w.names.map((name, i) => (
                      <section key={i} className="edCard edStack">
                        <Sprite name={profiles[i]} />
                        <h3>{i ? 'الحساب التاني' : 'حساب الإدارة'}</h3>
                        <Field
                          label="الاسم الظاهر"
                          max={22}
                          value={name}
                          on={(v) =>
                            edit((d) => {
                              d.names[i] = v
                            })
                          }
                        />
                        <label className="checkY">
                          <input
                            type="checkbox"
                            checked={w.notify[i]}
                            onChange={() =>
                              edit((d) => {
                                d.notify[i] = !d.notify[i]
                              })
                            }
                          />
                          تنبيهات الرسائل
                        </label>
                        {i === 1 && (
                          <label className="checkY">
                            <input
                              type="checkbox"
                              checked={w.paused}
                              onChange={() =>
                                edit((d) => {
                                  d.paused = !d.paused
                                })
                              }
                            />
                            إيقاف دخول الحساب التاني
                          </label>
                        )}
                      </section>
                    ))}
                  </div>
                  <section className="edCard edStack">
                    <p>
                      الإيميل والباسورد بيتداروا من Supabase Auth. أسماء الشخصيات هنا للعرض فقط. إشعارات
                      المتصفح محتاجة إذن من كل جهاز.
                    </p>
                    <button
                      className="edOutline"
                      onClick={() => {
                        const url = URL.createObjectURL(
                          new Blob([JSON.stringify(w, null, 2)], { type: 'application/json' }),
                        )
                        const a = document.createElement('a')
                        a.href = url
                        a.download = 'youniverse-content.json'
                        a.click()
                        setTimeout(() => URL.revokeObjectURL(url), 1500)
                      }}
                    >
                      <Download />
                      تنزيل نسخة من النصوص والإعدادات والروابط
                    </button>
                  </section>
                </>
              )}
            </fieldset>
            <div className="footnote">
              {local
                ? 'وضع التجربة على جهازك. التغييرات هنا مش هتنتقل تلقائيًا لـ Vercel.'
                : 'المسودة خاصة بحسابك. اضغط نشر علشان التغييرات تظهر في الأوضة.'}{' '}
              الملفات بتترفع فور اختيارها بحد أقصى 40 MB. الإزالة من المحتوى بتسيب الأصل في التخزين.
            </div>
          </div>
        </main>
      </div>
    </Model.Provider>
  )
}
