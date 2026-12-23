import { createHash } from 'node:crypto'
import webpush, { type PushSubscription, type VapidKeys } from 'web-push'
import { z } from 'zod'
import { alertText, type PersonalAlert } from '../app/alert-text'
import { Failure, read, supa, visible } from './store'

// Only the server can read this row under the original Supabase setup.sql.
const id = 'web-push-v1'
type Role = 'admin' | 'partner'
type Device = {
  sub: PushSubscription
  session: string
  role: Role
  origin: string
  added: number
  tested?: number
  lastBox?: string
}
type Registry = { keys: VapidKeys; devices: Device[] }
export const sessionHash = (token: string) => createHash('sha256').update(token).digest('hex')
const endpoint = z
  .string()
  .max(2048)
  .refine((value) => {
    // Never let a client turn a notification into a request to an arbitrary host.
    if (!/^https:\/\/[a-zA-Z0-9.-]+\/[^\s\\#]+$/.test(value)) return false
    try {
      const { hostname, pathname } = new URL(value)
      return (
        (hostname === 'fcm.googleapis.com' && /^\/fcm\/send\//.test(pathname)) ||
        hostname === 'web.push.apple.com' ||
        hostname === 'updates.push.services.mozilla.com' ||
        hostname.endsWith('.notify.windows.com')
      )
    } catch {
      return false
    }
  })
export const subscription = z.object({
  endpoint,
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}=?$/),
    auth: z.string().regex(/^[A-Za-z0-9_-]{22}(==)?$/),
  }),
})
async function load(create = false) {
  const db = supa().from('yh_data')
  const result = await db.select('rev,doc').eq('id', id).maybeSingle()
  if (result.error) throw new Failure('Push setup unavailable', 503)
  if (result.data || !create) return result.data as { rev: number; doc: Registry } | null
  const doc: Registry = { keys: webpush.generateVAPIDKeys(), devices: [] }
  const { error } = await db.insert({ id, rev: 0, doc })
  if (error && error.code !== '23505') throw new Failure('Push setup unavailable', 503)
  return loadExisting()
}
async function loadExisting(): Promise<{ rev: number; doc: Registry }> {
  const row = await load(false)
  if (!row) throw new Failure('Push setup unavailable', 503)
  return row
}
async function save(rev: number, doc: Registry) {
  const { data, error } = await supa()
    .from('yh_data')
    .update({ doc, rev: rev + 1 })
    .eq('id', id)
    .eq('rev', rev)
    .select('rev')
  if (error) throw new Failure('Push save failed', 503)
  return data.length > 0
}
async function deliver(device: Device, keys: VapidKeys, kind: string, body?: string) {
  if (!subscription.safeParse(device.sub).success) return 'expired'
  try {
    await webpush.sendNotification(device.sub, JSON.stringify({ kind, body }), {
      vapidDetails: { ...keys, subject: device.origin + '/' },
      timeout: 5000,
      TTL: kind === 'walkie' ? 30 : kind === 'thursday' ? 10800 : 1800,
      urgency: 'high',
    })
    return 'sent'
  } catch (error) {
    const code = (error as { statusCode?: number }).statusCode
    return code === 404 || code === 410 ? 'expired' : 'failed'
  }
}
export async function configure(
  role: Role,
  session: string,
  origin: string,
  action: 'setup' | 'enable' | 'disable' | 'test',
  sub?: PushSubscription,
) {
  for (let i = 0; i < 5; i++) {
    const row = await load(true)
    if (!row) throw new Failure('Push unavailable', 503)
    const { rev, doc } = row
    const same = (d: Device) => d.sub.endpoint === sub?.endpoint
    const prior = doc.devices.find(same)
    const owned = prior && prior.session === session && prior.role === role
    if (action === 'setup') return { publicKey: doc.keys.publicKey, enabled: !!owned }
    if (!sub) throw new Failure('Subscription required', 400)
    if (action === 'test') {
      if (!prior || !owned) throw new Failure('Enable alerts first', 403)
      if (Date.now() - (prior.tested || 0) < 10000) throw new Failure('Try again in 10 seconds', 429)
      prior.tested = Date.now()
      if (!(await save(rev, doc))) continue
      const result = await deliver(prior, doc.keys, 'test')
      if (result !== 'sent') throw new Failure('Push failed. Turn alerts off and on again.', 502)
      return { enabled: true }
    }
    if (action === 'disable' && !owned) return { enabled: false }
    doc.devices = doc.devices.filter((d) => !same(d) && d.session !== session)
    if (action === 'enable') {
      doc.devices.unshift({ sub, role, session, origin, added: Date.now(), tested: prior?.tested, lastBox: prior?.lastBox })
      // Keep up to eight signed-in devices for each person.
      let count = 0
      doc.devices = doc.devices.filter((d) => d.role !== role || ++count <= 8)
    }
    if (await save(rev, doc)) return { enabled: action === 'enable' }
  }
  throw new Failure('Please try again', 409)
}

// Reserve each device before sending. Overlapping cron invocations cannot both take it.
export async function remind(day: string) {
  const result = { sent:0, failed:0, expired:0 }
  for (let attempt=0; attempt<6; attempt++) {
    const row = await load()
    if (!row?.doc.devices.length) return result
    const { rev, doc } = row
    const world = visible((await read('world')).doc)
    const batch: Device[] = []
    for (const role of ['admin','partner'] as const) {
      const owner = role === 'admin'
      const account = owner ? process.env.YH_OWNER_ID : process.env.YH_PARTNER_ID
      if (!account || !world.notify[owner ? 0 : 1] || (!owner && world.paused)) continue
      const devices = doc.devices.filter(d => d.role === role && d.lastBox !== day)
      if (!devices.length) continue
      const { data, error } = await supa().from('yh_sessions').select('digest')
        .eq('account',account).in('digest',devices.map(d=>d.session))
        .gt('expires_at',new Date().toISOString())
      if (error || !data) throw new Failure('Unable to check subscriptions.',503)
      const live = new Set(data.map(d => d.digest))
      for (const device of devices) if (live.has(device.session)) {
        device.lastBox = day
        batch.push(device)
      }
    }
    if (!batch.length) return result
    if (!(await save(rev,doc))) continue
    const rejected = new Map<string,'failed'|'expired'>()
    await Promise.all(batch.map(async device => {
      const status = await deliver(device,doc.keys,'thursday')
      result[status]++
      if (status !== 'sent') rejected.set(device.session,status)
    }))
    if (rejected.size) for (let retry=0;retry<5;retry++) {
      const current = await loadExisting()
      current.doc.devices = current.doc.devices.filter(device => {
        if (device.lastBox !== day) return true
        const status = rejected.get(device.session)
        if (status === 'failed') delete device.lastBox
        return status !== 'expired'
      })
      if (await save(current.rev,current.doc)) break
    }
    return result
  }
  throw new Failure('Push registry busy.',503)
}

export async function notifyPartner(sender: Role, kind: PersonalAlert) {
  const row = await load()
  if (!row?.doc.devices.length) return
  const { rev, doc } = row
  const target = sender === 'admin' ? 'partner' : 'admin'
  const account = target === 'admin' ? process.env.YH_OWNER_ID : process.env.YH_PARTNER_ID
  if (!account || !doc.devices.some((d) => d.role === target)) return
  const world = visible((await read('world')).doc)
  if (!world.notify[target === 'admin' ? 0 : 1] || (target === 'partner' && world.paused)) return
  const { data, error } = await supa()
    .from('yh_sessions')
    .select('digest')
    .eq('account', account)
    .in(
      'digest',
      doc.devices.filter((d) => d.role === target).map((d) => d.session),
    )
    .gt('expires_at', new Date().toISOString())
  if (error || !data) return
  const senderIndex = sender === 'admin' ? 0 : 1
  const body = alertText(kind, senderIndex, world.names?.[senderIndex])
  const valid = new Set(data.map((item) => item.digest))
  const expired = new Set<Device>()
  await Promise.all(
    doc.devices
      .filter((d) => d.role === target)
      .map(async (d) => {
        if (!valid.has(d.session)) {
          expired.add(d)
          return
        }
        const result = await deliver(d, doc.keys, kind, body)
        if (result === 'expired') expired.add(d)
        if (result === 'failed') console.warn('Web Push delivery failed')
      }),
  )
  if (expired.size) await save(rev, { ...doc, devices: doc.devices.filter((d) => !expired.has(d)) })
}
