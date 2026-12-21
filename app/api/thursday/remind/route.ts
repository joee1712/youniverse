import { timingSafeEqual } from 'node:crypto'
import { remind } from '../../../../server/push'
import { cairo } from '../../../../server/thursday'
import { reply, handle } from '../../../../server/store'

export const dynamic = 'force-dynamic'
export async function GET(req: Request) {
  const key = process.env.CRON_SECRET
  const expected = Buffer.from('Bearer ' + key)
  const auth = Buffer.from(req.headers.get('authorization') || '')
  if (!key || auth.length !== expected.length || !timingSafeEqual(auth,expected)) return reply({},401)
  const now = cairo()
  if (!now.thursday) return reply({ skipped:true })
  try {
    const result = await remind(now.day)
    return reply(result, result.failed ? 503 : 200)
  } catch (e) { return handle(e) }
}
