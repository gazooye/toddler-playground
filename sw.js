// Toddler Playground offline copy.
// Network first: whenever the site can be reached, the live version is used and saved.
// When it can't (no internet, local server stopped), the last saved copy is used instead,
// and the page is told so: a marker is added to the saved page, which shows a badge.
const CACHE = 'toddler-playground';
const PAGE = new URL('./', self.registration.scope).href;   // every visit to the app is saved under one key
const FILES = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-48.png'];
const TIMEOUT_MS = 4000;   // a network that doesn't answer in time counts as offline

self.addEventListener('install', (e) => {
    self.skipWaiting();
    e.waitUntil(caches.open(CACHE).then(async (c) => {
        await Promise.all(FILES.map(f => fetch(f, { cache: 'no-cache' }).then(r => r.ok && c.put(new URL(f, self.registration.scope).href, r)).catch(() => {})));
        const page = await fetch(PAGE, { cache: 'no-cache' }).catch(() => null);
        if (page && page.ok) await savePage(c, page);
    }));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function savePage(cache, res) {
    const body = await res.blob();
    await cache.put(PAGE, new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'x-saved-at': String(Date.now()) } }));
}

function fetchWithTimeout(url) {
    return Promise.race([
        fetch(url, { cache: 'no-cache', credentials: 'same-origin' }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)),
    ]);
}

self.addEventListener('fetch', (e) => {
    const req = e.request;
    if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
    if (req.mode === 'navigate') { e.respondWith(page(req)); return; }
    e.respondWith((async () => {
        const c = await caches.open(CACHE);
        try {
            const res = await fetchWithTimeout(req.url);
            if (res.ok) c.put(req.url, res.clone());
            return res;
        } catch (err) {
            return (await c.match(req.url, { ignoreSearch: true })) || Response.error();
        }
    })());
});

async function page(req) {
    const c = await caches.open(CACHE);
    try {
        const res = await fetchWithTimeout(req.url);
        if (res.ok) await savePage(c, res.clone());
        return res;
    } catch (err) {
        const saved = await c.match(PAGE);
        if (!saved) throw err;
        // tell the page it's the saved copy, and from when
        const html = (await saved.text()).replace('<head>',
            `<head><script>window.__offlineCopy = { savedAt: ${Number(saved.headers.get('x-saved-at')) || 0} };</script>`);
        return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
}
