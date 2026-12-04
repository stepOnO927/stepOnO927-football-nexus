// Generated as dist/sw.js by build.js.
'use strict';

const BUILD = '__NEXUS_OFFLINE_BUILD__';
const home = new URL('./', self.registration.scope);
const entry = new URL('index.html', home);
const prefix = 'football-nexus-shell:' + home.pathname + ':';
const cacheName = prefix + BUILD;

async function gamePage(request) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(request, { cache: 'no-store', signal: controller.signal });
    if (!response.ok || !response.headers.get('Content-Type')?.includes('text/html')) return null;
    const bytes = await response.arrayBuffer();
    const html = new TextDecoder().decode(bytes);
    const version = html.match(/NX\.BUILD = '([a-f0-9]{10})'/)?.[1];
    if (!version) return null;
    const headers = new Headers(response.headers);
    headers.delete('Content-Encoding'); // Fetch already decoded the body.
    headers.delete('Content-Length');
    return { response: new Response(bytes, { status: response.status, headers }), version };
  } finally {
    clearTimeout(timeout);
  }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const page = await gamePage(entry.href);
    if (!page || page.version !== BUILD) throw new Error('Game shell does not match this build');
    const cache = await caches.open(cacheName);
    await cache.put(entry.href, page.response);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Keep one previous successful shell while open tabs may be updating.
    const older = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName);
    await Promise.all(older.slice(0, -1).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function navigate(request) {
  try {
    const online = await gamePage(request);
    if (online) {
      if (online.version === BUILD) {
        try { await (await caches.open(cacheName)).put(entry.href, online.response.clone()); } catch (_) { /* Online game is still playable. */ }
      }
      return online.response;
    }
  } catch (_) { /* Fall through on network error or timeout. */ }

  return (await caches.match(entry.href, { cacheName })) ||
    new Response('请联网打开 Football Nexus，完成离线准备后再断网。', {
      status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.headers.has('Range')) return;
  const url = new URL(event.request.url);
  if (url.origin !== entry.origin || (url.pathname !== home.pathname && url.pathname !== entry.pathname)) return;
  event.respondWith(navigate(event.request));
});
