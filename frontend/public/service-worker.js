const cacheName = 'app-shell'
const slowNetworkMs = 4000
const sharedCacheName = 'shared-article'
const sharePath = '/articles/shared'

self.addEventListener('install', (event) => {
  event.waitUntil(saveApp().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('message', (event) => {
  if (event.data === 'save-app') event.waitUntil(saveApp().catch(() => undefined))
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method === 'POST' && url.origin === self.location.origin && url.pathname === sharePath) {
    event.respondWith(keepShared(request))
    return
  }
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate') event.respondWith(openPage(event))
  else if (url.pathname.startsWith('/assets/')) event.respondWith(openAsset(event))
})

async function keepShared(request) {
  const form = await request.formData()
  const shared = Object.fromEntries(['title', 'text', 'url'].map((name) => [name, String(form.get(name) ?? '')]))
  const cache = await caches.open(sharedCacheName)
  await cache.put('/', new Response(JSON.stringify(shared), { headers: { 'Content-Type': 'application/json' } }))
  return Response.redirect('/articles/new', 303)
}

async function openPage(event) {
  const saved = await caches.match('/', { cacheName })
  const loading = fetch(event.request)
  if (!saved) return loading
  const fresh = loading.then((response) => (response.ok ? response : saved))
  const slow = new Promise((resolve) => setTimeout(() => resolve(saved), slowNetworkMs))
  return Promise.race([fresh, slow]).catch(() => saved)
}

async function openAsset(event) {
  const saved = await caches.match(event.request, { cacheName })
  if (saved) return saved
  const response = await fetch(event.request)
  if (response.ok) {
    const copy = response.clone()
    event.waitUntil(caches.open(cacheName).then((cache) => cache.put(event.request, copy)))
  }
  return response
}

async function saveApp() {
  const response = await fetch('/', { cache: 'no-cache' })
  if (!response.ok) throw new Error(`app shell: ${response.status}`)
  const html = await response.text()
  const cache = await caches.open(cacheName)
  const assets = [...new Set(html.match(/\/assets\/[\w.-]+/g))]
  const saved = new Set((await cache.keys()).map((request) => new URL(request.url).pathname))
  await cache.addAll(assets.filter((path) => !saved.has(path)))
  const headers = new Headers(response.headers)
  headers.delete('Content-Encoding')
  headers.delete('Content-Length')
  await cache.put('/', new Response(html, { headers }))
  await removeOldAssets(cache, assets)
}

async function removeOldAssets(cache, assets) {
  const kept = new Set(['/', ...assets])
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url)
    if (!kept.has(pathname) && !pathname.endsWith('.woff2')) await cache.delete(request)
  }
}
