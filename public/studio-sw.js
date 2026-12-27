// Lets Movy open and work with no internet. It looks after the
// pages under /movy and /studio only, and holds the app's own files: never a visitor's
// pictures or recordings, which are already in the browser.
const NAME = 'studio-1'
const own = (u) => u.origin === location.origin && (u.pathname.startsWith('/_next/static/') || u.pathname.startsWith('/studio') || u.pathname === '/movy' || u.pathname.startsWith('/movy/') || u.pathname.startsWith('/fonts/studio/'))

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('studio-') && k !== NAME) await caches.delete(k)
  await self.clients.claim()
})()))

async function keep(request, response) {
  if (response.status !== 200 || response.type === 'opaque') return
  const cache = await caches.open(NAME)
  await cache.put(request, response)
  // Old builds leave their chunks behind: the oldest go first.
  const built = (await cache.keys()).filter((r) => new URL(r.url).pathname.startsWith('/_next/'))
  for (const r of built.slice(0, Math.max(0, built.length - 260))) await cache.delete(r)
}
// Players ask for sound and film in pieces.
async function piece(request, whole) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '')
  if (!m) return whole
  const blob = await whole.blob(), from = Number(m[1]), to = m[2] ? Math.min(Number(m[2]), blob.size - 1) : blob.size - 1
  if (from >= blob.size) return new Response(null, { status: 416 })
  return new Response(blob.slice(from, to + 1), { status: 206, headers: { 'content-type': whole.headers.get('content-type') ?? '', 'content-length': String(to - from + 1), 'content-range': `bytes ${from}-${to}/${blob.size}`, 'accept-ranges': 'bytes' } })
}
async function answer(e) {
  const { request } = e, url = new URL(request.url), page = request.mode === 'navigate'
  const hit = await caches.match(page ? url.pathname : request, { ignoreVary: true })
  // A built file never changes under the same name.
  if (hit && url.pathname.startsWith('/_next/static/')) return hit
  const fresh = fetch(request).then((r) => {
    if (r.status === 200) e.waitUntil(keep(request, r.clone()))
    return r
  })
  if (!hit) return fresh
  // The page itself comes from the network when there is one, so that updates arrive.
  if (page) return Promise.race([fresh, new Promise((ok) => setTimeout(ok, 4000, null))]).then((r) => r ?? hit, () => hit)
  fresh.catch(() => {})
  return piece(request, hit)
}
self.addEventListener('fetch', (e) => {
  // Next.js also asks for a page's data under the page's own address: not a page to keep.
  if (e.request.method !== 'GET' || !own(new URL(e.request.url)) || e.request.headers.get('rsc') || e.request.url.includes('_rsc=')) return
  e.respondWith(answer(e))
})
// Files worth having before they are first needed.
self.addEventListener('message', (e) => {
  if (!Array.isArray(e.data?.keep)) return
  e.waitUntil((async () => {
    for (const path of e.data.keep.slice(0, 600)) {
      const url = new URL(path, location.origin)
      if (!own(url) || (await caches.match(url))) continue
      await fetch(url).then((r) => keep(url, r), () => {})
    }
    if (e.data.tell) e.source?.postMessage('kept')
  })())
})
