// Youniverse · English alerts and Walkie-Talkie. Offline installer, no npm packages required.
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
if(!['package.json','app/together/cuddle.tsx','server/radio.ts',...files].every(f=>fs.existsSync(f))) stop('Run this in your Youniverse folder with package.json and the Together update.')
for(const file of [...files,...Object.keys(patch.files)]){
  let part=file
  while(part!=='.'){
    if(fs.existsSync(part) && fs.lstatSync(part).isSymbolicLink())stop('Symlink found: '+part)
    part=path.dirname(part)
  }
}
const mods = {}
const existing = {}
for (const file of files) {
  if(!fs.lstatSync(file).isFile())stop('Expected a regular file: '+file)
  const old = read(file)
  existing[file] = old
  let text = normalize(old)
  if(patch.changes[file].every(([,added])=>text.includes(added)))continue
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
console.log('Youniverse · English alerts and Walkie-Talkie')
console.log(Object.keys(mods).join('\n'))
if(process.argv.includes('--check')){console.log('Compatible. No files changed.');process.exit(0)}
const backup=fs.mkdtempSync(path.join(os.tmpdir(),'youniverse-alerts-'))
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
  "changes": {
    "app/api/radio/route.ts": [
      [
        "import { profiles } from '../../content'\nimport { radio, radioRequest } from '../../../server/radio'\nimport { guard, checkOrigin, handle, reply } from '../../../server/store'\nexport async function POST(req: Request) {\n  try {\n    checkOrigin(req)\n    const role = await guard()\n    const body = await req.text()\n    if (body.length > 54000) return reply({}, 413)\n    const parsed = radioRequest.safeParse(JSON.parse(body))\n    if (!parsed.success) return reply({ error: 'Check your link or session details.' }, 400)\n    if (role !== 'local' && parsed.data.profile !== profiles[role === 'admin' ? 0 : 1]) return reply({}, 403)\n    return reply(await radio(parsed.data))\n  } catch (error) {\n    if (error instanceof SyntaxError) return reply({}, 400)\n    return handle(error)\n  }\n}\n",
        "import { after } from 'next/server'\nimport { notifyPartner } from '../../../server/push'\nimport { recordCall } from '../../../server/walkie-alert'\nimport { profiles } from '../../content'\nimport { radio, radioRequest } from '../../../server/radio'\nimport { guard, checkOrigin, handle, reply } from '../../../server/store'\nexport async function POST(req: Request) {\n  try {\n    checkOrigin(req)\n    const role = await guard()\n    const body = await req.text()\n    if (body.length > 54000) return reply({}, 413)\n    const parsed = radioRequest.safeParse(JSON.parse(body))\n    if (!parsed.success) return reply({ error: 'Check your link or session details.' }, 400)\n    if (role !== 'local' && parsed.data.profile !== profiles[role === 'admin' ? 0 : 1]) return reply({}, 403)\n    const result = await radio(parsed.data)\n    const { profile, action } = parsed.data\n    if (action.type === 'voice' && (action.op === 'join' || action.op === 'leave')) {\n      const at = Date.now()\n      after(async () => {\n        try {\n          const ring = await recordCall(profile, action.tab, action.op === 'join', at)\n          if (ring && role !== 'local') await notifyPartner(role, 'walkie')\n        } catch {\n          console.warn('Walkie alert unavailable. Voice is unaffected.')\n        }\n      })\n    }\n    return reply(result)\n  } catch (error) {\n    if (error instanceof SyntaxError) return reply({}, 400)\n    return handle(error)\n  }\n}\n"
      ]
    ],
    "app/api/room/route.ts": [
      [
        "import { after } from 'next/server'\nimport { profiles } from '../../content'\nimport { notifyPartner } from '../../../server/push'\nimport { presence, intent, mark, change, snapshot, type Extended } from '../../../server/together'\n",
        "import { after } from 'next/server'\nimport { profiles } from '../../content'\nimport { pendingCall } from '../../../server/walkie-alert'\nimport { notifyPartner } from '../../../server/push'\nimport { presence, intent, mark, change, snapshot, type Extended } from '../../../server/together'\n"
      ],
      [
        "        }\n      }\n      return reply({ now, users, posts: posts.slice(0, 40), life: snapshot(extra, profile, now) })\n    }\n    await retirePhoto(added)\n",
        "        }\n      }\n      return reply({ now, users, ring: pendingCall(doc, profile, now), posts: posts.slice(0, 40), life: snapshot(extra, profile, now) })\n    }\n    await retirePhoto(added)\n"
      ]
    ],
    "app/mobile.tsx": [
      [
        "      <small>\n        {allowed\n          ? 'Messages, hugs, flowers and Thursday reminders. Notes stay private.'\n          : 'Message alerts are paused in the dashboard.'}\n      </small>\n",
        "      <small>\n        {allowed\n          ? 'Messages, hugs, flowers, walkie-talkie calls and Thursday reminders. Alerts show the sender’s name, not your notes.'\n          : 'Message alerts are paused in the dashboard.'}\n      </small>\n"
      ]
    ],
    "app/radio/index.tsx": [
      [
        "    config = world.radio ?? station\n  const [mode, setMode] = useState<Mode>(initial === 'Talk' && !config.voice ? 'Room' : initial)\n  const room = useMix(me, !preview && mode === 'Listen')\n  const tabs: Mode[] = ['Listen', ...(config.voice ? ['Talk' as const] : []), 'Room']\n",
        "    config = world.radio ?? station\n  const [mode, setMode] = useState<Mode>(initial === 'Talk' && !config.voice ? 'Room' : initial)\n  useEffect(() => {\n    if (initial === 'Talk' && config.voice) setMode('Talk')\n  }, [initial, config.voice])\n  const room = useMix(me, !preview && mode === 'Listen')\n  const tabs: Mode[] = ['Listen', ...(config.voice ? ['Talk' as const] : []), 'Room']\n"
      ]
    ],
    "app/room.tsx": [
      [
        "} from 'lucide-react'\nimport { Sprite, Spark, Logo } from './art'\nimport { send, labels, profiles, type View, type State } from './content'\nimport { Booth } from './booth'\n",
        "} from 'lucide-react'\nimport { Sprite, Spark, Logo } from './art'\nimport { alertText } from './alert-text'\nimport { send, labels, profiles, type View, type State } from './content'\nimport { Booth } from './booth'\n"
      ],
      [
        "          if (letter && world.notify[profiles.indexOf(profile)] && letter.id > lastSeen.current) {\n            lastSeen.current = letter.id\n            tell(\n              nick(letter.sender) +\n                (letter.kind === 'hug'\n                  ? ' sent you a hug!'\n                  : letter.kind === 'letter'\n                    ? ' misses you!'\n                    : ' sent you flowers!'),\n            )\n          }\n        }\n",
        "          if (letter && world.notify[profiles.indexOf(profile)] && letter.id > lastSeen.current) {\n            lastSeen.current = letter.id\n            // The hug has its own animated alert.\n            if (letter.kind !== 'hug') {\n              const kind = letter.kind === 'bouquet' ? 'bouquet' : 'letter'\n              tell(alertText(kind, profiles.indexOf(letter.sender), nick(letter.sender)))\n            }\n          }\n        }\n"
      ],
      [
        "    setView('inbox')\n  }, [])\n  useMobileRoom(role, preview, openMail)\n  useEffect(() => {\n",
        "    setView('inbox')\n  }, [])\n  const ring = (data as State & { ring?: number }).ring\n  const [dismissed, dismiss] = useState(0)\n  const ringing = !!ring && ring > dismissed && !!world.notify[profiles.indexOf(profile)] && world.radio?.voice !== false\n  useEffect(() => {\n    if (!ring) return\n    const id = window.setTimeout(() => dismiss(ring), Math.max(0, 30000 - (data.now - ring)))\n    return () => clearTimeout(id)\n  }, [ring, data.now])\n  const openTalk = useCallback(() => {\n    if (world.radio?.voice === false) return\n    explore(null)\n    fromOS.current = false\n    say('')\n    play(false)\n    setRadioTab('Talk')\n    setView('music')\n    if (ring) dismiss(ring)\n  }, [ring, world.radio?.voice])\n  useMobileRoom(role, preview, openMail)\n  useEffect(() => {\n"
      ],
      [
        "      explore('box')\n    }\n    const receive = (e: MessageEvent) => { if (e.data?.type === 'yh-open-box') openBox() }\n    const url = new URL(location.href)\n    if (url.searchParams.get('box') === '1') {\n      url.searchParams.delete('box')\n      history.replaceState(history.state, '', url)\n",
        "      explore('box')\n    }\n    const receive = (e: MessageEvent) => {\n      if (e.data?.type === 'yh-open-talk') openTalk()\n      else if (e.data?.type === 'yh-open-box') openBox()\n    }\n    const url = new URL(location.href)\n    if (url.searchParams.get('talk') === '1') {\n      url.searchParams.delete('talk')\n      history.replaceState(history.state, '', url)\n      openTalk()\n    } else if (url.searchParams.get('box') === '1') {\n      url.searchParams.delete('box')\n      history.replaceState(history.state, '', url)\n"
      ],
      [
        "    navigator.serviceWorker?.addEventListener('message',receive)\n    return () => navigator.serviceWorker?.removeEventListener('message',receive)\n  }, [preview])\n  async function fit() {\n    try {\n",
        "    navigator.serviceWorker?.addEventListener('message',receive)\n    return () => navigator.serviceWorker?.removeEventListener('message',receive)\n  }, [preview, openTalk])\n  async function fit() {\n    try {\n"
      ],
      [
        "        <div className=\"controls\">\n          <Dock hug={() => explore('hug')} hearts={() => open('sync')} terms={() => explore('terms')}\n            talk={() => { open('music'); setRadioTab('Talk') }}\n            voice={world.radio?.voice !== false} here={online ? nick(other) : ''} />\n        </div>\n        {toast && !view && !activity && (\n          <button\n            role=\"status\"\n            className=\"toast\"\n            onClick={() => open(toast.startsWith('Two') ? 'sync' : 'inbox')}\n",
        "        <div className=\"controls\">\n          <Dock hug={() => explore('hug')} hearts={() => open('sync')} terms={() => explore('terms')}\n            talk={openTalk}\n            voice={world.radio?.voice !== false} here={online ? nick(other) : ''} />\n        </div>\n        {ringing && !view && !activity && (\n          <button className=\"toast\" dir=\"ltr\" onClick={openTalk}>\n            <span role=\"status\">{alertText('walkie', profiles.indexOf(other), nick(other))}</span>\n          </button>\n        )}\n        {toast && !ringing && !view && !activity && (\n          <button\n            role=\"status\"\n            dir=\"auto\"\n            className=\"toast\"\n            onClick={() => open(toast.startsWith('Two') ? 'sync' : 'inbox')}\n"
      ]
    ],
    "app/together/index.tsx": [
      [
        "import { useMood } from './mood'\nimport { Pixel } from './pixels'\nimport { HugScene } from './cuddle'\nimport { Notes, Closet, Cafe, Garden, Observatory, type Info } from './activities'\n",
        "import { useMood } from './mood'\nimport { Pixel } from './pixels'\nimport { alertText } from '../alert-text'\nimport { useWorld } from '../model'\nimport { HugScene } from './cuddle'\nimport { Notes, Closet, Cafe, Garden, Observatory, type Info } from './activities'\n"
      ],
      [
        "    [stale, expire] = useState(true)\n  const [hug, receive] = useState(0)\n  const seq = useRef(0),\n    tab = useRef(''),\n",
        "    [stale, expire] = useState(true)\n  const [hug, receive] = useState(0)\n  const alerts = useWorld().notify[profiles.indexOf(me)]\n  const partner = profiles.find(p => p !== me)!\n  const seq = useRef(0),\n    tab = useRef(''),\n"
      ],
      [
        "  }, [state.now])\n  useEffect(() => {\n    if (!init || preview || hidden || page || otherPanel) return\n    const msg = state.posts.find((p) => p.sender !== me && p.kind === 'hug' && !p.opened)\n    if (!msg) return\n",
        "  }, [state.now])\n  useEffect(() => {\n    if (!init || preview || hidden || page || otherPanel || !alerts) return\n    const msg = state.posts.find((p) => p.sender !== me && p.kind === 'hug' && !p.opened)\n    if (!msg) return\n"
      ],
      [
        "    receive(msg.id)\n    if (!quiet) navigator.vibrate?.([75, 75, 125])\n  }, [state.posts, me, init, preview, quiet, hidden, page, otherPanel])\n  useEffect(() => {\n    if (hug) {\n",
        "    receive(msg.id)\n    if (!quiet) navigator.vibrate?.([75, 75, 125])\n  }, [state.posts, me, init, preview, quiet, hidden, page, otherPanel, alerts])\n  useEffect(() => {\n    if (hug) {\n"
      ],
      [
        "          }}\n        >\n          <HugScene data={data} />A hug from {nick(profiles.find((p) => p !== me)!)} ♥\n        </button>\n      )}\n",
        "          }}\n        >\n          <HugScene data={data} />\n          <span dir=\"ltr\">{alertText('hug', profiles.indexOf(partner), nick(partner))}</span>\n        </button>\n      )}\n"
      ]
    ],
    "server/push.ts": [
      [
        "import webpush, { type PushSubscription, type VapidKeys } from 'web-push'\nimport { z } from 'zod'\nimport { Failure, read, supa, visible } from './store'\n\n",
        "import webpush, { type PushSubscription, type VapidKeys } from 'web-push'\nimport { z } from 'zod'\nimport { alertText, type PersonalAlert } from '../app/alert-text'\nimport { Failure, read, supa, visible } from './store'\n\n"
      ],
      [
        "  return data.length > 0\n}\nasync function deliver(device: Device, keys: VapidKeys, kind: string) {\n  if (!subscription.safeParse(device.sub).success) return 'expired'\n  try {\n    await webpush.sendNotification(device.sub, JSON.stringify({ kind }), {\n      vapidDetails: { ...keys, subject: device.origin + '/' },\n      timeout: 5000,\n      TTL: kind === 'thursday' ? 10800 : 1800,\n      urgency: 'high',\n    })\n",
        "  return data.length > 0\n}\nasync function deliver(device: Device, keys: VapidKeys, kind: string, body?: string) {\n  if (!subscription.safeParse(device.sub).success) return 'expired'\n  try {\n    await webpush.sendNotification(device.sub, JSON.stringify({ kind, body }), {\n      vapidDetails: { ...keys, subject: device.origin + '/' },\n      timeout: 5000,\n      TTL: kind === 'walkie' ? 30 : kind === 'thursday' ? 10800 : 1800,\n      urgency: 'high',\n    })\n"
      ],
      [
        "}\n\nexport async function notifyPartner(sender: Role, kind: 'letter' | 'hug' | 'bouquet') {\n  const row = await load()\n  if (!row?.doc.devices.length) return\n",
        "}\n\nexport async function notifyPartner(sender: Role, kind: PersonalAlert) {\n  const row = await load()\n  if (!row?.doc.devices.length) return\n"
      ],
      [
        "    .gt('expires_at', new Date().toISOString())\n  if (error || !data) return\n  const valid = new Set(data.map((item) => item.digest))\n  const expired = new Set<Device>()\n",
        "    .gt('expires_at', new Date().toISOString())\n  if (error || !data) return\n  const senderIndex = sender === 'admin' ? 0 : 1\n  const body = alertText(kind, senderIndex, world.names?.[senderIndex])\n  const valid = new Set(data.map((item) => item.digest))\n  const expired = new Set<Device>()\n"
      ],
      [
        "          return\n        }\n        const result = await deliver(d, doc.keys, kind)\n        if (result === 'expired') expired.add(d)\n        if (result === 'failed') console.warn('Web Push delivery failed')\n",
        "          return\n        }\n        const result = await deliver(d, doc.keys, kind, body)\n        if (result === 'expired') expired.add(d)\n        if (result === 'failed') console.warn('Web Push delivery failed')\n"
      ]
    ],
    "public/sw.js": [
      [
        "})\nself.addEventListener('push', (event) => {\n  let kind\n  try {\n    kind = event.data.json().kind\n  } catch {}\n  const body =\n    kind === 'thursday' ? 'It’s Thursday! Open our box and shake out a note ♥' : kind === 'test'\n      ? 'Notifications are ready ♥'\n      : kind === 'hug'\n        ? 'A hug is waiting for you ♥'\n        : kind === 'bouquet'\n          ? 'Flowers just arrived for you.'\n          : 'You have a new message.'\n  event.waitUntil(\n    self.registration.showNotification('Youniverse', {\n      body,\n      icon: '/app-icons/heart-192.png',\n      badge: '/app-icons/badge.png',\n      tag: kind === 'thursday' ? 'yh-thursday' : kind === 'test' ? 'yh-test' : 'yh-mail',\n      data: { box: kind === 'thursday', mail: kind !== 'test' && kind !== 'thursday' },\n    }),\n  )\n",
        "})\nself.addEventListener('push', (event) => {\n  let kind, body\n  try {\n    const data = event.data.json()\n    kind = data.kind\n    if (typeof data.body === 'string') body = data.body\n  } catch {}\n  const fallback = {\n    thursday: 'It’s Thursday! Open our box and draw a note 💛',\n    test: 'Notifications are on ❤️',\n    hug: 'You got a hug 🤗',\n    bouquet: 'You received flowers 🌷',\n    letter: 'Someone misses you ❤️',\n    walkie: 'Someone is trying to reach you on Walkie-Talkie 📻',\n  }\n  const talk = kind === 'walkie'\n  event.waitUntil(\n    self.registration.showNotification('Youniverse', {\n      body: body || fallback[kind] || 'You have a new message ❤️',\n      lang: 'en',\n      dir: 'ltr',\n      icon: '/app-icons/heart-192.png',\n      badge: '/app-icons/badge.png',\n      tag: talk ? 'yh-walkie' : kind === 'thursday' ? 'yh-thursday' : kind === 'test' ? 'yh-test' : 'yh-mail-' + kind,\n      data: { talk, box: kind === 'thursday', mail: !talk && kind !== 'test' && kind !== 'thursday' },\n    }),\n  )\n"
      ],
      [
        "self.addEventListener('notificationclick', (event) => {\n  event.notification.close()\n  const box = !!event.notification.data?.box\n  const mail = !!event.notification.data?.mail\n",
        "self.addEventListener('notificationclick', (event) => {\n  event.notification.close()\n  const talk = !!event.notification.data?.talk\n  const box = !!event.notification.data?.box\n  const mail = !!event.notification.data?.mail\n"
      ],
      [
        "      })\n      if (room) {\n        if (box) room.postMessage({ type: 'yh-open-box' })\n        else if (mail) room.postMessage({ type: 'yh-open-mail' })\n        return room.focus()\n      }\n      return self.clients.openWindow(box ? '/?box=1' : mail ? '/?inbox=1' : '/')\n    })(),\n  )\n",
        "      })\n      if (room) {\n        if (talk) room.postMessage({ type: 'yh-open-talk' })\n        else if (box) room.postMessage({ type: 'yh-open-box' })\n        else if (mail) room.postMessage({ type: 'yh-open-mail' })\n        return room.focus()\n      }\n      return self.clients.openWindow(talk ? '/?talk=1' : box ? '/?box=1' : mail ? '/?inbox=1' : '/')\n    })(),\n  )\n"
      ]
    ]
  },
  "files": {
    "app/alert-text.ts": "export type PersonalAlert = 'letter' | 'hug' | 'bouquet' | 'walkie'\n\n// Keep private notes off the lock screen. Use the profile name for non-Latin nicknames.\nexport function alertText(kind: PersonalAlert, senderIndex: number, displayName?: string) {\n  const profile = senderIndex === 1 ? 'Maloka' : 'Youssef'\n  const nickname = displayName?.trim().replace(/[\\r\\n]+/g, ' ')\n  const who =\n    nickname &&\n    nickname.toLowerCase() !== profile.toLowerCase() &&\n    !/[^\\p{Script=Latin}\\p{Script=Common}\\p{Script=Inherited}]/u.test(nickname) &&\n    /\\p{Script=Latin}/u.test(nickname)\n      ? nickname\n      : profile\n  const action = {\n    hug: 'hugged you 🤗',\n    letter: 'misses you ❤️',\n    bouquet: 'sent you flowers 🌷',\n    walkie: 'is trying to reach you on Walkie-Talkie 📻',\n  }\n  return who + ' ' + action[kind]\n}\n",
    "server/walkie-alert.ts": "import { profiles } from '../app/content'\nimport { load } from './play-store'\nimport { read, commit } from './store'\n\ntype Invitation = { from: string; tab: string; at: number; active: boolean }\ntype RingState = { walkieInvite?: Invitation }\ntype Voice = { members: Record<string, { tab: string; seen: number }> }\n\nexport function pendingCall(doc: object, recipient: string, now: number) {\n  const ring = (doc as RingState).walkieInvite\n  if (!ring?.active || ring.from === recipient || now - ring.at >= 30000) return\n  return ring.at\n}\n\n// Run after the radio request. A late leave from an old tab, a second join\n// or a simultaneous answer must never ring both people or reopen an ended call.\nexport async function recordCall(from: string, tab: string, join: boolean, at: number) {\n  const other = profiles.find((p) => p !== from)!\n  for (let retry = 0; retry < 6; retry++) {\n    const { doc, rev } = await read('activity')\n    const state = doc as typeof doc & RingState\n    const old = state.walkieInvite\n    if (!join && (!old?.active || old.from !== from || old.tab !== tab)) return false\n    const call = await load<Voice>('voice', () => ({ members: {} }))\n    const own = call?.doc.members[from]\n    const peer = call?.doc.members[other]\n    const now = Date.now()\n    if (join && (own?.tab !== tab || now - at >= 30000)) return false\n    const answered = !!peer && now - peer.seen < 30000\n    let ring = false\n    if (!join || answered) {\n      if (!old?.active) return false\n      state.walkieInvite = { ...old, active: false }\n    } else {\n      if (old?.from === from && old.tab === tab) return false\n      // Coalesce accidental double taps while preserving a new tab's cancellation.\n      ring = !old || old.from !== from || at - old.at >= 15000\n      state.walkieInvite = { from, tab, at: ring ? at : old!.at, active: true }\n    }\n    if (await commit('activity', rev, state)) return ring\n  }\n  return false\n}\n"
  }
}}
