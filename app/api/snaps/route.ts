import { z } from 'zod'
import { checkOrigin, Failure, guard, handle, reply } from '../../../server/store'
import { load, change } from '../../../server/play-store'
import { getPhoto, photoForm, putPhoto, retirePhoto } from '../../../server/map-photo'
import { dayInCairo } from '../../together/model'
import { profiles } from '../../content'

type Pair = [string | null, string | null]
type Album = { days: Record<string, Pair> }
const empty = (): Album => ({ days: {} })
const date = z.iso.date()
const command = z.discriminatedUnion('action', [
  z.object({ action: z.literal('list'), profile: z.string() }),
  z.object({ action: z.literal('share'), profile: z.string(), day: date }),
  z.object({ action: z.literal('withdraw'), profile: z.string(), day: date }),
])

// Never expose object names. Only completed pairs can be read through GET.
function list(album: Album, slot: number, rev: number) {
  const today = dayInCairo(Date.now())
  const current = album.days[today]
  const dates = Object.keys(album.days).sort().reverse()
  return reply({
    today,
    rev,
    own: !!current?.[slot],
    other: !!current?.[1 - slot],
    days: dates.filter((d) => album.days[d].every(Boolean)),
    missed: dates.filter((d) => d < today && album.days[d][slot] && !album.days[d][1 - slot]),
  })
}

export async function POST(req: Request) {
  let uploaded: string | undefined
  try {
    checkOrigin(req)
    const role = await guard()
    const form = req.headers.get('content-type')?.startsWith('multipart/form-data')
      ? await photoForm(req)
      : null
    if (form && typeof form.details !== 'string') return reply({}, 400)
    const parsed = command.safeParse(form ? JSON.parse(String(form.details)) : await req.json())
    if (!parsed.success) return reply({}, 400)
    const cmd = parsed.data,
      slot = profiles.indexOf(cmd.profile)
    if (slot < 0 || (role !== 'local' && slot !== (role === 'admin' ? 0 : 1))) return reply({}, 403)
    if ((cmd.action === 'share') !== !!form) return reply({}, 400)
    if (cmd.action === 'list') {
      const row = (await load('snaps', empty))!
      return list(row.doc, slot, row.rev)
    }
    if (cmd.action === 'share' && cmd.day !== dayInCairo(Date.now()))
      throw new Failure('A new day has started. Choose a new photo.', 409)
    if (form) uploaded = await putPhoto('snaps', form.file)
    let retired: string | null = null
    const row = await change('snaps', empty, (album) => {
      const pair = album.days[cmd.day] ?? [null, null]
      if (cmd.action === 'share') {
        if (cmd.day !== dayInCairo(Date.now()))
          throw new Failure('A new day has started. Choose a new photo.', 409)
        if (pair[slot]) throw new Failure('You already shared a snap today.', 409)
        pair[slot] = uploaded!
        album.days[cmd.day] = pair
      } else {
        if (!pair[slot] || pair[1 - slot]) throw new Failure('This page has changed. Check your album.', 409)
        retired = pair[slot]
        delete album.days[cmd.day]
      }
    })
    uploaded = undefined
    if (retired) await retirePhoto(retired, 'snaps')
    return list(row.doc, slot, row.rev)
  } catch (e) {
    // Do not remove a committed image on an ambiguous network error.
    if (uploaded && e instanceof Failure && e.status === 409) await retirePhoto(uploaded, 'snaps')
    if (e instanceof SyntaxError) return reply({}, 400)
    return handle(e)
  }
}

export async function GET(req: Request) {
  try {
    await guard()
    const q = new URL(req.url).searchParams
    const day = date.safeParse(q.get('day')),
      slot = q.get('slot')
    if (!day.success || (slot !== '0' && slot !== '1')) return reply({}, 400)
    const row = await load('snaps', empty)
    const pair = row?.doc.days[day.data]
    if (!pair?.[0] || !pair[1]) return reply({}, 404)
    const bytes = await getPhoto('snaps', pair[slot]!)
    if (!bytes) return reply({}, 404)
    return new Response(bytes, {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (e) {
    return handle(e)
  }
}
