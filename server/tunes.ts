// Only fetch metadata from known providers. Playback always uses an audio source.
import { youtubeId, watchUrl, streamUrl, type PickResult, type Song } from '../app/radio/shared'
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
function normalizeWords(s: string) {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u0640\u064b-\u065f\u0670]/g, '')
    .replace(/[آإأٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}
function variants(title: string) {
  const clean = simpler(title)
    .replace(/[\u0640\u064b-\u065f\u0670]/g, '')
    .trim()
  const sections = clean
    .split(/\s*[|｜•]\s*/)
    .map((s) => s.trim())
    .filter(
      (s) => !!s && !/^(?:19|20)\d\d$|^(official|video|audio|lyrics?|كلمات|فيديو|كليب)(?:\s|$)/i.test(s),
    )
  const compact = sections.length ? sections : [clean || title]
  const titles: string[] = [],
    artists: string[] = []
  for (const section of compact) {
    const pieces = section
      .split(/\s+[-–—:]\s+|\s*[–—]\s*|(?<=\p{Script=Arabic})-+(?=\p{Script=Arabic})/u)
      .map((v) => v.trim())
      .filter(Boolean)
    if (pieces.length >= 2) {
      artists.push(pieces[0])
      titles.push(pieces[1])
    } else if (pieces.length) titles.push(pieces[0])
  }
  return { titles: [...new Set(titles)].slice(0, 2), artists: [...new Set(artists)].slice(0, 2), compact }
}
function score(q: string, text: string) {
  const target = normalizeWords(text),
    needle = normalizeWords(q)
  if (!target || !needle) return 0
  if (target === needle) return 6
  if ((' ' + target + ' ').includes(' ' + needle + ' ')) return 5
  const flat = needle.replaceAll(' ', '')
  if (flat.length >= 5 && target.replaceAll(' ', '').includes(flat)) return 4
  const terms = needle.split(' ').filter((t) => t.length > 1)
  const available = new Set(target.split(' '))
  const hits = terms.filter((w) => available.has(w)).length
  return terms.length > 1 && hits >= Math.ceil(terms.length * 0.65) ? 2 : 0
}
async function search(q: string): Promise<Song[]> {
  const data = await json(root + '/tracks/search?query=' + encodeURIComponent(q) + '&limit=12', 6800)
  if (!Array.isArray(data.data)) throw new Error()
  return data.data.flatMap(parse)
}
async function matches(query: string, origin: string): Promise<PickResult> {
  const { titles, artists, compact } = variants(query)
  const requests = new Set<string>(),
    found = new Map<string, Song>()
  const priority = new Map<string, number>()
  let failures = 0
  async function batch(parts: string[]) {
    const todo = [...new Set(parts)]
      .filter((v) => v && normalizeWords(v) && !requests.has(v))
      .slice(0, 4 - requests.size)
    const jobs = todo.map((q) => {
      requests.add(q)
      return search(q)
    })
    for (const result of await Promise.allSettled(jobs)) {
      if (result.status === 'rejected') {
        failures++
        continue
      }
      for (const song of result.value) {
        const text = song.name + ' ' + song.artist
        const titleRank = Math.max(0, ...titles.map((q) => score(q, artists.length ? song.name : text)))
        if (!titleRank) continue
        const artistRank = Math.max(0, ...artists.map((q) => score(q, text)))
        found.set(song.src, song)
        priority.set(song.src, titleRank * 10 + artistRank)
      }
    }
  }
  await batch(titles)
  if (!found.size) {
    const alternate = titles.map((t) => t.replace(/^ما(?=[\u0621-\u064a]{3,})/, 'ما ').trim())
    await batch([...alternate, ...compact, ...artists])
  }
  if (!found.size && failures) throw new Failure('Some searches timed out. Please try again.', 503)
  const songs = [...found.values()].sort((a, b) => priority.get(b.src)! - priority.get(a.src)!).slice(0, 6)
  const suggestions = [...new Set([...artists, ...titles])].filter((s) => s !== query)
  return { songs, query, origin, exact: false, suggestions: songs.length ? [] : suggestions }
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
    const src = watchUrl(youtube)
    return {
      songs: [{ src, name: 'YouTube', artist: '', seconds: 0 }],
      query: '',
      origin: 'YouTube',
      exact: true,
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
  return matches(query, origin)
}
