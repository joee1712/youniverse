import { useRef, useState, useEffect, type ReactNode } from 'react'
import css from './daily.module.css'

export function Hearts() {
  return (
    <i className={css.burst} aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <b key={i}>♥</b>
      ))}
    </i>
  )
}

export function Hold({
  children,
  className,
  label,
  tap,
  send,
}: {
  children: ReactNode
  className: string
  label: string
  tap: () => void
  send: () => Promise<boolean>
}) {
  const [message, say] = useState(''),
    [holding, show] = useState(false)
  const pressed = useRef<{ id: number; x: number; y: number } | null>(null)
  const fired = useRef(false),
    sequence = useRef(0),
    timer = useRef(0),
    clear = useRef(0)
  function cancel() {
    if (pressed.current) fired.current = true
    pressed.current = null
    window.clearTimeout(timer.current)
    show(false)
  }
  useEffect(() => {
    const end = () => cancel()
    window.addEventListener('blur', end)
    document.addEventListener('visibilitychange', end)
    return () => {
      window.removeEventListener('blur', end)
      document.removeEventListener('visibilitychange', end)
      window.clearTimeout(timer.current)
      window.clearTimeout(clear.current)
      pressed.current = null
      sequence.current++
    }
  }, [])
  function begin(id: number, x: number, y: number) {
    if (pressed.current) return
    const gesture = ++sequence.current
    window.clearTimeout(clear.current)
    say('')
    fired.current = false
    show(true)
    pressed.current = { id, x, y }
    timer.current = window.setTimeout(async () => {
      if (!pressed.current) return
      fired.current = true
      show(false)
      say('Sending…')
      let result = 'Not confirmed'
      try {
        if (await send()) result = 'Sent ♥'
      } catch (error) {
        if (error instanceof Error && error.message.length <= 20) result = error.message
      }
      if (sequence.current !== gesture) return
      say(result)
      clear.current = window.setTimeout(() => say(''), result === 'Sent ♥' ? 1900 : 3500)
    }, 750)
  }
  function release(id: number) {
    if (pressed.current?.id !== id) return
    pressed.current = null
    window.clearTimeout(timer.current)
    show(false)
  }
  return (
    <button
      type="button"
      className={className + ' ' + css.hold}
      data-holding={holding}
      aria-label={label}
      title={label}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.button !== 0 || !e.isPrimary) return
        e.currentTarget.setPointerCapture?.(e.pointerId)
        begin(e.pointerId, e.clientX, e.clientY)
      }}
      onPointerMove={(e) => {
        const p = pressed.current
        if (p && p.id === e.pointerId && Math.hypot(p.x - e.clientX, p.y - e.clientY) > 12) cancel()
      }}
      onPointerUp={(e) => release(e.pointerId)}
      onPointerCancel={cancel}
      onLostPointerCapture={(e) => {
        if (pressed.current?.id === e.pointerId) cancel()
      }}
      onBlur={cancel}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          if (!e.repeat) begin(-1, 0, 0)
        }
      }}
      onKeyUp={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && pressed.current?.id === -1) {
          e.preventDefault()
          release(-1)
          if (!fired.current) tap()
        }
      }}
      onClick={(e) => {
        if (fired.current) {
          e.preventDefault()
          return
        }
        tap()
      }}
    >
      {children}
      {message === 'Sent ♥' && <Hearts />}
      {message && (
        <i className={css.feedback} role="status">
          {message}
        </i>
      )}
    </button>
  )
}
