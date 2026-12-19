import { checkOrigin, commit, guard, handle, read, reply, visible } from '../../../server/store'
import { parseWorld } from '../../../server/validation'
import { defaults } from '../../../server/defaults'
export async function GET() {
  try {
    await guard(true)
    const { rev, doc } = await read('world')
    return reply({
      world: visible(doc, true),
      version: rev,
      saved: doc.saved || 0,
      released: doc.released || 0,
      hasDraft: doc.saved !== doc.released,
    })
  } catch (e) {
    return handle(e)
  }
}
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    await guard(true)
    const { action, version, world } = await req.json()
    const { rev, doc } = await read('world')
    const conflict = () =>
      reply({ error: 'في تعديل أحدث من جهاز تاني. انسخ تعديلاتك قبل إعادة تحميل الصفحة.' }, 409)
    if (rev !== version) return conflict()
    if (!['publish', 'save', 'discard'].includes(action)) return reply({}, 400)
    if (action === 'discard') {
      doc.draft = doc.published || defaults
      doc.saved = doc.released
    } else {
      const out = parseWorld(world)
      if (!out.world) return reply({ error: 'راجع الحقول الفاضية أو الروابط في ' + out.error }, 400)
      doc.draft = out.world
      doc.saved = Date.now()
      if (action === 'publish') {
        doc.published = out.world
        doc.released = doc.saved
      }
    }
    if (!(await commit('world', rev, doc))) return conflict()
    return reply({
      world: doc.draft,
      version: rev + 1,
      saved: doc.saved || 0,
      released: doc.released || 0,
      hasDraft: doc.saved !== doc.released,
    })
  } catch (e) {
    return handle(e)
  }
}
