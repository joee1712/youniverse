import { access, read, visible } from '../../server/store'
import Studio from './studio'
export const dynamic = 'force-dynamic'
export default async function Admin() {
  const role = await access(true)
  const { rev, doc } = await read('world')
  return (
    <Studio
      local={role === 'local'}
      initial={{
        world: visible(doc, true),
        version: rev,
        saved: doc.saved || 0,
        released: doc.released || 0,
        hasDraft: doc.saved !== doc.released,
      }}
    />
  )
}
