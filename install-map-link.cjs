// Youniverse · Google Maps links. Offline installer, no npm packages required.
// Run from the folder with package.json. Add --check to preview the file list.
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const patch = getPatch()
function stop(message) {
  console.error(message + '\nNo files changed.')
  process.exit(1)
}
const normalize = text => text.replace(/\r\n/g,'\n')
const read = file => fs.readFileSync(file,'utf8')
const files = Object.keys(patch.changes)
if(!['package.json','app/content.ts','server/store.ts','app/map-image.ts','app/map-photo.module.css',...files].every(f=>fs.existsSync(f))) stop('Run this in your Youniverse folder with package.json and the map photo update.')
const mods = {}
const existing = {}
for (const file of files) {
  if(!fs.lstatSync(file).isFile())stop('Expected a regular file: '+file)
  const old = read(file)
  existing[file] = old
  let text = normalize(old)
  if(text.includes(patch.markers[file])){
    if(!patch.changes[file].every(([,added])=>text.includes(added)))stop('Partial or customized patch detected in '+file+'. Keep your current files.')
    continue
  }
  for (const [match,replacement] of patch.changes[file]) {
    if(text.split(match).length!==2)stop('Cannot safely merge '+ file +' near '+ match.trim().slice(0,65)+'. Keep your current files.')
    text = text.replace(match,()=>replacement)
  }
  mods[file] = old.includes('\r\n')?text.replaceAll('\n','\r\n'):text
}
for (const [file,content] of Object.entries(patch.files)){
  if(fs.existsSync(file)) {
    if(normalize(read(file))!==content)stop('Found a custom file at '+file+'. Please keep your copy and compare it with the update.')
  } else mods[file]=content
}
if(!Object.keys(mods).length){ console.log('Already installed. No changes needed.');process.exit(0) }
console.log('Youniverse · Google Maps links')
console.log(Object.keys(mods).join('\n'))
if(process.argv.includes('--check')){console.log('Compatible. No files changed.');process.exit(0)}
const backup=fs.mkdtempSync(path.join(os.tmpdir(),'youniverse-map-link-'))
for (const file of Object.keys(mods)) if(existing[file]!==undefined){
  const dest=path.join(backup,file)
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  fs.writeFileSync(dest,existing[file])
}
console.log('Backup of previous files:',backup)
const written=[]
try {
  for(const [file,content] of Object.entries(mods)){
    fs.mkdirSync(path.dirname(file),{recursive:true})
    if(existing[file]!==undefined){
      if(read(file)!==existing[file])throw new Error('File changed during install: '+file)
      written.push(file)
      fs.writeFileSync(file,content)
    } else {
      fs.writeFileSync(file,content,{flag:'wx'})
      written.push(file)
    }
  }
} catch(err) {
  for(const file of written.reverse()){
    if(existing[file]!==undefined)fs.writeFileSync(file,existing[file])
    else fs.rmSync(file,{force:true})
  }
  throw err
}
console.log('Installed. Run npm run build and check git status before publishing.')

function getPatch(){return {
  "markers": {
    "app/map.tsx": "from './map-link-field'"
  },
  "changes": {
    "app/map.tsx": [
      [
        "import { prepareMapPhoto, saveMapPhoto } from './map-image'\nimport styles from './map-photo.module.css'\n\nconst empty: Place = { title: '', note: '', stamp: '', lat: 31, lng: 29, photo: null }\n",
        "import { prepareMapPhoto, saveMapPhoto } from './map-image'\nimport styles from './map-photo.module.css'\nimport { useMapLink } from './map-link-field'\n\nconst empty: Place = { title: '', note: '', stamp: '', lat: 31, lng: 29, photo: null }\n"
      ],
      [
        "  const [notice, report] = useState('')\n  const locked = pending || preparing\n  const image = draft && (attachment ? thumbnail : picture(draft))\n  useEffect(() => {\n",
        "  const [notice, report] = useState('')\n  const locked = pending || preparing\n  const maps = useMapLink(({ lat, lng }) => {\n    edit((current) => current && { ...current, lat, lng })\n    move({ lat, lng })\n    zoom(16)\n  })\n  const image = draft && (attachment ? thumbnail : picture(draft))\n  useEffect(() => {\n"
      ],
      [
        "  }\n  const db = async (action: string) => {\n    if (action !== 'places' && (locked || preview)) return\n    report('')\n",
        "  }\n  const db = async (action: string) => {\n    if (action === 'save' && maps.blocked) return\n    if (action !== 'places' && (locked || preview)) return\n    report('')\n"
      ],
      [
        "  }\n  const focus = (p: Place) => {\n    clearFile()\n    select(p)\n",
        "  }\n  const focus = (p: Place) => {\n    maps.reset()\n    clearFile()\n    select(p)\n"
      ],
      [
        "          if (!drag.current) return\n          if (!drag.current.moved && draft && !locked) {\n            const b = e.currentTarget.getBoundingClientRect()\n            edit({ ...draft, ...location(left + e.clientX - b.left, top + e.clientY - b.top, z) })\n",
        "          if (!drag.current) return\n          if (!drag.current.moved && draft && !locked) {\n            maps.reset()\n            const b = e.currentTarget.getBoundingClientRect()\n            edit({ ...draft, ...location(left + e.clientX - b.left, top + e.clientY - b.top, z) })\n"
      ],
      [
        "            disabled={locked}\n          >\n            <b>Tap the map to place the heart</b>\n            <input\n              aria-label=\"Place name\"\n",
        "            disabled={locked}\n          >\n            {maps.field}\n            <input\n              aria-label=\"Place name\"\n"
      ],
      [
        "                  {k === 'lat' ? 'Latitude' : 'Longitude'}\n                  <input\n                    key={draft[k]}\n                    required\n                    step=\"any\"\n",
        "                  {k === 'lat' ? 'Latitude' : 'Longitude'}\n                  <input\n                    key={maps.version + '-' + draft[k]}\n                    required\n                    step=\"any\"\n"
      ],
      [
        "                    max={k === 'lat' ? 85 : 180}\n                    defaultValue={draft[k].toFixed(6)}\n                    onBlur={(e) => {\n                      if (e.target.validity.valid) {\n                        const point = { ...draft, [k]: Number(e.target.value) }\n                        edit(point)\n                        move({ lat: point.lat, lng: point.lng })\n",
        "                    max={k === 'lat' ? 85 : 180}\n                    defaultValue={draft[k].toFixed(6)}\n                    onChange={() => maps.reset()}\n                    onBlur={(e) => {\n                      if (e.target.validity.valid) {\n                        const value = Number(e.target.value)\n                        if (value === Number(draft[k].toFixed(6))) return\n                        maps.reset()\n                        const point = { ...draft, [k]: value }\n                        edit(point)\n                        move({ lat: point.lat, lng: point.lng })\n"
      ],
      [
        "            )}\n            <div className=\"row\">\n              <button className=\"primary\" disabled={!draft.title.trim() || locked || preview}>\n                <MapPin size={18} />\n                {pending ? 'Saving…' : 'Save memory'}\n",
        "            )}\n            <div className=\"row\">\n              <button className=\"primary\" disabled={!draft.title.trim() || locked || preview || maps.blocked}>\n                <MapPin size={18} />\n                {pending ? 'Saving…' : 'Save memory'}\n"
      ],
      [
        "                className=\"secondary\"\n                onClick={() => {\n                  clearFile()\n                  edit(null)\n",
        "                className=\"secondary\"\n                onClick={() => {\n                  maps.reset()\n                  clearFile()\n                  edit(null)\n"
      ]
    ]
  },
  "files": {
    "app/map-link.ts": "export type MapPoint = { lat: number; lng: number; approximate: boolean }\nconst number = '[+-]?(?:[0-9]{1,3}(?:\\\\.[0-9]+)?|\\\\.[0-9]+)'\nconst pair = new RegExp('^(?:loc:)?\\\\s*(' + number + ')\\\\s*,\\\\s*(' + number + ')(?:\\\\s*\\\\([^()]*\\\\))?$', 'i')\nconst marker = new RegExp('!3d(' + number + ')!4d(' + number + ')(?=!|/|$)', 'gi')\nconst viewport = new RegExp('(?:^|/)@(' + number + '),(' + number + ')(?=,|/|$)')\nconst countries = new Set([\n  'com',\n  'com.eg',\n  'eg',\n  'com.sa',\n  'ae',\n  'com.kw',\n  'com.qa',\n  'com.bh',\n  'com.om',\n  'jo',\n  'com.tr',\n  'co.uk',\n  'de',\n  'fr',\n  'es',\n  'it',\n  'nl',\n  'ca',\n  'co.in',\n  'com.au',\n  'co.jp',\n  'com.br',\n  'gr',\n  'ma',\n  'dz',\n  'tn',\n  'com.lb',\n])\n\nfunction digits(text: string) {\n  return text\n    .replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) & 15))\n    .replace(/٫/g, '.')\n    .replace(/،/g, ',')\n    .replace(/−/g, '-')\n    .replace(/[\\u200e\\u200f\\u061c]/g, '')\n}\nfunction parseURL(text: string) {\n  if (!text || text.length > 8192 || /[\\\\\\r\\n\\t]/.test(text)) return null\n  try {\n    const u = new URL(/^https?:\\/\\//i.test(text) ? text : 'https://' + text)\n    if (u.username || u.password || u.port || !['https:', 'http:'].includes(u.protocol)) return null\n    return u\n  } catch {\n    return null\n  }\n}\n// Rebuild short links from a known host and a single token. No tracking arguments are forwarded.\nexport function shortLink(text: string): string | null {\n  const u = parseURL(text)\n  if (!u) return null\n  const host = u.hostname\n  if (host !== 'maps.app.goo.gl' && host !== 'goo.gl' && host !== 'share.google') return null\n  const valid = host === 'goo.gl' ? /^\\/maps\\/[A-Za-z0-9_-]{3,160}\\/?$/ : /^\\/[A-Za-z0-9_-]{3,160}\\/?$/\n  if (!valid.test(u.pathname)) return null\n  return 'https://' + host + u.pathname.replace(/\\/$/, '')\n}\nfunction coords(lat: string, lng: string, approximate = false): MapPoint | null {\n  const a = Number(lat),\n    b = Number(lng)\n  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 85 || Math.abs(b) > 180) return null\n  return { lat: a, lng: b, approximate }\n}\nfunction decode(s: string) {\n  try {\n    return decodeURIComponent(s)\n  } catch {\n    return s\n  }\n}\nfunction point(s: string, approx = false) {\n  const m = digits(s.trim()).match(pair)\n  return m ? coords(m[1], m[2], approx) : null\n}\nexport function mapPoint(text: string): MapPoint | null {\n  const raw = text.trim()\n  if (!raw || raw.length > 8192) return null\n  const direct = point(raw)\n  if (direct) return direct\n  const url = parseURL(raw)\n  if (!url) return null\n  const domain = /^(?:(www|maps)\\.)?google\\.(.+)$/.exec(url.hostname)\n  if (!domain || !countries.has(domain[2])) return null\n  const path = digits(decode(url.pathname))\n  if (domain[1] !== 'maps' && !/^\\/maps(?:\\/|$)/i.test(path)) return null\n  const params = url.searchParams\n  const directions = /^\\/maps\\/dir(?:\\/|$)/i.test(path) || params.has('destination') || params.has('daddr')\n  const dest = params.get('destination') || params.get('daddr')\n  if (dest) return point(dest)\n  // The map camera (@...) may be kilometres away from the selected marker.\n  const data = path + '/' + digits(params.get('data') || '')\n  const matches = [...data.matchAll(marker)]\n  const pin = matches.at(-1)\n  if (directions) {\n    const stops = path\n      .split('/')\n      .slice(3)\n      .filter((s) => s && !s.startsWith('@') && !s.startsWith('data='))\n    const last = stops.at(-1)\n    if (last && point(last.replaceAll('+', ' '))) return point(last.replaceAll('+', ' '))\n    // A route can include the origin, intermediate stops and viewport. Don't guess.\n    return null\n  }\n  if (pin) return coords(pin[1], pin[2])\n  for (const key of ['query', 'q']) {\n    const value = params.get(key)\n    if (value && point(value)) return point(value)\n  }\n  const part = path.match(/^\\/maps\\/(?:place|search)\\/([^/]+)/i)?.[1]\n  if (part) {\n    const exact = point(part.replaceAll('+', ' '))\n    if (exact) return exact\n  }\n  const cam = path.match(viewport)\n  if (cam) return coords(cam[1], cam[2], true)\n  for (const key of ['center', 'll']) {\n    const value = params.get(key)\n    if (value && point(value, true)) return point(value, true)\n  }\n  return null\n}\nexport function pastedLocation(value: string) {\n  const text = value.replace(/[\\u200e\\u200f\\u061c]/g, '').trim()\n  const link = text.match(/https?:\\/\\/[^\\s<>\"“”]+/i)?.[0]\n  return link ? link.replace(/[،؛.,;]+$/, '') : text\n}\n",
    "app/map-link-field.tsx": "import { useEffect, useRef, useState } from 'react'\nimport { Link2, X } from 'lucide-react'\nimport { mapPoint, shortLink, pastedLocation, type MapPoint } from './map-link'\nimport styles from './map-link.module.css'\n\ntype Phase = 'idle' | 'looking' | 'ok' | 'center' | 'bad' | 'offline'\nconst hints: Record<Phase, string> = {\n  idle: 'Paste a Google Maps link or coordinates, or tap the map.',\n  looking: 'Finding this place…',\n  ok: 'Heart moved. Check the pin before saving.',\n  center: 'This link shows the map center. Tap the map to adjust the heart.',\n  bad: 'Couldn’t find a pin. Share a single place, paste latitude, longitude or tap the map.',\n  offline: 'Couldn’t open the short link. Try again or paste coordinates.',\n}\n\nexport function useMapLink(apply: (point: MapPoint) => void) {\n  const [value, setValue] = useState('')\n  const [phase, status] = useState<Phase>('idle')\n  const [version, refresh] = useState(0)\n  const request = useRef<AbortController | null>(null)\n  useEffect(() => () => request.current?.abort(), [])\n  function reset() {\n    request.current?.abort()\n    request.current = null\n    setValue('')\n    status('idle')\n  }\n  function change(text: string) {\n    reset()\n    setValue(text)\n    const raw = pastedLocation(text)\n    if (!raw) return\n    const controller = new AbortController()\n    request.current = controller\n    status('looking')\n    const timer = setTimeout(async () => {\n      if (controller.signal.aborted) return\n      let result = mapPoint(raw)\n      const url = shortLink(raw)\n      if (!result && url) {\n        const deadline = setTimeout(() => {\n          if (request.current === controller) {\n            controller.abort()\n            status('offline')\n          }\n        }, 12500)\n        try {\n          const res = await fetch('/api/map-link', {\n            method: 'POST',\n            headers: { 'Content-Type': 'application/json' },\n            body: JSON.stringify({ url }),\n            signal: controller.signal,\n          })\n          if (res.status === 401) {\n            location.replace('/login')\n            return\n          }\n          if (!res.ok && res.status !== 422 && res.status !== 400) throw Error()\n          if (res.ok) {\n            const data = await res.json()\n            if (\n              Number.isFinite(data.lat) &&\n              Number.isFinite(data.lng) &&\n              Math.abs(data.lat) <= 85 &&\n              Math.abs(data.lng) <= 180\n            )\n              result = { lat: data.lat, lng: data.lng, approximate: data.approximate === true }\n          }\n        } catch {\n          if (!controller.signal.aborted) status('offline')\n          return\n        } finally {\n          clearTimeout(deadline)\n        }\n      }\n      if (controller.signal.aborted) return\n      if (!result) return status('bad')\n      apply(result)\n      refresh((n) => n + 1)\n      status(result.approximate ? 'center' : 'ok')\n    }, 250)\n    controller.signal.addEventListener('abort', () => clearTimeout(timer), { once: true })\n  }\n  const failed = phase === 'bad' || phase === 'offline'\n  return {\n    reset,\n    version,\n    blocked: failed || phase === 'looking',\n    field: (\n      <div className={styles.box}>\n        <label>\n          <span>\n            <Link2 size={16} aria-hidden=\"true\" />\n            Google Maps link\n          </span>\n          <input\n            inputMode=\"url\"\n            type=\"text\"\n            dir=\"ltr\"\n            placeholder=\"Paste link or coordinates\"\n            maxLength={8192}\n            value={value}\n            onChange={(e) => change(e.currentTarget.value)}\n            autoComplete=\"off\"\n            spellCheck={false}\n            autoCapitalize=\"none\"\n            autoCorrect=\"off\"\n            aria-invalid={failed}\n            onKeyDown={(e) => {\n              if (e.key === 'Enter') {\n                e.preventDefault()\n                e.currentTarget.blur()\n              }\n            }}\n          />\n        </label>\n        {value && (\n          <button type=\"button\" className={styles.clear} onClick={reset} aria-label=\"Clear link\">\n            <X size={17} />\n          </button>\n        )}\n        <small role=\"status\" data-phase={phase}>\n          {hints[phase]}{' '}\n          {phase === 'offline' && (\n            <button className=\"under\" type=\"button\" onClick={() => change(value)}>\n              Retry\n            </button>\n          )}\n        </small>\n      </div>\n    ),\n  }\n}\n",
    "app/map-link.module.css": ".box {\n  width: 100%;\n  min-width: 0;\n  position: relative;\n  text-align: left;\n}\n.box label {\n  display: block;\n  min-width: 0;\n}\n.box label span {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 15px;\n  font-weight: 700;\n  line-height: 22px;\n  margin-bottom: 5px;\n}\n.box label input[type='text'] {\n  font-size: 16px;\n  min-width: 0;\n  box-sizing: border-box;\n  padding-right: 44px;\n  text-overflow: ellipsis;\n}\n.box .clear {\n  position: absolute;\n  right: 3px;\n  top: 30px;\n  width: 40px;\n  height: 40px;\n  display: grid;\n  place-items: center;\n  color: #8e3454;\n  background: transparent;\n  border: none;\n}\n.box small {\n  margin-top: 6px;\n  line-height: 1.35;\n  overflow-wrap: anywhere;\n}\n.box small[data-phase='ok'] {\n  color: #22624b;\n}\n.box small[data-phase='bad'],\n.box small[data-phase='offline'] {\n  color: #9d1e43;\n}\n",
    "app/api/map-link/route.ts": "import { guard, checkOrigin, handle, reply } from '../../../server/store'\nimport { mapPoint, shortLink } from '../../map-link'\n\nexport async function POST(req: Request) {\n  try {\n    checkOrigin(req)\n    await guard()\n  } catch (error) {\n    return handle(error)\n  }\n\n  if (Number(req.headers.get('content-length')) > 10000) return reply({}, 413)\n  const body = await req.json().catch(() => null)\n  let url = typeof body?.url === 'string' ? shortLink(body.url) : null\n  if (!url) return reply({}, 400)\n  const signal = AbortSignal.timeout(8000)\n  const visited = new Set<string>()\n  try {\n    for (let i = 0; i < 3 && url && !visited.has(url); i++) {\n      visited.add(url)\n      const res = await fetch(url, {\n        method: 'GET',\n        redirect: 'manual',\n        cache: 'no-store',\n        signal,\n        headers: { Accept: 'text/html', 'Accept-Language': 'en' },\n      })\n      const location = res.headers.get('location')\n      await res.body?.cancel().catch(() => {})\n      if (!location || ![301, 302, 303, 307, 308].includes(res.status)) break\n      const next: string = new URL(location, url).href\n      const result = mapPoint(next)\n      if (result) return reply(result)\n      // Only another approved short URL may be fetched. Never follow the final target.\n      url = shortLink(next)\n    }\n    return reply({}, 422)\n  } catch {\n    return reply({}, signal.aborted ? 504 : 502)\n  }\n}\n"
  }
}}
