import { z } from 'zod'
import { profiles } from '../app/content'
import { emptyMix, position, activeUntil, station, direct, audius, filename, youtubeId, watchUrl, type Signal } from '../app/radio/shared'
import { tunes } from './tunes'
import { Failure, visible, read } from './store'
import { load, change } from './play-store'
const tab = z.string().uuid()
export const radioRequest = z.object({
  profile: z.string().refine((s) => profiles.includes(s)),
  action: z.discriminatedUnion('type', [
    z.object({ type: z.literal('poll') }),
    z.object({ type: z.literal('lookup'), tab, query: z.string().trim().min(1).max(2048) }),
    z.object({ type: z.literal('seat'), tab, leave: z.boolean() }),
    z.object({
      type: z.literal('control'),
      tab,
      src: z.string().min(1).max(2048),
      name: z.string().trim().max(160).optional(),
      artist: z.string().trim().max(80).optional(),
      elapsed: z.number().min(0).max(86400),
      playing: z.boolean(),
      serial: z.number().int().nonnegative(),
    }),
    z.object({
      type: z.literal('voice'),
      tab,
      op: z.enum(['join', 'check', 'leave', 'sdp']),
      peer: tab.optional(),
      description: z.string().min(5).max(40000).optional(),
      received: z.boolean().optional(),
    }),
  ]),
})
type RequestData = z.infer<typeof radioRequest>
const emptyCall = () => ({
  members: {} as Record<string, { tab: string; seen: number; description?: string }>,
})
type Call = ReturnType<typeof emptyCall>
function servers(): RTCIceServer[] {
  const result: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }]
  const { YH_TURN_URL, YH_TURN_USERNAME: username, YH_TURN_CREDENTIAL: credential } = process.env
  const urls = (YH_TURN_URL || '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^turns?:\S+$/i.test(s))
  if (urls.length && username && credential) result.push({ urls, username, credential })
  return result
}
function drop(d: Call, id: string) {
  delete d.members[id]
  for (const member of Object.values(d.members)) delete member.description
}
async function voice(me: string, a: Extract<RequestData['action'], { type: 'voice' }>): Promise<Signal> {
  const other = profiles[Number(me === profiles[0])]
  const config =
    a.op === 'join' || a.op === 'check' ? (visible((await read('world')).doc).radio ?? station) : undefined
  if (config && !config.voice) throw new Failure('Walkie-talkie is off in the dashboard.', 403)
  const stale = (s: { seen: number }) => Date.now() - s.seen > 30000
  const current = a.op === 'check' ? (await load('voice', emptyCall))!.doc : null
  let doc: Call
  if (
    current &&
    current.members[me]?.tab === a.tab &&
    Date.now() - current.members[me].seen < 9000 &&
    !Object.values(current.members).some(stale)
  )
    doc = current
  else
    doc = (
      await change('voice', emptyCall, (d) => {
        for (const id of Object.keys(d.members)) if (stale(d.members[id])) drop(d, id)
        const own = d.members[me]
        if (a.op === 'leave') {
          if (own?.tab === a.tab) drop(d, me)
          return
        }
        if (a.op === 'join') {
          drop(d, me)
          d.members[me] = { tab: a.tab, seen: Date.now() }
          return
        }
        if (!own || own.tab !== a.tab) throw new Failure('Session ended. Tap Connect again.', 409)
        own.seen = Date.now()
        if (a.op === 'sdp') {
          if (!a.peer || d.members[other]?.tab !== a.peer) return
          if (
            !a.description?.startsWith('v=0') ||
            !a.description.includes('m=audio') ||
            a.description.includes('m=video')
          )
            throw new Failure('Invalid audio session.', 400)
          if (me !== profiles[0] && !d.members[other].description)
            throw new Failure('Waiting for a new offer.', 409)
          own.description = a.description
        } else if (a.op === 'check' && a.received && a.peer && a.peer === d.members[other]?.tab) {
          // Once a peer has accepted the remote description it can be discarded.
          delete d.members[other].description
        }
      })
    ).doc
  const partner = doc.members[other]
  return {
    peer: partner?.tab || '',
    description: a.received && a.peer === partner?.tab ? undefined : partner?.description,
    ...(a.op === 'join' ? { servers: servers(), limit: config?.seconds } : {}),
  }
}
export async function radio({ profile: me, action: a }: RequestData) {
  if (a.type === 'voice') return voice(me, a)
  if (a.type === 'lookup') {
    const current = (await load('radio', emptyMix))!.doc.seats[me]
    if (current?.tab !== a.tab || Date.now() - current.seen > 25000)
      throw new Failure('Join the listening room first.', 409)
    return tunes(a.query)
  }
  if (a.type === 'control') {
    const id = youtubeId(a.src)
    if (id) a.src = watchUrl(id)
    else if (!direct(a.src) && !audius(a.src)) throw new Failure('Choose a valid song link.', 400)
  }
  const row =
    a.type === 'poll'
      ? (await load('radio', emptyMix))!
      : await change('radio', emptyMix, (d) => {
          const now = Date.now()
          if (d.playing && activeUntil(d) < now) {
            d.elapsed = position(d, now)
            d.playing = false
            d.serial++
          }
          for (const [key, s] of Object.entries(d.seats)) if (now - s.seen > 25000) delete d.seats[key]
          if (a.type === 'seat') {
            if (!a.leave) d.seats[me] = { tab: a.tab, seen: now }
            else if (d.seats[me]?.tab === a.tab) {
              const played = position(d, now)
              delete d.seats[me]
              if (!Object.keys(d.seats).length && d.playing) {
                d.elapsed = played
                d.playing = false
                d.serial++
              }
            }
          }
          if (a.type === 'control') {
            if (d.seats[me]?.tab !== a.tab || now - d.seats[me].seen > 25000)
              throw new Failure('Join the listening room first.', 409)
            if (d.serial !== a.serial) throw new Failure('The track just changed. Try again.', 409)
            Object.assign(d, {
              src: a.src,
              name: youtubeId(a.src) ? a.name || (a.src === d.src && d.name) || 'YouTube' : audius(a.src) ? a.name || (a.src === d.src && d.name) || 'Audius' : filename(a.src),
              artist: audius(a.src) ? a.artist ?? (a.src === d.src ? d.artist || '' : '') : '',
              elapsed: a.elapsed,
              playing: a.playing,
              at: now,
              serial: d.serial + 1,
            })
          }
        })
  return { ...row, now: Date.now() }
}
