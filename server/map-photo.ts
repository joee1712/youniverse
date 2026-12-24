import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Failure, local, root, supa } from './store'

const bucket = 'yh-private'
const maxBytes = 2 * 1024 * 1024
type Scope = 'shared' | 'studio' | 'snaps'
const key = (scope: Scope, id: string) => 'map/' + scope + '/' + id + '.jpg'

export async function photoForm(req: Request) {
  if (Number(req.headers.get('content-length')) > maxBytes + 65536)
    throw new Failure('Photo is too large.', 413)
  const form = await req.formData()
  const file = form.get('image')
  if (!file || typeof file === 'string' || file.type !== 'image/jpeg' || !file.size || file.size > maxBytes)
    throw new Failure('Choose a different photo.', 400)
  return { file, details: form.get('details') }
}

export async function putPhoto(scope: Scope, file: File) {
  const bytes = Buffer.from(await file.arrayBuffer())
  if (
    bytes.length < 32 ||
    bytes[0] !== 0xff ||
    bytes[1] !== 0xd8 ||
    bytes[2] !== 0xff ||
    bytes.at(-2) !== 0xff ||
    bytes.at(-1) !== 0xd9
  )
    throw new Failure('Invalid photo.', 400)
  const id = randomUUID()
  const path = key(scope, id)
  if (local) {
    await mkdir(join(root, 'map', scope), { recursive: true })
    await writeFile(join(root, path), bytes, { flag: 'wx' })
  } else {
    const { error } = await supa()
      .storage.from(bucket)
      .upload(path, bytes, { contentType: 'image/jpeg', upsert: false })
    if (error) throw new Failure('Photo upload failed. Check private storage and try again.', 503)
  }
  return id
}

export async function getPhoto(scope: Scope, id: string) {
  const path = key(scope, id)
  if (local) {
    const body = await readFile(join(root, path)).catch(() => null)
    return body ? new Uint8Array(body) : null
  }
  const { data, error } = await supa().storage.from(bucket).download(path)
  return error ? null : data
}

// Only shared photos are unique to one memory. Studio photos may still be in an unpublished draft.
export async function retirePhoto(id?: string | null, scope: Scope = 'shared') {
  if (!id || !/^[a-f0-9-]{36}$/.test(id)) return
  try {
    const path = key(scope, id)
    if (local) await unlink(join(root, path))
    else {
      const { error } = await supa().storage.from(bucket).remove([path])
      if (error) throw error
    }
  } catch {
    console.warn('Unused map photo could not be removed.')
  }
}
