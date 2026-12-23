import { profiles } from '../app/content'
import { load } from './play-store'
import { read, commit } from './store'

type Invitation = { from: string; tab: string; at: number; active: boolean }
type RingState = { walkieInvite?: Invitation }
type Voice = { members: Record<string, { tab: string; seen: number }> }

export function pendingCall(doc: object, recipient: string, now: number) {
  const ring = (doc as RingState).walkieInvite
  if (!ring?.active || ring.from === recipient || now - ring.at >= 30000) return
  return ring.at
}

// Run after the radio request. A late leave from an old tab, a second join
// or a simultaneous answer must never ring both people or reopen an ended call.
export async function recordCall(from: string, tab: string, join: boolean, at: number) {
  const other = profiles.find((p) => p !== from)!
  for (let retry = 0; retry < 6; retry++) {
    const { doc, rev } = await read('activity')
    const state = doc as typeof doc & RingState
    const old = state.walkieInvite
    if (!join && (!old?.active || old.from !== from || old.tab !== tab)) return false
    const call = await load<Voice>('voice', () => ({ members: {} }))
    const own = call?.doc.members[from]
    const peer = call?.doc.members[other]
    const now = Date.now()
    if (join && (own?.tab !== tab || now - at >= 30000)) return false
    const answered = !!peer && now - peer.seen < 30000
    let ring = false
    if (!join || answered) {
      if (!old?.active) return false
      state.walkieInvite = { ...old, active: false }
    } else {
      if (old?.from === from && old.tab === tab) return false
      // Coalesce accidental double taps while preserving a new tab's cancellation.
      ring = !old || old.from !== from || at - old.at >= 15000
      state.walkieInvite = { from, tab, at: ring ? at : old!.at, active: true }
    }
    if (await commit('activity', rev, state)) return ring
  }
  return false
}
