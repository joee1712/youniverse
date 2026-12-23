import { profiles } from '../content'

type Entry = { text: string; version: number }
type Snapshot = { page: number; count: number; created: number; entries: Entry[]; rev: number }
type Draft = Entry & { page: number }
export type State = {
  book?: Snapshot
  text: string
  dirty: boolean
  conflict: boolean
  offline: boolean
  moving: boolean
}

export function notebook(profile: string, update: (s: State) => void) {
  const me = profiles.indexOf(profile)
  const key = 'yh-notebook-draft:' + profile
  let book: Snapshot | undefined, draft: Draft | undefined
  let moving = false,
    writing = false,
    checking = false,
    conflict = false,
    offline = false,
    closed = false
  let timer: number | undefined
  function publish() {
    if (!closed)
      update({
        book,
        text: draft?.text ?? book?.entries[me].text ?? '',
        dirty: !!draft,
        conflict,
        offline,
        moving,
      })
  }
  function cache(next?: Draft) {
    const before = draft
    draft = next
    try {
      // A late response from a closed modal must not clear a newer draft.
      if (closed && sessionStorage.getItem(key) !== JSON.stringify(before)) return
      if (next) sessionStorage.setItem(key, JSON.stringify(next))
      else sessionStorage.removeItem(key)
    } catch {}
  }
  try {
    const raw = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (
      raw &&
      typeof raw.text === 'string' &&
      Number.isInteger(raw.page) &&
      raw.page > 0 &&
      Number.isInteger(raw.version)
    )
      draft = raw
  } catch {}
  async function send(data: object, keepalive = false) {
    const res = await fetch('/api/journal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile, ...data }),
      keepalive,
      signal: AbortSignal.timeout(14000),
    })
    if (res.status === 401) location.replace('/login')
    if (!res.ok) throw res.status
    const body = await res.json()
    return body.unchanged ? undefined : (body as Snapshot)
  }
  function accept(result: Snapshot) {
    book = result
    if (draft && !writing) {
      const entry = result.entries[me]
      if (draft.text === entry.text) {
        cache()
        conflict = false
      } else conflict = draft.version !== entry.version
    }
  }
  async function navigate(page?: number, create = false) {
    if (closed || moving || writing || (book && draft)) return
    moving = true
    publish()
    try {
      const result = await send({ action: create ? 'new' : 'read', page: page ?? draft?.page })
      if (result && !closed) {
        accept(result)
        offline = false
      }
    } catch (e) {
      offline = true
      if (!book && draft && e === 404) {
        conflict = true
      }
    } finally {
      moving = false
      publish()
    }
    if (!closed && book && draft && !conflict) void save()
  }
  async function poll() {
    if (closed || checking || moving || writing || document.hidden) return
    if (!book) return navigate()
    if (draft && !conflict) return save()
    checking = true
    const old = book
    try {
      const next = await send({ action: 'read', page: old.page, since: old.rev })
      if (!closed && !moving && !writing && book === old) {
        if (next) accept(next)
        offline = false
      }
    } catch {
      if (book === old) offline = true
    } finally {
      checking = false
      publish()
    }
  }
  async function save() {
    if (!draft || !book || moving || writing || conflict) return
    writing = true
    const sent = draft
    let again = false
    try {
      const next = await send({ action: 'write', ...sent }, true)
      if (!next) throw Error()
      book = next
      const own = book.entries[me]
      if (draft.text === own.text) cache()
      else {
        cache({ ...draft, version: own.version })
        again = true
      }
      offline = false
    } catch (e) {
      if (e === 409) {
        conflict = true
        // Keep the local text until the author has seen both versions.
        try {
          const latest = await send({ action: 'read', page: sent.page })
          if (latest) book = latest
          offline = false
        } catch {
          offline = true
        }
      } else offline = true
    } finally {
      writing = false
      publish()
    }
    if (again) void save()
  }
  function edit(text: string) {
    if (!book || moving || closed) return
    const own = book.entries[me]
    cache(
      !writing && !conflict && text === own.text
        ? undefined
        : { page: book.page, text, version: draft?.version ?? own.version },
    )
    publish()
    window.clearTimeout(timer)
    timer = window.setTimeout(save, 380)
  }
  function resolve(useMine: boolean) {
    if (!book || !draft || writing || !conflict || offline) return
    conflict = false
    cache(useMine ? { ...draft, version: book.entries[me].version } : undefined)
    publish()
    if (useMine) void save()
  }
  const visibility = () => {
    if (document.hidden) void save()
    else void poll()
  }
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pagehide', save)
  const loop = window.setInterval(poll, 1600)
  void navigate()
  return {
    navigate,
    edit,
    save,
    resolve,
    retry: () => (draft && !conflict && book ? save() : poll()),
    close() {
      closed = true
      window.clearInterval(loop)
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', save)
      void save()
    },
  }
}
