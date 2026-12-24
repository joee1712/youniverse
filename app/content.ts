export const profiles = ['Youssef', 'Maloka']
export const labels = {
  camera: 'Camera',
  miss: 'I Miss You',
  sync: 'Two Hearts',
  map: 'Our Map',
  os: 'Love OS',
  inbox: 'Mailbox',
  settings: 'Room Settings',
  guest: 'Choose your profile',
  vase: 'Flower Shop',
  album: 'Our Photos',
  journal: 'Our Notebook',
  letters: 'Open When',
  movie: 'Our Cinema',
  cat: 'Our Pet',
  town: 'Our Little City',
  home: 'Our Little Room',
  water: 'Make a wish',
  music: 'Our Music',
  sky: 'Make a wish',
  gift: 'A surprise for you',
}
export type View = keyof typeof labels
export const quick: View[] = ['miss', 'sync', 'camera', 'map']
export type Post = {
  id: number
  sender: string
  kind: string
  note: string
  sent: number
  opened: number | null
  thoughtId?: string
}
export type Visitor = { profile: string; seen: number; pulse: number; linked: number }
export type State = { now: number; users: Visitor[]; posts: Post[] }
export type Place = {
  id?: number
  title: string
  note: string
  lat: number
  lng: number
  stamp: string
  photo: number | null
  mapImage?: string | null
}
// One id per completed hold. Retry a lost response with the same id.
export async function sendThought(profile: string) {
  const thoughtId = crypto.randomUUID()
  const body = JSON.stringify({ profile, action: 'thinking', thoughtId })
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, attempt * 350))
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 6500)
    let status = 0
    try {
      const res = await fetch('/api/room', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
        signal: controller.signal,
      })
      status = res.status
      if (res.ok) {
        const result = await res.json()
        if (result?.saved === thoughtId) return true
      }
    } catch {
      status = 0
    } finally {
      clearTimeout(timer)
    }
    if (status === 401) {
      location.replace('/login')
      throw new Error('Sign in again')
    }
    if (status === 403) throw new Error('Check your profile')
    if (status === 429) throw new Error('Room is busy')
    if (status && status < 500 && status !== 409 && status !== 408) throw new Error('Refresh the room')
    if (attempt === 2) throw new Error(status ? 'Room unavailable' : 'Check connection')
  }
  return false
}

export async function send(profile: string, action: string, params: object = {}) {
  const res = await fetch('/api/room', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ profile, action, ...params }),
  })
  if (res.status === 401) location.replace('/login')
  if (!res.ok) throw new Error('Couldn’t reach the room. Try again.')
  return res.json()
}
