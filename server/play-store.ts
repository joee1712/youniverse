import { local, supa, root, Failure } from './store'
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
type Row<T> = { doc: T; rev: number }
type Key = 'cinema' | 'board' | 'gallery' | 'radio' | 'voice' | 'thursday' | 'journal' | 'snaps'
const file = (key: Key) => join(root, 'play-' + key + '.json')
export async function load<T>(key: Key, empty: () => T, since = -1): Promise<Row<T> | null> {
  let row: Row<T> | null = null
  if (local) {
    try {
      row = JSON.parse(await readFile(file(key), 'utf8'))
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    }
  } else {
    let query = supa()
      .from('yh_data')
      .select('rev,doc')
      .eq('id', 'play-' + key)
    if (since > 0) query = query.neq('rev', since)
    const { data, error } = await query.maybeSingle()
    if (error) throw error
    if (!data && since > 0) return null
    row = data as Row<T> | null
  }
  if ((row?.rev ?? 0) === since) return null
  return row ?? { rev: 0, doc: empty() }
}
let queue = Promise.resolve(false)
async function write<T>(key: Key, old: number, doc: T) {
  const row = { doc, rev: old + 1 }
  if (local) {
    const job = queue.then(async () => {
      if ((await load(key, () => ({})))?.rev !== old) return false
      await mkdir(root, { recursive: true })
      await writeFile(file(key) + '.tmp', JSON.stringify(row))
      await rename(file(key) + '.tmp', file(key))
      return true
    })
    queue = job.catch(() => false)
    return job
  }
  const table = supa().from('yh_data'),
    id = 'play-' + key
  const { data, error } =
    old === 0
      ? await table.insert({ id, ...row }).select('rev')
      : await table.update(row).eq('id', id).eq('rev', old).select('rev')
  if (error?.code === '23505') return false
  if (error) throw error
  return !!data?.length
}
export async function change<T>(key: Key, empty: () => T, mutate: (doc: T, rev: number) => void) {
  for (let tries = 0; tries < 7; tries++) {
    const row = (await load(key, empty))!
    mutate(row.doc, row.rev)
    if (await write(key, row.rev, row.doc)) return { doc: row.doc, rev: row.rev + 1 }
  }
  throw new Failure('Busy room. Please try again.', 409)
}
