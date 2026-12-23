export const profiles = ['Youssef', 'Maloka']
export const labels = {
  camera: 'Photo Booth',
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
  cat: 'Pet the cat',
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
