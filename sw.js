/* Funciona sem internet. Ao publicar uma versão nova, mude o número. */
const V = 'painel-v11-3', F = ['./', 'index.html', 'motor.js', 'biblioteca.js', 'ferragens.js', 'fabrico.js', 'catalogo.js', 'desenho.js', 'cena.js', 'pdf.js', 'app.js', 'lib/three.min.js', 'lib/jspdf.umd.min.js', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(F)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('painel-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(fetch(e.request).then(r => { if (r.ok && r.type === 'basic') { const c = r.clone(); caches.open(V).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); });
