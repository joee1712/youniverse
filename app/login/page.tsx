import { ready, local } from '../../server/store'
import Login from './form'
export const dynamic = 'force-dynamic'
export default function Page() {
  return <Login ready={ready} local={local} />
}
