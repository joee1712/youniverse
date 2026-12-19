import { checkOrigin, handle, login, read, ready, reply, roleOf, supa } from '../../../server/store'
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    if (!ready) return reply({ error: 'أكمل إعداد Supabase على السيرفر.' }, 503)
    const { email, password } = await req.json()
    if (typeof email !== 'string' || typeof password !== 'string' || password.length > 512)
      return reply({}, 400)
    const { data, error } = await supa().auth.signInWithPassword({ email: email.trim(), password })
    const role = data.user && roleOf(data.user.id)
    if (
      error ||
      !role ||
      !data.user ||
      !data.user.email_confirmed_at ||
      (role === 'partner' && (await read('world')).doc.published?.paused)
    )
      return reply({ error: 'راجع بيانات الدخول وصلاحية الحساب.' }, 401)
    await login(data.user.id)
    return reply({ role })
  } catch (e) {
    return handle(e)
  }
}
