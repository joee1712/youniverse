import { profiles } from '../../content'
import { request, run } from '../../../server/play'
import { guard, checkOrigin, reply, handle } from '../../../server/store'
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    const role = await guard()
    const raw = await req.text()
    if (raw.length > 100000) return reply({ error: 'Please draw shorter strokes.' }, 413)
    const parsed = request.safeParse(JSON.parse(raw))
    if (!parsed.success) return reply({ error: 'Check the link, title or drawing.' }, 400)
    const r = parsed.data
    if (role !== 'local' && r.profile !== profiles[role === 'admin' ? 0 : 1])
      return reply({ error: 'Choose your own profile.' }, 403)
    const data = await run(r)
    return reply({ now: Date.now(), ...data })
  } catch (e) {
    if (e instanceof SyntaxError) return reply({}, 400)
    return handle(e)
  }
}
