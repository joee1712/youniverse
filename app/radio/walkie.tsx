'use client'
import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff, Volume2 } from 'lucide-react'
import { Pixel } from '../together/pixels'
import { profiles } from '../content'
import { send, type Signal } from './shared'

function waitIce(pc: RTCPeerConnection) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer)
      pc.removeEventListener('icegatheringstatechange', check)
      resolve()
    }
    const check = () => {
      if (pc.iceGatheringState === 'complete') done()
    }
    const timer = setTimeout(done, 4800)
    pc.addEventListener('icegatheringstatechange', check)
  })
}
type Options = {
  me: string
  other: string
  output: HTMLAudioElement
  status: (s: string) => void
  ready: (b: boolean) => void
  talking: (b: boolean) => void
  hearing: (b: boolean) => void
  blocked: (b: boolean) => void
  end: (s: string) => void
}
export function channel({ me, other, output, status, ready, talking, hearing, blocked, end }: Options) {
  const tab = crypto.randomUUID(),
    caller = me === profiles[0]
  let done = false,
    joined = false,
    pc: RTCPeerConnection | undefined,
    stream: MediaStream | undefined,
    wire: RTCDataChannel | undefined
  let peer = '',
    sent = false,
    received = false,
    limit = 30,
    servers: RTCIceServer[] = [],
    since = 0
  let timer: ReturnType<typeof setTimeout>, cutoff: ReturnType<typeof setTimeout>
  const request = (op: string, extra: object = {}) =>
    send<Signal>(me, { type: 'voice', tab, op, ...extra }, op === 'leave')
  function mute() {
    if (stream) for (const t of stream.getAudioTracks()) t.enabled = false
    clearTimeout(cutoff)
    if (wire?.readyState === 'open') {
      try {
        wire.send('off')
      } catch {
        /* Already closed. */
      }
    }
    talking(false)
  }
  function talk() {
    const track = stream?.getAudioTracks()[0]
    if (
      done ||
      !track ||
      track.readyState !== 'live' ||
      track.enabled ||
      wire?.readyState !== 'open' ||
      document.hidden
    )
      return
    track.enabled = true
    cutoff = setTimeout(mute, limit * 1000)
    talking(true)
    try {
      wire.send('on')
    } catch {
      mute()
    }
  }
  function reset() {
    mute()
    ready(false)
    hearing(false)
    blocked(false)
    const previous = pc
    pc = undefined
    wire?.close()
    wire = undefined
    previous?.close()
    output.srcObject = null
    peer = ''
    sent = false
    received = false
  }
  function leave() {
    void request('leave').catch(() => {})
  }
  function stop(reason = '') {
    if (done) return
    done = true
    clearTimeout(timer)
    reset()
    stream?.getTracks().forEach((t) => t.stop())
    if (joined) leave()
    end(reason)
  }
  function attach(c: RTCDataChannel, p: RTCPeerConnection) {
    wire = c
    c.onmessage = (e) => {
      if (pc === p) hearing(e.data === 'on')
    }
    c.onopen = () => {
      if (pc === p) {
        ready(true)
        status('Connected to ' + other)
      }
    }
    c.onclose = () => {
      if (pc === p) stop('Channel closed. Tap Connect to rejoin.')
    }
  }
  function connect(id: string) {
    reset()
    peer = id
    since = Date.now()
    status('Tuning in to ' + other + '…')
    const p = (pc = new RTCPeerConnection({ iceServers: servers }))
    for (const track of stream!.getAudioTracks()) p.addTrack(track, stream!)
    p.ontrack = (e) => {
      if (pc !== p) return
      output.srcObject = e.streams[0] || new MediaStream([e.track])
      void output.play().catch(() => {
        if (pc === p) blocked(true)
      })
    }
    p.onconnectionstatechange = () => {
      if (pc !== p) return
      if (p.connectionState === 'failed')
        stop('Could not reach the other phone. Retry on Wi-Fi or set up TURN.')
      if (p.connectionState === 'disconnected') {
        mute()
        hearing(false)
        ready(false)
        status('Reconnecting…')
        since = Date.now()
      }
      if (p.connectionState === 'connected' && wire?.readyState === 'open') {
        ready(true)
        status('Connected to ' + other)
      }
    }
    if (caller) attach(p.createDataChannel('talk'), p)
    else
      p.ondatachannel = (e) => {
        if (pc === p) attach(e.channel, p)
      }
  }
  async function sync(data: Signal) {
    if (done) return
    if (!data.peer) {
      if (pc) reset()
      status('Waiting for ' + other + ' to connect…')
      return
    }
    if (peer !== data.peer) connect(data.peer)
    const p = pc!
    if (Date.now() - since > 28000 && (wire?.readyState !== 'open' || p.connectionState === 'disconnected')) {
      stop('Connection timed out. Try again or configure TURN.')
      return
    }
    if (!received && data.description) {
      await p.setRemoteDescription({ type: caller ? 'answer' : 'offer', sdp: data.description })
      received = true
    }
    if (!sent && (caller || received)) {
      const local = caller ? await p.createOffer() : await p.createAnswer()
      if (done) return
      await p.setLocalDescription(local)
      await waitIce(p)
      if (done) return
      if (!p.localDescription?.sdp.includes('a=candidate:')) {
        stop('No audio route found. Try Wi-Fi or add a TURN server.')
        return
      }
      await request('sdp', { peer, description: p.localDescription.sdp })
      sent = true
    }
  }
  const failed = (e: unknown) => {
    if (!done) stop(e instanceof Error ? e.message : 'Could not connect. Please retry.')
  }
  async function poll() {
    try {
      const data = await request('check', { peer: peer || undefined, received })
      await sync(data)
      if (!done) timer = setTimeout(poll, wire?.readyState === 'open' ? 4500 : peer ? 1150 : 2100)
    } catch (e) {
      failed(e)
    }
  }
  async function start() {
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection)
        throw Error('Open this room in Safari or Chrome over HTTPS.')
      status('Allow microphone access…')
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      })
      for (const t of mic.getTracks()) {
        t.enabled = false
        if (done) t.stop()
        else t.onended = () => stop('Microphone disconnected.')
      }
      if (done) return
      stream = mic
      if (document.hidden) {
        stop()
        return
      }
      status('Opening channel…')
      const data = await request('join')
      joined = true
      if (done) {
        leave()
        return
      }
      limit = data.limit || 30
      servers = data.servers || []
      await sync(data)
      if (!done) timer = setTimeout(poll, 850)
    } catch (e) {
      if (e instanceof Error && e.name === 'NotAllowedError')
        stop('Allow the microphone in your website settings and reconnect.')
      else failed(e)
    }
  }
  return { start, stop, talk, mute }
}
export function Walkie({ me, other, limit, looks }: {
  me: string; other: string; limit: number; looks?: import('../together/model').Snapshot['looks']
}) {
  const session = useRef<ReturnType<typeof channel> | null>(null),
    output = useRef<HTMLAudioElement>(null)
  const [active, setActive] = useState(false),
    [ok, ready] = useState(false),
    [hot, talking] = useState(false),
    [inbound, hearing] = useState(false),
    [locked, blocked] = useState(false),
    [message, status] = useState('')
  function join() {
    if (session.current) return
    try {
      const s = channel({
        me,
        other,
        output: output.current!,
        status,
        ready,
        talking,
        hearing,
        blocked,
        end: (reason) => {
          session.current = null
          setActive(false)
          status(reason)
        },
      })
      session.current = s
      setActive(true)
      void s.start()
    } catch {
      status('Use a secure HTTPS connection.')
    }
  }
  useEffect(() => {
    const up = () => session.current?.mute()
    const exit = () => session.current?.stop()
    const hidden = () => {
      if (document.hidden) exit()
    }
    window.addEventListener('blur', up)
    window.addEventListener('pagehide', exit)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('blur', up)
      window.removeEventListener('pagehide', exit)
      document.removeEventListener('visibilitychange', hidden)
      exit()
    }
  }, [me])
  return (
    <section className="yr-pane">
      <audio ref={output} autoPlay playsInline />
      <div className={'yr-station ' + (hot || inbound ? 'yr-live' : '')}>
        <div className="yr-pair" aria-hidden>
          <Pixel index={0} radio look={looks?.[profiles[0]]} speaking={me === profiles[0] ? hot : inbound} />
        <div className="yr-wave" aria-hidden>
          {[6, 11, 20, 12, 25, 16, 8, 15, 20, 11, 6].map((n, i) => (
            <i style={{ height: n, animationDelay: -i * 0.09 + 's' }} key={i} />
          ))}
        </div>
          <Pixel index={1} radio look={looks?.[profiles[1]]} speaking={me === profiles[1] ? hot : inbound} />
        </div>
        <span role="status">
          {hot ? 'You’re on air' : inbound ? other + ' is talking' : message || 'Private channel · ' + other}
        </span>
      </div>
      {locked && (
        <button
          className="yr-btn"
          onClick={() =>
            output.current
              ?.play()
              .then(() => blocked(false))
              .catch(() => blocked(true))
          }
        >
          <Volume2 size={18} />
          Enable sound
        </button>
      )}
      {active ? (
        <>
          <button
            className="yr-hold"
            aria-pressed={hot}
            disabled={!ok}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (e.isPrimary && e.button === 0) {
                e.preventDefault()
                e.currentTarget.setPointerCapture(e.pointerId)
                session.current?.talk()
              }
            }}
            onLostPointerCapture={() => session.current?.mute()}
            onPointerCancel={() => session.current?.mute()}
            onPointerUp={() => session.current?.mute()}
            onKeyDown={(e) => {
              if ([' ', 'Enter'].includes(e.key)) {
                e.preventDefault()
                if (!e.repeat) session.current?.talk()
              }
            }}
            onKeyUp={(e) => {
              if ([' ', 'Enter'].includes(e.key)) session.current?.mute()
            }}
            onBlur={() => session.current?.mute()}
          >
            {hot ? <Mic /> : <MicOff />}
            {hot ? 'Release to mute' : 'Hold to talk'}
          </button>
          <button className="yr-link" onClick={() => session.current?.stop()}>
            Disconnect
          </button>
        </>
      ) : (
        <button className="yr-btn yr-main" onClick={join}>
          <Mic size={18} />
          Connect microphone
        </button>
      )}
      <small>
        Both tap Connect. The mic stays muted until you hold the button ({limit}s max). Leave this tab to
        disconnect. No recordings.
      </small>
    </section>
  )
}
