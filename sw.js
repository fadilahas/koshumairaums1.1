'use strict';

// Change this value when the precached app shell changes.
const CACHE_NAME = 'kosku-shell-v1';
const BASE_URL = self.registration.scope;
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.svg',
  './icon-512.svg'
].map((path) => new URL(path, BASE_URL).href);
const STATIC_URLS = new Set(APP_SHELL);
const INDEX_URL = new URL('./index.html', BASE_URL).href;
const ROOT_URL = new URL('./', BASE_URL).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith('kosku-shell-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Only serve this app's own, query-free URLs. Never cache API, POST, or third-party traffic.
  if (url.origin !== self.location.origin || url.search || !url.href.startsWith(BASE_URL)) return;

  if (request.mode === 'navigate') {
    // Prefer a fresh app shell; use the pre-cached shell if the network is unavailable.
    event.respondWith(
      fetch(request).catch(() => caches.match(ROOT_URL).then((response) => response || caches.match(INDEX_URL)))
    );
    return;
  }

  // Cache-first is limited to the explicit, same-origin app shell allowlist.
  if (!STATIC_URLS.has(url.href)) return;
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok && response.type === 'basic') {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    }))
  );
});
