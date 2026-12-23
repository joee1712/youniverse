import { after } from 'next/server'
import { notifyPartner } from '../../../server/push'
import { recordCall } from '../../../server/walkie-alert'
import { profiles } from '../../content'
import { radio, radioRequest } from '../../../server/radio'
import { guard, checkOrigin, handle, reply } from '../../../server/store'
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    const role = await guard()
    const body = await req.text()
    if (body.length > 54000) return reply({}, 413)
    const parsed = radioRequest.safeParse(JSON.parse(body))
    if (!parsed.success) return reply({ error: 'Check your link or session details.' }, 400)
    if (role !== 'local' && parsed.data.profile !== profiles[role === 'admin' ? 0 : 1]) return reply({}, 403)
    const result = await radio(parsed.data)
    const { profile, action } = parsed.data
    if (action.type === 'voice' && (action.op === 'join' || action.op === 'leave')) {
      const at = Date.now()
      after(async () => {
        try {
          const ring = await recordCall(profile, action.tab, action.op === 'join', at)
          if (ring && role !== 'local') await notifyPartner(role, 'walkie')
        } catch {
          console.warn('Walkie alert unavailable. Voice is unaffected.')
        }
      })
    }
    return reply(result)
  } catch (error) {
    if (error instanceof SyntaxError) return reply({}, 400)
    return handle(error)
  }
}
