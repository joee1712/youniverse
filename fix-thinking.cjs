// Youniverse · Thinking of You · hold fix. Offline installer, no npm packages required.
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
if(!['package.json','app/map-image.ts','server/store.ts',...files].every(f=>fs.existsSync(f))) stop('Run this in your Youniverse folder with package.json and the Daily Snap update.')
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
console.log('Youniverse · Thinking of You · hold fix')
console.log(Object.keys(mods).join('\n'))
if(process.argv.includes('--check')){console.log('Compatible. No files changed.');process.exit(0)}
const backup=fs.mkdtempSync(path.join(os.tmpdir(),'youniverse-thought-'))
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
    "app/api/room/route.ts": [
      [
        "  ]),\n  repeat: z.boolean().optional(),\n  presence: presence.optional(),\n  event: intent.optional(),\n",
        "  ]),\n  repeat: z.boolean().optional(),\n  thoughtId: z.string().uuid().optional(),\n  presence: presence.optional(),\n  event: intent.optional(),\n"
      ],
      [
        "        // A short tap must survive until the other device's next poll.\n        // Older clients may still send release. The timestamp expires on its own.\n        if (action === 'thinking' && posts.some(p => p.kind === 'thinking' && p.sender === profile && now - p.sent < 8000))\n          return reply({ error: 'Give it a moment.' }, 429)\n        if (action === 'letter' || action === 'bouquet' || action === 'hug' || action === 'thinking')\n          posts.unshift({\n",
        "        // A short tap must survive until the other device's next poll.\n        // Older clients may still send release. The timestamp expires on its own.\n        // Deduplicate retries of the same hold, even if two requests race the revision check.\n        const thoughtId = action === 'thinking' ? parsed.data.thoughtId : undefined\n        if (thoughtId && posts.some(p => p.kind === 'thinking' && p.sender === profile && p.thoughtId === thoughtId))\n          return reply({ saved: thoughtId })\n        if (action === 'letter' || action === 'bouquet' || action === 'hug' || action === 'thinking')\n          posts.unshift({\n"
      ],
      [
        "            sender: profile,\n            kind: action,\n            opened: null,\n          })\n",
        "            sender: profile,\n            kind: action,\n            ...(thoughtId ? { thoughtId } : {}),\n            opened: null,\n          })\n"
      ],
      [
        "          })\n        }\n      }\n      return reply({ now, users, ring: pendingCall(doc, profile, now), posts: posts.slice(0, 40), life: snapshot(extra, profile, now) })\n",
        "          })\n        }\n        if (thoughtId) return reply({ saved: thoughtId })\n      }\n      return reply({ now, users, ring: pendingCall(doc, profile, now), posts: posts.slice(0, 40), life: snapshot(extra, profile, now) })\n"
      ]
    ],
    "app/content.ts": [
      [
        "  sent: number\n  opened: number | null\n}\nexport type Visitor = { profile: string; seen: number; pulse: number; linked: number }\n",
        "  sent: number\n  opened: number | null\n  thoughtId?: string\n}\nexport type Visitor = { profile: string; seen: number; pulse: number; linked: number }\n"
      ],
      [
        "  mapImage?: string | null\n}\nexport async function send(profile: string, action: string, params: object = {}) {\n  const res = await fetch('/api/room', {\n",
        "  mapImage?: string | null\n}\n// One id per completed hold. Retry a lost response with the same id.\nexport async function sendThought(profile: string) {\n  const thoughtId = crypto.randomUUID()\n  const body = JSON.stringify({ profile, action: 'thinking', thoughtId })\n  for (let attempt = 0; attempt < 3; attempt++) {\n    if (attempt) await new Promise(resolve => setTimeout(resolve, attempt * 350))\n    const controller = new AbortController()\n    const timer = setTimeout(() => controller.abort(), 6500)\n    let status = 0\n    try {\n      const res = await fetch('/api/room', {\n        method: 'POST',\n        headers: { 'content-type': 'application/json' },\n        body,\n        signal: controller.signal,\n      })\n      status = res.status\n      if (res.ok) {\n        const result = await res.json()\n        if (result?.saved === thoughtId) return true\n      }\n    } catch {\n      status = 0\n    } finally {\n      clearTimeout(timer)\n    }\n    if (status === 401) {\n      location.replace('/login')\n      throw new Error('Sign in again')\n    }\n    if (status === 403) throw new Error('Check your profile')\n    if (status === 429) throw new Error('Room is busy')\n    if (status && status < 500 && status !== 409 && status !== 408) throw new Error('Refresh the room')\n    if (attempt === 2) throw new Error(status ? 'Room unavailable' : 'Check connection')\n  }\n  return false\n}\n\nexport async function send(profile: string, action: string, params: object = {}) {\n  const res = await fetch('/api/room', {\n"
      ]
    ],
    "app/daily/hold.tsx": [
      [
        "  const pressed = useRef<{ id: number; x: number; y: number } | null>(null)\n  const fired = useRef(false),\n    busy = useRef(false),\n    timer = useRef(0),\n    clear = useRef(0)\n",
        "  const pressed = useRef<{ id: number; x: number; y: number } | null>(null)\n  const fired = useRef(false),\n    sequence = useRef(0),\n    timer = useRef(0),\n    clear = useRef(0)\n"
      ],
      [
        "      window.clearTimeout(clear.current)\n      pressed.current = null\n    }\n  }, [])\n  function begin(id: number, x: number, y: number) {\n    if (busy.current || pressed.current) return\n    window.clearTimeout(clear.current)\n    say('')\n",
        "      window.clearTimeout(clear.current)\n      pressed.current = null\n      sequence.current++\n    }\n  }, [])\n  function begin(id: number, x: number, y: number) {\n    if (pressed.current) return\n    const gesture = ++sequence.current\n    window.clearTimeout(clear.current)\n    say('')\n"
      ],
      [
        "      if (!pressed.current) return\n      fired.current = true\n      busy.current = true\n      show(false)\n      say('Sending…')\n      let ok = false\n      try {\n        ok = await send()\n      } catch {}\n      busy.current = false\n      say(ok ? 'Sent ♥' : 'Try again shortly')\n      clear.current = window.setTimeout(() => say(''), 1900)\n    }, 750)\n  }\n",
        "      if (!pressed.current) return\n      fired.current = true\n      show(false)\n      say('Sending…')\n      let result = 'Not confirmed'\n      try {\n        if (await send()) result = 'Sent ♥'\n      } catch (error) {\n        if (error instanceof Error && error.message.length <= 20) result = error.message\n      }\n      if (sequence.current !== gesture) return\n      say(result)\n      clear.current = window.setTimeout(() => say(''), result === 'Sent ♥' ? 1900 : 3500)\n    }, 750)\n  }\n"
      ],
      [
        "      }}\n      onClick={(e) => {\n        if (fired.current || busy.current) {\n          e.preventDefault()\n          return\n",
        "      }}\n      onClick={(e) => {\n        if (fired.current) {\n          e.preventDefault()\n          return\n"
      ]
    ],
    "app/room.tsx": [
      [
        "import { Sprite, Spark, Logo } from './art'\nimport { alertText } from './alert-text'\nimport { send, labels, profiles, type View, type State } from './content'\nimport { CameraBook } from './daily/camera'\nimport { PetBook } from './daily/pet'\n",
        "import { Sprite, Spark, Logo } from './art'\nimport { alertText } from './alert-text'\nimport { send, sendThought, labels, profiles, type View, type State } from './content'\nimport { CameraBook } from './daily/camera'\nimport { PetBook } from './daily/pet'\n"
      ],
      [
        "  const update = useCallback(\n    async (action: string, extra: object = {}) => {\n      try {\n        if (preview) return false\n",
        "  const update = useCallback(\n    async (action: string, extra: object = {}) => {\n      if (!preview && action === 'thinking') return sendThought(profile)\n      try {\n        if (preview) return false\n"
      ]
    ]
  },
  "files": {}
}}
