import { guard, read, visible, reply, handle } from '../../../server/store'
export async function GET() {
  try {
    await guard()
    return reply(visible((await read('world')).doc).gifts)
  } catch (e) {
    return handle(e)
  }
}
