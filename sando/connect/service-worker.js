/* ==========================================================
   FTN Platform — Community Connect
   service-worker.js
   Version: 1.0.0 Production Preview
   Vanilla JavaScript only.

   Purpose:
   - Production Preview PWA service worker.
   - App shell caching.
   - Offline launch support.
   - Static asset caching.
   - Cache cleanup and version migration.
   - Update handling.
   - Safe fallbacks for offline use.

   Notes:
   - This service worker does not store private report data.
   - Report queues remain controlled by the app in localStorage.
========================================================== */

"use strict";

const SW_VERSION = "1.0.1-public-reporting";
const CACHE_PREFIX = "ftn-community-connect";
// Bump the -vN suffix on every release that changes app.js/styles.css/etc.
// staleWhileRevalidate below always answers from cache first and only
// refreshes it in the background -- correct behavior for repeat visits,
// but it means the very first load after a code change still serves the
// previous version once. Bumping this forces cleanupOldCaches (on the
// next install/activate, which only fires when this file's own bytes
// change) to evict the old cache outright, so the first load after a
// release is guaranteed fresh instead of one load behind.
const CACHE_VERSION = "sando-local-v19";
const APP_CACHE = `${CACHE_PREFIX}-app-${CACHE_VERSION}`;
const STATIC_CACHE = `${CACHE_PREFIX}-static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `${CACHE_PREFIX}-runtime-${CACHE_VERSION}`;
const IMAGE_CACHE = `${CACHE_PREFIX}-images-${CACHE_VERSION}`;

const APP_SHELL = [
  "./",

  "./styles.css",
  "./styles.css?v=sando-city-v1",
  "./assets/brand/san-fernando-june-emblem.webp",
  "./assets/brand/sando-emblem.css",
  "./config.js",
  "./local-review.js",
  "./local-reports.js",
  "./app-index-bridge.js",
  "./assets/brand/mayor-entry.css",
  "./assets/brand/mayor-parris-regalia.jpg",
  "./assets/brand/san-fernando-crest-clear.png",
  "./assets/icons/sando-crest-16.png",
  "./assets/icons/sando-crest-32.png",
  "./agreement.js",
  "./sando-pulse.js",
  "./sando-pulse.js?v=pulse-1",
  "./sando-pulse.css",
  "./sando-pulse.css?v=pulse-1",
  "./sando-neural.js",
  "./sando-neural.js?v=nl-6",
  "./sando-neural.css",
  "./sando-neural.css?v=nl-6",
  "../assets/ed-hero-promenade-600.webp",
  "./data/sando-content.json",
  "./data/municipal-stats.json",
  "./app.js",
  "./kernel.js",
  "./platform.js",
  "./integration.js",
  "./ui.js",
  "./home.js",
  "./launch.js",
  "./preview.js",
  "./demo-engine.js",
  "./scenarios.js",
  "./reports.js",
  "./reports.js?v=sando-receipt-1",
  "./news-tips.js",
  "./dev-mode.js",
  "./dashboard.js",
  "./dashboard-v2.js",
  "./explore-map.js",
  "./executive-brief.js",
  "./leaderboards.js",
  "./newswire.js",
  "./founders.js",
  "./certificate.js",
  "./rewards.js",
  "./civic-media.js",
  "./share.js",
  "./widgets.js",
  "./charts.js",
  "./animations.js",
  "./themes.js",
  "./notifications.js",
  "./manifest.json",
  "./assets/icons/icon-192.webp",
  "./assets/icons/icon-256.webp",
  "./assets/icons/icon-512.webp",
  "./assets/vendor/leaflet/leaflet.js",
  "./assets/vendor/leaflet/leaflet.css",
  "./assets/vendor/leaflet/images/marker-icon.png",
  "./assets/vendor/leaflet/images/marker-icon-2x.png",
  "./assets/vendor/leaflet/images/marker-shadow.png",
  "./assets/vendor/qrcode/qrcode.js"
];

const STATIC_EXTENSIONS = [
  ".css",
  ".js",
  ".json",
  ".svg",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".ico",
  ".woff",
  ".woff2"
];

const IMAGE_EXTENSIONS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".svg",
  ".gif",
  ".ico"
];

self.addEventListener("install", (event) => {
  event.waitUntil(installWorker());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(activateWorker());
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  if (url.origin !== self.location.origin) {
    event.respondWith(networkFirst(event.request, RUNTIME_CACHE));
    return;
  }

  if (event.request.mode === "navigate") {
    event.respondWith(handleNavigation(event.request));
    return;
  }

  if (isImageRequest(event.request)) {
    event.respondWith(staleWhileRevalidate(event.request, IMAGE_CACHE));
    return;
  }

  if (isStaticRequest(event.request)) {
    // Was cacheFirst, which never revalidates against the network once an
    // entry exists -- confirmed via device profiling to serve months-old
    // CSS/JS indefinitely across app updates unless CACHE_VERSION above is
    // manually bumped. staleWhileRevalidate still answers instantly from
    // cache but refreshes it in the background, so the next load actually
    // picks up new code automatically.
    event.respondWith(staleWhileRevalidate(event.request, STATIC_CACHE));
    return;
  }

  event.respondWith(networkFirst(event.request, RUNTIME_CACHE));
});

self.addEventListener("message", (event) => {
  const data = event.data || {};

  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }

  if (data.type === "FTN_CLEAR_CACHE") {
    event.waitUntil(clearAllCaches());
  }

  if (data.type === "FTN_VERSION") {
    event.source?.postMessage({
      type: "FTN_SW_VERSION",
      version: SW_VERSION
    });
  }
});

self.addEventListener("sync", (event) => {
  if (event.tag === "ftn-report-sync") {
    event.waitUntil(notifyClients({
      type: "FTN_BACKGROUND_SYNC",
      tag: event.tag
    }));
  }
});

/* ==========================================================
   INSTALL / ACTIVATE
========================================================== */

async function installWorker() {
  const cache = await caches.open(APP_CACHE);

  await cache.addAll(APP_SHELL.map((path) => new Request(path, {
    cache: "reload"
  })));

  await notifyClients({
    type: "FTN_SW_INSTALLED",
    version: SW_VERSION
  });
}

async function activateWorker() {
  await cleanupOldCaches();

  await notifyClients({
    type: "FTN_SW_ACTIVATED",
    version: SW_VERSION
  });
}

async function cleanupOldCaches() {
  const allowed = new Set([
    APP_CACHE,
    STATIC_CACHE,
    RUNTIME_CACHE,
    IMAGE_CACHE
  ]);

  const keys = await caches.keys();

  await Promise.all(
    keys
      .filter((key) => key.startsWith(CACHE_PREFIX) && !allowed.has(key))
      .map((key) => caches.delete(key))
  );
}

async function clearAllCaches() {
  const keys = await caches.keys();

  await Promise.all(
    keys
      .filter((key) => key.startsWith(CACHE_PREFIX))
      .map((key) => caches.delete(key))
  );

  await notifyClients({
    type: "FTN_CACHE_CLEARED",
    version: SW_VERSION
  });
}

/* ==========================================================
   STRATEGIES
========================================================== */

async function handleNavigation(request) {
  try {
    const networkResponse = await fetchWithTimeout(request, 4500);

    const cache = await caches.open(APP_CACHE);
    if (networkResponse.ok && !networkResponse.redirected) await cache.put("./", networkResponse.clone());

    return networkResponse;
  } catch {
    const cached = await caches.match("./");
    return cached || offlineResponse();
  }
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (isCacheable(response)) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return fallbackFor(request);
  }
}

async function networkFirst(request, cacheName) {
  try {
    const response = await fetchWithTimeout(request, 5000);

    if (isCacheable(response)) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }

    return response;
  } catch {
    const cached = await caches.match(request);
    return cached || fallbackFor(request);
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request) || await caches.match(request, { cacheName: APP_CACHE });

  const networkPromise = fetch(request)
    .then((response) => {
      if (isCacheable(response)) cache.put(request, response.clone());
      return response;
    })
    .catch(() => null);

  return cached || networkPromise || fallbackFor(request);
}

function fetchWithTimeout(request, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Network timeout")), timeoutMs);

    fetch(request)
      .then((response) => {
        clearTimeout(timer);
        resolve(response);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

/* ==========================================================
   HELPERS
========================================================== */

function isStaticRequest(request) {
  const url = new URL(request.url);
  return STATIC_EXTENSIONS.some((ext) => url.pathname.toLowerCase().endsWith(ext));
}

function isImageRequest(request) {
  const url = new URL(request.url);
  return IMAGE_EXTENSIONS.some((ext) => url.pathname.toLowerCase().endsWith(ext));
}

function isCacheable(response) {
  return response &&
    response.status === 200 &&
    (response.type === "basic" || response.type === "cors");
}

function fallbackFor(request) {
  const url = new URL(request.url);

  if (request.destination === "image" || isImageRequest(request)) {
    return imageFallback();
  }

  if (url.pathname.endsWith(".json")) {
    return jsonFallback();
  }

  if (url.pathname.endsWith(".css")) {
    return new Response("", {
      headers: { "Content-Type": "text/css" }
    });
  }

  if (url.pathname.endsWith(".js")) {
    return new Response("", {
      headers: { "Content-Type": "application/javascript" }
    });
  }

  return offlineResponse();
}

function offlineResponse() {
  return new Response(
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>FTN Community Connect Offline</title>
  <style>
    body{
      margin:0;
      min-height:100vh;
      display:grid;
      place-items:center;
      background:#0b0b0b;
      color:#fff;
      font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
      padding:1rem;
    }
    main{
      max-width:520px;
      border:1px solid rgba(255,255,255,.12);
      border-radius:24px;
      padding:1.25rem;
      background:linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.035));
      box-shadow:0 18px 44px rgba(0,0,0,.36);
    }
    p{color:#b6c0cf}
    strong{color:#d71920;text-transform:uppercase;letter-spacing:.1em;font-size:.78rem}
  </style>
</head>
<body>
  <main>
    <strong>Offline</strong>
    <h1>Community Connect is offline.</h1>
    <p>The app shell is cached, but this page could not be loaded from the network. Reopen Community Connect when connection returns.</p>
  </main>
</body>
</html>`,
    {
      status: 200,
      headers: { "Content-Type": "text/html" }
    }
  );
}

function jsonFallback() {
  return new Response(JSON.stringify({
    offline: true,
    message: "Offline response"
  }), {
    headers: { "Content-Type": "application/json" }
  });
}

function imageFallback() {
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
  <rect width="800" height="450" fill="#0b0b0b"/>
  <rect x="30" y="30" width="740" height="390" rx="28" fill="#161616" stroke="rgba(255,255,255,.18)"/>
  <text x="400" y="210" text-anchor="middle" fill="#ffffff" font-family="Arial" font-size="34" font-weight="700">FTN Community Connect</text>
  <text x="400" y="255" text-anchor="middle" fill="#b6c0cf" font-family="Arial" font-size="20">Image unavailable offline</text>
  <circle cx="400" cy="320" r="8" fill="#d71920"/>
</svg>`;

  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml" }
  });
}

async function notifyClients(message) {
  const clients = await self.clients.matchAll({
    includeUncontrolled: true,
    type: "window"
  });

  clients.forEach((client) => {
    client.postMessage(message);
  });
}
