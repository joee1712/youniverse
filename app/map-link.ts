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
