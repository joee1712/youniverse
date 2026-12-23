// Youniverse · Yellow Thursday notes. Offline installer, no npm packages required.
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
if(!['package.json','server/store.ts','server/thursday.ts',...files].every(f=>fs.existsSync(f))) stop('Run this in your Youniverse folder with package.json and the Thursday Box update.')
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
console.log('Youniverse · Yellow Thursday notes')
console.log(Object.keys(mods).join('\n'))
if(process.argv.includes('--check')){console.log('Compatible. No files changed.');process.exit(0)}
const backup=fs.mkdtempSync(path.join(os.tmpdir(),'youniverse-yellow-'))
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
    "app/thursday/chest.tsx": [
      [
        "import { useRef, type CSSProperties } from 'react'\nimport { colors, type BoxView } from './types'\n\nfunction slips(papers: number[]) {\n  // 5 columns in a staggered pile. More layers gradually rise above the velvet rim.\n  return papers.map((color,i) => {\n    const col = [2,0,4,1,3][i%5]\n    const layer = Math.floor(i/5)\n",
        "import { useRef, type CSSProperties } from 'react'\nimport type { BoxView } from './types'\n\nfunction slips(papers: number[]) {\n  // 5 columns in a staggered pile. More layers gradually rise above the velvet rim.\n  return papers.map((_,i) => {\n    const col = [2,0,4,1,3][i%5]\n    const layer = Math.floor(i/5)\n"
      ],
      [
        "      '--sy': (51.5 - lift - (i%3)*2 + Math.sin(i*5)*1.1) + '%',\n      '--turn': (Math.cos(i*12.8 + 13)*27) + 'deg',\n      '--shade': colors[color],\n      '--delay': (i%6)*-0.053 + 's',\n    } as CSSProperties\n",
        "      '--sy': (51.5 - lift - (i%3)*2 + Math.sin(i*5)*1.1) + '%',\n      '--turn': (Math.cos(i*12.8 + 13)*27) + 'deg',\n      '--delay': (i%6)*-0.053 + 's',\n    } as CSSProperties\n"
      ]
    ],
    "app/thursday/index.tsx": [
      [
        "import { useCallback, useEffect, useRef, useState } from 'react'\nimport { Plus, Check, Smartphone, Shuffle, LockKeyhole, Undo2 } from 'lucide-react'\nimport { colors, type BoxView, type Action } from './types'\nimport { Chest, TouchChest, shakeDetector } from './chest'\nimport './thursday.css'\n",
        "import { useCallback, useEffect, useRef, useState } from 'react'\nimport { Plus, Check, Smartphone, Shuffle, LockKeyhole, Undo2 } from 'lucide-react'\nimport type { BoxView, Action } from './types'\nimport { Chest, TouchChest, shakeDetector } from './chest'\nimport './thursday.css'\n"
      ],
      [
        "}\n\nconst choices=['Butter','Rose','Mint','Lilac','Sky']\ntype Motion = typeof DeviceMotionEvent & {requestPermission?:()=>Promise<string>}\nexport function ThursdayBox({ box, other, preview }: {\n",
        "}\n\ntype Motion = typeof DeviceMotionEvent & {requestPermission?:()=>Promise<string>}\nexport function ThursdayBox({ box, other, preview }: {\n"
      ],
      [
        "  const [write, compose]=useState(false)\n  const [text, type]=useState('')\n  const [color, tint]=useState(0)\n  const [motion, sense]=useState(false)\n  const [tip, hint]=useState('')\n",
        "  const [write, compose]=useState(false)\n  const [text, type]=useState('')\n  const [motion, sense]=useState(false)\n  const [tip, hint]=useState('')\n"
      ],
      [
        "    work('add')\n    addKey.current ||= crypto.randomUUID()\n    const ok=await send({action:'add',text:text.trim(),color,id:addKey.current})\n    if (!mounted.current) return\n    if (ok) {\n",
        "    work('add')\n    addKey.current ||= crypto.randomUUID()\n    const ok=await send({action:'add',text:text.trim(),color:0,id:addKey.current})\n    if (!mounted.current) return\n    if (ok) {\n"
      ],
      [
        "      compose(false)\n      type('')\n      tint((color+1)%colors.length)\n      added(true)\n      clearTimeout(timer.current)\n",
        "      compose(false)\n      type('')\n      added(true)\n      clearTimeout(timer.current)\n"
      ],
      [
        "        <Chest papers={data?.papers ?? []} shaking={picking} dropping={drop}/>\n      </TouchChest>\n      {picking && <i className=\"tb-fly\" style={{background:mine ? colors[mine.color] : '#ffe8af'}} aria-hidden>♥</i>}\n    </div>\n    {error && <button className=\"tb-alert\" role=\"alert\" onClick={()=>{warn('');void send({action:'peek'})}}>{error} · Retry</button>}\n",
        "        <Chest papers={data?.papers ?? []} shaking={picking} dropping={drop}/>\n      </TouchChest>\n      {picking && <i className=\"tb-fly\" aria-hidden>♥</i>}\n    </div>\n    {error && <button className=\"tb-alert\" role=\"alert\" onClick={()=>{warn('');void send({action:'peek'})}}>{error} · Retry</button>}\n"
      ],
      [
        "        <textarea dir=\"auto\" autoFocus maxLength={280} required disabled={!!busy} aria-label=\"Write a note\"\n          value={text} onChange={e=>{type(e.target.value);addKey.current=''}}\n          placeholder=\"Write something for one of us to do…\" style={{background:colors[color]}} />\n        <div className=\"tb-palette\">{colors.map((c,i)=>\n          <button key={c} type=\"button\" disabled={!!busy} aria-label={choices[i]} aria-pressed={color===i}\n            onClick={()=>{tint(i);addKey.current=''}}><span style={{background:c}}>{i===color && <Check size={15}/>}</span></button>)}\n          <small>{text.length}/280</small>\n        </div>\n        <div className=\"tb-row\">\n          <button type=\"button\" className=\"tb-link\" disabled={!!busy} onClick={()=>compose(false)}>Back</button>\n",
        "        <textarea dir=\"auto\" autoFocus maxLength={280} required disabled={!!busy} aria-label=\"Write a note\"\n          value={text} onChange={e=>{type(e.target.value);addKey.current=''}}\n          placeholder=\"Write something for one of us to do…\" />\n        <small className=\"tb-length\">{text.length}/280</small>\n        <div className=\"tb-row\">\n          <button type=\"button\" className=\"tb-link\" disabled={!!busy} onClick={()=>compose(false)}>Back</button>\n"
      ],
      [
        "      : <>\n        {picking ? <strong role=\"status\">Mixing the notes…</strong> : mine ?\n          <div className={'tb-slip'+(fresh?' tb-new':'')} style={{background:colors[mine.color]}}>\n            <small>YOUR THURSDAY NOTE</small>\n            <p dir=\"auto\">{mine.text}</p>\n",
        "      : <>\n        {picking ? <strong role=\"status\">Mixing the notes…</strong> : mine ?\n          <div className={'tb-slip'+(fresh?' tb-new':'')}>\n            <small>YOUR THURSDAY NOTE</small>\n            <p dir=\"auto\">{mine.text}</p>\n"
      ]
    ],
    "app/thursday/thursday.css": [
      [
        ".tb-object:hover,.tb-object:focus-visible,.illustrated .tb-ready {filter:drop-shadow(0 0 6px #ffcf71)}\n.tb-star {position:absolute; color:#fff6b3; top:-12%; right:5%;font-size:20px;text-shadow:0 0 5px #fb8e40}\n.tb-chest {position:relative;display:block;aspect-ratio:3/2;width:100%;pointer-events:none;transform-origin:50% 92%}\n.tb-chest::before {content:'';position:absolute;inset:87% 8% -4%;background:#27051d80;border-radius:50%;filter:blur(3px)}\n",
        ".tb-object:hover,.tb-object:focus-visible,.illustrated .tb-ready {filter:drop-shadow(0 0 6px #ffcf71)}\n.tb-star {position:absolute; color:#fff6b3; top:-12%; right:5%;font-size:20px;text-shadow:0 0 5px #fb8e40}\n.tb-chest,.tb {--tb-yellow:#ffe489}\n.tb-chest {position:relative;display:block;aspect-ratio:3/2;width:100%;pointer-events:none;transform-origin:50% 92%}\n.tb-chest::before {content:'';position:absolute;inset:87% 8% -4%;background:#27051d80;border-radius:50%;filter:blur(3px)}\n"
      ],
      [
        "  width:17%;height:14.4%;border-radius:6%;\n  background:linear-gradient(153deg,#ffffff70 20%,transparent 20% 60%,#82275024 61%),\n    linear-gradient(90deg,transparent 48%,#63193c38 51%,#fff7 53%,transparent 57%),var(--shade);\n  border:1px solid #5015309e;box-shadow:0 2px 2px #300a22a8,inset 0 1px #fff8;\n  rotate:var(--turn);\n",
        "  width:17%;height:14.4%;border-radius:6%;\n  background:linear-gradient(153deg,#ffffff70 20%,transparent 20% 60%,#82275024 61%),\n    linear-gradient(90deg,transparent 48%,#63193c38 51%,#fff7 53%,transparent 57%),var(--tb-yellow);\n  border:1px solid #5015309e;box-shadow:0 2px 2px #300a22a8,inset 0 1px #fff8;\n  rotate:var(--turn);\n"
      ],
      [
        ".tb-copy p {font-size:15px;color:#6f4d61}\n.tb small {color:#77546b;font-size:13px}\n.tb-date,.tb-link,.tb-cta,.tb-outline,.tb-row,.tb-palette {\n  display:flex;align-items:center;justify-content:center;gap:6px\n}\n",
        ".tb-copy p {font-size:15px;color:#6f4d61}\n.tb small {color:#77546b;font-size:13px}\n.tb-date,.tb-link,.tb-cta,.tb-outline,.tb-row {\n  display:flex;align-items:center;justify-content:center;gap:6px\n}\n"
      ],
      [
        ".tb :is(.tb-cta,.tb-outline):active {translate:0 2px;box-shadow:0 1px #431e3f}\n.tb button:disabled {opacity:.6}\n.tb textarea,.tb-slip {\n  padding:16px;border-radius:3px 3px 13px 3px;\n",
        ".tb :is(.tb-cta,.tb-outline):active {translate:0 2px;box-shadow:0 1px #431e3f}\n.tb button:disabled {opacity:.6}\n.tb textarea,.tb-slip,.tb-fly {background-color:var(--tb-yellow)}\n.tb textarea,.tb-slip {\n  padding:16px;border-radius:3px 3px 13px 3px;\n"
      ],
      [
        ".tb-slip p {max-width:100%;min-width:0;font-weight:700}\n.tb-slip .tb-link {min-height:32px;color:#5d2744}\n.tb-row,.tb-palette {width:94%;justify-content:space-between}\n.tb-palette {gap:1px}\n.tb-palette small {margin-left:auto;font-variant-numeric:tabular-nums}\n.tb-palette button {padding:5px}\n.tb-palette span {display:grid;place-content:center;border:1px solid #6b2b4950;width:29px;height:29px;border-radius:50%}\n.tb-palette button[aria-pressed=true] span {outline:2px solid #692444;outline-offset:2px}\n.tb-alert {color:#922557}\n.tb-fly {position:absolute;top:48%;width:46px;height:32px;display:grid;place-items:center;color:#b93558;\n",
        ".tb-slip p {max-width:100%;min-width:0;font-weight:700}\n.tb-slip .tb-link {min-height:32px;color:#5d2744}\n.tb-row {width:94%;justify-content:space-between}\n.tb-length {width:94%;text-align:right;font-variant-numeric:tabular-nums}\n.tb-alert {color:#922557}\n.tb-fly {position:absolute;top:48%;width:46px;height:32px;display:grid;place-items:center;color:#b93558;\n"
      ],
      [
        "  .tb-scene {width:calc(100% + 22px);padding:19px 0 8px}\n  .tb-touch {width:min(60%,29dvh)}\n  .tb-row,.tb-palette {width:100%}\n  .tb textarea {min-height:72px;padding:10px}\n  .tb-cta,.tb-outline {padding:8px 13px}\n",
        "  .tb-scene {width:calc(100% + 22px);padding:19px 0 8px}\n  .tb-touch {width:min(60%,29dvh)}\n  .tb-row,.tb-length {width:100%}\n  .tb textarea {min-height:72px;padding:10px}\n  .tb-cta,.tb-outline {padding:8px 13px}\n"
      ]
    ]
  },
  "files": {}
}}
