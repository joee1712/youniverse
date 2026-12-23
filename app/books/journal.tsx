import { useEffect, useRef, useState } from 'react'
import { BookHeart, Check, Feather, Plus, RotateCw } from 'lucide-react'
import { profiles } from '../content'
import { notebook, type State } from './sync'
import { Paper } from './paper'
import styles from './books.module.css'

export function Journal({ profile, preview }: { profile: string; preview: boolean }) {
  const api = useRef<ReturnType<typeof notebook> | null>(null)
  const [state, set] = useState<State>({
    text: '',
    dirty: false,
    moving: true,
    offline: false,
    conflict: false,
  })
  useEffect(() => {
    if (preview) return
    const instance = notebook(profile, set)
    api.current = instance
    return () => instance.close()
  }, [preview, profile])
  const { book, text, offline, conflict, dirty, moving } = state
  const me = profiles.indexOf(profile)
  const retry = (
    <div className={styles.issue} role="alert">
      {dirty ? 'Not saved yet. Keep this tab open.' : 'Couldn’t sync the notebook.'}{' '}
      <button onClick={() => api.current?.retry()}>
        <RotateCw size={14} /> Retry
      </button>
    </div>
  )
  if (preview) return <p>Open the desk drawer in your room to write together.</p>
  if (!book)
    return offline ? (
      <>
        {retry}
        {dirty && (
          <p dir="auto" className={styles.ink}>
            {text}
          </p>
        )}
      </>
    ) : (
      <p role="status">Opening our notebook…</p>
    )
  const blocked = moving || dirty || conflict
  const last = book.page === book.count
  const blank = !book.entries.some((e) => e.text.trim())
  const go = (n: number) => api.current?.navigate(n)
  return (
    <>
      <Paper page={book.page} count={book.count} turn={blocked ? undefined : go}>
        <div className={styles.date}>
          <BookHeart size={16} />
          {book.created
            ? new Date(book.created).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                timeZone: 'Africa/Cairo',
              })
            : 'A fresh page'}
        </div>
        {[me, 1 - me].map((i) => (
          <section key={i} className={styles.part}>
            <div className={styles.byline}>
              <strong>
                <Feather size={14} />
                {profiles[i]}
              </strong>
              {i === me && (
                <small role="status">
                  {moving ? (
                    'Opening…'
                  ) : offline ? (
                    'Offline'
                  ) : conflict ? (
                    'Review edits'
                  ) : dirty ? (
                    'Saving…'
                  ) : (
                    <>
                      <Check size={14} /> Saved
                    </>
                  )}
                </small>
              )}
            </div>
            {i === me ? (
              <textarea
                dir="auto"
                className={styles.pen}
                aria-label={'Write as ' + profile}
                value={text}
                placeholder="Write something here…"
                rows={4}
                maxLength={5000}
                disabled={moving}
                onChange={(e) => api.current?.edit(e.currentTarget.value)}
                onBlur={() => api.current?.save()}
              />
            ) : (
              <p className={styles.ink} dir="auto">
                {book.entries[i].text || <em>Space for {profiles[i]}…</em>}
              </p>
            )}
            {i === me && text.length > 4600 && <small>{text.length} / 5000</small>}
            {i === me && offline && retry}
            {i === me && conflict && !offline && (
              <div className={styles.issue}>
                This entry changed on another device. Saved version:
                <p dir="auto">{book.entries[i].text || '(empty)'}</p>
                <button onClick={() => api.current?.resolve(false)}>Use saved</button> ·{' '}
                <button onClick={() => api.current?.resolve(true)}>Keep my edit</button>
              </div>
            )}
          </section>
        ))}
      </Paper>
      <button
        className="primary"
        disabled={blocked || (last && blank)}
        onClick={() => (last ? api.current?.navigate(book.page, true) : go(book.count))}
      >
        {last ? (
          <>
            <Plus size={18} /> New page
          </>
        ) : (
          'Go to latest page'
        )}
      </button>
    </>
  )
}
