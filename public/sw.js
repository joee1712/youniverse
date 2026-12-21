// Keep personal pages, API replies, photos and authentication entirely out of Cache Storage.
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.mode !== 'navigate' || req.method !== 'GET' || new URL(req.url).origin !== self.location.origin)
    return
  event.respondWith(
    fetch(req).catch(
      () =>
        new Response(
          '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Youniverse</title><body style="margin:0;display:grid;place-content:center;text-align:center;min-height:100dvh;color:#fff2df;background:#301932;font:17px system-ui"><main style="padding:22px"><div style="font-size:60px;color:#ff7196">♥</div><h1>Youniverse</h1><p>Reconnect to open our room.</p><a style="display:inline-block;padding:12px 26px;background:#ffc4bd;color:#301932;border-radius:12px;text-decoration:none" href="/">Try again</a></main></body></html>',
          {
            status: 503,
            headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
          },
        ),
    ),
  )
})
self.addEventListener('push', (event) => {
  let kind
  try {
    kind = event.data.json().kind
  } catch {}
  const body =
    kind === 'thursday' ? 'It’s Thursday! Open our box and shake out a note ♥' : kind === 'test'
      ? 'Notifications are ready ♥'
      : kind === 'hug'
        ? 'A hug is waiting for you ♥'
        : kind === 'bouquet'
          ? 'Flowers just arrived for you.'
          : 'You have a new message.'
  event.waitUntil(
    self.registration.showNotification('Youniverse', {
      body,
      icon: '/app-icons/heart-192.png',
      badge: '/app-icons/badge.png',
      tag: kind === 'thursday' ? 'yh-thursday' : kind === 'test' ? 'yh-test' : 'yh-mail',
      data: { box: kind === 'thursday', mail: kind !== 'test' && kind !== 'thursday' },
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const box = !!event.notification.data?.box
  const mail = !!event.notification.data?.mail
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const room = windows.find((win) => {
        const url = new URL(win.url)
        return url.origin === self.location.origin && url.pathname === '/' && !url.searchParams.has('preview')
      })
      if (room) {
        if (box) room.postMessage({ type: 'yh-open-box' })
        else if (mail) room.postMessage({ type: 'yh-open-mail' })
        return room.focus()
      }
      return self.clients.openWindow(box ? '/?box=1' : mail ? '/?inbox=1' : '/')
    })(),
  )
})
