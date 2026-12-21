'use client'
import { useState, useEffect, useRef, useCallback, type PointerEvent } from 'react'
import { Undo2, Redo2, Eraser, Download, Brush, ImageIcon, Frame, Trash2, Plus, Play } from 'lucide-react'
import { profiles } from '../content'
import {
  paints,
  stickers,
  turn,
  type Stroke,
  type Board,
  type Picture,
  type Mode,
  type Gallery,
} from './shared'
import { useNames, usePlay, useTick } from './use-play'
import './play.css'

const icons = [
  ['0110110', '1222221', '1232221', '1222221', '0122210', '0012100', '0001000'],
  ['0001000', '0012100', '1122211', '1223221', '0122210', '0121210', '0100010'],
  ['0101010', '1222221', '1223221', '0122210', '0004000', '0444044', '0044440', '0004000'],
  ['1100011', '1211121', '1222221', '1312131', '1221221', '0133310', '0011100'],
]
function stamp(c: CanvasRenderingContext2D, n: number, x: number, y: number, size: number, color: number) {
  const colors = ['', '#39213f', paints[color], '#fff7d1', '#4f995d']
  const w = Math.max(11, Math.ceil(size / 2.4))
  icons[n].forEach((row, j) =>
    [...row].forEach((v, i) => {
      if (v === '0') return
      c.fillStyle = colors[+v]
      c.fillRect(Math.round(x - 3.5 * w + i * w), Math.round(y - 3.5 * w + j * w), w, w)
    }),
  )
}
function paint(canvas: HTMLCanvasElement, lines: Stroke[], side = 0) {
  const ctx = canvas.getContext('2d')!
  const w = canvas.width / (side ? 2 : 1)
  ctx.save()
  ctx.translate(side === 2 ? w : 0, 0)
  ctx.scale(w / 1000, canvas.height / 700)
  ctx.beginPath()
  ctx.rect(0, 0, 1000, 700)
  ctx.clip()
  ctx.fillStyle = paints[7]
  ctx.fillRect(0, 0, 1000, 700)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const l of lines) {
    if (l.undone) continue
    const p = l.points
    if (l.stamp >= 0) {
      stamp(ctx, l.stamp, p[0], p[1], l.w, l.color)
      continue
    }
    ctx.strokeStyle = ctx.fillStyle = paints[l.color]
    ctx.lineWidth = l.w
    ctx.beginPath()
    if (p.length === 2) {
      ctx.arc(p[0], p[1], l.w / 2, 0, Math.PI * 2)
      ctx.fill()
      continue
    }
    ctx.moveTo(p[0], p[1])
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1])
    ctx.stroke()
  }
  ctx.restore()
}
function picture(el: HTMLCanvasElement, p: Picture) {
  if (p.mode === 'blind')
    profiles.forEach((name, i) =>
      paint(
        el,
        p.lines.filter((l) => l.by === name),
        i + 1,
      ),
    )
  else paint(el, p.lines)
}
function printPNG(pic: Picture) {
  const canvas = document.createElement('canvas')
  canvas.width = pic.mode === 'blind' ? 2400 : 1200
  canvas.height = 840
  picture(canvas, pic)
  canvas.toBlob((blob) => {
    if (!blob) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'Youniverse-' + Date.now() + '.png'
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  })
}
function Mini({ pic, small = false }: { pic: Picture; small?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ref.current) picture(ref.current, pic)
  }, [pic])
  const w = small ? 200 : 750
  return (
    <canvas
      ref={ref}
      width={w * (pic.mode === 'blind' ? 2 : 1)}
      height={w * 0.7}
      aria-label="Saved drawing"
    />
  )
}
export function Wall({ me, open }: { me: string; open: () => void }) {
  const { row } = usePlay<Gallery>('wall', me, 25000)
  const art = row?.doc.items[0]
  return art ? (
    <button className="dp-wall" aria-label={'Drawing · ' + art.title} onClick={open}>
      <Mini pic={art} small />
    </button>
  ) : null
}
function Album({ me, back }: { me: string; back: () => void }) {
  const { row, problem, send } = usePlay<Gallery>('gallery', me, 5000)
  const [expanded, zoom] = useState('')
  return (
    <div className="dp-stack">
      <button className="under" onClick={back}>
        ← Back to canvas
      </button>
      {problem && <p role="alert">{problem}</p>}
      {!row ? (
        <p>Opening album…</p>
      ) : !row.doc.items.length ? (
        <p>Your saved drawings will appear here.</p>
      ) : (
        <div className="dp-album">
          {row.doc.items.map((p) => {
            const on = p.id === row.doc.wall
            return (
              <section key={p.id} className={expanded === p.id ? 'dp-big' : ''}>
                <button
                  className="dp-mini"
                  aria-label={'Enlarge ' + p.title}
                  onClick={() => zoom(expanded === p.id ? '' : p.id)}
                >
                  <Mini pic={p} />
                </button>
                <b dir="auto">{p.title}</b>
                <small>{new Date(p.at).toLocaleDateString('en-GB')}</small>
                <div className="dp-row">
                  <button
                    className="dp-chip"
                    aria-pressed={on}
                    onClick={() => send({ type: 'hang', id: on ? '' : p.id })}
                  >
                    <Frame size={16} />
                    {on ? 'Unpin' : 'Hang'}
                  </button>
                  <button className="dp-chip" aria-label="Save PNG" onClick={() => printPNG(p)}>
                    <Download size={16} />
                  </button>
                  <button
                    className="dp-chip"
                    aria-label="Remove drawing"
                    onClick={() => {
                      if (confirm('Remove this saved drawing for both of you?'))
                        void send({ type: 'remove', id: p.id })
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
const modes = { free: 'Free Draw', relay: 'Complete my drawing', blind: 'Blind Drawing' }
const tips = {
  free: 'Draw on one canvas together.',
  relay: 'Take turns every 30 seconds. Pass early if you like.',
  blind: 'Draw the same prompt separately. Reveal both pictures when you finish.',
}
type Pen = { color: number; w: number; stamp: number }
type Pending = Record<string, Stroke>

export function Studio({ me }: { me: string }) {
  const { row, send, clock, problem, warn } = usePlay<Board>('board', me, 580)
  const [album, showAlbum] = useState(false)
  if (album) return <Album me={me} back={() => showAlbum(false)} />
  if (!row) return <p>{problem || 'Opening studio…'}</p>
  return (
    <CanvasBoard
      key={row.doc.round}
      {...{ me, board: row.doc, revision: row.rev, clock, send, problem, warn }}
      album={() => showAlbum(true)}
    />
  )
}

function CanvasBoard({
  me,
  board: b,
  revision,
  send,
  clock,
  problem,
  warn,
  album,
}: {
  me: string
  board: Board
  revision: number
  problem: string
  album: () => void
  send: ReturnType<typeof usePlay<Board>>['send']
  clock: () => number
  warn: (s: string) => void
}) {
  const name = useNames(),
    now = useTick(clock, 240)
  const [pen, tool] = useState<Pen>({ color: profiles[0] === me ? 1 : 5, w: 13, stamp: -1 })
  const [mode, pick] = useState<Mode>(b.mode),
    [prompt, ask] = useState(''),
    [setup, configure] = useState(false)
  const [saving, saveBox] = useState(false),
    [title, label] = useState(''),
    [busy, wait] = useState(false)
  const surface = useRef<HTMLCanvasElement>(null),
    live = useRef<Stroke | null>(null)
  const pending = useRef<Pending>({}),
    timer = useRef(0),
    sending = useRef(false),
    pointer = useRef(-1)
  const [dirty, mark] = useState(false),
    [failed, flag] = useState(false)
  const other = profiles.find((p) => p !== me)!
  const relay = b.mode === 'relay',
    blind = b.mode === 'blind',
    done = b.done.includes(me)
  const current = turn(b, now, profiles)
  const can = (!relay || (!!b.start && current === me)) && !done && !busy
  const shown = b.lines.filter((l) => !l.undone)
  const peer = [...shown].reverse().find((l) => l.by === other)
  const latest = useRef(b)
  latest.current = b
  const render = useCallback(() => {
    const elem = surface.current
    if (!elem) return
    const local = pending.current
    const lines = latest.current.lines.map((l) => local[l.id] ?? l)
    const known = new Set(lines.map((l) => l.id))
    for (const l of Object.values(local)) if (!known.has(l.id)) lines.push(l)
    paint(elem, lines)
  }, [])
  useEffect(() => render(), [b, render, setup])
  const flush = useCallback(
    async function commitInk() {
      clearTimeout(timer.current)
      timer.current = 0
      if (sending.current) return
      const batch = Object.values(pending.current).slice(0, 6)
      if (!batch.length) return
      sending.current = true
      const lines = batch.map((l) => ({ ...l, points: l.points.slice() }))
      const ok = await send({ type: 'ink', lines }, b.round)
      sending.current = false
      if (ok) {
        for (const l of lines) {
          if (pending.current[l.id]?.points.length === l.points.length && live.current?.id !== l.id)
            delete pending.current[l.id]
        }
        flag(false)
      } else {
        flag(true)
        return
      }
      const rest = Object.values(pending.current)
      mark(!!rest.length)
      if (
        rest.some(
          (l) =>
            l.id !== live.current?.id ||
            !lines.some((prev) => prev.id === l.id && prev.points.length === l.points.length),
        )
      )
        timer.current = window.setTimeout(commitInk, 140)
    },
    [send, b.round],
  )
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      if (Object.keys(pending.current).length) void flush()
    },
    [flush],
  )
  function at(e: PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    return [
      Math.round(Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * 1000),
      Math.round(Math.max(0, Math.min(1, (e.clientY - box.top) / box.height)) * 700),
    ]
  }
  function finish() {
    if (!live.current) return
    live.current = null
    pointer.current = -1
    void flush()
  }
  useEffect(() => {
    if (!can) finish()
  }, [can])
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (!can || !e.isPrimary || e.button !== 0 || live.current || failed) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pointer.current = e.pointerId
    const line = { ...pen, id: crypto.randomUUID(), points: at(e), by: me, at: now }
    pending.current[line.id] = live.current = line
    mark(true)
    render()
    if (pen.stamp >= 0) finish()
    else timer.current = window.setTimeout(flush, 170)
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (!live.current || pointer.current !== e.pointerId || !can) return
    const [x, y] = at(e),
      p = live.current.points
    if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < 3) return
    if (p.length >= 2400) {
      finish()
      return
    }
    p.push(x, y)
    render()
    if (!sending.current && !timer.current) timer.current = window.setTimeout(flush, 180)
  }
  async function op(action: Parameters<typeof send>[0]) {
    if (busy || dirty) return
    wait(true)
    const ok = await send(action, b.round)
    wait(false)
    return ok
  }
  async function store() {
    wait(true)
    try {
      const result = await fetch('/api/play', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: me,
          area: 'gallery',
          tab: crypto.randomUUID(),
          action: { type: 'save', revision, title },
        }),
      })
      if (result.ok) album()
      else warn((await result.json()).error || 'Please save again.')
    } catch {
      warn('Connection interrupted. Save again.')
    } finally {
      wait(false)
    }
  }
  const blocked = dirty || busy
  const tools = (
    <div className="dp-tools">
      <div className="dp-row dp-paints">
        {paints.slice(0, -1).map((c, i) => (
          <button
            key={c}
            style={{ backgroundColor: c }}
            aria-label={['Ink', 'Rose', 'Peach', 'Honey', 'Mint', 'Ocean', 'Plum'][i]}
            aria-pressed={i === pen.color}
            onClick={() => tool({ ...pen, color: i })}
          />
        ))}
        <button
          className="dp-chip"
          aria-label="Eraser"
          aria-pressed={pen.color === 7}
          onClick={() => tool({ ...pen, color: 7, stamp: -1 })}
        >
          <Eraser size={18} />
        </button>
      </div>
      <div className="dp-row">
        <button
          className="dp-chip"
          aria-pressed={pen.stamp === -1 && pen.color !== 7}
          aria-label="Brush"
          onClick={() => tool({ ...pen, color: pen.color === 7 ? 0 : pen.color, stamp: -1 })}
        >
          <Brush size={17} />
        </button>
        <input
          type="range"
          aria-label="Brush size"
          min={4}
          max={54}
          value={pen.w}
          onChange={(e) => tool({ ...pen, w: +e.target.value })}
        />
        {stickers.map((text, i) => (
          <button
            className="dp-chip"
            key={text}
            aria-label={text + ' sticker'}
            aria-pressed={pen.stamp === i}
            onClick={() => tool({ ...pen, color: pen.color === 7 ? 1 : pen.color, stamp: i })}
          >
            <canvas
              width="64"
              height="64"
              ref={(el) => {
                if (el) {
                  const c = el.getContext('2d')!
                  c.clearRect(0, 0, 64, 64)
                  c.save()
                  c.scale(0.65, 0.65)
                  stamp(c, i, 49, 45, 21, pen.color === 7 ? 1 : pen.color)
                  c.restore()
                }
              }}
            />
          </button>
        ))}
      </div>
    </div>
  )
  return (
    <div className="dp-stack">
      <div className="dp-between">
        <button className="dp-chip" disabled={blocked} onClick={() => configure(!setup)}>
          <Plus size={16} />
          {setup ? 'Cancel' : 'New'}
        </button>
        <b>{modes[b.mode]}</b>
        <button className="dp-chip" disabled={blocked} onClick={album}>
          <ImageIcon size={16} /> Album
        </button>
      </div>
      {setup && (
        <div className="dp-box">
          <select aria-label="Drawing mode" value={mode} onChange={(e) => pick(e.target.value as Mode)}>
            {Object.entries(modes).map(([k, text]) => (
              <option key={k} value={k}>
                {text}
              </option>
            ))}
          </select>
          <small>{tips[mode]}</small>
          <input
            dir="auto"
            maxLength={80}
            placeholder="What shall we draw?"
            value={prompt}
            onChange={(e) => ask(e.target.value)}
          />
          <button
            className="primary"
            disabled={blocked}
            onClick={() => {
              if (
                (b.lines.length || blind) &&
                !confirm(
                  'Start a new canvas for both of you? Save the current one to your album first if you want to keep it.',
                )
              )
                return
              void op({ type: 'new', prompt, mode, revision })
            }}
          >
            Start new canvas
          </button>
        </div>
      )}
      {b.prompt && <h3 dir="auto">{b.prompt}</h3>}
      {relay &&
        (!b.start ? (
          <button
            className="primary"
            disabled={me !== b.first || busy}
            onClick={() => op({ type: 'edit', op: 'start' })}
          >
            <Play size={15} /> Start {name(b.first)}’s turn
          </button>
        ) : (
          <div className="dp-between">
            <b>
              {current === me ? 'Your turn' : name(current) + '’s turn'} ·{' '}
              {30 - (Math.floor(Math.max(0, now - b.start) / 1000) % 30)}s
            </b>
            <button
              className="under"
              disabled={!can || blocked}
              onClick={() => op({ type: 'edit', op: 'pass' })}
            >
              Pass turn
            </button>
          </div>
        ))}
      {blind && (
        <small>
          {b.revealed
            ? 'Both drawings revealed ♥'
            : done
              ? 'Waiting for ' + name(other) + '…'
              : 'Only you can see your canvas until both finish.'}
        </small>
      )}
      {b.revealed ? (
        <div className="dp-reveal">
          {profiles.map((p) => (
            <div key={p}>
              <Mini pic={{ ...b, mode: 'free', lines: shown.filter((l) => l.by === p) }} />
              <b>{name(p)}</b>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="dp-paper">
            <canvas
              ref={surface}
              width={1000}
              height={700}
              aria-label="Shared drawing canvas"
              onPointerDown={start}
              onPointerMove={move}
              onPointerUp={(e) => {
                if (pointer.current === e.pointerId) {
                  move(e)
                  finish()
                }
              }}
              onPointerCancel={finish}
              onLostPointerCapture={finish}
              onContextMenu={(e) => e.preventDefault()}
              style={{ cursor: can ? 'crosshair' : 'default' }}
            />
            {peer && now - peer.at < 1800 && (
              <span
                className="dp-cursor"
                style={{
                  left: peer.points.at(-2)! / 10 + '%',
                  top: peer.points.at(-1)! / 7 + '%',
                  color: paints[peer.color],
                }}
              >
                <b>{name(other)}</b>
              </span>
            )}
          </div>
          {can && tools}
        </>
      )}
      {problem && <p role="alert">{problem}</p>}
      {failed && (
        <div className="dp-row">
          <button
            className="under"
            onClick={() => {
              flag(false)
              void flush()
            }}
          >
            Retry strokes
          </button>
          <button
            className="under"
            onClick={() => {
              pending.current = {}
              flag(false)
              mark(false)
              render()
            }}
          >
            Discard unsent strokes
          </button>
        </div>
      )}
      <div className="dp-row">
        {!done && (
          <>
            <button
              className="dp-chip"
              aria-label="Undo"
              disabled={!can || blocked || !shown.some((l) => l.by === me)}
              onClick={() => op({ type: 'edit', op: 'undo' })}
            >
              <Undo2 size={18} />
            </button>
            <button
              className="dp-chip"
              aria-label="Redo"
              disabled={!can || blocked || !b.lines.some((l) => l.by === me && l.undone)}
              onClick={() => op({ type: 'edit', op: 'redo' })}
            >
              <Redo2 size={18} />
            </button>
          </>
        )}
        {blind && !b.revealed ? (
          !done && (
            <button
              className="primary"
              disabled={blocked || !shown.length}
              onClick={() => op({ type: 'edit', op: 'done' })}
            >
              I’m done
            </button>
          )
        ) : (
          <>
            <button className="primary" disabled={blocked || !shown.length} onClick={() => saveBox(!saving)}>
              Save art
            </button>
            <button className="dp-chip" disabled={blocked || !shown.length} onClick={() => printPNG(b)}>
              <Download size={15} /> PNG
            </button>
          </>
        )}
      </div>
      <small role="status" style={{ minHeight: 18, fontSize: 12 }}>
        {dirty && !failed
          ? 'Syncing…'
          : !shown.length && !problem
            ? 'Tap a sticker or draw with your finger.'
            : ''}
      </small>
      {saving && (
        <div className="dp-row">
          <input
            dir="auto"
            maxLength={80}
            value={title}
            onChange={(e) => label(e.target.value)}
            placeholder="Picture name (optional)"
          />
          <button className="primary" disabled={blocked} onClick={store}>
            Save to album
          </button>
        </div>
      )}
    </div>
  )
}
