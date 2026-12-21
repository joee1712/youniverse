import { checkOrigin, guard, handle, local, read, reply, root, supa, visible } from '../../../server/store'
import { join } from 'node:path'
import { localVideo } from '../../play/bytes'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
const formats: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
}
const bucket = 'yh-private'
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    await guard(true)
    const type = req.headers.get('x-yh-type') || ''
    if (!Object.hasOwn(formats, type)) return reply({ error: 'نوع الملف غير مدعوم' }, 400)
    const key = randomUUID() + '.' + formats[type],
      src = '/api/media?id=' + key
    if (local) {
      const buf = Buffer.from(await req.arrayBuffer())
      if (!buf.length || buf.length > 41943040) return reply({}, 413)
      await mkdir(join(root, 'media'), { recursive: true })
      await writeFile(join(root, 'media', key), buf)
      return reply({ src })
    }
    const { data, error } = await supa().storage.from(bucket).createSignedUploadUrl(key)
    if (error) throw error
    return reply({ src, upload: data.signedUrl })
  } catch (e) {
    return handle(e)
  }
}
export async function GET(req: Request) {
  try {
    const role = await guard(),
      key = new URL(req.url).searchParams.get('id') || ''
    if (!/^[0-9a-f-]{36}\.[a-z0-9]{2,5}$/.test(key)) return reply({}, 404)
    if (role === 'partner') {
      const w = visible((await read('world')).doc)
      const files = [
        w.music,
        ...(w.radio?.tracks ?? []).map((t) => t.src),
        ...Object.values(w.scenes),
        ...w.gifts.map((g) => g.image),
        ...w.photos.map((p) => p.src),
        ...w.films.flatMap((f) => [f.src, f.poster]),
      ]
      if (!files.includes('/api/media?id=' + key)) return reply({}, 404)
    }
    if (local) {
      const bytes = await readFile(join(root, 'media', key))
      const mime =
        Object.keys(formats).find((k) => formats[k] === key.split('.')[1]) || 'application/octet-stream'
      if (mime.startsWith('video/') || mime.startsWith('audio/')) return localVideo(bytes, mime, req.headers.get('range'))
      return new Response(new Uint8Array(bytes), {
        headers: { 'Content-Type': mime, 'Cache-Control': 'private, no-store' },
      })
    }
    const { data, error } = await supa().storage.from(bucket).createSignedUrl(key, 1800)
    if (error) return reply({}, 404)
    return new Response(null, {
      status: 302,
      headers: { Location: data.signedUrl, 'Cache-Control': 'private, no-store' },
    })
  } catch (e) {
    return handle(e)
  }
}
