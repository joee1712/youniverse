// Youniverse · Music tabs only. Offline installer, no npm packages required.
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
if(!['package.json','app/radio/walkie.tsx',...files].every(f=>fs.existsSync(f))) stop('Run this in your Youniverse folder with package.json and the English alerts update.')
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
console.log('Youniverse · Music tabs only')
console.log(Object.keys(mods).join('\n'))
if(process.argv.includes('--check')){console.log('Compatible. No files changed.');process.exit(0)}
const backup=fs.mkdtempSync(path.join(os.tmpdir(),'youniverse-radio-tabs-'))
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
    "app/radio/index.tsx": [
      [
        "'use client'\nimport { useState, useEffect, useRef, useCallback, type ReactNode } from 'react'\nimport { Radio as Antenna, Heart, Music2, Search } from 'lucide-react'\nimport { useWorld } from '../model'\nimport { time } from '../play/shared'\n",
        "'use client'\nimport { useState, useEffect, useRef, useCallback, type ReactNode } from 'react'\nimport { Heart, Music2, Search } from 'lucide-react'\nimport { useWorld } from '../model'\nimport { time } from '../play/shared'\n"
      ],
      [
        "import './radio.css'\ntype Row = { doc: Mix; rev: number; now: number }\ntype Mode = 'Listen' | 'Talk' | 'Room'\nfunction useMix(me: string, enabled: boolean) {\n  const [mix, setMix] = useState(emptyMix),\n",
        "import './radio.css'\ntype Row = { doc: Mix; rev: number; now: number }\nconst musicTabs = ['Listen', 'Room'] as const\ntype MusicTab = (typeof musicTabs)[number]\nfunction useMix(me: string, enabled: boolean) {\n  const [mix, setMix] = useState(emptyMix),\n"
      ],
      [
        "  other: string\n  preview: boolean\n  initial: Mode\n  looks?: import('../together/model').Snapshot['looks']\n  quiet: () => void\n",
        "  other: string\n  preview: boolean\n  initial: MusicTab | 'Talk'\n  looks?: import('../together/model').Snapshot['looks']\n  quiet: () => void\n"
      ],
      [
        "  const world = useWorld(),\n    config = world.radio ?? station\n  const [mode, setMode] = useState<Mode>(initial === 'Talk' && !config.voice ? 'Room' : initial)\n  useEffect(() => {\n    if (initial === 'Talk' && config.voice) setMode('Talk')\n  }, [initial, config.voice])\n  const room = useMix(me, !preview && mode === 'Listen')\n  const tabs: Mode[] = ['Listen', ...(config.voice ? ['Talk' as const] : []), 'Room']\n  return (\n    <div className=\"yr-root\">\n      {initial !== 'Talk' && (\n        <nav aria-label=\"Music and voice\">\n          {tabs.map((k) => (\n            <button\n              key={k}\n              aria-pressed={mode === k}\n              onClick={() => {\n                if (k !== 'Room') quiet()\n                room.warn('')\n                setMode(k)\n              }}\n            >\n              {k === 'Talk' && <Antenna size={15} />}\n              {k}\n            </button>\n          ))}\n        </nav>\n      )}\n      {mode === 'Room' ? (\n        musicSource(world.music) === 'audio' ? (\n",
        "  const world = useWorld(),\n    config = world.radio ?? station\n  const talking = initial === 'Talk'\n  const [mode, setMode] = useState<MusicTab>(talking ? 'Listen' : initial)\n  const room = useMix(me, !preview && !talking && mode === 'Listen')\n  if (talking) {\n    return (\n      <div className=\"yr-root\">\n        {!config.voice ? (\n          <small>Walkie-Talkie is off.</small>\n        ) : preview ? (\n          <small>Open the published room to connect both accounts.</small>\n        ) : (\n          <Walkie me={me} other={other} limit={config.seconds} looks={looks} />\n        )}\n      </div>\n    )\n  }\n  return (\n    <div className=\"yr-root\">\n      <nav aria-label=\"Music\">\n        {musicTabs.map((k) => (\n          <button\n            key={k}\n            aria-pressed={mode === k}\n            onClick={() => {\n              if (k === 'Listen') quiet()\n              room.warn('')\n              setMode(k)\n            }}\n          >\n            {k}\n          </button>\n        ))}\n      </nav>\n      {mode === 'Room' ? (\n        musicSource(world.music) === 'audio' ? (\n"
      ],
      [
        "      ) : preview ? (\n        <small>Open the published room to connect both accounts.</small>\n      ) : mode === 'Talk' ? (\n        <Walkie me={me} other={other} limit={config.seconds} looks={looks} />\n      ) : (\n        <Listen room={room} me={me} other={other} />\n",
        "      ) : preview ? (\n        <small>Open the published room to connect both accounts.</small>\n      ) : (\n        <Listen room={room} me={me} other={other} />\n"
      ]
    ]
  },
  "files": {}
}}
