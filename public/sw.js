/*
 * Al-Habl service worker (registered by src/components/pwa/PwaBootstrap.tsx, production builds only).
 *
 * Its job is small on purpose: make the app installable, and show a calm page when the network is gone.
 *
 *  - Pages are always fetched from the network and NEVER cached. A circle is live (today's ayah, reflections, comments),
 *    and a cached signed-in page could show one person's data to the next person on a shared phone.
 *  - API calls, and anything from another site, are left alone: this worker never touches them.
 *  - Files under /_next/static/ (their names change with their contents) and the app icons are kept, so repeat visits
 *    start faster and the offline page can show its icon.
 *
 * To drop everything this worker has stored, change VERSION (do that too if the icons in /icons/ are replaced).
 */
const VERSION = "v3"
const SHELL_CACHE = `al-habl-shell-${VERSION}`
const STATIC_CACHE = `al-habl-static-${VERSION}`
const OFFLINE_URL = "/offline.html"
const SHELL = [OFFLINE_URL, "/icons/icon-192.png"]

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // forget the caches of older versions
      const names = await caches.keys()
      await Promise.all(names.filter((name) => name.startsWith("al-habl-") && name !== SHELL_CACHE && name !== STATIC_CACHE).map((name) => caches.delete(name)))
      // let the network start a page request while this worker is still waking up
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable()
      await self.clients.claim()
    })(),
  )
})

self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // a page: from the network, and only if that fails the offline page
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return (await event.preloadResponse) || (await fetch(request))
        } catch {
          return (await caches.match(OFFLINE_URL)) || Response.error()
        }
      })(),
    )
    return
  }

  // build files and icons: what we kept, else the network (and keep that for next time)
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      (async () => {
        const kept = await caches.match(request)
        if (kept) return kept
        const response = await fetch(request)
        if (response.ok) {
          const copy = response.clone()
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy))
        }
        return response
      })(),
    )
  }
})
