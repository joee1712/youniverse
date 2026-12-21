import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { profiles } from '../app/content'
import {
  source,
  blank,
  newNight,
  position,
  turn,
  until,
  publicLines,
  currentFilm,
  lease,
  reactions,
  type Gallery,
  type Board,
  type Night,
  type Source,
} from '../app/play/shared'
import { Failure, read, visible } from './store'
import { change, load } from './play-store'

const id = z.string().uuid()
const ms = z.number().int().nonnegative()
const title = z.string().trim().max(140)
const duration = z.number().positive().max(86400)
const point = z.number().int().min(0).max(1000)
const stroke = z.object({
  id,
  color: z.number().int().min(0).max(7),
  w: z.number().int().min(1).max(70),
  stamp: z.number().int().min(-1).max(3),
  points: z
    .array(point)
    .min(2)
    .max(2400)
    .refine((p) => p.length % 2 === 0),
})
const action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('poll') }),
  z.object({ type: z.literal('add'), link: z.string().max(2048), title, save: z.boolean() }),
  z.object({ type: z.literal('local'), title, duration }),
  z.object({ type: z.literal('select'), id }),
  z.object({ type: z.literal('bookmark'), id, saved: z.boolean() }),
  z.object({ type: z.literal('rate'), id, value: z.number().int().min(1).max(5) }),
  z.object({ type: z.literal('ready'), duration }),
  z.object({
    type: z.literal('control'),
    op: z.enum(['pause', 'play', 'seek', 'end']),
    at: z.number().min(0).max(86400),
  }),
  z.object({ type: z.literal('presence'), op: z.enum(['leave', 'renew']) }),
  z.object({ type: z.literal('say'), id, body: z.string().trim().min(1).max(240), reaction: z.boolean() }),
  z.object({
    type: z.literal('new'),
    mode: z.enum(['free', 'relay', 'blind']),
    prompt: z.string().trim().max(80),
    revision: ms,
  }),
  z.object({ type: z.literal('ink'), lines: z.array(stroke).min(1).max(20) }),
  z.object({ type: z.literal('edit'), op: z.enum(['undo', 'redo', 'done', 'pass', 'start']) }),
  z.object({ type: z.literal('save'), title, revision: ms }),
  z.object({ type: z.literal('hang'), id: z.union([id, z.literal('')]) }),
  z.object({ type: z.literal('remove'), id }),
])
export const request = z.object({
  profile: z.enum([profiles[0], profiles[1]]),
  area: z.enum(['board', 'cinema', 'gallery', 'wall']),
  tab: id,
  since: z.number().int().min(-1).default(-1),
  session: ms.default(0),
  action,
})
type Input = z.infer<typeof request>
const gallery = (): Gallery => ({ items: [], wall: '' })
function check(ok: unknown, message = 'The room changed. Please try again.'): asserts ok {
  if (!ok) throw new Failure(message, 409)
}
function settle(n: Night, t: number) {
  const f = currentFilm(n)
  if (!f) return
  if (n.playing && (until(n) < t || (f.duration && position(n, t) >= f.duration))) {
    f.seconds = position(n, t)
    n.playing = false
    if (f.seconds >= f.duration && f.duration) n.ready = {}
  }
  for (const p of profiles) if (n.ready[p]?.at < t - lease) delete n.ready[p]
}
function freeze(n: Night, t: number) {
  const f = currentFilm(n)
  if (f) f.seconds = position(n, t)
  n.playing = false
}
function choose(n: Night, id: string, t: number) {
  freeze(n, t)
  n.current = id
  n.ready = {}
  n.start = 0
  n.session++
  const f = currentFilm(n)!
  if (f.duration && f.seconds >= f.duration - 0.3) f.seconds = 0
}
function movie(n: Night, r: Input, custom?: Source) {
  const { profile: me, tab, action: a } = r,
    t = Date.now()
  settle(n, t)
  if (a.type === 'bookmark' || a.type === 'rate' || a.type === 'select') {
    const f = n.films.find((f) => f.id === a.id)
    check(f)
    if (a.type === 'bookmark') f.saved = a.saved
    else if (a.type === 'rate') {
      check(f.watched)
      f.ratings[me] = a.value
    } else choose(n, a.id, t)
    return
  }
  if (a.type === 'add' || a.type === 'local') {
    check(custom)
    if (a.type === 'local')
      check(r.session === n.session, 'The selected movie changed. Choose your file again.')
    let f = n.films.find((f) => f.src === custom.src && f.kind === custom.kind && f.kind !== 'local')
    if (!f) {
      n.films = n.films.filter((f) => f.saved || f.watched || f.id === n.current)
      if (n.films.length >= 80) {
        const last = [...n.films].reverse().find((f) => !f.saved && f.id !== n.current)
        check(last, 'Watchlist full. Remove a bookmark first.')
        n.films = n.films.filter((f) => f.id !== last.id)
      }
      f = {
        ...custom,
        id: randomUUID(),
        at: t,
        saved: false,
        ratings: {},
        seconds: 0,
        duration: a.type === 'local' ? a.duration : 0,
      }
      n.films.unshift(f)
    }
    if (a.type === 'add' && a.save) f.saved = true
    else choose(n, f.id, t)
    return
  }
  if (a.type === 'say') {
    check(!a.reaction || reactions.includes(a.body))
    if (!n.chat.some((m) => m.id === a.id))
      n.chat = [...n.chat, { sender: me, at: t, body: a.body, reaction: a.reaction, id: a.id }].slice(-60)
    return
  }
  const film = currentFilm(n)
  check(film && r.session === n.session, 'A different movie is now selected.')
  const mine = n.ready[me]?.tab === tab
  if (a.type === 'presence') {
    if (!mine) return
    if (a.op === 'leave') {
      freeze(n, t)
      delete n.ready[me]
    } else n.ready[me].at = t
  } else if (a.type === 'ready') {
    check(
      !film.duration || Math.abs(film.duration - a.duration) < 2,
      'Durations differ. Select the same cut on both phones.',
    )
    if (!film.duration) film.duration = a.duration
    n.ready[me] = { at: t, tab }
    if (until(n) > t && !n.playing) {
      if (film.seconds >= film.duration - 0.3) film.seconds = 0
      n.playing = true
      n.start = t + 3000
      film.watched = t
      film.saved = false
    }
  } else if (a.type === 'control') {
    check(mine && until(n) > t, 'Both viewers must be ready.')
    const at = Math.min(film.duration, a.at)
    if (a.op === 'pause') {
      n.playing = false
      film.seconds = at
    }
    if (a.op === 'play' || a.op === 'seek') {
      film.seconds = a.op === 'play' && at >= film.duration - 0.3 ? 0 : at
      n.start = t
      if (a.op === 'play') n.playing = true
    }
    if (a.op === 'end') {
      film.seconds = film.duration
      n.playing = false
      n.ready = {}
    }
  } else throw new Failure('Unknown cinema action.')
}

function draw(b: Board, r: Input) {
  const { profile: me, action: a } = r,
    t = Date.now()
  check(b.round === r.session, 'A new drawing has started.')
  if (a.type === 'new') {
    Object.assign(b, blank(), { round: b.round + 1, mode: a.mode, prompt: a.prompt, first: me })
    return
  }
  if (b.mode === 'blind') check(!b.done.includes(me), 'Waiting for both drawings.')
  if (b.mode === 'relay') {
    if (a.type === 'edit' && a.op === 'start' && !b.start) {
      b.start = t
      return
    }
    check(b.start && turn(b, t, profiles) === me, 'It’s your partner’s turn.')
  }
  if (a.type === 'ink') {
    for (const l of a.lines) {
      const line = b.lines.find((s) => s.id === l.id)
      if (line) {
        check(line.by === me)
        if (!line.undone && line.points.length < l.points.length) {
          line.points = l.points
          line.at = t
        }
      } else {
        b.lines = b.lines.filter((s) => s.by !== me || !s.undone)
        b.lines.push({ ...l, by: me, at: t })
      }
    }
    check(
      b.lines.length <= 450 && b.lines.reduce((total, l) => total + l.points.length, 0) <= 52000,
      'Canvas full. Save it and start a new one.',
    )
  } else if (a.type === 'edit') {
    if (a.op === 'done') {
      check(b.mode === 'blind' && b.lines.some((l) => l.by === me && !l.undone), 'Draw something first.')
      b.done.push(me)
      b.revealed = b.done.length === 2
    } else if (a.op === 'pass') {
      check(b.mode === 'relay')
      b.first = profiles.find((p) => p !== me)!
      b.start = t
    } else {
      check(a.op !== 'start')
      const redo = a.op === 'redo'
      const line = (redo ? b.lines : [...b.lines].reverse()).find((l) => l.by === me && !!l.undone === redo)
      if (line) line.undone = !redo
    }
  } else throw new Failure('Unknown drawing action.')
}

export async function run(r: Input) {
  const { area, action: a, profile: me, since } = r
  if (area === 'cinema') {
    let src: Source | undefined
    if (a.type === 'add') {
      if (a.link.startsWith('/api/media?id=')) {
        const film = visible((await read('world')).doc).films.find((f) => f.src === a.link)
        check(film, 'Choose a published video.')
        src = { kind: 'direct', title: film.name, src: film.src }
      } else {
        try {
          src = source(a.link, a.title)
        } catch (e) {
          throw new Failure((e as Error).message)
        }
      }
    }
    if (a.type === 'local') src = { kind: 'local', src: '', title: a.title || 'Our local movie' }
    const row =
      a.type === 'poll'
        ? await load('cinema', newNight, since)
        : await change('cinema', newNight, (n) => movie(n, r, src))
    if (row) settle(row.doc, Date.now())
    return row
  }
  if (area === 'board') {
    const row =
      a.type === 'poll'
        ? await load('board', blank, since)
        : await change('board', blank, (b, rev) => {
            if (a.type === 'new') check(rev === a.revision, 'The drawing changed. Check before replacing it.')
            draw(b, r)
          })
    if (row) row.doc.lines = publicLines(row.doc, me)
    return row
  }
  if (a.type === 'poll') {
    const row = await load('gallery', gallery, since)
    if (row && area === 'wall') row.doc.items = row.doc.items.filter((item) => item.id === row.doc.wall)
    return row
  }
  check(area === 'gallery')
  if (a.type === 'save') {
    const board = await load('board', blank)
    check(board?.rev === a.revision, 'The drawing changed. Please save again.')
    const b = board.doc
    check(b.mode !== 'blind' || b.revealed, 'Both drawings must be finished.')
    const lines = b.lines.filter((l) => !l.undone)
    check(lines.length, 'Draw something first.')
    return change('gallery', gallery, (g) => {
      check(g.items.length < 24, 'Album full. Download a PNG and remove a saved picture first.')
      g.items.unshift({
        id: randomUUID(),
        mode: b.mode,
        prompt: b.prompt,
        title: a.title || b.prompt || 'Untitled',
        at: Date.now(),
        lines,
      })
      check(
        JSON.stringify(g).length <= 1800000,
        'Album full. Download a PNG and remove a saved picture first.',
      )
    })
  }
  return change('gallery', gallery, (g) => {
    if (a.type === 'hang') {
      check(!a.id || g.items.some((i) => i.id === a.id))
      g.wall = a.id
    } else if (a.type === 'remove') {
      g.items = g.items.filter((i) => i.id !== a.id)
      if (g.wall === a.id) g.wall = ''
    } else throw new Failure('Unknown gallery action.')
  })
}
