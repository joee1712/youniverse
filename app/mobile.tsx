'use client'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Bell, BellOff, Download, Check, ChevronRight } from 'lucide-react'
import './mobile.css'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
type InstallInfo = { installed: boolean; ios: boolean; prompt?: InstallPrompt }
const Install = createContext<InstallInfo>({ installed: false, ios: false })

export function MobileApp({ children }: { children: ReactNode }) {
  const [info, set] = useState<InstallInfo>({ installed: false, ios: false })
  useEffect(() => {
    const standalone = matchMedia('(display-mode: standalone)')
    const detect = () => {
      const ios =
        /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
      const installed = standalone.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone
      set((old) => ({ ...old, installed, ios }))
    }
    const offer = (event: Event) => {
      event.preventDefault()
      set((old) => ({ ...old, prompt: event as InstallPrompt }))
    }
    const done = () => set((old) => ({ ...old, installed: true, prompt: undefined }))
    detect()
    window.addEventListener('beforeinstallprompt', offer)
    window.addEventListener('appinstalled', done)
    standalone.addEventListener?.('change', detect)
    if ('serviceWorker' in navigator && window.isSecureContext) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .catch(() => console.warn('Youniverse worker unavailable'))
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', offer)
      window.removeEventListener('appinstalled', done)
      standalone.removeEventListener?.('change', detect)
    }
  }, [])
  return (
    <Install.Provider value={info}>
      {children}
      <div className="yh-launch" aria-hidden="true">
        <img src="/app-icons/heart-192.png" width="100" height="100" alt="" />
        <strong>Youniverse</strong>
      </div>
    </Install.Provider>
  )
}

async function api(action: string, sub?: PushSubscription | null) {
  const response = await fetch('/api/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, subscription: sub || undefined }),
    cache: 'no-store',
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Please reconnect and try again.')
  return result as { enabled: boolean; publicKey?: string }
}
function keyBytes(key: string) {
  const raw = atob(
    key
      .replace(/-/g, '+')
      .replace(/_/g, '/')
      .padEnd(Math.ceil(key.length / 4) * 4, '='),
  )
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}
function canPush() {
  return (
    window.isSecureContext &&
    'Notification' in window &&
    'PushManager' in window &&
    'serviceWorker' in navigator
  )
}
async function worker() {
  const registration = await navigator.serviceWorker.register('/sw.js', {
    scope: '/',
    updateViaCache: 'none',
  })
  if (registration.active) return registration
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      window.setTimeout(() => reject(new Error('Reopen the app to finish setup.')), 9000),
    ),
  ])
}

// Restore a previous opt-in only on the same device for the same role after sign-in.
export function useMobileRoom(role: string, preview: boolean, inbox: () => void) {
  useEffect(() => {
    if (preview || !('serviceWorker' in navigator)) return
    const receive = (e: MessageEvent) => {
      if (e.data?.type === 'yh-open-mail') inbox()
    }
    const url = new URL(location.href)
    if (url.searchParams.get('inbox') === '1') {
      url.searchParams.delete('inbox')
      history.replaceState(history.state, '', url)
      inbox()
    }
    navigator.serviceWorker.addEventListener('message', receive)
    if (role !== 'local' && canPush() && Notification.permission === 'granted') {
      void (async () => {
        if (localStorage.getItem('yh-push-role') !== role) return
        const sub = await (await worker()).pushManager.getSubscription()
        if (sub && localStorage.getItem('yh-push-role') === role) {
          const status = await api('setup', sub)
          if (!status.enabled && localStorage.getItem('yh-push-role') === role) await api('enable', sub)
        }
      })().catch(() => {})
    }
    return () => navigator.serviceWorker.removeEventListener('message', receive)
  }, [role, preview, inbox])
}

function Alerts({ role, allowed }: { role: string; allowed: boolean }) {
  const [reg, setReg] = useState<ServiceWorkerRegistration>()
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(true)
  const [enabled, setEnabled] = useState(false)
  const [notice, setNotice] = useState('')
  const [retry, again] = useState(0)
  const [unsupported, setUnsupported] = useState(false)
  useEffect(() => {
    let alive = true
    if (!canPush()) {
      setUnsupported(true)
      return
    }
    setBusy(true)
    setNotice('')
    void (async () => {
      const registration = await worker()
      const sub = await registration.pushManager.getSubscription()
      const result = await api('setup', sub)
      if (!alive) return
      setReg(registration)
      setEnabled(result.enabled)
      setKey(result.publicKey || '')
      if (Notification.permission === 'denied')
        setNotice('Allow notifications in your device settings, then reopen the app.')
    })()
      .catch(() => {
        if (alive) setNotice('Could not connect to alerts. Check your connection and sign in again.')
      })
      .finally(() => {
        if (alive) setBusy(false)
      })
    return () => {
      alive = false
    }
  }, [retry])
  async function change(action: 'enable' | 'disable' | 'test') {
    if (!reg || busy) return
    setBusy(true)
    setNotice('')
    try {
      if (action === 'enable') {
        const permission =
          Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
        if (permission !== 'granted') {
          setNotice('Allow notifications in your device settings to turn on alerts.')
          return
        }
        let sub = await reg.pushManager.getSubscription()
        const bytes = keyBytes(key)
        const existing = sub?.options.applicationServerKey
        if (
          sub &&
          existing &&
          (existing.byteLength !== bytes.length || new Uint8Array(existing).some((x, i) => bytes[i] !== x))
        ) {
          await sub.unsubscribe()
          sub = null
        }
        if (!sub)
          sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes })
        await api('enable', sub)
        setEnabled(true)
        try {
          localStorage.setItem('yh-push-role', role)
        } catch {}
        setNotice('Alerts are on for this device.')
      } else {
        const sub = await reg.pushManager.getSubscription()
        if (action === 'test') {
          if (!sub) {
            setEnabled(false)
            setNotice('Turn alerts on again.')
            return
          }
          await api('test', sub)
          setNotice('Test sent. Check your notifications.')
        } else {
          try {
            localStorage.removeItem('yh-push-role')
          } catch {}
          if (sub) {
            await api('disable', sub)
            await sub.unsubscribe().catch(() => false)
          }
          setEnabled(false)
          setNotice('Alerts are off for this device.')
        }
      }
    } catch (e) {
      setNotice(
        e instanceof Error && !(e instanceof DOMException) && e.message.length < 100
          ? e.message
          : 'Could not update notifications. Check permissions and try again.',
      )
    } finally {
      setBusy(false)
    }
  }
  if (unsupported) return <small>Web Push is unavailable in this browser.</small>
  return (
    <div className="yh-push">
      <div className="yh-push-row">
        <b>{enabled ? <Bell size={16} /> : <BellOff size={16} />} Push alerts</b>
        {reg ? (
          <button
            className={'tab' + (enabled ? ' selected' : '')}
            disabled={busy || (!allowed && !enabled)}
            onClick={() => change(enabled ? 'disable' : 'enable')}
          >
            {enabled ? 'Turn off' : 'Turn on'}
          </button>
        ) : busy ? (
          <small>Checking…</small>
        ) : (
          <button className="tab" onClick={() => again((n) => n + 1)}>
            Retry
          </button>
        )}
      </div>
      <small>
        {allowed
          ? 'Messages, hugs, thoughts, flowers, walkie-talkie calls and Thursday reminders. Alerts show the sender’s name, not your notes.'
          : 'Message alerts are paused in the dashboard.'}
      </small>
      {enabled && (
        <button className="under" disabled={busy} onClick={() => change('test')}>
          Send test notification
        </button>
      )}
      {notice && <small role="status">{notice}</small>}
    </div>
  )
}

export function MobileSettings({ role, allowed }: { role: string; allowed: boolean }) {
  const { installed, ios, prompt } = useContext(Install)
  const [help, toggle] = useState(false)
  const [used, consume] = useState<InstallPrompt>()
  async function install() {
    if (!prompt || prompt === used) {
      toggle((v) => !v)
      return
    }
    consume(prompt)
    try {
      await prompt.prompt()
      const result = await prompt.userChoice
      toggle(result.outcome === 'dismissed')
    } catch {
      toggle(true)
    }
  }
  return (
    <section className="yh-mobile">
      <div className="yh-app-row">
        <img src="/app-icons/heart-192.png" alt="" width="43" height="43" />
        <div>
          <b>Youniverse</b>
          <small>{installed ? 'On your device' : 'Our little room'}</small>
        </div>
        {installed ? (
          <Check size={22} aria-label="Installed" />
        ) : (
          <button className="tab" onClick={install}>
            <Download size={16} /> Install
          </button>
        )}
      </div>
      {!installed && help && (
        <div className="yh-how" role="status">
          {ios ? (
            <>
              Open in Safari, tap Share <ChevronRight size={13} /> Add to Home Screen. Turn on Open as Web App
              if shown, then tap Add.
            </>
          ) : (
            <>
              In Chrome, open the ⋮ menu and choose Install app, Install and create shortcut, or Add to Home
              screen. Choose Install if offered.
            </>
          )}
        </div>
      )}
      {ios && !installed ? (
        <small>For alerts, install first and open the app from your Home Screen (iOS 16.4+).</small>
      ) : role === 'local' ? (
        <small>Push alerts are available on the live site after sign-in.</small>
      ) : (
        <Alerts role={role} allowed={allowed} />
      )}
    </section>
  )
}
