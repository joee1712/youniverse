import { guard, checkOrigin, handle, reply } from '../../../server/store'
import { mapPoint, shortLink } from '../../map-link'

export async function POST(req: Request) {
  try {
    checkOrigin(req)
    await guard()
  } catch (error) {
    return handle(error)
  }

  if (Number(req.headers.get('content-length')) > 10000) return reply({}, 413)
  const body = await req.json().catch(() => null)
  let url = typeof body?.url === 'string' ? shortLink(body.url) : null
  if (!url) return reply({}, 400)
  const signal = AbortSignal.timeout(8000)
  const visited = new Set<string>()
  try {
    for (let i = 0; i < 3 && url && !visited.has(url); i++) {
      visited.add(url)
      const res = await fetch(url, {
        method: 'GET',
        redirect: 'manual',
        cache: 'no-store',
        signal,
        headers: { Accept: 'text/html', 'Accept-Language': 'en' },
      })
      const location = res.headers.get('location')
      await res.body?.cancel().catch(() => {})
      if (!location || ![301, 302, 303, 307, 308].includes(res.status)) break
      const next: string = new URL(location, url).href
      const result = mapPoint(next)
      if (result) return reply(result)
      // Only another approved short URL may be fetched. Never follow the final target.
      url = shortLink(next)
    }
    return reply({}, 422)
  } catch {
    return reply({}, signal.aborted ? 504 : 502)
  }
}
