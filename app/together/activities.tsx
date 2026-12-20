import { useState } from 'react'
import { Check, Droplets, Plus, Star, Pencil, Trash2, Send, LockKeyhole } from 'lucide-react'
import { profiles } from '../content'
import { useWorld } from '../model'
import { Pixel, Bud, hairColors, shirts, skins } from './pixels'
import { basicLook, drinks, seeds, type Snapshot, type Intent, type Look } from './model'

export type Info = {
  data: Snapshot
  me: string
  nick: (p: string) => string
  act: (event: Intent) => Promise<boolean>
}
export const paper = ['#ffdf8c', '#ffb8ca', '#c1e7cb', '#cbe1ff', '#d9c6ff']
function Swatches({
  title,
  colors,
  value,
  on,
}: {
  title: string
  colors: string[]
  value: number
  on: (n: number) => void
}) {
  return (
    <div className="yswatches" role="group" aria-label={title}>
      {colors.map((color, i) => (
        <button
          key={i}
          type="button"
          aria-label={title + ' ' + (i + 1)}
          aria-pressed={i === value}
          style={{ backgroundColor: color }}
          onClick={() => on(i)}
        >
          {i === value && <Check size={17} />}
        </button>
      ))}
    </div>
  )
}
export function Notes({ data, me, nick, act }: Info) {
  const [body, text] = useState(''),
    [color, dye] = useState(0),
    [id, pick] = useState<number>()
  function clear() {
    pick(undefined)
    text('')
  }
  return (
    <div className="ystack">
      <form
        className="ystack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (await act({ kind: 'note', body, color, id })) clear()
        }}
      >
        <textarea
          style={{ backgroundColor: paper[color] }}
          dir="auto"
          value={body}
          onChange={(e) => text(e.target.value)}
          placeholder="Leave a little note…"
          maxLength={240}
          aria-label="Note"
          required
        />
        <Swatches title="Paper" colors={paper} value={color} on={dye} />
        <div className="row">
          {id && (
            <button className="under" type="button" onClick={clear}>
              Cancel
            </button>
          )}
          <button className="primary" disabled={!body.trim() || (!id && data.notes.length >= 30)}>
            <Send size={16} />
            {id ? 'Save note' : 'Pin it'}
          </button>
        </div>
      </form>
      {data.notes.length >= 30 && <small>All 30 spots are full. Remove a note before adding another.</small>}
      <div className="yboard">
        {data.notes.map((n) => (
          <section key={n.id} style={{ background: paper[n.color] }}>
            <p dir="auto">{n.body}</p>
            <small>{nick(n.by)}</small>
            {n.by === me && (
              <div className="row">
                <button
                  aria-label="Edit note"
                  onClick={(e) => {
                    text(n.body)
                    dye(n.color)
                    pick(n.id)
                    e.currentTarget.closest('fieldset')?.querySelector('textarea')?.focus()
                  }}
                >
                  <Pencil size={16} />
                </button>
                <button
                  aria-label="Remove note"
                  onClick={async () => {
                    if (
                      confirm('Remove your note?') &&
                      (await act({ kind: 'removeNote', id: n.id })) &&
                      id === n.id
                    )
                      clear()
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}

export function Closet({ data, me, act }: Info) {
  const i = profiles.indexOf(me)
  const [look, dress] = useState<Look>(data.looks[me] || basicLook(i)),
    [done, save] = useState(false)
  function put(part: Partial<Look>) {
    dress({ ...look, ...part })
    save(false)
  }
  function choices(label: string, key: 'hair' | 'style' | 'hat', options: string[]) {
    return (
      <div>
        <b>{label}</b>
        <div className="row">
          {options.map((x, n) => (
            <button
              key={n}
              aria-pressed={look[key] === n}
              className={'tab ' + (look[key] === n ? 'selected' : '')}
              onClick={() => put({ [key]: n })}
            >
              {x}
            </button>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div className="ystack">
      <div className="ycloset">
        <Pixel look={look} index={i} />
        <div>
          <b>Skin</b>
          <Swatches title="Skin" colors={skins} value={look.skin} on={(skin) => put({ skin })} />
          <b>Hair</b>
          <Swatches title="Hair" colors={hairColors} value={look.tint} on={(tint) => put({ tint })} />
          <b>Outfit</b>
          <Swatches title="Outfit" colors={shirts} value={look.top} on={(top) => put({ top })} />
        </div>
      </div>
      {choices('Haircut', 'hair', ['Short', 'Long', 'Bun', 'Curls'])}
      {choices('Style', 'style', ['Heart tee', 'Dress', 'Stripes'])}
      {choices('Accessory', 'hat', ['None', 'Bow', 'Beanie', 'Glasses'])}
      <label>
        <input type="checkbox" checked={look.visible} onChange={(e) => put({ visible: e.target.checked })} />{' '}
        Show me when I’m in the room
      </label>
      <button className="primary" onClick={async () => save(await act({ kind: 'look', look }))}>
        {done ? 'Saved ✓' : 'Save my look'}
      </button>
    </div>
  )
}

export function Cafe({ data, me, nick, act }: Info) {
  const [ask, setAsk] = useState(''),
    [reply, answer] = useState('')
  const r = data.round,
    done = r && profiles.every((p) => !!r.answers[p])
  return (
    <div className="ystack">
      <div className="ytable">
        {profiles.map((p, i) => (
          <section key={p}>
            <Pixel look={data.looks[p]} index={i} />
            <div>
              <b>{nick(p)}</b>
              <small>{drinks[data.drinks[p]] || 'No order yet'}</small>
            </div>
          </section>
        ))}
      </div>
      <div className="row">
        {drinks.map((d, i) => (
          <button
            key={d}
            className={'tab ' + (data.drinks[me] === i ? 'selected' : '')}
            onClick={() => act({ kind: 'drink', drink: i })}
          >
            {d}
          </button>
        ))}
      </div>
      {r && (
        <>
          <div className="yquestion">
            <small>From {nick(r.by)}</small>
            <h3 dir="auto">{r.question}</h3>
          </div>
          {done ? (
            <div className="yans">
              {profiles.map((p) => (
                <div key={p}>
                  <b>{nick(p)}</b>
                  <p dir="auto">{r.answers[p]}</p>
                </div>
              ))}
            </div>
          ) : r.answers[me] ? (
            <div>
              <LockKeyhole size={20} />
              <p>Saved. Both answers open together.</p>
            </div>
          ) : (
            <form
              key={r.id}
              className="ystack"
              onSubmit={async (e) => {
                e.preventDefault()
                if (await act({ kind: 'answer', body: reply, id: r.id })) answer('')
              }}
            >
              <textarea
                aria-label="Your answer"
                dir="auto"
                placeholder="Only you can see it until you both reply…"
                maxLength={320}
                value={reply}
                onChange={(e) => answer(e.target.value)}
              />
              <button className="primary" disabled={!reply.trim()}>
                Seal my answer
              </button>
            </form>
          )}
          {!done && r.by === me && (
            <button
              className="under"
              onClick={() => {
                if (confirm('End this question and discard its replies?')) act({ kind: 'end', id: r.id })
              }}
            >
              Cancel round
            </button>
          )}
        </>
      )}
      {(!r || done) && (
        <form
          className="ystack"
          onSubmit={async (e) => {
            e.preventDefault()
            if (
              (!done || confirm('Replace this question and its answers?')) &&
              (await act({ kind: 'ask', question: ask, previous: r?.id || null }))
            )
              setAsk('')
          }}
        >
          <input
            value={ask}
            maxLength={180}
            dir="auto"
            aria-label="Question"
            placeholder="Ask each other a question…"
            onChange={(e) => setAsk(e.target.value)}
          />
          <button className="primary" disabled={!ask.trim()}>
            {done ? 'Start next round' : 'Ask at our table'}
          </button>
          <small>Each of you answers once. The next round replaces the previous one.</small>
        </form>
      )}
    </div>
  )
}

export function Garden({ data, nick, me, act }: Info) {
  const [slot, pick] = useState(0),
    [seed, choose] = useState(0)
  const plot = data.plots.find((p) => p.slot === slot)
  const watered = plot?.days[me] === data.today
  return (
    <div className="ystack">
      <div className="yplots">
        {[0, 1, 2].map((i) => {
          const plant = data.plots.find((p) => p.slot === i)
          return (
            <button key={i} aria-pressed={slot === i} onClick={() => pick(i)}>
              {plant ? <Bud count={plant.count} kind={plant.kind} /> : <Plus size={30} />}
              <span>{plant ? seeds[plant.kind] : 'Plant here'}</span>
            </button>
          )
        })}
      </div>
      {plot && (
        <>
          <strong>
            {seeds[plot.kind]} · {['Seed', 'Sprout', 'Growing', 'Bud', 'In bloom!'][plot.count]}
          </strong>
          <div className="ygrow">
            {[1, 2, 3, 4].map((k) => (
              <Droplets key={k} color="#6289b9" fill={plot.count >= k ? '#75b8e1' : 'transparent'} />
            ))}
          </div>
          <small>Planted by {nick(plot.by)}</small>
          {plot.count < 4 && (
            <button
              className="primary"
              disabled={watered}
              onClick={() => act({ kind: 'water', id: plot.id })}
            >
              {watered ? 'Watered today ✓' : 'Water this plant'}
            </button>
          )}
        </>
      )}
      {(!plot || plot.count === 4) && (
        <>
          <div className="row">
            {seeds.map((s, i) => (
              <button key={i} className={'tab ' + (i === seed ? 'selected' : '')} onClick={() => choose(i)}>
                {s}
              </button>
            ))}
          </div>
          <button
            className="primary"
            onClick={() => {
              if (!plot) act({ kind: 'plant', seed, slot })
              else if (confirm('Replace this flower with a new seed?'))
                act({ kind: 'replant', id: plot.id, seed })
            }}
          >
            {plot ? 'Replant' : 'Plant a seed'}
          </button>
        </>
      )}
      <small>Each of you can water each pot once a day, Cairo time. Four drops make a flower.</small>
    </div>
  )
}

const skySpots = [
  [12, 26],
  [29, 15],
  [46, 24],
  [63, 13],
  [83, 20],
  [18, 46],
  [36, 36],
  [55, 43],
  [72, 34],
  [90, 44],
  [9, 68],
  [28, 62],
  [46, 70],
  [64, 58],
  [78, 68],
]
export function Observatory({ data, me, nick, act }: Info) {
  const { photos } = useWorld()
  const [place, pick] = useState<number | null>(null),
    [editing, edit] = useState(false)
  const s = data.stars.find((st) => st.place === place),
    image = photos.find((p) => p.file === s?.photo)
  function select(n: number) {
    pick(n)
    edit(false)
  }
  return (
    <div className="ystack">
      <div className="yart ysky">
        {skySpots.map(([x, y], i) => {
          const star = data.stars.find((st) => st.place === i)
          return (
            <button
              style={{ left: x + '%', top: y + '%' }}
              key={i}
              aria-label={star?.title || 'New star ' + (i + 1)}
              aria-pressed={i === place}
              onClick={() => select(i)}
            >
              {star ? <Star fill="#ffe39e" size={20} /> : <span>✧</span>}
            </button>
          )
        })}
      </div>
      <small>{data.stars.length} / 15 · Pick a star to keep a memory.</small>
      {place !== null && (!s || editing) ? (
        <form
          key={place}
          className="ystack"
          onSubmit={async (e) => {
            e.preventDefault()
            const form = new FormData(e.currentTarget)
            if (
              await act({
                kind: 'star',
                id: s?.id,
                place,
                title: form.get('title'),
                body: form.get('body'),
                date: form.get('date'),
                photo: Number(form.get('photo')) || null,
              })
            )
              edit(false)
          }}
        >
          <input
            name="title"
            required
            maxLength={64}
            defaultValue={s?.title}
            placeholder="Name this star"
            aria-label="Name this star"
            dir="auto"
          />
          <textarea
            name="body"
            maxLength={600}
            placeholder="What do you want to remember?"
            aria-label="Memory"
            defaultValue={s?.body}
            dir="auto"
          />
          <input name="date" type="date" defaultValue={s?.date} aria-label="Date" />
          <select name="photo" aria-label="Pick from our photos" defaultValue={image?.file || ''}>
            <option value="">No photo</option>
            {photos.map((p, i) => (
              <option value={p.file} key={p.file}>
                {p.caption || 'Photo ' + (i + 1)}
              </option>
            ))}
          </select>
          <button className="primary">Save star</button>
        </form>
      ) : s ? (
        <>
          <h3 dir="auto">{s.title}</h3>
          <small>
            {nick(s.by)} {s.date && ' · ' + s.date}
          </small>
          {image && <img alt={image.caption} className="giftImage" src={image.src} />}
          <p dir="auto">{s.body}</p>
          {me === s.by && (
            <div className="row">
              <button className="tab" onClick={() => edit(true)}>
                Edit
              </button>
              <button
                className="under"
                onClick={() => {
                  if (confirm('Remove this star?')) act({ kind: 'removeStar', id: s.id })
                }}
              >
                Remove
              </button>
            </div>
          )}
        </>
      ) : null}
      <div className="row">
        {data.stars.map((st) => (
          <button
            key={st.id}
            className={'tab ' + (place === st.place ? 'selected' : '')}
            onClick={() => select(st.place)}
          >
            {st.title}
          </button>
        ))}
      </div>
    </div>
  )
}
