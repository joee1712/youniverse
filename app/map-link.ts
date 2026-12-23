export type MapPoint = { lat: number; lng: number; approximate: boolean }
const number = '[+-]?(?:[0-9]{1,3}(?:\\.[0-9]+)?|\\.[0-9]+)'
const pair = new RegExp('^(?:loc:)?\\s*(' + number + ')\\s*,\\s*(' + number + ')(?:\\s*\\([^()]*\\))?$', 'i')
const marker = new RegExp('!3d(' + number + ')!4d(' + number + ')(?=!|/|$)', 'gi')
const viewport = new RegExp('(?:^|/)@(' + number + '),(' + number + ')(?=,|/|$)')
const countries = new Set([
  'com',
  'com.eg',
  'eg',
  'com.sa',
  'ae',
  'com.kw',
  'com.qa',
  'com.bh',
  'com.om',
  'jo',
  'com.tr',
  'co.uk',
  'de',
  'fr',
  'es',
  'it',
  'nl',
  'ca',
  'co.in',
  'com.au',
  'co.jp',
  'com.br',
  'gr',
  'ma',
  'dz',
  'tn',
  'com.lb',
])

function digits(text: string) {
  return text
    .replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) & 15))
    .replace(/٫/g, '.')
    .replace(/،/g, ',')
    .replace(/−/g, '-')
    .replace(/[\u200e\u200f\u061c]/g, '')
}
function parseURL(text: string) {
  if (!text || text.length > 8192 || /[\\\r\n\t]/.test(text)) return null
  try {
    const u = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text)
    if (u.username || u.password || u.port || !['https:', 'http:'].includes(u.protocol)) return null
    return u
  } catch {
    return null
  }
}
// Rebuild short links from a known host and a single token. No tracking arguments are forwarded.
export function shortLink(text: string): string | null {
  const u = parseURL(text)
  if (!u) return null
  const host = u.hostname
  if (host !== 'maps.app.goo.gl' && host !== 'goo.gl' && host !== 'share.google') return null
  const valid = host === 'goo.gl' ? /^\/maps\/[A-Za-z0-9_-]{3,160}\/?$/ : /^\/[A-Za-z0-9_-]{3,160}\/?$/
  if (!valid.test(u.pathname)) return null
  return 'https://' + host + u.pathname.replace(/\/$/, '')
}
function coords(lat: string, lng: string, approximate = false): MapPoint | null {
  const a = Number(lat),
    b = Number(lng)
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 85 || Math.abs(b) > 180) return null
  return { lat: a, lng: b, approximate }
}
function decode(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
function point(s: string, approx = false) {
  const m = digits(s.trim()).match(pair)
  return m ? coords(m[1], m[2], approx) : null
}
export function mapPoint(text: string): MapPoint | null {
  const raw = text.trim()
  if (!raw || raw.length > 8192) return null
  const direct = point(raw)
  if (direct) return direct
  const url = parseURL(raw)
  if (!url) return null
  const domain = /^(?:(www|maps)\.)?google\.(.+)$/.exec(url.hostname)
  if (!domain || !countries.has(domain[2])) return null
  const path = digits(decode(url.pathname))
  if (domain[1] !== 'maps' && !/^\/maps(?:\/|$)/i.test(path)) return null
  const params = url.searchParams
  const directions = /^\/maps\/dir(?:\/|$)/i.test(path) || params.has('destination') || params.has('daddr')
  const dest = params.get('destination') || params.get('daddr')
  if (dest) return point(dest)
  // The map camera (@...) may be kilometres away from the selected marker.
  const data = path + '/' + digits(params.get('data') || '')
  const matches = [...data.matchAll(marker)]
  const pin = matches.at(-1)
  if (directions) {
    const stops = path
      .split('/')
      .slice(3)
      .filter((s) => s && !s.startsWith('@') && !s.startsWith('data='))
    const last = stops.at(-1)
    if (last && point(last.replaceAll('+', ' '))) return point(last.replaceAll('+', ' '))
    // A route can include the origin, intermediate stops and viewport. Don't guess.
    return null
  }
  if (pin) return coords(pin[1], pin[2])
  for (const key of ['query', 'q']) {
    const value = params.get(key)
    if (value && point(value)) return point(value)
  }
  const part = path.match(/^\/maps\/(?:place|search)\/([^/]+)/i)?.[1]
  if (part) {
    const exact = point(part.replaceAll('+', ' '))
    if (exact) return exact
  }
  const coded = codedPlace(params.get('q') || params.get('query') || part || '', params.get('ftid') || data)
  if (coded) return coded
  const cam = path.match(viewport)
  if (cam) return coords(cam[1], cam[2], true)
  for (const key of ['center', 'll']) {
    const value = params.get(key)
    if (value && point(value, true)) return point(value, true)
  }
  return null
}
export function pastedLocation(value: string) {
  const text = value.replace(/[\u200e\u200f\u061c]/g, '').trim()
  const link = text.match(/https?:\/\/[^\s<>"“”]+/i)?.[0]
  return link ? link.replace(/[،؛.,;]+$/, '') : text
}

// Some iOS place links give a Plus Code instead of a marker. URLSearchParams
// can turn the code's literal + into a space. A short code needs a reference:
// use a nearby S2 leaf only to recover the prefix, never as the pin itself.
function codedPlace(name: string, id: string): MapPoint | null {
  const alphabet = '23456789CFGHJMPQRVWX'
  const code =
    /(?:^|[^A-Z0-9])([23456789CFGHJMPQRVWX]{8}|[23456789CFGHJMPQRVWX]{4})[+ ]([23456789CFGHJMPQRVWX]{2,3})(?![A-Z0-9])/i.exec(
      name.toUpperCase(),
    )
  if (!code) return null
  const short = code[1].length === 4
  const token = id.match(/(?:^|!1s)(0x[a-f0-9]{1,16}):0x[a-f0-9]{1,16}(?=!|\/|$)/i)
  const near = token && anchor(token[1])
  if (short && !near) return null
  const v = [...(code[1] + code[2])].map((c) => alphabet.indexOf(c))
  let lat = short ? 0 : -90,
    lng = short ? 0 : -180
  let size = short ? 1 : 400
  for (let i = 0; i + 1 < v.length; i += 2) {
    size /= 20
    lat += size * v[i]
    lng += size * v[i + 1]
  }
  const grid = v.length % 2
  const tail = v[v.length - 1]
  lat += grid ? ((Math.floor(tail / 4) + 0.5) * size) / 5 : size / 2
  lng += grid ? (((tail % 4) + 0.5) * size) / 4 : size / 2
  if (short && near) {
    lat += Math.round(near[0] - lat)
    lng += Math.round(near[1] - lng)
    if (Math.hypot(lat - near[0], lng - near[1]) > 0.05) return null
  }
  return coords(lat.toFixed(7), lng.toFixed(7), true)
}

// Decode the Hilbert path on a cube face and project it back to the sphere.
function anchor(hex: string) {
  const cell = BigInt(hex)
  const face = Number(cell >> 61n)
  if (face > 5 || !(cell & 1n)) return null
  let orientation = face & 1,
    i = 0,
    j = 0
  for (let shift = 59n; shift > 0n; shift -= 2n) {
    const pos = Number((cell >> shift) & 3n)
    const ij = [
      [0, 1, 3, 2],
      [0, 2, 3, 1],
      [3, 2, 0, 1],
      [3, 1, 0, 2],
    ][orientation][pos]
    i = i * 2 + (ij >> 1)
    j = j * 2 + (ij & 1)
    orientation ^= [1, 0, 0, 3][pos]
  }
  const uv = (n: number) => {
    const s = (n + 0.5) / 2 ** 30
    return (s >= 0.5 ? 4 * s * s - 1 : 1 - 4 * (1 - s) ** 2) / 3
  }
  const u = uv(i),
    v = uv(j)
  const [x, y, z] = [
    [1, u, v],
    [-u, 1, v],
    [-u, -v, 1],
    [-1, -v, -u],
    [v, -1, -u],
    [v, u, -1],
  ][face]
  return [(Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI, (Math.atan2(y, x) * 180) / Math.PI]
}
