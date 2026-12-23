import { z } from 'zod'
import { checkOrigin, guard, handle, read, reply, visible } from '../../../server/store'
import { getPhoto, photoForm, putPhoto } from '../../../server/map-photo'

// Shared memory uploads go through the authenticated room save, not this admin endpoint.
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    await guard(true)
    const { file } = await photoForm(req)
    return reply({ mapImage: await putPhoto('studio', file) })
  } catch (error) {
    return handle(error)
  }
}

export async function GET(req: Request) {
  try {
    const role = await guard()
    const query = new URL(req.url).searchParams
    const id = query.get('id')
    const scope = query.get('scope')
    if (!id || !z.string().uuid().safeParse(id).success || (scope !== 'shared' && scope !== 'studio'))
      return reply({}, 404)
    if (scope === 'shared') {
      const { doc } = await read('activity')
      if (!doc.places?.some((p) => p.mapImage === id)) return reply({}, 404)
    } else if (role === 'partner') {
      const { doc } = await read('world')
      if (!visible(doc).pins.some((p) => p.mapImage === id)) return reply({}, 404)
    }
    const bytes = await getPhoto(scope, id)
    if (!bytes) return reply({}, 404)
    return new Response(bytes, {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    return handle(error)
  }
}
