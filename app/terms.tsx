'use client'
import { useState, useRef, useEffect, type PointerEvent } from 'react'
import { ArrowRight, Download, FilePenLine, Plus, Sparkles, Undo2, X } from 'lucide-react'
import { profiles } from './content'
import { Sprite } from './art'
import { maxPoints, maxLines, maxChars, maxClauses, signedOn, type Agreement, type Ink } from './terms-model'
import './terms.css'

const ideas = [
  'اللي يقول «مش جعان» من حقه تلات صوابع بطاطس بس.',
  'لو اختلفنا هناكل إيه، كل واحد يختار للتاني.',
  'ممنوع نتفرج على الحلقة الجاية من غير بعض، حتى لو النهاية حرقت أعصابنا.',
  'اللي يكسب آخر جيم يختار خروجة الأسبوع.',
  'لو حد فينا يومه تقيل، من حقه يطلب حضن من غير ما يشرح.',
  'كل شهر نجرب حاجة أول مرة نعملها سوا.',
]
export function TermsLink({ open }: { open: () => void }) {
  return (
    <button className="ytc-link" onClick={open}>
      <FilePenLine size={22} />
      <span>
        Terms &amp; Conditions<small>Our little agreement</small>
      </span>
      <ArrowRight size={18} />
    </button>
  )
}
function Lines({ ink }: { ink: Ink }) {
  return (
    <>
      {ink.map((line, i) => (
        <polyline
          key={i}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          points={line.map(([x, y]) => x + ',' + y).join(' ')}
        />
      ))}
    </>
  )
}
function Sign({ submit, busy, name }: { submit: (ink: Ink) => void; busy: boolean; name: string }) {
  const [ink, setInk] = useState<Ink>([])
  const pen = useRef<number | null>(null)
  const full = ink.flat().length >= maxPoints
  function point(e: PointerEvent<SVGSVGElement>): [number, number] {
    const r = e.currentTarget.getBoundingClientRect()
    const at = (p: number, size: number) => Math.max(0, Math.min(size, Math.round(p * size)))
    return [at((e.clientX - r.left) / r.width, 320), at((e.clientY - r.top) / r.height, 112)]
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    if (pen.current !== e.pointerId || busy) return
    const [x, y] = point(e)
    setInk((old) => {
      const line = old.at(-1),
        last = line?.at(-1)
      if (!line || !last || old.flat().length >= maxPoints || Math.hypot(x - last[0], y - last[1]) < 1.5)
        return old
      return [...old.slice(0, -1), [...line, [x, y]]]
    })
  }
  return (
    <section className="ytc-sign">
      <b>Sign as {name}</b>
      <svg
        aria-label="Draw your signature here"
        viewBox="0 0 320 112"
        preserveAspectRatio="none"
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0 || busy || full || ink.length >= maxLines) return
          pen.current = e.pointerId
          e.currentTarget.setPointerCapture(e.pointerId)
          const p = point(e)
          setInk((old) => [...old, [p]])
        }}
        onPointerMove={move}
        onPointerUp={(e) => {
          move(e)
          pen.current = null
        }}
        onLostPointerCapture={() => {
          pen.current = null
        }}
        onPointerCancel={() => {
          pen.current = null
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <path d="M18 88H302" stroke="#e4bab1" strokeDasharray="4 5" />
        {!ink.length && (
          <text x="160" y="60" fontSize="14" textAnchor="middle" fill="#93687b">
            Draw your signature here
          </text>
        )}
        <Lines ink={ink} />
      </svg>
      {(full || ink.length >= maxLines) && <small>Signature pad full. Undo or clear to keep drawing.</small>}
      <div className="row">
        <button disabled={busy || !ink.length} onClick={() => setInk(ink.slice(0, -1))}>
          <Undo2 size={14} /> Undo
        </button>
        <button disabled={busy || !ink.length} onClick={() => setInk([])}>
          Clear
        </button>
      </div>
      <button
        className="primary"
        disabled={busy || !ink.some((l) => l.length > 1)}
        onClick={() => submit(ink)}
      >
        Agree &amp; sign
      </button>
    </section>
  )
}
type Props = { me: string; nick: (name: string) => string; preview: boolean }
export function Terms({ me, nick, preview }: Props) {
  const [doc, setDoc] = useState<Agreement | null>(null)
  const [changes, edit] = useState<string[] | null>(null)
  // An untouched first draft still receives the other person's first save.
  const draft = changes ?? (doc && !doc.version ? [''] : null)
  const [busy, setBusy] = useState(false)
  const [error, warn] = useState('')
  const [refresh, reload] = useState(0)
  const [conflict, conflicted] = useState(false)
  const [choice, choose] = useState(0)
  const names = profiles.map((p) => (/^Player [12]$/.test(nick(p)) ? p : nick(p)))
  const signed = doc ? Object.keys(doc.signatures).length : 0
  useEffect(() => {
    if (preview || busy || changes) return
    let stopped = false
    let timer = 0
    async function load() {
      try {
        if (document.hidden) return
        const response = await fetch('/api/terms', { cache: 'no-store' })
        if (!response.ok) throw new Error()
        const next: Agreement = await response.json()
        if (stopped) return
        setDoc(next)
        warn((old) => (old.startsWith('Could not load') ? '' : old))
      } catch {
        if (!stopped) warn('Could not load the agreement. Retrying…')
      } finally {
        if (!stopped) timer = window.setTimeout(load, 4000)
      }
    }
    void load()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [preview, busy, changes, refresh])
  if (preview) return <p>Open your room to write and sign your agreement.</p>
  if (!doc) return <p role="status">{error || 'Opening our agreement…'}</p>
  const version = doc.version
  async function save(body: object) {
    if (busy) return
    setBusy(true)
    warn('')
    try {
      const response = await fetch('/api/terms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: me, version, ...body }),
      })
      const result = await response.json()
      if (!response.ok) {
        if (result.latest) {
          setDoc(result.latest)
          conflicted(!!draft)
        }
        warn(result.error || 'Could not save. Try again.')
        return
      }
      setDoc(result)
      edit(null)
      conflicted(false)
    } catch {
      warn('Connection interrupted. Check your agreement and try again.')
    } finally {
      setBusy(false)
    }
  }
  const clean = draft?.map((c) => c.trim()).filter(Boolean) ?? []
  function saveDraft() {
    if (
      signed &&
      !window.confirm(
        'Changing the terms will remove both signatures. Save the current PDF first if you want to keep it. Continue?',
      )
    )
      return
    void save({ action: 'save', clauses: clean, signed })
  }
  const complete = signed === 2
  return (
    <div className="ytc">
      <div className="ytc-heading">
        <Sprite name="heart" />
        <b dir="auto">{names.join(' & ')}</b>
        <small>
          {draft
            ? 'Write up to 8 promises together'
            : complete
              ? 'Signed by both of us ♥'
              : 'Waiting for ' + names.filter((_, i) => !doc.signatures[profiles[i]]).join(' & ')}
        </small>
      </div>
      {draft ? (
        <div className="ytc-edit">
          {draft.map((clause, i) => (
            <div className="ytc-row" key={i}>
              <b>{i + 1}</b>
              <textarea
                dir="auto"
                maxLength={maxChars}
                rows={2}
                placeholder="Write a clause…"
                aria-label={'Clause ' + (i + 1)}
                value={clause}
                disabled={busy}
                onChange={(e) =>
                  edit(draft.map((v, j) => (j === i ? e.target.value.replace(/[\r\n]+/g, ' ') : v)))
                }
              />
              <button
                disabled={busy || (!clause && draft.length === 1)}
                aria-label={'Remove clause ' + (i + 1)}
                onClick={() => edit(draft.length === 1 ? [''] : draft.filter((_, j) => j !== i))}
              >
                <X size={17} />
              </button>
            </div>
          ))}
          <div className="row">
            <button
              className="tab"
              disabled={busy || draft.length >= maxClauses}
              onClick={() => edit([...draft, ''])}
            >
              <Plus size={15} /> Add clause
            </button>
            <button
              className="tab"
              disabled={busy || clean.length >= maxClauses}
              onClick={() => {
                const next = ideas
                  .concat(ideas)
                  .slice(choice, choice + ideas.length)
                  .find((c) => !clean.includes(c))
                if (!next) {
                  warn('You’ve used all the suggestions. Add your own!')
                  return
                }
                choose((ideas.indexOf(next) + 1) % ideas.length)
                edit([...clean, next])
              }}
            >
              <Sparkles size={15} /> Suggest
            </button>
          </div>
          {!!signed && <small>Changing a clause resets both signatures.</small>}
          <button className="primary" disabled={busy || !clean.length || conflict} onClick={saveDraft}>
            Save terms
          </button>
          {!!version && (
            <button
              className="under"
              disabled={busy}
              onClick={() => {
                edit(null)
                warn('')
                conflicted(false)
                reload((n) => n + 1)
              }}
            >
              {conflict ? 'Review latest copy' : 'Cancel'}
            </button>
          )}
        </div>
      ) : (
        <>
          <ol>
            {doc.clauses.map((c, i) => (
              <li key={i}>
                <span dir="auto">{c}</span>
              </li>
            ))}
          </ol>
          <div className="ytc-pair">
            {profiles.map((p, i) => {
              const mark = doc.signatures[p]
              return (
                <div key={p}>
                  <b dir="auto">{names[i]}</b>
                  {mark ? (
                    <>
                      <svg viewBox="0 0 320 112" aria-label={names[i] + ' signature'}>
                        <Lines ink={mark.ink} />
                      </svg>
                      <small>{signedOn(mark.at)}</small>
                    </>
                  ) : (
                    <small>Not signed yet</small>
                  )}
                </div>
              )
            })}
          </div>
          {!doc.signatures[me] && (
            <Sign
              key={version}
              busy={busy}
              name={names[profiles.indexOf(me)]}
              submit={(ink) => void save({ action: 'sign', ink })}
            />
          )}
          {complete && (
            <button
              className="primary"
              disabled={busy}
              onClick={async () => {
                try {
                  const { download } = await import('./terms-pdf')
                  download(doc, names)
                } catch {
                  warn('Could not create the PDF on this device. Please try another browser.')
                }
              }}
            >
              <Download size={18} /> Save PDF
            </button>
          )}
          <button
            className="under"
            disabled={busy}
            onClick={() => {
              edit(doc.clauses)
              warn('')
            }}
          >
            Edit terms
          </button>
        </>
      )}
      {error && (
        <p className="warning" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
