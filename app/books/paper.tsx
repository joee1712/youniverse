import { useRef, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react'
import styles from './books.module.css'

export function Paper({
  page,
  count,
  turn,
  children,
  swipe = false,
}: {
  page: number
  count: number
  turn?: (number: number) => void
  children: ReactNode
  swipe?: boolean
}) {
  const start = useRef<[number, number] | null>(null)
  const root = useRef<HTMLDivElement>(null)
  function go(n: number) {
    if (!turn || n < 1 || n > count) return
    const body = root.current?.closest('.body')
    if (body) body.scrollTop = 0
    turn(n)
  }
  return (
    <div ref={root} className={styles.book}>
      <div className={styles.cover}>
        <div
          className={styles.sheet}
          key={page}
          onTouchStart={(e) => {
            start.current =
              swipe && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null
          }}
          onTouchEnd={(e) => {
            const v = start.current
            start.current = null
            if (!v || e.touches.length) return
            const dx = e.changedTouches[0].clientX - v[0],
              dy = e.changedTouches[0].clientY - v[1]
            if (Math.abs(dx) > 55 && Math.abs(dx) > 2 * Math.abs(dy)) go(page + (dx < 0 ? 1 : -1))
          }}
        >
          <div className={styles.ribbon} aria-hidden>
            <Heart size={12} fill="currentColor" />
          </div>
          {children}
        </div>
      </div>
      <nav className={styles.nav} aria-label="Book pages">
        <button aria-label="Previous page" disabled={!turn || page === 1} onClick={() => go(page - 1)}>
          <ChevronLeft size={21} />
        </button>
        <span aria-live="polite">
          Page {page} of {count}
        </span>
        <button aria-label="Next page" disabled={!turn || page === count} onClick={() => go(page + 1)}>
          <ChevronRight size={21} />
        </button>
      </nav>
    </div>
  )
}
