'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Plus, Check, Smartphone, Shuffle, LockKeyhole, Undo2 } from 'lucide-react'
import { colors, type BoxView, type Action } from './types'
import { Chest, TouchChest, shakeDetector } from './chest'
import './thursday.css'
export { RoomChest } from './chest'

export function useBox(me:string, enabled:boolean, open:boolean, room:boolean) {
  const [result, setResult] = useState<{person:string; data:BoxView} | null>(null)
  const [error, warn] = useState('')
  const active = useRef(me)
  const epoch = useRef(0)
  const send = useCallback(async (action:Action) => {
    if (!enabled) return
    const ticket=epoch.current
    try {
      const r = await fetch('/api/thursday',{method:'POST', cache:'no-store', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...action,profile:me})})
      const data=await r.json()
      if (ticket!==epoch.current || me!==active.current) return
      if (!r.ok) throw new Error(data.error || 'Reopen the room and try again.')
      setResult(prev => prev?.person===me && (prev.data.rev>data.rev ||
        (prev.data.rev===data.rev && prev.data.day>data.day)) ? prev : { person:me,data })
      if (action.action!=='peek') warn('')
      return data as BoxView
    } catch(e) {
      if (ticket===epoch.current && me===active.current)
        warn(e instanceof Error ? e.message : 'The box is offline. Please retry.')
    }
  },[enabled,me])
  useEffect(() => {
    active.current=me
    warn('')
    return () => { epoch.current++ }
  },[me,enabled])
  useEffect(() => {
    if (!enabled || (!room && !open)) return
    let running=false
    async function refresh() {
      if (document.hidden || running) return
      running=true
      await send({action:'peek'})
      running=false
    }
    void refresh()
    const timer=window.setInterval(refresh,open?5000:60000)
    document.addEventListener('visibilitychange',refresh)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange',refresh) }
  },[enabled,open,room,send])
  return { data:result?.person===me ? result.data : null, error, warn, send }
}

const choices=['Butter','Rose','Mint','Lilac','Sky']
type Motion = typeof DeviceMotionEvent & {requestPermission?:()=>Promise<string>}
export function ThursdayBox({ box, other, preview }: {
  box:ReturnType<typeof useBox>; other:string; preview:boolean
}) {
  const {data,send,warn,error}=box
  const [write, compose]=useState(false)
  const [text, type]=useState('')
  const [color, tint]=useState(0)
  const [motion, sense]=useState(false)
  const [tip, hint]=useState('')
  const [busy, work]=useState<''|'draw'|'add'|'done'>('')
  const [drop, added]=useState(false)
  const [fresh, reveal]=useState(false)
  const lock=useRef(false)
  const addKey=useRef('')
  const mounted=useRef(true)
  const timer=useRef(0)
  useEffect(()=>{
    mounted.current=true
    return () => { mounted.current=false; clearTimeout(timer.current) }
  },[])
  const count=data?.papers.length ?? 0
  const mine=data?.mine
  const canDraw=!!data?.thursday && !mine && count>0 && !write && !preview && !busy
  const week=data?.week
  const draw=useCallback(async () => {
    if (!canDraw || !week || lock.current) return
    lock.current=true
    work('draw')
    sense(false)
    hint('')
    const [result]=await Promise.all([send({action:'draw',week}),
      new Promise(resolve=>window.setTimeout(resolve,900))])
    if (!mounted.current) return
    if (result?.mine) reveal(true)
    else void send({action:'peek'})
    work('')
    lock.current=false
  },[week,canDraw,send])
  useEffect(()=>{
    if (!motion) return
    if (!canDraw) { sense(false); return }
    const detect=shakeDetector()
    function measure(e:DeviceMotionEvent) {
      const a=e.acceleration?.x != null ? e.acceleration : e.accelerationIncludingGravity
      if (a && detect(a.x || 0, performance.now())) void draw()
    }
    const end=()=>sense(false)
    window.addEventListener('devicemotion',measure)
    document.addEventListener('visibilitychange',end)
    const timeout=window.setTimeout(()=>{end();hint('Motion stopped. Tap Shake & draw or try again.')},15000)
    return ()=>{
      window.removeEventListener('devicemotion',measure)
      document.removeEventListener('visibilitychange',end)
      clearTimeout(timeout)
    }
  },[motion,canDraw,draw])
  async function enableMotion() {
    if (motion) { sense(false); return }
    try {
      if (typeof DeviceMotionEvent==='undefined') throw new Error()
      const sensor=DeviceMotionEvent as Motion
      if (sensor.requestPermission && await sensor.requestPermission()!=='granted') throw new Error()
      hint('')
      sense(true)
    } catch {hint('Motion unavailable. Swipe the box or use Shake & draw.')}
  }
  async function add() {
    if (!text.trim() || lock.current || !data) return
    lock.current=true
    work('add')
    addKey.current ||= crypto.randomUUID()
    const ok=await send({action:'add',text:text.trim(),color,id:addKey.current})
    if (!mounted.current) return
    if (ok) {
      addKey.current=''
      compose(false)
      type('')
      tint((color+1)%colors.length)
      added(true)
      clearTimeout(timer.current)
      timer.current=window.setTimeout(()=>added(false),900)
    }
    work('')
    lock.current=false
  }
  async function toggle() {
    if (!data || !mine || lock.current) return
    lock.current=true
    work('done')
    await send({action:'done',week:data.week,done:!mine.done})
    work('')
    lock.current=false
  }
  const date=data && new Date(data.next+'T12:00:00Z').toLocaleDateString('en-GB',{month:'short',day:'numeric',timeZone:'Africa/Cairo'})
  const picking=busy==='draw'
  return <section className="tb">
    <div className="tb-scene">
      <span className="tb-count" aria-live="polite">{data ? count + (count===1 ? ' note' : ' notes') : '✦'}</span>
      <TouchChest canDraw={canDraw} draw={draw}>
        <Chest papers={data?.papers ?? []} shaking={picking} dropping={drop}/>
      </TouchChest>
      {picking && <i className="tb-fly" style={{background:mine ? colors[mine.color] : '#ffe8af'}} aria-hidden>♥</i>}
    </div>
    {error && <button className="tb-alert" role="alert" onClick={()=>{warn('');void send({action:'peek'})}}>{error} · Retry</button>}
    {preview ? <p>Open the published room to add or draw a note.</p> : !data ?
      !error && <p>Opening the box…</p> : write ?
      <form onSubmit={e=>{e.preventDefault();void add()}}>
        <textarea dir="auto" autoFocus maxLength={280} required disabled={!!busy} aria-label="Write a note"
          value={text} onChange={e=>{type(e.target.value);addKey.current=''}}
          placeholder="Write something for one of us to do…" style={{background:colors[color]}} />
        <div className="tb-palette">{colors.map((c,i)=>
          <button key={c} type="button" disabled={!!busy} aria-label={choices[i]} aria-pressed={color===i}
            onClick={()=>{tint(i);addKey.current=''}}><span style={{background:c}}>{i===color && <Check size={15}/>}</span></button>)}
          <small>{text.length}/280</small>
        </div>
        <div className="tb-row">
          <button type="button" className="tb-link" disabled={!!busy} onClick={()=>compose(false)}>Back</button>
          <button className="tb-cta" disabled={!text.trim()||!!busy}>{busy==='add'?'Folding…':'Fold & add'}</button>
        </div>
      </form>
      : <>
        {picking ? <strong role="status">Mixing the notes…</strong> : mine ?
          <div className={'tb-slip'+(fresh?' tb-new':'')} style={{background:colors[mine.color]}}>
            <small>YOUR THURSDAY NOTE</small>
            <p dir="auto">{mine.text}</p>
            <button className="tb-link" onClick={toggle} disabled={!!busy}>
              {mine.done ? <><Undo2 size={14}/> Done · Undo</> : <><Check size={17}/> Mark as done</>}
            </button>
          </div> :
          <div className="tb-copy">
            <strong>{!count ? 'What shall we do?' : data.thursday ? 'It’s your turn' : 'See you on Thursday'}</strong>
            <p>{!count ? 'Add a note for each of you to draw.' : data.thursday ?
              'Swipe the box side to side or tap below.' : 'One surprise each, every Thursday.'}</p>
          </div>}
        {!picking && canDraw && <>
          <button className="tb-cta" onClick={draw}><Shuffle size={17}/> Shake &amp; draw</button>
          <button className="tb-link" aria-pressed={motion} onClick={enableMotion}>
            <Smartphone size={16}/>{motion?'Shake sideways now · Cancel':'Use phone motion'}</button>
          {tip && <small>{tip}</small>}
        </>}
        {!picking && <>
          {data.otherPicked && <small dir="auto">{other} picked a note ♥</small>}
          {count===1 && !mine && !data.otherPicked && <small>Add one more so you can both draw.</small>}
          <button className={canDraw||mine?'tb-outline':'tb-cta'} disabled={!!busy||count>=200}
            onClick={()=>{sense(false);hint('');reveal(false);compose(true)}}>
            <Plus size={18}/>{count>=200?'Box full':'Add a note'}</button>
          {(!data.thursday || mine) && <small className="tb-date"><LockKeyhole size={13}/> Next draw · Thu {date} · Cairo</small>}
        </>}
      </>}
  </section>
}
