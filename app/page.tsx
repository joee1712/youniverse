import { access, read, visible } from '../server/store'
import Room from './room'
export const dynamic = 'force-dynamic'
export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const preview = (await searchParams).preview === '1'
  const role = await access(preview)
  const { doc } = await read('world')
  return <Room world={visible(doc, preview)} role={role} preview={preview} />
}
