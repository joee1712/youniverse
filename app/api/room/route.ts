import { after } from 'next/server'
import { profiles } from '../../content'
import { pendingCall } from '../../../server/walkie-alert'
import { notifyPartner } from '../../../server/push'
import { presence, intent, mark, change, snapshot, type Extended } from '../../../server/together'
import { z } from 'zod'
import { guard, checkOrigin, commit, handle, read, reply } from '../../../server/store'
import { photoForm, putPhoto, retirePhoto } from '../../../server/map-photo'
const command = z.object({
  profile: z.enum([profiles[0], profiles[1]]),
  action: z.enum([
    'visit',
    'depart',
    'together',
    'hug',
    'thinking',
    'poll',
    'pulse',
    'release',
    'letter',
    'bouquet',
    'read',
    'places',
    'save',
    'delete',
  ]),
  repeat: z.boolean().optional(),
  thoughtId: z.string().uuid().optional(),
  presence: presence.optional(),
  event: intent.optional(),
  note: z.string().trim().max(300).default(''),
  id: z.number().int().optional(),
  memory: z
    .object({
      id: z.number().int().positive().optional(),
      title: z.string().trim().min(1).max(60),
      lat: z.number().min(-85).max(85),
      lng: z.number().min(-180).max(180),
      stamp: z.string().max(10),
      photo: z.number().int().positive().nullable(),
      mapImage: z.string().uuid().nullable().optional(),
    })
    .optional(),
})
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    const role = await guard()
    const upload = req.headers.get('content-type')?.startsWith('multipart/form-data') ? await photoForm(req) : null
    if (upload && typeof upload.details !== 'string') return reply({}, 400)
    const parsed = command.safeParse(upload ? JSON.parse(String(upload.details)) : await req.json())
    if (!parsed.success) return reply({ error: 'Check details' }, 400)
    const { profile, action, note, id, memory } = parsed.data
    if (role !== 'local' && profile !== (role === 'admin' ? profiles[0] : profiles[1])) return reply({}, 403)
    if (upload && (action !== 'save' || !memory || memory.photo !== null)) return reply({}, 400)
    let added: string | undefined
    const beat = parsed.data.presence
    const commandEvent = parsed.data.event
    if ((action === 'together' && !commandEvent) || (action === 'depart' && (!beat || beat.active)))
      return reply({}, 400)
    for (let i = 0; i < 6; i++) {
      const { doc, rev } = await read('activity')
      const { places = [], posts = [], users = [] } = doc,
        now = Date.now()
      if (['places', 'save', 'delete'].includes(action)) {
        if (action === 'places') return reply({ places })
        if (action === 'save' && memory) {
          const previous = places.find((p) => p.id === memory.id)
          if (memory.id && !previous) {
            await retirePhoto(added)
            return reply({ error: 'This memory was removed.' }, 404)
          }
          if (upload && !added) added = await putPhoto('shared', upload.file)
          // No client-supplied ID can attach a file from another place or a studio draft.
          const mapImage = added ?? (memory.photo || memory.mapImage === null ? null : previous?.mapImage ?? null)
          doc.places = [
            { ...memory, mapImage, note, id: memory.id || Math.max(now, (places[0]?.id || 0) + 1) },
            ...places.filter((p) => p.id !== memory.id),
          ]
        } else if (action === 'delete' && id) doc.places = places.filter((p) => p.id !== id)
        else return reply({}, 400)
        if (await commit('activity', rev, doc)) {
          const before = places.find(p => p.id === (action === 'save' ? memory?.id : id))?.mapImage
          if (before && !doc.places.some(p => p.mapImage === before)) await retirePhoto(before)
          return reply({ places: doc.places })
        }
        continue
      }
      const extra = doc as typeof doc & Extended
      if (action !== 'poll') {
        if (beat && (action === 'visit' || action === 'depart')) mark(extra, profile, beat, now)
        if (commandEvent && action === 'together') change(extra, profile, commandEvent, now)
        const self = users.find((p) => p.profile === profile) ?? { profile, seen: now, pulse: 0, linked: 0 }
        if (!users.includes(self)) users.push(self)
        if (action !== 'depart') self.seen = now
        if (action === 'pulse') {
          // Only the two current profiles count. Old names can still exist in saved rooms.
          const tapping = self as typeof self & { taps?: number; tapped?: number }
          if (!parsed.data.repeat) {
            tapping.taps = (tapping.taps ?? 0) + 1
            tapping.tapped = now
          }
          self.pulse = now
          const other = profile === profiles[0] ? profiles[1] : profiles[0]
          const partner = users.find((p) => p.profile === other)
          if (partner?.pulse && now - partner.pulse < 2600) {
            self.linked = partner.linked = now
          }
        }
        // A short tap must survive until the other device's next poll.
        // Older clients may still send release. The timestamp expires on its own.
        // Deduplicate retries of the same hold, even if two requests race the revision check.
        const thoughtId = action === 'thinking' ? parsed.data.thoughtId : undefined
        if (thoughtId && posts.some(p => p.kind === 'thinking' && p.sender === profile && p.thoughtId === thoughtId))
          return reply({ saved: thoughtId })
        if (action === 'letter' || action === 'bouquet' || action === 'hug' || action === 'thinking')
          posts.unshift({
            id: Math.max(now, (posts[0]?.id || 0) + 1),
            sent: now,
            note: action === 'thinking' ? '' : note,
            sender: profile,
            kind: action,
            ...(thoughtId ? { thoughtId } : {}),
            opened: null,
          })
        if (action === 'read')
          for (const p of posts) if (!p.opened && p.sender !== profile && p.id <= (id || 0)) p.opened = now
        if (!(await commit('activity', rev, { ...doc, users, posts }))) continue
        if (role !== 'local' && (action === 'letter' || action === 'hug' || action === 'bouquet' || action === 'thinking')) {
          after(async () => {
            try {
              await notifyPartner(role, action)
            } catch {
              console.warn('Push unavailable. The message was saved.')
            }
          })
        }
        if (thoughtId) return reply({ saved: thoughtId })
      }
      return reply({ now, users, ring: pendingCall(doc, profile, now), posts: posts.slice(0, 40), life: snapshot(extra, profile, now) })
    }
    await retirePhoto(added)
    return reply({ error: 'Try again' }, 409)
  } catch (e) {
    if (e instanceof SyntaxError) return reply({}, 400)
    return handle(e)
  }
}
