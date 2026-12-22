/* ═══════════════════════════════════════════════════════════
   SW.JS — Service worker: lets the site open offline.
   • Same-origin files: network-first (always fresh when online,
     3.5s timeout), falling back to the cached copy offline.
   • Fonts / images: cache-first (they never change).
   • Cross-origin requests (GitHub Gist sync API) are NEVER touched.
   CACHE_VERSION is rewritten by build-bundle.js on every build, so
   old caches are cleaned up automatically after each update.
   ═══════════════════════════════════════════════════════════ */
const CACHE_VERSION = "79cc26e1";
const CACHE = "upsc-hub-" + CACHE_VERSION;

const SHELL = [
  "./",
  "index.html",
  "phone.html",
  "manifest.webmanifest",
  "css/main.css",
  "css/fonts.css",
  "css/variables.css",
  "css/layout.css",
  "css/components.css",
  "css/views.css",
  "css/responsive.css",
  "css/effects.css",
  "css/features.css",
  "css/adaptive.css",
  "js/bundle.js",
  "images/favicon.svg",
  "images/icon-192.png",
  "images/dashboard-hero.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.allSettled(
          SHELL.map((url) => cache.add(new Request(url, { cache: "reload" }))),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("upsc-hub-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function networkFirst(request, timeoutMs) {
  return new Promise((resolve) => {
    let settled = false;
    const fromCache = () =>
      caches
        .match(request, { ignoreSearch: true })
        .then(
          (hit) =>
            hit ||
            (request.mode === "navigate"
              ? caches.match("index.html")
              : undefined),
        );
    const timer = setTimeout(() => {
      fromCache().then((hit) => {
        if (hit && !settled) {
          settled = true;
          resolve(hit);
        }
      });
    }, timeoutMs);
    fetch(request)
      .then((res) => {
        clearTimeout(timer);
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
        }
        if (!settled) {
          settled = true;
          resolve(res);
        }
      })
      .catch(() => {
        clearTimeout(timer);
        fromCache().then((hit) => {
          if (!settled) {
            settled = true;
            resolve(hit || Response.error());
          }
        });
      });
  });
}

function cacheFirst(request) {
  return caches.match(request, { ignoreSearch: true }).then(
    (hit) =>
      hit ||
      fetch(request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
        }
        return res;
      }),
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never touch GitHub API etc.
  if (/\.(woff2?|png|jpe?g|svg|webp|ico)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(req));
  } else {
    event.respondWith(networkFirst(req, 3500));
  }
});
