// Service worker desativado temporariamente
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', () => clients.claim());
self.addEventListener('fetch', (e) => e.respondWith(fetch(e.request)));