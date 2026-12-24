import { z } from 'zod'
import { Failure } from './store'
import { currentPet, prices } from '../app/daily/pet-model'
import { profiles } from '../app/content'
import {
  type Life,
  type Snapshot,
  emptyLife,
  dayInCairo,
  roomTTL,
  drinks,
  seeds,
} from '../app/together/model'

type Session = { tab: string; profile: string; seq: number; at: number; active: boolean }
export type Extended = { life?: Life; presence?: Session[] }
const int = (n: number) => z.number().int().min(0).max(n)
const txt = (n: number) => z.string().trim().min(1).max(n)
const id = z.number().int().positive()
export const presence = z.object({ tab: z.string().uuid(), seq: id, active: z.boolean() })
export const intent = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('petName'), name: txt(24) }),
  z.object({ kind: z.literal('care'), action: z.enum(['feed','water','play']) }),
  z.object({ kind: z.literal('collar'), choice: int(3) }),
  z.object({ kind: z.literal('toy'), choice: int(2) }),
  z.object({
    kind: z.literal('look'),
    look: z.object({
      hair: int(3),
      tint: int(4),
      skin: int(3),
      top: int(5),
      style: int(2),
      hat: int(3),
      visible: z.boolean(),
    }),
  }),
  z.object({ kind: z.literal('note'), id: id.optional(), body: txt(240), color: int(4) }),
  z.object({ kind: z.literal('removeNote'), id }),
  z.object({ kind: z.literal('drink'), drink: int(drinks.length - 1) }),
  z.object({ kind: z.literal('ask'), question: txt(180), previous: id.nullable() }),
  z.object({ kind: z.literal('answer'), body: txt(320), id }),
  z.object({ kind: z.literal('end'), id }),
  z.object({ kind: z.literal('plant'), slot: int(2), seed: int(seeds.length - 1) }),
  z.object({ kind: z.literal('water'), id }),
  z.object({ kind: z.literal('replant'), id, seed: int(seeds.length - 1) }),
  z.object({
    kind: z.literal('star'),
    id: id.optional(),
    title: txt(64),
    body: z.string().trim().max(600),
    date: z.string().regex(/^(?:\d{4}-\d{2}-\d{2})?$/),
    photo: id.nullable(),
    place: int(14),
  }),
  z.object({ kind: z.literal('removeStar'), id }),
])

// Keep each tab separate. Late leave beacons must not evict a newer visit.
export function mark(doc: Extended, profile: string, heartbeat: z.infer<typeof presence>, now: number) {
  const entries = (doc.presence || []).filter((s) => now - s.at < 90000)
  const old = entries.find((s) => s.profile === profile && s.tab === heartbeat.tab)
  if (old && old.seq >= heartbeat.seq) return
  doc.presence = [{ ...heartbeat, profile, at: now }, ...entries.filter((s) => s !== old)].slice(0, 32)
}
export function snapshot(doc: Extended, profile: string, now: number): Snapshot {
  const l = doc.life || emptyLife()
  const here = profiles.filter(
    (p) =>
      l.looks[p]?.visible !== false &&
      doc.presence?.some((s) => s.profile === p && s.active && now - s.at < roomTTL),
  )
  const round = l.round
  const hidden = round && !profiles.every((p) => !!round.answers[p])
  return {
    ...l,
    pet: currentPet(l.pet, now),
    here,
    today: dayInCairo(now),
    round: hidden
      ? { ...round, answers: round.answers[profile] ? { [profile]: round.answers[profile] } : {} }
      : round,
  }
}
function check(ok: unknown, reason = 'This changed on the other screen. Please try again.'): asserts ok {
  if (!ok) throw new Failure(reason, 409)
}
export function change(doc: Extended, profile: string, event: z.infer<typeof intent>, now: number) {
  const l = (doc.life ??= emptyLife())
  const r = l.round
  const today = dayInCairo(now)
  const newId = Math.max(
    now,
    ...l.notes.map((n) => n.id + 1),
    ...l.stars.map((n) => n.id + 1),
    ...l.plots.map((n) => n.id + 1),
    (r?.id || 0) + 1,
  )
  switch (event.kind) {
    case 'care':
    case 'petName':
    case 'collar':
    case 'toy': {
      const p = currentPet(l.pet, now)
      if (event.kind === 'petName') p.name = event.name
      if (event.kind === 'collar') p.accessory = event.choice
      if (event.kind === 'toy') {
        if (!p.owned.includes(event.choice)) {
          const price = prices[event.choice]
          check(p.hearts >= price, 'Earn more hearts first.')
          p.hearts -= price
          p.owned.push(event.choice)
        }
        p.toy = event.choice
      }
      if (event.kind === 'care') {
        if (p.rewardDay !== today) {
          p.rewardDay = today
          p.earned = []
        }
        const key = profile + ':' + event.action
        if (!p.earned.includes(key)) {
          p.earned.push(key)
          p.hearts++
        }
        const meter = event.action === 'feed' ? 'food' : event.action === 'water' ? 'water' : 'joy'
        p[meter] = Math.min(100, p[meter] + 35)
        p.last = { by: profile, at: now, action: event.action }
      }
      l.pet = p
      break
    }
    case 'look':
      l.looks[profile] = event.look
      break
    case 'note': {
      if (event.id) check(l.notes.some((n) => n.id === event.id && n.by === profile))
      else check(l.notes.length < 30, 'The board is full. Remove one of your notes first.')
      l.notes = [
        { id: event.id || newId, by: profile, body: event.body, color: event.color },
        ...l.notes.filter((n) => n.id !== event.id),
      ]
      break
    }
    case 'removeNote':
      check(l.notes.some((n) => n.id === event.id && n.by === profile))
      l.notes = l.notes.filter((n) => n.id !== event.id)
      break
    case 'drink':
      l.drinks[profile] = event.drink
      break
    case 'ask':
      check((r?.id ?? null) === event.previous && (!r || profiles.every((p) => !!r.answers[p])))
      l.round = { by: profile, id: newId, question: event.question, answers: {} }
      break
    case 'answer':
      check(r && r.id === event.id && !r.answers[profile])
      r.answers[profile] = event.body
      break
    case 'end':
      check(r && r.id === event.id && r.by === profile)
      delete l.round
      break
    case 'plant':
      check(!l.plots.some((p) => p.slot === event.slot))
      l.plots.push({ id: newId, slot: event.slot, kind: event.seed, count: 0, days: {}, by: profile })
      break
    case 'water': {
      const p = l.plots.find((p) => p.id === event.id)
      check(p && p.count < 4)
      check(p.days[profile] !== today, 'Already watered today. Come back tomorrow!')
      p.days[profile] = today
      p.count++
      break
    }
    case 'replant': {
      const p = l.plots.find((p) => p.id === event.id)
      check(p && p.count === 4)
      Object.assign(p, { id: newId, kind: event.seed, count: 0, days: {}, by: profile })
      break
    }
    case 'star': {
      if (event.id) check(l.stars.some((s) => s.id === event.id && s.by === profile))
      check(
        !l.stars.some((s) => s.place === event.place && s.id !== event.id),
        'That star is taken. Choose another.',
      )
      l.stars = [
        {
          id: event.id || newId,
          by: profile,
          title: event.title,
          body: event.body,
          photo: event.photo,
          date: event.date,
          place: event.place,
        },
        ...l.stars.filter((s) => s.id !== event.id),
      ]
      break
    }
    case 'removeStar':
      check(l.stars.some((s) => s.id === event.id && s.by === profile))
      l.stars = l.stars.filter((s) => s.id !== event.id)
      break
  }
}
