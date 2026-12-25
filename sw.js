// Dressly service worker: the whole site is one page, so one cached copy is the whole app.
const CACHE = 'dressly-v111';
const SHELL = './index.html';
const CORE = ['./manifest.webmanifest', './offline.html', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE)
            .then((cache) => cache.addAll(CORE).catch(() => undefined))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    if (request.mode === 'navigate') {
        // Fresh page when there is a connection, the last good copy when there is not.
        // Every page is this one file, so an address the host does not know is answered
        // with the site instead of the host's error page.
        event.respondWith((async () => {
            try {
                const response = await fetch(request);
                if (response && response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE).then((cache) => cache.put(SHELL, copy)).catch(() => undefined);
                    return response;
                }
                const shell = await caches.match(SHELL);
                return shell || response;
            } catch (error) {
                const shell = await caches.match(SHELL);
                return shell || caches.match('./offline.html');
            }
        })());
        return;
    }

    event.respondWith(
        caches.match(request).then((hit) => hit || fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
            return response;
        }))
    );
});
