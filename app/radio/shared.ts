export type Track = { name: string; src: string }
export type Station = { title: string; playlist: string; voice: boolean; seconds: number; tracks: Track[] }
export const station: Station = {
  title: '365',
  playlist: 'https://play.anghami.com/playlist/300155474',
  voice: true,
  seconds: 30,
  tracks: [],
}
export function anghami(value: string) {
  try {
    const u = new URL(value)
    return u.protocol === 'https:' &&
      !u.port &&
      !u.username &&
      !u.password &&
      ['play.anghami.com', 'open.anghami.com', 'anghami.com', 'www.anghami.com'].includes(u.hostname) &&
      u.pathname.length > 1
      ? u
      : null
  } catch {
    return null
  }
}
export function playlistId(value: string) {
  const u = anghami(value)
  return u && u.hostname !== 'open.anghami.com' ? /^\/playlist\/(\d+)\/?$/.exec(u.pathname)?.[1] : undefined
}
export function player(value: string) {
  const id = playlistId(value)
  return id ? 'https://widget.anghami.com/playlist/' + id + '/?theme=fulldark&layout=list&lang=en' : ''
}
export function mobileLink(value: string) {
  return playlistId(value) === '300155474' ? 'https://open.anghami.com/CVoCn2PbY8b' : value
}
export function validPlaylist(value: string) {
  return !value || !!playlistId(value) || anghami(value)?.hostname === 'open.anghami.com'
}
export const emptyMix = () => ({
  src: '',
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
    signal: leaving ? undefined : AbortSignal.timeout(12000),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Connection interrupted. Please reconnect.')
  return data
}
