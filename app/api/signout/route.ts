import { checkOrigin, handle, logout } from '../../../server/store'
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    await logout()
    return new Response(null, { status: 303, headers: { Location: '/login' } })
  } catch (e) {
    return handle(e)
  }
}
