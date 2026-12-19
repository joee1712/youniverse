import { useWorld } from './model'
import { useState, useEffect, useRef } from 'react'
import { Camera, ImagePlus, Download, RotateCcw } from 'lucide-react'

function snapshot(src: HTMLVideoElement | HTMLImageElement, mirror: boolean, filter: string) {
  const c = document.createElement('canvas')
  c.width = 720
  c.height = 480
  const ctx = c.getContext('2d')!
  const [w, h] =
    src instanceof HTMLVideoElement
      ? [src.videoWidth, src.videoHeight]
      : [src.naturalWidth, src.naturalHeight]
  if (!w || !h) throw Error('Image not ready')
  const ratio = Math.max(720 / w, 480 / h)
  if (mirror) {
    ctx.translate(720, 0)
    ctx.scale(-1, 1)
  }
  ctx.filter = filter
  ctx.drawImage(src, (720 - w * ratio) / 2, (480 - h * ratio) / 2, w * ratio, h * ratio)
  return c
}
function strip(frames: HTMLCanvasElement[], names: string[]) {
  const c = document.createElement('canvas')
  c.width = 800
  c.height = 2230
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#ffefd5'
  ctx.fillRect(0, 0, 800, 2230)
  frames.forEach((im, i) => ctx.drawImage(im, 40, 40 + 502 * i))
  ctx.textAlign = 'center'
  ctx.fillStyle = '#512945'
  ctx.font = 'bold 54px Nunito, sans-serif'
  ctx.fillText(names.join('  ♥  '), 400, 2110, 730)
  ctx.font = '30px monospace'
  ctx.fillText(
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }),
    400,
    2170,
  )
  return c.toDataURL('image/jpeg', 0.95)
}
export function Booth() {
  const { names } = useWorld()
  const [film, setFilm] = useState('none'),
    [error, fail] = useState(''),
    [ready, setReady] = useState(false),
    [timer, tick] = useState(0),
    [busy, setBusy] = useState(false),
    [frames, setFrames] = useState<HTMLCanvasElement[]>([]),
    [output, result] = useState('')
  const video = useRef<HTMLVideoElement>(null),
    active = useRef<MediaStream | null>(null),
    generation = useRef(0)
  function stop() {
    active.current?.getTracks().forEach((t) => t.stop())
    active.current = null
    if (video.current) video.current.srcObject = null
  }
  useEffect(() => {
    const pause = () => {
      if (document.hidden) {
        generation.current++
        stop()
        setReady(false)
        setBusy(false)
        tick(0)
      }
    }
    document.addEventListener('visibilitychange', pause)
    return () => {
      document.removeEventListener('visibilitychange', pause)
      generation.current++
      stop()
    }
  }, [])
  async function start() {
    setBusy(true)
    fail('')
    const id = ++generation.current
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      })
      if (id !== generation.current || !video.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      active.current = stream
      video.current.srcObject = stream
      await video.current.play()
      setReady(true)
    } catch {
      stop()
      fail('Camera unavailable. Allow camera access in your browser or choose photos from this device.')
    } finally {
      setBusy(false)
    }
  }
  function show(next: HTMLCanvasElement[]) {
    setFrames(next)
    if (next.length === 4) {
      stop()
      setReady(false)
      result(strip(next, names))
    }
  }
  async function shoot() {
    const id = ++generation.current
    const next = [...frames]
    setBusy(true)
    fail('')
    try {
      while (next.length < 4) {
        for (let i = 3; i > 0; i--) {
          tick(i)
          await new Promise((r) => setTimeout(r, 1000))
          if (id !== generation.current) return
        }
        tick(0)
        next.push(snapshot(video.current!, true, film))
        show([...next])
        await new Promise((r) => setTimeout(r, 350))
        if (id !== generation.current) return
      }
    } catch {
      fail('Couldn’t get a clear frame. Please try again.')
    } finally {
      setBusy(false)
      tick(0)
    }
  }
  async function load(files: FileList | null) {
    if (!files?.length) return
    const id = ++generation.current
    setBusy(true)
    fail('')
    const next = [...frames]
    try {
      for (const blob of Array.from(files).slice(0, 4 - frames.length)) {
        const img = new Image(),
          url = URL.createObjectURL(blob)
        try {
          img.src = url
          await img.decode()
          if (id !== generation.current) return
          next.push(snapshot(img, false, film))
          show([...next])
        } finally {
          URL.revokeObjectURL(url)
        }
      }
    } catch {
      fail('Try a JPG, PNG or WebP image.')
    } finally {
      setBusy(false)
    }
  }
  function reset() {
    generation.current++
    stop()
    tick(0)
    setReady(false)
    setBusy(false)
    result('')
    setFrames([])
    fail('')
  }
  if (output)
    return (
      <div className="stack">
        <img className="strip" src={output} alt="Our four-photo strip" />
        <div className="row">
          <a className="primary" href={output} download="Youniverse.jpg">
            <Download size={18} />
            Save strip
          </a>
          <button className="secondary" onClick={reset}>
            <RotateCcw size={17} />
            Retake
          </button>
        </div>
      </div>
    )
  return (
    <div className="stack">
      <div className="viewfinder">
        <video
          aria-hidden={!ready}
          ref={video}
          muted
          playsInline
          style={{ filter: film, opacity: ready ? 1 : 0 }}
        />
        {!ready && (
          <div>
            <Camera size={48} />
            <p>Four pictures, one keepsake</p>
          </div>
        )}
        {timer > 0 && <b>{timer}</b>}
      </div>
      <div className="row">
        {[0, 1, 2, 3].map((i) => (
          <span className="frame" key={i}>
            {frames[i] ? <img src={frames[i].toDataURL()} alt={'Photo ' + (i + 1)} /> : i + 1}
          </span>
        ))}
      </div>
      <div className="row">
        {[
          ['Original', 'none'],
          ['Warm', 'sepia(.36) saturate(1.3)'],
          ['B&W', 'grayscale(1)'],
        ].map(([k, v]) => (
          <button
            className={'tab ' + (film === v ? 'selected' : '')}
            disabled={busy}
            key={k}
            onClick={() => setFilm(v)}
          >
            {k}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="row">
        <button className="primary" disabled={busy} onClick={ready ? shoot : start}>
          <Camera size={18} />
          {ready ? (busy ? 'Capturing…' : 'Start countdown') : 'Open camera'}
        </button>
        <label className="secondary file">
          <ImagePlus size={18} />
          Choose photos
          <input
            disabled={busy}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => {
              load(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
        {(ready || frames.length > 0 || busy) && (
          <button className="tab" onClick={reset}>
            Reset
          </button>
        )}
      </div>
      <small>Your photos stay on this device. Nothing is uploaded.</small>
    </div>
  )
}
