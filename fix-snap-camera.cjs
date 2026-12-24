// Youniverse · Daily Snap · match selfie preview. Offline installer, no npm packages required.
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
console.log('Youniverse · Daily Snap · match selfie preview')
console.log(Object.keys(mods).join('\n'))
if(process.argv.includes('--check')){console.log('Compatible. No files changed.');process.exit(0)}
const backup=fs.mkdtempSync(path.join(os.tmpdir(),'youniverse-snap-camera-'))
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
    "app/daily/camera.tsx": [
      [
        "import { useEffect, useRef, useState } from 'react'\nimport { Aperture, Camera, Check, Heart, Images, LockKeyhole, RefreshCw, Trash2, X } from 'lucide-react'\nimport { Booth } from '../booth'\nimport { profiles } from '../content'\nimport { prepareMapPhoto } from '../map-image'\nimport css from './daily.module.css'\n\ntype Album = { today: string; rev: number; own: boolean; other: boolean; days: string[]; missed: string[] }\n",
        "import { useEffect, useRef, useState } from 'react'\nimport {\n  Aperture,\n  Camera,\n  SwitchCamera,\n  Check,\n  Heart,\n  Images,\n  LockKeyhole,\n  RefreshCw,\n  Trash2,\n  X,\n} from 'lucide-react'\nimport { Booth } from '../booth'\nimport { profiles } from '../content'\nimport { prepareMapPhoto } from '../map-image'\nimport css from './daily.module.css'\n\ntype Album = { today: string; rev: number; own: boolean; other: boolean; days: string[]; missed: string[] }\n"
      ],
      [
        "  const [selected, select] = useState('')\n  const [zoom, expand] = useState(-1)\n  const [busy, wait] = useState(false)\n  const [error, warn] = useState('')\n  const [offline, fail] = useState(false)\n  const [confirm, ask] = useState('')\n  const [preview, show] = useState<{ url: string; day: string; blob: Blob }>()\n  const [retry, reload] = useState(0)\n  const capture = useRef<HTMLInputElement>(null),\n    gallery = useRef<HTMLInputElement>(null)\n  const locked = useRef(false)\n  const mine = profiles.indexOf(profile),\n    other = nick(profiles[1 - mine])\n  function accept(next: Album) {\n    set((old) => (old && (old.rev > next.rev || old.today > next.today) ? old : next))\n    fail(false)\n",
        "  const [selected, select] = useState('')\n  const [zoom, expand] = useState(-1)\n  const [busy, wait] = useState(false)\n  const [error, warn] = useState('')\n  const [offline, fail] = useState(false)\n  const [confirm, ask] = useState('')\n  const [lens, openLens] = useState<Facing | null>(null)\n  const [preview, show] = useState<{ url: string; day: string; blob: Blob; facing?: Facing }>()\n  const [retry, reload] = useState(0)\n  const gallery = useRef<HTMLInputElement>(null)\n  const locked = useRef(false)\n  const mine = profiles.indexOf(profile),\n    other = nick(profiles[1 - mine])\n  function accept(next: Album) {\n    set((old) => (old && (old.rev > next.rev || old.today > next.today) ? old : next))\n    fail(false)\n"
      ],
      [
        "    () => () => {\n      if (preview) URL.revokeObjectURL(preview.url)\n    },\n    [preview],\n  )\n  useEffect(() => {\n    if (data && preview && (data.today !== preview.day || data.own)) show(undefined)\n  }, [data, preview])\n  const alive = useRef(true)\n  useEffect(() => {\n    alive.current = true\n    return () => {\n",
        "    () => () => {\n      if (preview) URL.revokeObjectURL(preview.url)\n    },\n    [preview],\n  )\n  useEffect(() => {\n    if (data?.own) openLens(null)\n    if (data && preview && (data.today !== preview.day || data.own)) show(undefined)\n  }, [data, preview])\n  const alive = useRef(true)\n  useEffect(() => {\n    alive.current = true\n    return () => {\n"
      ],
      [
        "    return offline ? (\n      <button className=\"secondary\" onClick={() => reload((n) => n + 1)}>\n        Retry\n      </button>\n    ) : (\n      <p>Opening our camera…</p>\n    )\n  const months = Array.from(new Set(data.days.map((d) => d.slice(0, 7))))\n  const dates = data.days.filter((d) => d.startsWith(month))\n  const day = month ? (dates.includes(selected) ? selected : dates[0]) : data.today\n  const pair = data.days.includes(day)\n  const title = month ? format(month + '-01', true) : format(data.today)\n",
        "    return offline ? (\n      <button className=\"secondary\" onClick={() => reload((n) => n + 1)}>\n        Retry\n      </button>\n    ) : (\n      <p>Opening our camera…</p>\n    )\n  if (lens && !data.own)\n    return (\n      <DailyLens\n        key={lens}\n        facing={lens}\n        close={() => openLens(null)}\n        switchLens={() => openLens(lens === 'user' ? 'environment' : 'user')}\n        done={(blob) => {\n          show({ blob, day: data.today, url: URL.createObjectURL(blob), facing: lens })\n          openLens(null)\n        }}\n      />\n    )\n  const months = Array.from(new Set(data.days.map((d) => d.slice(0, 7))))\n  const dates = data.days.filter((d) => d.startsWith(month))\n  const day = month ? (dates.includes(selected) ? selected : dates[0]) : data.today\n  const pair = data.days.includes(day)\n  const title = month ? format(month + '-01', true) : format(data.today)\n"
      ],
      [
        "                : 'One photo each. Both open when you’ve both shared.'}\n          </p>\n          {!data.own ? (\n            <>\n              <input\n                hidden\n                ref={capture}\n                type=\"file\"\n                accept=\"image/*\"\n                capture=\"environment\"\n                onChange={(e) => {\n                  void prepare(e.currentTarget.files?.[0])\n                  e.currentTarget.value = ''\n                }}\n              />\n              <input\n                hidden\n                ref={gallery}\n                type=\"file\"\n                accept=\"image/*\"\n                onChange={(e) => {\n                  void prepare(e.currentTarget.files?.[0])\n                  e.currentTarget.value = ''\n                }}\n              />\n              {preview ? (\n                <div className={css.line}>\n                  <button className=\"tab\" disabled={busy} onClick={() => show(undefined)}>\n                    Retake\n                  </button>\n                  <button className=\"primary\" disabled={busy} onClick={() => submit(preview.day, preview.blob)}>\n                    <Check size={16} /> Share snap\n                  </button>\n                </div>\n              ) : (\n                <div className={css.line}>\n                  <button className=\"primary\" disabled={busy} onClick={() => capture.current?.click()}>\n                    <Camera size={16} /> Take photo\n                  </button>\n                  <button className=\"secondary\" disabled={busy} onClick={() => gallery.current?.click()}>\n                    Choose\n                  </button>\n                </div>\n",
        "                : 'One photo each. Both open when you’ve both shared.'}\n          </p>\n          {!data.own ? (\n            <>\n              <input\n                hidden\n                ref={gallery}\n                type=\"file\"\n                accept=\"image/*\"\n                onChange={(e) => {\n                  void prepare(e.currentTarget.files?.[0])\n                  e.currentTarget.value = ''\n                }}\n              />\n              {preview ? (\n                <div className={css.line}>\n                  <button\n                    className=\"tab\"\n                    disabled={busy}\n                    onClick={() => {\n                      openLens(preview.facing ?? null)\n                      show(undefined)\n                    }}\n                  >\n                    Retake\n                  </button>\n                  <button className=\"primary\" disabled={busy} onClick={() => submit(preview.day, preview.blob)}>\n                    <Check size={16} /> Share snap\n                  </button>\n                </div>\n              ) : (\n                <div className={css.line}>\n                  <button\n                    className=\"primary\"\n                    disabled={busy}\n                    onClick={() => {\n                      warn('')\n                      openLens('user')\n                    }}\n                  >\n                    <Camera size={16} /> Take photo\n                  </button>\n                  <button className=\"secondary\" disabled={busy} onClick={() => gallery.current?.click()}>\n                    Choose\n                  </button>\n                </div>\n"
      ],
      [
        "          {error}\n        </p>\n      )}\n    </div>\n  )\n}\n",
        "          {error}\n        </p>\n      )}\n    </div>\n  )\n}\n\ntype Facing = 'user' | 'environment'\n\n// The same flag drives both the live view and the exported pixels. Never mirror a\n// gallery file, which already contains the orientation chosen by its owner.\nasync function captureFrame(video: HTMLVideoElement, selfie: boolean) {\n  const w = video.videoWidth,\n    h = video.videoHeight\n  if (!w || !h || video.readyState < 2) throw Error('No frame')\n  const canvas = document.createElement('canvas')\n  try {\n    const ratio = Math.min(1, 1800 / Math.max(w, h))\n    canvas.width = Math.max(1, Math.round(w * ratio))\n    canvas.height = Math.max(1, Math.round(h * ratio))\n    const ctx = canvas.getContext('2d')\n    if (!ctx) throw Error('No canvas')\n    if (selfie) ctx.setTransform(-1, 0, 0, 1, canvas.width, 0)\n    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)\n    for (const quality of [0.9, 0.8, 0.65, 0.5]) {\n      const file = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))\n      if (file?.size && file.size <= 2 * 1024 * 1024) return file\n    }\n    throw Error('Photo too large')\n  } finally {\n    canvas.width = canvas.height = 0\n  }\n}\n\nfunction DailyLens({\n  facing,\n  switchLens,\n  close,\n  done,\n}: {\n  facing: Facing\n  switchLens: () => void\n  close: () => void\n  done: (blob: Blob) => void\n}) {\n  const video = useRef<HTMLVideoElement>(null)\n  const active = useRef(false)\n  const [selfie, mirror] = useState(facing === 'user')\n  const [state, change] = useState<'starting' | 'ready' | 'saving' | 'failed'>('starting')\n  const [error, warn] = useState('')\n  useEffect(() => {\n    const el = video.current!\n    let cancelled = false\n    let stream: MediaStream | undefined\n    active.current = true\n    function stop() {\n      stream?.getTracks().forEach((t) => t.stop())\n      if (stream && el.srcObject === stream) el.srcObject = null\n    }\n    function fail() {\n      if (cancelled) return\n      cancelled = true\n      active.current = false\n      stop()\n      change('failed')\n    }\n    function hide() {\n      if (document.hidden) fail()\n    }\n    async function start() {\n      try {\n        stream = await navigator.mediaDevices.getUserMedia({\n          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } },\n          audio: false,\n        })\n        if (cancelled) {\n          stop()\n          return\n        }\n        const track = stream.getVideoTracks()[0]\n        const side = track.getSettings?.().facingMode || facing\n        mirror(side === 'user')\n        track.addEventListener('ended', fail, { once: true })\n        el.muted = true\n        el.srcObject = stream\n        await el.play()\n        if (!cancelled) change('ready')\n      } catch {\n        fail()\n      }\n    }\n    document.addEventListener('visibilitychange', hide)\n    window.addEventListener('pagehide', fail)\n    void start()\n    return () => {\n      cancelled = true\n      active.current = false\n      document.removeEventListener('visibilitychange', hide)\n      window.removeEventListener('pagehide', fail)\n      stop()\n    }\n  }, [facing])\n  async function shoot() {\n    if (state !== 'ready' || !video.current) return\n    warn('')\n    change('saving')\n    try {\n      const blob = await captureFrame(video.current, selfie)\n      if (active.current) done(blob)\n    } catch {\n      if (active.current) {\n        warn('Couldn’t capture the photo. Tap the shutter again.')\n        change('ready')\n      }\n    }\n  }\n  return (\n    <div className={css.col}>\n      <div className={css.lens}>\n        <video\n          ref={video}\n          muted\n          playsInline\n          autoPlay\n          disablePictureInPicture\n          aria-label=\"Daily Snap camera\"\n          data-selfie={selfie}\n        />\n        {state === 'starting' && <span role=\"status\">Opening camera…</span>}\n        {state === 'failed' && (\n          <span role=\"alert\">Camera unavailable. Allow camera access or go back and choose a photo.</span>\n        )}\n      </div>\n      <div className={css.controls}>\n        <button type=\"button\" className=\"under\" onClick={close}>\n          Back\n        </button>\n        <button\n          type=\"button\"\n          className={css.shutter}\n          aria-label=\"Capture snap\"\n          disabled={state !== 'ready'}\n          onClick={shoot}\n        >\n          <Camera size={25} />\n        </button>\n        <button type=\"button\" aria-label=\"Switch camera\" disabled={state === 'saving'} onClick={switchLens}>\n          <SwitchCamera size={24} />\n        </button>\n      </div>\n      {error && <small role=\"alert\">{error}</small>}\n    </div>\n  )\n}\n"
      ]
    ],
    "app/daily/daily.module.css": [
      [
        "    animation: none;\n  }\n}\n",
        "    animation: none;\n  }\n}\n\n.lens {\n  position: relative;\n  display: grid;\n  place-items: center;\n  overflow: hidden;\n  width: 100%;\n  height: clamp(140px, 100dvh - 310px, 490px);\n  background: #331d37;\n  color: #fff0d5;\n  border: 3px solid #573150;\n  border-radius: 16px;\n}\n.lens video {\n  position: absolute;\n  width: 100%;\n  height: 100%;\n  object-fit: contain;\n  transform: none;\n}\n.lens video[data-selfie='true'] {\n  transform: scaleX(-1);\n}\n.lens span {\n  position: relative;\n  padding: 20px;\n}\n.controls {\n  display: grid;\n  grid-template-columns: 1fr 62px 1fr;\n  width: 100%;\n  align-items: center;\n  justify-items: center;\n}\n.controls button {\n  min-width: 46px;\n  min-height: 46px;\n  display: grid;\n  place-items: center;\n  color: #552b46;\n}\n.controls .shutter {\n  width: 58px;\n  height: 58px;\n  border-radius: 50%;\n  border: 3px solid #512640;\n  background: #cc4569;\n  color: #fff6dd;\n  box-shadow: inset 0 0 0 3px #ffebd3, 0 3px #512640;\n}\n.controls .shutter:active {\n  transform: scale(0.94);\n}\n"
      ]
    ]
  },
  "files": {}
}}
