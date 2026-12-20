import { cookies } from 'next/headers'
import { z } from 'zod'
import { checkOrigin, cookie, guard, handle, reply } from '../../../server/store'
import { configure, sessionHash, subscription } from '../../../server/push'

export const runtime = 'nodejs'
const body = z.object({
  action: z.enum(['setup', 'enable', 'disable', 'test']),
  subscription: subscription.optional(),
})
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    const origin = req.headers.get('origin')
    if (
      !origin ||
      !origin.startsWith('https://') ||
      !req.headers.get('content-type')?.startsWith('application/json')
    )
      return reply({ error: 'Secure connection required' }, 403)
    const role = await guard()
    const token = (await cookies()).get(cookie)?.value
    if (role === 'local' || !token) return reply({ error: 'Sign in on the live site first' }, 403)
    const input = body.safeParse(await req.json().catch(() => null))
    if (!input.success) return reply({ error: 'Unsupported push subscription' }, 400)
    return reply(
      await configure(role, sessionHash(token), origin, input.data.action, input.data.subscription),
    )
  } catch (e) {
    return handle(e)
  }
}
