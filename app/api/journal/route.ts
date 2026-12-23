import { z } from 'zod'
import { checkOrigin, guard, reply, handle, Failure } from '../../../server/store'
import { load, change } from '../../../server/play-store'
import { profiles } from '../../content'

const page = z.number().int().positive()
const command = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('read'),
    profile: z.string(),
    page: page.optional(),
    since: z.number().int().nonnegative().optional(),
  }),
  z.object({ action: z.literal('new'), profile: z.string(), page }),
  z.object({
    action: z.literal('write'),
    profile: z.string(),
    page,
    version: z.number().int().nonnegative(),
    text: z.string().max(5000),
  }),
])
const sheet = () => ({ created: 0, entries: profiles.map(() => ({ text: '', version: 0 })) })
const empty = () => ({ pages: [sheet()] })
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    const role = await guard()
    if (Number(req.headers.get('content-length')) > 34000) return reply({}, 413)
    const parsed = command.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return reply({}, 400)
    const cmd = parsed.data,
      who = profiles.indexOf(cmd.profile)
    if (who < 0 || (role !== 'local' && who !== (role === 'admin' ? 0 : 1))) return reply({}, 403)
    const row =
      cmd.action === 'read'
        ? await load('journal', empty, cmd.since)
        : await change('journal', empty, (doc) => {
            const current = doc.pages[cmd.page - 1]
            if (!current) throw new Failure('No such page', 404)
            if (cmd.action === 'new') {
              // Replaying the same request opens the same page, even after a network retry.
              if (doc.pages.length > cmd.page) return
              if (!current.entries.some((e) => e.text.trim())) throw new Failure('Write something first', 400)
              doc.pages.push(sheet())
            } else {
              const own = current.entries[who]
              if (own.text === cmd.text) return
              if (own.version !== cmd.version) throw new Failure('This entry changed on another device.', 409)
              current.created ||= Date.now()
              current.entries[who] = { text: cmd.text, version: own.version + 1 }
            }
          })
    if (!row) return reply({ unchanged: true })
    const count = row.doc.pages.length
    const number = cmd.action === 'new' ? cmd.page + 1 : (cmd.page ?? count)
    const data = row.doc.pages[number - 1]
    if (!data) return reply({}, 404)
    return reply({ ...data, page: number, count, rev: row.rev })
  } catch (error) {
    return handle(error)
  }
}
