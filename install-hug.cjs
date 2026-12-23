// Youniverse · Virtual Hug illustration. Offline installer, no npm packages required.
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
if(!['package.json','app/together/model.ts',...files].every(f=>fs.existsSync(f))) stop('Run this in your Youniverse folder with package.json and the Together update.')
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
console.log('Youniverse · Virtual Hug illustration')
console.log(Object.keys(mods).join('\n'))
if(process.argv.includes('--check')){console.log('Compatible. No files changed.');process.exit(0)}
const backup=fs.mkdtempSync(path.join(os.tmpdir(),'youniverse-hug-'))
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
    "app/together/index.tsx": [
      [
        "'use client'\nimport { useEffect, useRef, useState, type ReactNode } from 'react'\nimport {\n  HeartHandshake, X, Heart,\n} from 'lucide-react'\nimport { profiles, type State } from '../content'\nimport { Sprite } from '../art'\nimport { useMood } from './mood'\nimport { Pixel } from './pixels'\nimport { Notes, Closet, Cafe, Garden, Observatory, type Info } from './activities'\nimport { titles, roomTTL, emptyLife, type Snapshot, type Page, type Intent } from './model'\nimport './together.css'\n",
        "'use client'\nimport { useEffect, useRef, useState, type ReactNode } from 'react'\nimport {\n  HeartHandshake, X,\n} from 'lucide-react'\nimport { profiles, type State } from '../content'\nimport { Sprite } from '../art'\nimport { useMood } from './mood'\nimport { Pixel } from './pixels'\nimport { HugScene } from './cuddle'\nimport { Notes, Closet, Cafe, Garden, Observatory, type Info } from './activities'\nimport { titles, roomTTL, emptyLife, type Snapshot, type Page, type Intent } from './model'\nimport './together.css'\n"
      ],
      [
        "        <div className=\"body\">{children}</div>\n      </article>\n    </dialog>\n  )\n}\nfunction HugScene({ data }: { data: Snapshot }) {\n  return (\n    <div className=\"yembrace\">\n      <Heart fill=\"#fa7195\" color=\"#863452\" strokeWidth={2.5} />\n      {profiles.map((p, i) => (\n        <div key={p}>\n          <Pixel look={data.looks[p]} index={i} embrace />\n        </div>\n      ))}\n    </div>\n  )\n}\nfunction Hug({ data, me, act, nick }: Info) {\n",
        "        <div className=\"body\">{children}</div>\n      </article>\n    </dialog>\n  )\n}\nfunction Hug({ data, me, act, nick }: Info) {\n"
      ]
    ],
    "app/together/pixels.tsx": [
      [
        "export const skins = ['#ffe3bf', '#efb385', '#bd795b', '#864b3b']\nconst ink = '#32192f'\nexport function Pixel({ look, index, embrace = false, radio = false, speaking = false }: {\n  look?: Look; index: number; embrace?: boolean; radio?: boolean; speaking?: boolean\n}) {\n  const l = look || basicLook(index),\n",
        "export const skins = ['#ffe3bf', '#efb385', '#bd795b', '#864b3b']\nconst ink = '#32192f'\nexport function Pixel({ look, index, radio = false, speaking = false }: {\n  look?: Look; index: number; radio?: boolean; speaking?: boolean\n}) {\n  const l = look || basicLook(index),\n"
      ],
      [
        "        ) : (\n          <path fill=\"#fff6db\" d=\"M12 22h1v1h2v-1h1v2h-1v1h-2v-1h-1Z\" />\n        )}\n        {embrace && (\n          <>\n            <path d=\"M16 21h9v5h-9Z\" />\n            <path fill={shirt} d=\"M16 22h6v3h-6z\" />\n            <path fill={skin} d=\"M22 22h2v3h-2z\" />\n          </>\n        )}\n      </g>\n",
        "        ) : (\n          <path fill=\"#fff6db\" d=\"M12 22h1v1h2v-1h1v2h-1v1h-2v-1h-1Z\" />\n        )}\n      </g>\n"
      ]
    ],
    "app/together/together.css": [
      [
        "}\n.yembrace {\n  position: relative;\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  overflow: hidden;\n  min-height: 138px;\n}\n.yembrace > div {\n  width: 86px;\n  transform: translateX(14px);\n  animation: ycuddle 1.9s both ease-in-out;\n}\n.yembrace > div:last-child {\n  scale: -1 1;\n}\n.yembrace > svg {\n  position: absolute;\n  top: 0;\n  z-index: 2;\n  animation: yglint 1.5s infinite;\n}\n@keyframes ycuddle {\n  0% {\n    transform: translateX(-28px);\n  }\n  55%,\n  100% {\n    transform: translateX(14px) rotate(6deg);\n  }\n}\n.yhugpop {\n",
        "}\n.yembrace {\n  display: block;\n  width: min(100%, 212px, 32dvh);\n  height: auto;\n  margin: 0 auto;\n  flex: none;\n  pointer-events: none;\n}\n.yhugpop .yembrace {\n  width: min(100%, 150px, 24dvh);\n  margin-bottom: 6px;\n}\n.yembrace .ycuddle {\n  transform-origin: 50% 90%;\n  animation: yhug-squeeze 3.4s ease-in-out infinite;\n}\n.yembrace .yhug-heart {\n  transform-box: fill-box;\n  transform-origin: center;\n  animation: yhug-pulse 1.7s ease-in-out infinite;\n}\n.yembrace .yheart-glow {\n  animation: yhug-twinkle 2.4s ease-in-out infinite alternate;\n}\n.yembrace .yheart-glow:last-child {\n  animation-delay: -2.4s;\n}\n@keyframes yhug-squeeze {\n  45%, 55% { transform: scale(.98, 1.018); }\n}\n@keyframes yhug-pulse {\n  20%, 42% { transform: scale(1.1); }\n  31%, 64% { transform: scale(1); }\n}\n@keyframes yhug-twinkle {\n  from { opacity: .35; }\n  to { opacity: 1; }\n}\n.yhugpop {\n"
      ]
    ]
  },
  "files": {
    "app/together/cuddle.tsx": "import { profiles } from '../content'\nimport { type Look, basicLook, type Snapshot } from './model'\nimport { shirts, skins, hairColors } from './pixels'\n\nconst ink = '#34192f'\nconst shade = '#481839'\nconst cream = '#fff3d9'\n\n// Mirroring this head keeps bows and buns on the outside of the hug.\nfunction Face({ look }: { look: Look }) {\n  const hair = hairColors[look.tint],\n    skin = skins[look.skin],\n    shirt = shirts[look.top]\n  return (\n    <g fill={ink}>\n      {look.hair === 2 && (\n        <>\n          <path d=\"M3 3h2V1h7v1h2v2h1v5H3Z\" />\n          <path fill={hair} d=\"M4 4h2V2h5v1h2v2h1v3H4Z\" />\n          <path fill={cream} opacity=\".35\" d=\"M6 3h4v1H6Z\" />\n        </>\n      )}\n      <path d=\"M2 12h1V9h2V7h2V6h2V5h10v1h2v1h2v2h1v2h1v9h-1v2h-2v1h-2v1h-3v1h-6v-1H8v-2H5v-2H2v-1H1v-4h1Z\" />\n      <path fill={skin} d=\"M3 16h3v-5h15v1h2v2h1v5h-1v2h-2v1h-2v1h-3v1h-4v-1H9v-2H6v-2H3Z\" />\n      <path fill={shade} opacity=\".18\" d=\"M3 16h2v2H3ZM7 15h2v5h1v2H9v-1H7Z\" />\n      <path fill={hair} d=\"M3 12h1V9h2V8h2V7h2V6h8v1h3v1h1v2h1v2h1v2h-3v-1h-3v-2h-1v3h-5v-1h-1v2H8v3H6v-3H3Z\" />\n      {look.hair === 0 && (\n        <>\n          <path d=\"M6 8V5h3v1h3V4h4v2h2V5h2v4Z\" />\n          <path fill={hair} d=\"M7 9V6h1v1h5V5h2v2h4v2Z\" />\n        </>\n      )}\n      {look.hair === 1 && (\n        <>\n          <path fill={hair} d=\"M3 12h5v9H6v3H4v-3H3ZM9 10h13v4H9Z\" />\n          <path fill={shade} opacity=\".32\" d=\"M4 17h1v5H4Zm2-2h1v4H6Z\" />\n        </>\n      )}\n      {look.hair === 3 && (\n        <>\n          <path d=\"M1 10h2V8h2V6h3V5h3V4h5v1h4v1h2v2h2v2h1v5h-2v-2H5v3H1Z\" />\n          <path\n            fill={hair}\n            d=\"M2 11h2V9h2V7h3V6h3V5h3v1h4v1h2v2h2v2h1v3h-2v-2h-2v2h-3v-2h-2v2h-3v-2h-2v3H6v-1H4v1H2Z\"\n          />\n        </>\n      )}\n      <path fill={cream} opacity=\".32\" d=\"M6 10h2V9h4v1H9v1H6Zm8-1h2v1h-2Z\" />\n      <path d=\"M10 16h1v1h2v-1h1v2h-4Zm8 0h1v1h2v-1h1v2h-4ZM14 20h1v1h2v-1h1v1h-1v1h-2v-1h-1Z\" />\n      <path fill={look.skin === 3 ? '#fb988f' : '#f0787d'} d=\"M8 18h4v2H8zm12 0h3v2h-3Z\" />\n      {look.hat === 1 ? (\n        <>\n          <path d=\"M1 7h4v1h2v1h1V8h2V7h4v8h-4v-1H8v-1H7v1H5v1H1Z\" />\n          <path fill=\"#f97196\" d=\"M2 8h3v1h1v1h3V9h1V8h3v6h-3v-1H9v-1H6v1H5v1H2Z\" />\n          <path fill={cream} d=\"M3 9h2v1H3zm4 1h1v2H7Z\" />\n        </>\n      ) : look.hat === 2 ? (\n        <>\n          <path d=\"M2 10h1V7h2V5h3V4h4V2h5v2h3v1h2v2h2v3h1v4H1v-4Z\" />\n          <path fill={shirt} d=\"M4 10V8h2V6h3V5h10v1h2v2h2v2ZM2 11h22v2H2Z\" />\n          <path fill={cream} d=\"M13 3h3v2h-3ZM3 11h20v1H3Z\" />\n          <path fill={cream} opacity=\".35\" d=\"M7 7h3v1H8v1H7Z\" />\n        </>\n      ) : look.hat === 3 ? (\n        <path fill=\"none\" stroke={ink} d=\"M8.5 14.5h6v5h-6Zm9 0h6v5h-6Zm-3 2h3\" />\n      ) : null}\n    </g>\n  )\n}\n\nfunction Body({ look }: { look: Look }) {\n  const shirt = shirts[look.top]\n  return (\n    <g fill={ink}>\n      {look.hair === 1 && (\n        <>\n          <path d=\"M11 18h13v19H11v-1H9v-5h1v-8h1Z\" />\n          <path fill={hairColors[look.tint]} d=\"M12 19h10v17H12v-1h-2v-3h1v-8h1Z\" />\n        </>\n      )}\n      <path d=\"M17 39h14v10h-8v-4h-1v3h-7v-4h2Z\" />\n      <path fill=\"#70618a\" d=\"M18 41h3v3h-3zm6 1h5v3h-5Z\" />\n      <path fill={cream} d=\"M16 45h5v2h-5zm8 1h6v2h-6Z\" />\n      <path d=\"M16 32h2v-2h12v1h3v12h-3v1H16Z\" />\n      <path fill={shirt} d=\"M17 33h2v-2h10v1h3v10h-3v1H17Z\" />\n      {look.style === 1 ? (\n        <>\n          <path d=\"M16 38h15v6H15v-3h1Z\" />\n          <path fill={shirt} d=\"M17 38h13v5H16v-2h1Z\" />\n        </>\n      ) : look.style === 2 ? (\n        <path fill={cream} d=\"M17 34h14v1H17zm0 6h14v1H17Z\" />\n      ) : (\n        <path fill={cream} d=\"M24 32h2v1h1v-1h2v2h-1v1h-1v1h-1v-1h-1v-1h-1Z\" />\n      )}\n      <path fill={shade} opacity=\".22\" d=\"M17 40h3v2h10v1H17Z\" />\n    </g>\n  )\n}\n\n// The outside arms cross the seam at different heights. The far arms\n// are behind the two torsos so there are only two hands in the foreground.\nfunction Arm({ look }: { look: Look }) {\n  return (\n    <g fill={ink}>\n      <path d=\"M17 -3h4v1h1v2h2v1h5V0h6v-1h4v1h2v4h-2v1h-5v1H23V5h-4V4h-2V3h-1v-5h1Z\" />\n      <path fill={shirts[look.top]} d=\"M17 -2h3v1h1v2h2v1h7V1h4v3h-1v1H23V4h-4V3h-2Z\" />\n      <path fill={shade} opacity=\".24\" d=\"M17 1h1v1h2v1h3v1h10v1H23V4h-4V3h-2Z\" />\n      <path fill={cream} opacity=\".34\" d=\"M18 -2h2v1h-2zm2 1h1v2h-1Z\" />\n      <path fill={skins[look.skin]} d=\"M35 1h1V0h3v1h1v2h-2v1h-3Z\" />\n      <path fill={shade} opacity=\".2\" d=\"M35 3h3v1h-3Z\" />\n      {look.style === 2 && <path fill={cream} d=\"M28 2h2v3h-2Z\" />}\n    </g>\n  )\n}\n\nexport function HugScene({ data }: { data: Snapshot }) {\n  const [a, b] = profiles.map((p, i) => data.looks[p] || basicLook(i))\n  return (\n    <svg className=\"yembrace\" viewBox=\"0 0 64 54\" aria-hidden=\"true\" shapeRendering=\"crispEdges\">\n      <ellipse cx=\"32\" cy=\"49\" rx=\"22\" ry=\"2\" fill=\"#74334d\" opacity=\".16\" />\n      <g className=\"ycuddle\">\n        <path fill={ink} d=\"M22 26h18v12H22Z\" />\n        <Body look={a} />\n        <g transform=\"translate(64 0) scale(-1 1)\">\n          <Body look={b} />\n        </g>\n        <g transform=\"translate(64 31) scale(-1 1)\">\n          <Arm look={b} />\n        </g>\n        <g transform=\"translate(0 36)\">\n          <Arm look={a} />\n        </g>\n        <path fill={shirts[b.top]} d=\"M30 29h3v2h3v2h-6Z\" />\n        <path fill={skins[b.skin]} d=\"M26 30h3v1h-3Z\" />\n        <g transform=\"translate(7 6)\">\n          <Face look={a} />\n        </g>\n        <g transform=\"translate(56 8) scale(-1 1)\">\n          <Face look={b} />\n        </g>\n      </g>\n      <g className=\"yhug-heart\">\n        <path fill=\"#7d2549\" d=\"M27 3h1V2h3v1h2V2h3v1h1v4h-1v1h-1v1h-1v1h-1v1h-2v-1h-1V9h-1V8h-1V7h-1Z\" />\n        <path fill=\"#ff7092\" d=\"M28 3h3v1h2V3h3v3h-1v1h-1v1h-1v2h-2V8h-1V7h-1V6h-1Z\" />\n        <path fill=\"#fff5d8\" d=\"M29 4h1v1h-1Z\" />\n      </g>\n      <path\n        className=\"yheart-glow\"\n        fill=\"#e6a041\"\n        d=\"M3 18h1v2h2v1H4v2H3v-2H1v-1h2Zm56 10h1v2h2v1h-2v2h-1v-2h-2v-1h2Z\"\n      />\n      <path\n        className=\"yheart-glow\"\n        fill=\"#ec7891\"\n        d=\"M6 33h1v1h1v1h-1v1H6v-1H5v-1h1Zm52-18h1v1h1v1h-1v1h-1v-1h-1v-1h1Z\"\n      />\n    </svg>\n  )\n}\n"
  }
}}
