import { profiles } from '../../content'
import { box, request } from '../../../server/thursday'
import { guard, checkOrigin, reply, handle } from '../../../server/store'
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    const role = await guard()
    const body = await req.text()
    if (body.length > 4096) return reply({},413)
    const parsed = request.safeParse(JSON.parse(body))
    if (!parsed.success) return reply({error:'Check the note and try again.'},400)
    if (role !== 'local' && parsed.data.profile !== profiles[role === 'admin' ? 0 : 1]) return reply({},403)
    return reply(await box(parsed.data))
  } catch (e) {
    if (e instanceof SyntaxError) return reply({},400)
    return handle(e)
  }
}
