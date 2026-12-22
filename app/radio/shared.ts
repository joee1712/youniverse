import { source } from '../play/shared'

export type Track = { name: string; src: string; links?: string[] }
export type Station = { voice: boolean; seconds: number; tracks?: Track[] }
export const station: Station = { voice: true, seconds: 30 }

// Only store the video ID in canonical links. Drop sharing tokens and playlist parameters.
export function youtubeId(value: string): string {
  let raw = value.trim()
  if (!raw || raw.length > 2048) return ''
  if (/^(?:(?:www|m|music)\.)?(?:youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(raw))
    raw = 'https://' + raw
  try {
    const u = new URL(raw.replace(/^http:\/\//i, 'https://'))
    if (u.port || u.username || u.password) return ''
    const parsed = source(u.href)
    return parsed.kind === 'youtube' ? parsed.src : ''
  } catch {
    return ''
  }
}

export const watchUrl = (id: string) => 'https://www.youtube.com/watch?v=' + id

function web(raw: string) {
  try {
    const url = new URL(raw.trim())
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port && url.href.length <= 2048)
      return url
  } catch {}
}
const service =
  /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|spotify\.com|spotify\.link|spotify\.app\.link|spoti\.fi|anghami\.com|soundcloud\.com|music\.apple\.com|tiktok\.com|instagram\.com|facebook\.com|drive\.google\.com|vimeo\.com|deezer\.com|tidal\.com|netflix\.com)\.?$/i
export function musicSource(raw: string) {
  if (raw === '/dusk.mp3' || /^\/api\/media\?id=[a-f0-9-]{36}\.(mp3|m4a|ogg|wav|mp4|webm|mov)$/.test(raw))
    return 'audio'
  const url = web(raw)
  if (!url || service.test(url.hostname)) return 'invalid'
  return 'audio'
}
// A pasted link must look like a media file. Published audio endpoints may be extensionless.
export function direct(raw: string) {
  const u = web(raw)
  return (
    !!u &&
    musicSource(raw) === 'audio' &&
    /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|mp4|webm|mov|m4v)$/i.test(u.pathname)
  )
}
export type Song = { src: string; name: string; artist: string; seconds: number }
export type PickResult = {
  songs: Song[]
  query: string
  origin: string
  exact: boolean
  suggestions?: string[]
}
export const streamUrl = (id: string) => 'https://api.audius.co/v1/tracks/' + id + '/stream'
export const audius = (src: string) =>
  /^https:\/\/api\.audius\.co\/v1\/tracks\/[a-zA-Z0-9_-]{3,32}\/stream$/.test(src)
export function filename(src: string) {
  if (!direct(src)) return ''
  const u = new URL(src)
  const name =
    u.pathname
      .split('/')
      .pop()
      ?.replace(/\.[^.]+$/, '') || u.hostname
  try {
    return decodeURIComponent(name).slice(0, 140)
  } catch {
    return name.slice(0, 140)
  }
}
export const emptyMix = () => ({
  src: '',
  name: '',
  artist: '',
  at: 0,
  elapsed: 0,
  playing: false,
  serial: 0,
  seats: {} as Record<string, { tab: string; seen: number }>,
})
export type Mix = ReturnType<typeof emptyMix>
export const activeUntil = (m: Mix) => Math.max(0, ...Object.values(m.seats).map((s) => s.seen + 25000))
export const position = (m: Mix, now: number) =>
  m.elapsed + (m.playing ? Math.max(0, Math.min(now, activeUntil(m)) - m.at) / 1000 : 0)
export type Signal = { peer: string; description?: string; servers?: RTCIceServer[]; limit?: number }
export async function send<T>(profile: string, action: object, leaving = false): Promise<T> {
  const res = await fetch('/api/radio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile, action }),
    keepalive: leaving,
    signal: leaving
      ? undefined
      : AbortSignal.timeout('type' in action && action.type === 'lookup' ? 24000 : 12000),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Connection interrupted. Please reconnect.')
  return data
}
