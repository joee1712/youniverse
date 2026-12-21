import { useRef, type CSSProperties } from 'react'
import { colors, type BoxView } from './types'

function slips(papers: number[]) {
  // 5 columns in a staggered pile. More layers gradually rise above the velvet rim.
  return papers.map((color,i) => {
    const col = [2,0,4,1,3][i%5]
    const layer = Math.floor(i/5)
    const lift = 0.92 * layer / (1 + layer / 22)
    const style = {
      '--sx': (13 + 14 * col + Math.sin(i*21) * 2) + '%',
      '--sy': (51.5 - lift - (i%3)*2 + Math.sin(i*5)*1.1) + '%',
      '--turn': (Math.cos(i*12.8 + 13)*27) + 'deg',
      '--shade': colors[color],
      '--delay': (i%6)*-0.053 + 's',
    } as CSSProperties
    return <i style={style} key={i} />
  })
}

export function Chest({ papers, shaking = false, dropping = false }: {
  papers: number[]; shaking?: boolean; dropping?: boolean
}) {
  return <span className={'tb-chest' + (shaking ? ' mixing' : '') + (dropping ? ' filling' : '')} aria-hidden>
    <span className="tb-lid" />
    <span className="tb-base" />
    <span className="tb-pile">{slips(papers)}</span>
  </span>
}

export function RoomChest({ data, open }: { data: BoxView | null; open: () => void }) {
  const ready = !!data?.thursday && !data.mine
  return <button className={'tb-object' + (ready ? ' tb-ready' : '')} type="button"
    onClick={open} aria-label="Thursday Box" title="Thursday Box">
    <Chest papers={data?.papers ?? []} />
    {ready && <span className="tb-star" aria-hidden>✦</span>}
  </button>
}

// Count alternating horizontal movements, not every accelerometer sample.
export function shakeDetector() {
  let last=0, sign=0, count=0
  return (value:number, now:number) => {
    if (Math.abs(value)<11) return false
    if (now-last > 680) { count=0; sign=0 }
    if (sign && (Math.sign(value)===sign || now-last < 80)) return false
    last=now
    sign=Math.sign(value)
    return ++count >= 3
  }
}

export function TouchChest({ canDraw, draw, children }: {
  canDraw:boolean; draw:()=>void; children:React.ReactNode
}) {
  const drag=useRef<{x:number; sign:number; n:number; id:number} | null>(null)
  return <div className="tb-touch" data-shake={canDraw}
    onPointerDown={e => {
      if (!canDraw || !e.isPrimary) return
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current={x:e.clientX,sign:0,n:0,id:e.pointerId}
    }}
    onPointerMove={e => {
      const d=drag.current
      if (!canDraw || !d || d.id!==e.pointerId) return
      const dx=e.clientX-d.x
      if (Math.abs(dx)<18) return
      d.x=e.clientX
      const sign=Math.sign(dx)
      e.currentTarget.style.transform='translateX('+sign*7+'px) rotate('+sign*4+'deg)'
      if (sign===d.sign) return
      d.sign=sign
      if (++d.n >= 3) {
        e.currentTarget.style.transform=''
        drag.current=null
        draw()
      }
    }}
    onLostPointerCapture={e => { drag.current=null; e.currentTarget.style.transform='' }}>
    {children}
  </div>
}
