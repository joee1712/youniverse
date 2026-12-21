export type Source = { kind: 'youtube' | 'direct' | 'local'; src: string; title: string }
export type Film = Source & {
  id: string
  at: number
  watched?: number
  ratings: Record<string, number>
  saved: boolean
  seconds: number
  duration: number
}
export type Seat = { at: number; tab: string }
export type Night = {
  films: Film[]
  current: string
  session: number
  playing: boolean
  start: number
  ready: Record<string, Seat>
  chat: { id: string; sender: string; body: string; at: number; reaction: boolean }[]
}
export const newNight = (): Night => ({
  films: [],
  current: '',
  session: 0,
  playing: false,
  start: 0,
  ready: {},
  chat: [],
})
export const lease = 26000
export const currentFilm = (n: Night) => n.films.find((f) => f.id === n.current)
export function until(n: Night) {
  const seats = Object.values(n.ready)
  return seats.length === 2 ? Math.min(...seats.map((s) => s.at)) + lease : 0
}
export function position(n: Night, now: number) {
  const f = currentFilm(n)
  if (!f) return 0
  return Math.min(
    f.duration || 86400,
    Math.max(0, f.seconds + (n.playing ? Math.max(0, Math.min(now, until(n)) - n.start) / 1000 : 0)),
  )
}
export function time(t: number) {
  const v = Math.floor(Math.max(0, t || 0))
  return [Math.floor(v / 3600), Math.floor(v / 60) % 60, v % 60]
    .slice(v >= 3600 ? 0 : 1)
    .map((x, i) => (i ? String(x).padStart(2, '0') : String(x)))
    .join(':')
}
export const reactions = ['❤️', '😂', '😭', '😮', '🍿']
export function source(link: string, title = ''): Source {
  let url: URL
  try {
    url = new URL(link.trim())
  } catch {
    throw new Error('Paste a YouTube link or a direct HTTPS video URL.')
  }
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new Error('Use a secure HTTPS video link.')
  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '')
  if (['youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) {
    const parts = url.pathname.split('/')
    const id =
      host === 'youtu.be'
        ? parts[1]
        : parts[1] === 'watch'
          ? url.searchParams.get('v')
          : ['shorts', 'live', 'embed'].includes(parts[1])
            ? parts[2]
            : ''
    if (!id || !/^[\w-]{11}$/.test(id)) throw new Error('Choose a single YouTube video.')
    return { kind: 'youtube', src: id, title: title.trim() || 'YouTube · ' + id }
  }
  if (/(^|\.)(netflix\.com|shahid\.mbc\.net|drive\.google\.com|instagram\.com|tiktok\.com)$/.test(host))
    throw new Error('This is a watch page. Use a direct video file or YouTube.')
  return {
    kind: 'direct',
    src: url.href,
    title: title.trim() || url.pathname.split('/').pop()?.slice(0, 90) || url.hostname,
  }
}
export const paints = ['#39213f', '#e45172', '#fa9665', '#ffce64', '#67ba8c', '#3d99c9', '#9466c7', '#fffaf0']
export const stickers = ['Heart', 'Star', 'Tulip', 'Cat'] as const
export type Mode = 'free' | 'relay' | 'blind'
export type Stroke = {
  id: string
  by: string
  color: number
  w: number
  stamp: number
  points: number[]
  at: number
  undone?: boolean
}
export type Picture = { mode: Mode; prompt: string; lines: Stroke[] }
export type Board = Picture & {
  round: number
  first: string
  start: number
  done: string[]
  revealed: boolean
}
export type Art = Picture & { id: string; title: string; at: number }
export type Gallery = { items: Art[]; wall: string }
export const blank = (): Board => ({
  round: 0,
  mode: 'free',
  prompt: '',
  lines: [],
  first: '',
  start: 0,
  done: [],
  revealed: false,
})
export const turn = (b: Board, now: number, players: string[]) =>
  players[(players.indexOf(b.first) + Math.floor(Math.max(0, now - b.start) / 30000)) % 2]
export const publicLines = (b: Board, me: string) =>
  b.mode === 'blind' && !b.revealed ? b.lines.filter((l) => l.by === me) : b.lines
export type Area = 'cinema' | 'board' | 'gallery' | 'wall'
export type Action = { type: string; [key: string]: unknown }
