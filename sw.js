/*
 * IPON offline service worker (web / home-screen app only; never registered in the
 * Capacitor native shells). Hand-written, no build step.
 *
 * - Precaches the app shell on install.
 * - Same-origin GET requests: cache first, network fallback; successful responses
 *   (including the hashed assets/* files) are cached at runtime.
 * - Navigations: network first so a new deploy shows up, cached index.html offline.
 * - Old caches are deleted on activate; skipWaiting + clients.claim let a new
 *   version take over on the next open.
 *
 * All URLs are resolved against the worker's own location, so it works when the
 * site is hosted under a sub-path (for example /ipon-app/).
 *
 * The BUILD line below is replaced at build time (vite.config.ts, "ipon-sw-precache")
 * with a version hash and the full list of built files, so every deploy changes this
 * file, gets a fresh cache and precaches every chunk, font and image.
 */
const BUILD = {"version":"ed37025098fc","files":["assets/bdo-BdCC_dzc.webp","assets/cheer-C9w9lt_S.webp","assets/cry-DttJnF8Q.webp","assets/determined-D-QqPtUx.webp","assets/gotyme-DPp4_0zk.webp","assets/index-BH7oI_uy.js","assets/index-BSfxzYOt.js","assets/index-BUvUuhQZ.js","assets/index-C88zvL4J.js","assets/index-CzKcO2ZO.css","assets/index-DMtWQY_W.js","assets/index-LRVrQJEe.js","assets/inter-cyrillic-ext-opsz-normal-CfYZpDVp.woff2","assets/inter-cyrillic-opsz-normal-BFQXbQ-f.woff2","assets/inter-greek-ext-opsz-normal-BmPQvyvo.woff2","assets/inter-greek-opsz-normal-BM0NlUE_.woff2","assets/inter-latin-ext-opsz-normal-DpK-iCPk.woff2","assets/inter-latin-opsz-normal-BwkfbSeq.woff2","assets/inter-vietnamese-opsz-normal-Ci9T9ieq.woff2","assets/landbank-Cvak0vpg.webp","assets/plus-jakarta-sans-latin-ext-wght-normal-DmpS2jIq.woff2","assets/plus-jakarta-sans-latin-wght-normal-eXO_dkmS.woff2","assets/plus-jakarta-sans-vietnamese-wght-normal-qRpaaN48.woff2","assets/proud-C-pIP7TX.webp","assets/sad-D46swZkv.webp","assets/seabank-BuewOxrC.webp","assets/sleepy-7QPG7byZ.webp","assets/surprised-Dr47vwnZ.webp","assets/think-Dt1qmBXk.webp","assets/wave-Bwv9ze23.webp","assets/web-B-pCdaQV.js","assets/web-B4lah_AU.js","assets/web-BeNbJut-.js","assets/web-CaDriphj.js","assets/web-DulTpxkI.js"]};
const CACHE = `ipon-${BUILD.version}`;
const BASE = new URL('./', self.location.href);
const INDEX_URL = new URL('index.html', BASE).href;

const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'apple-touch-icon.png',
  'favicon-16.png',
  'favicon-32.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  ...BUILD.files,
].map((p) => new URL(p, BASE).href);

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // One failed file must not block the install; it is fetched and cached on first use.
      await Promise.all(SHELL.map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => undefined)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('ipon-') && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

function cacheable(res) {
  return res && res.ok && res.type === 'basic';
}

async function handleNavigation(request) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (cacheable(res)) cache.put(INDEX_URL, res.clone());
    return res;
  } catch {
    return (await cache.match(INDEX_URL)) || (await cache.match(BASE.href)) || Response.error();
  }
}

async function handleAsset(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (cacheable(res)) cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.href.startsWith(BASE.href)) return;
  // Never cache the large Android download.
  if (url.pathname.endsWith('.apk')) return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }
  event.respondWith(handleAsset(request));
});
