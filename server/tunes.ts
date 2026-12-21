// Only fetch metadata from known providers. Playback always uses an audio source.
import { youtubeId, streamUrl, type PickResult, type Song } from '../app/radio/shared'
import { Failure } from './store'
const root = 'https://api.audius.co/v1'
const unavailable = () => new Failure('This track is not available. Search by song or artist instead.', 422)

async function json(url: string, ms = 7500) {
  const r = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(ms),
    headers: { Accept: 'application/json', 'User-Agent': 'YouniverseRadio/1.0 (private music player)' },
  })
  if (!r.ok) throw new Error('Lookup failed')
  return r.json()
}
type Item = {
  id?: string
  title?: string
  user?: { name?: string }
  duration?: number
  is_streamable?: boolean
  is_available?: boolean
  is_unlisted?: boolean
  is_stream_gated?: boolean
  access?: { stream?: boolean }
  stream_conditions?: unknown
}
function parse(t: Item): Song[] {
  if (
    !t ||
    !t.id ||
    !/^[a-zA-Z0-9_-]{3,32}$/.test(t.id) ||
    !t.title ||
    !t.is_streamable ||
    t.is_available === false ||
    t.is_stream_gated ||
    t.is_unlisted ||
    t.stream_conditions ||
    t.access?.stream === false
  )
    return []
  return [
    {
      name: t.title.slice(0, 160),
      artist: t.user?.name?.slice(0, 80) || '',
      src: streamUrl(t.id),
      seconds: Number(t.duration) || 0,
    },
  ]
}
function simpler(title: string) {
  return title
    .replace(/\s*[[(][^\])]*(official|lyrics?|video|audio|remaster|كليب|كلمات)[^\])]*[\])]/gi, ' ')
    .replace(/\s+([|•]| - )?\s*(official (music )?video|lyrics?|official audio)$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
}
function words(s: string) {
  return (
    s
      .toLowerCase()
      .normalize('NFKC')
      .replace(/[أإآ]/g, 'ا')
      .match(/[\p{L}\p{N}]+/gu) || []
  ).filter((w) => w.length > 1)
}
async function search(q: string) {
  const data = await json(root + '/tracks/search?query=' + encodeURIComponent(q) + '&limit=12')
  if (!Array.isArray(data.data)) throw new Error()
  const items: Song[] = data.data.flatMap(parse)
  const terms = words(q)
  const score = (s: Song) => {
    const tokens = words(s.name + ' ' + s.artist)
    return terms.filter((w) => tokens.includes(w)).length
  }
  return items
    .filter((s) => !terms.length || score(s) > 0)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 6)
}
let latestMB = 0
async function spotifyTitle(id: string) {
  // Optional public MusicBrainz link lookup, no Spotify SDK or Spotify audio.
  if (Date.now() - latestMB < 1100) throw unavailable()
  latestMB = Date.now()
  const link = 'https://open.spotify.com/track/' + id
  const data = await json(
    'https://musicbrainz.org/ws/2/url/?resource=' + encodeURIComponent(link) + '&inc=recording-rels&fmt=json',
    3200,
  )
  const title = data.relations?.find((r: { recording?: { title?: string } }) => r.recording?.title)?.recording
    .title
  if (!title) throw unavailable()
  return String(title)
}
export async function tunes(raw: string): Promise<PickResult> {
  const input = raw.trim()
  const youtube = youtubeId(input)
  let query = input,
    origin = ''
  if (youtube) {
    try {
      const watch = 'https://www.youtube.com/watch?v=' + youtube
      const meta = await json(
        'https://www.youtube.com/oembed?url=' + encodeURIComponent(watch) + '&format=json',
        5500,
      )
      if (!meta.title) throw unavailable()
      origin = 'YouTube'
      query = simpler(meta.title)
    } catch {
      throw new Failure('Couldn’t read the YouTube title. Try typing the song name.', 422)
    }
  } else if (/^(?:[a-z][a-z\d+.\-]*:|www\.|(?:[\w.-]+\.)+[a-z]{2,}\/)/i.test(input)) {
    const url = URL.parse(input.includes('://') ? input : 'https://' + input)
    if (!url || url.protocol !== 'https:' || url.port || url.username || url.password) throw unavailable()
    const host = url.hostname.replace(/^www\./, '')
    const match = /^\/(?:intl-[a-z-]+\/)?(?:embed\/)?track\/([a-zA-Z0-9]{22})\/?$/i.exec(url.pathname)
    if (host === 'open.spotify.com' && match) {
      try {
        query = await spotifyTitle(match[1])
        origin = 'MusicBrainz'
      } catch {
        throw new Failure(
          'No public title found for this Spotify link. Type the song name to search Audius.',
          422,
        )
      }
    } else if (host === 'audius.co' && /^\/[^/]+\/[^/]+\/?$/.test(url.pathname)) {
      try {
        const r = await json(
          root + '/resolve?url=' + encodeURIComponent('https://audius.co' + url.pathname.replace(/\/$/, '')),
          12000,
        )
        const songs = parse(r.data)
        if (!songs.length) throw unavailable()
        return { songs, query: '', origin: 'Audius', exact: true }
      } catch {
        throw unavailable()
      }
    } else throw new Failure('Try a single YouTube or Audius song, a direct HTTPS file, or a song name.', 422)
  }
  query = query.trim().slice(0, 120)
  if (!query) throw unavailable()
  try {
    let songs = await search(query)
    if (origin && !songs.length) {
      const parts = query.split(/\s+[-–—|]\s+/)
      if (parts.length > 1 && parts[1].trim()) songs = await search(parts[1].trim())
    }
    return { songs, query, origin, exact: false }
  } catch {
    throw new Failure('Audius is not responding. Try again or paste a direct audio link.', 503)
  }
}
