import { z } from 'zod'
import { profiles } from '../../content'
import { maxClauses, maxChars, maxPoints, maxLines, type Agreement } from '../../terms-model'
import { guard, checkOrigin, read, commit, reply, handle } from '../../../server/store'

const ink = z
  .array(
    z
      .array(z.tuple([z.number().int().min(0).max(320), z.number().int().min(0).max(112)]))
      .min(1)
      .max(maxPoints),
  )
  .min(1)
  .max(maxLines)
  .refine(
    (lines) =>
      lines.flat().length <= maxPoints &&
      lines.some((line) => line.some(([x, y]) => Math.hypot(x - line[0][0], y - line[0][1]) > 4)),
  )
const base = z.object({
  profile: z.enum([profiles[0], profiles[1]]),
  version: z.number().int().nonnegative(),
})
const command = z.discriminatedUnion('action', [
  base.extend({
    action: z.literal('save'),
    clauses: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(maxChars)
          .regex(/^[^\r\n]+$/),
      )
      .min(1)
      .max(maxClauses),
    signed: z.number().int().min(0).max(2),
  }),
  base.extend({ action: z.literal('sign'), ink }),
])
function current(doc: object): Agreement {
  return (doc as { agreement?: Agreement }).agreement ?? { version: 0, clauses: [], signatures: {} }
}
export async function GET() {
  try {
    await guard()
    return reply(current((await read('activity')).doc))
  } catch (e) {
    return handle(e)
  }
}
export async function POST(req: Request) {
  try {
    checkOrigin(req)
    const role = await guard()
    if (Number(req.headers.get('content-length')) > 40000) return reply({}, 413)
    const parsed = command.safeParse(await req.json())
    if (!parsed.success) return reply({ error: 'Check the clauses or draw a longer signature.' }, 400)
    const input = parsed.data
    if (role !== 'local' && input.profile !== profiles[role === 'admin' ? 0 : 1])
      return reply({ error: 'Please use your own profile.' }, 403)
    for (let i = 0; i < 6; i++) {
      const { doc, rev } = await read('activity')
      const previous = current(doc)
      const count = Object.keys(previous.signatures).length
      if (previous.version !== input.version || (input.action === 'save' && count !== input.signed))
        return reply({ error: 'The agreement changed. Review the latest copy first.', latest: previous }, 409)
      let next: Agreement
      if (input.action === 'save') {
        if (JSON.stringify(input.clauses) === JSON.stringify(previous.clauses)) return reply(previous)
        next = { version: previous.version + 1, clauses: input.clauses, signatures: {} }
      } else {
        if (!previous.clauses.length) return reply({ error: 'Save your clauses first.' }, 400)
        if (previous.signatures[input.profile]) return reply(previous)
        next = {
          ...previous,
          signatures: { ...previous.signatures, [input.profile]: { at: Date.now(), ink: input.ink } },
        }
      }
      const updated = { ...doc, agreement: next }
      if (await commit('activity', rev, updated)) return reply(next)
    }
    return reply({ error: 'Room busy. Try again in a moment.' }, 409)
  } catch (e) {
    return handle(e)
  }
}
