import { createClient } from '@supabase/supabase-js'
import { randomBytes, createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { defaults } from './defaults'
import type { World } from '../app/world'
import type { Post, Visitor, Place } from '../app/content'

export const local =
  process.env.NODE_ENV === 'development' &&
  !process.env.VERCEL &&
  !process.env.SUPABASE_URL &&
  !process.env.SUPABASE_SECRET_KEY
export const ready = !!(
  process.env.SUPABASE_URL &&
  process.env.SUPABASE_SECRET_KEY &&
  process.env.YH_OWNER_ID
)
export const root = join(process.cwd(), '.local-data')
export function supa() {
  if (!ready) throw new Error('Missing Supabase configuration')
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  })
}
export type WorldRow = { draft?: World; published?: World; saved?: number; released?: number }
type Activity = { users?: Visitor[]; posts?: Post[]; places?: Place[] }
type Docs = { world: WorldRow; activity: Activity }
export class Failure extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}
export function reply(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } })
}
export function handle(e: unknown) {
  if (e instanceof Failure) return reply({ error: e.message }, e.status)
  console.error('Storage request failed', (e as { code?: string })?.code || 'unknown')
  return reply({ error: 'تعذّر الاتصال بالتخزين. راجع إعدادات المشروع وحاول تاني.' }, 503)
}
export function checkOrigin(req: Request) {
  const origin = req.headers.get('origin')
  if (
    req.headers.get('sec-fetch-site') === 'cross-site' ||
    (origin && new URL(origin).host !== req.headers.get('host'))
  )
    throw new Failure('Invalid origin', 403)
}
export async function read<K extends keyof Docs>(key: K): Promise<{ rev: number; doc: Docs[K] }> {
  if (local) {
    try {
      return JSON.parse(await readFile(join(root, key + '.json'), 'utf8'))
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { rev: 0, doc: {} }
      throw e
    }
  }
  const { data, error } = await supa().from('yh_data').select('rev,doc').eq('id', key).single()
  if (error) throw error
  return data
}
// Compare revisions to avoid overwriting a newer edit from another device.
let queue = Promise.resolve(true)
export async function commit<K extends keyof Docs>(key: K, rev: number, doc: Docs[K]) {
  const row = { doc, rev: rev + 1 }
  if (local) {
    const job = queue.then(async () => {
      if ((await read(key)).rev !== rev) return false
      await mkdir(root, { recursive: true })
      const dest = join(root, key + '.json')
      await writeFile(dest + '.tmp', JSON.stringify(row))
      await rename(dest + '.tmp', dest)
      return true
    })
    queue = job.catch(() => false)
    return job
  }
  const { data, error } = await supa().from('yh_data').update(row).eq('id', key).eq('rev', rev).select('rev')
  if (error) throw error
  return !!data.length
}
export function visible(doc: WorldRow, preview = false): World {
  const w = doc.published || defaults
  return preview
    ? doc.draft || w
    : { ...w, gifts: w.gifts.filter((g) => !g.when || Date.parse(g.when) <= Date.now()) }
}
export type Role = 'admin' | 'partner' | 'local'
export const cookie = 'yh_session'
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
export function roleOf(id: string) {
  return id === process.env.YH_OWNER_ID ? 'admin' : id && id === process.env.YH_PARTNER_ID ? 'partner' : null
}
export async function identify(): Promise<Role | null> {
  if (local) {
    const host = (await headers()).get('host') || ''
    return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) ? 'local' : null
  }
  const s = (await cookies()).get(cookie)?.value
  if (!ready || !s) return null
  const { data, error } = await supa()
    .from('yh_sessions')
    .select('account')
    .eq('digest', digest(s))
    .gt('expires_at', new Date().toISOString())
    .maybeSingle()
  if (error) throw error
  const role = data && roleOf(data.account)
  if (role === 'partner' && (await read('world')).doc.published?.paused) return null
  return role
}
export async function guard(admin = false) {
  const role = await identify()
  if (!role || (admin && role === 'partner')) throw new Failure('Access denied', role ? 403 : 401)
  return role
}
export async function access(admin = false) {
  const role = await identify()
  if (!role) redirect(admin ? '/login?admin=1' : '/login')
  if (admin && role === 'partner') redirect('/')
  return role
}
export async function login(account: string) {
  const token = randomBytes(32).toString('base64url'),
    maxAge = 86400 * 7
  const db = supa()
  const { error } = await db
    .from('yh_sessions')
    .insert({
      account,
      digest: digest(token),
      expires_at: new Date(Date.now() + maxAge * 1000).toISOString(),
    })
  if (error) throw error
  await db.from('yh_sessions').delete().lt('expires_at', new Date().toISOString())
  ;(await cookies()).set(cookie, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  })
}
export async function logout() {
  const jar = await cookies(),
    s = jar.get(cookie)?.value
  if (s && ready) await supa().from('yh_sessions').delete().eq('digest', digest(s))
  jar.delete(cookie)
}
