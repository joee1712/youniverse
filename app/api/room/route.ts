import { after } from 'next/server'
import { profiles } from '../../content'
import { notifyPartner } from '../../../server/push'
import { presence, intent, mark, change, snapshot, type Extended } from '../../../server/together'
import { z } from 'zod'
import { guard, checkOrigin, commit, handle, read, reply } from '../../../server/store'
const command = z.object({
  profile: z.enum([profiles[0], profiles[1]]),
  action: z.enum([
    'visit',
    'depart',
    'together',
    'hug',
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
    })
    .optional(),
})
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    const role = await guard()
    const parsed = command.safeParse(await req.json())
    if (!parsed.success) return reply({ error: 'Check details' }, 400)
    const { profile, action, note, id, memory } = parsed.data
    if (role !== 'local' && profile !== (role === 'admin' ? profiles[0] : profiles[1])) return reply({}, 403)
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
          if (memory.id && !places.some((p) => p.id === memory.id)) return reply({}, 404)
          doc.places = [
            { ...memory, note, id: memory.id || now },
            ...places.filter((p) => p.id !== memory.id),
          ]
        } else if (action === 'delete' && id) doc.places = places.filter((p) => p.id !== id)
        else return reply({}, 400)
        if (await commit('activity', rev, doc)) return reply({ places: doc.places })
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
          self.pulse = now
          if (users.length === 2 && users.every((p) => now - p.pulse < 4200) && now - self.linked > 7000)
            users.forEach((p) => (p.linked = now))
        }
        if (action === 'release') self.pulse = 0
        if (action === 'letter' || action === 'bouquet' || action === 'hug')
          posts.unshift({
            id: Math.max(now, (posts[0]?.id || 0) + 1),
            sent: now,
            note,
            sender: profile,
            kind: action,
            opened: null,
          })
        if (action === 'read')
          for (const p of posts) if (!p.opened && p.sender !== profile && p.id <= (id || 0)) p.opened = now
        if (!(await commit('activity', rev, { ...doc, users, posts }))) continue
        if (role !== 'local' && (action === 'letter' || action === 'hug' || action === 'bouquet')) {
          after(async () => {
            try {
              await notifyPartner(role, action)
            } catch {
              console.warn('Push unavailable. The message was saved.')
            }
          })
        }
      }
      return reply({ now, users, posts: posts.slice(0, 40), life: snapshot(extra, profile, now) })
    }
    return reply({ error: 'Try again' }, 409)
  } catch (e) {
    return handle(e)
  }
}
