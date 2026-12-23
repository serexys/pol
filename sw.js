/* Pol: funziona anche senza rete. Si serve prima la copia salvata e intanto si controlla se c'è una versione nuova:
   se index.html è cambiato, la pagina aperta riceve un messaggio e mostra "Aggiornamento disponibile". */
var CACHE = 'pol-v25';
var FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE && k.indexOf('pol-') === 0; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function notify() {
  return self.clients.matchAll({ type: 'window' }).then(function (cs) {
    cs.forEach(function (c) { c.postMessage({ type: 'updated' }); });
  });
}
function isPage(url) { var p = new URL(url).pathname; return /\/$|index\.html$/.test(p); }

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  var bg = [];   /* lavori in background: waitUntil li tiene vivi finché non finiscono */
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req, { cache: 'no-cache' }).then(function (r) {
        if (r && r.ok) {
          var copy = r.clone();
          if (hit && isPage(req.url)) {
            bg.push(Promise.all([hit.clone().text(), r.clone().text()]).then(function (t) {
              return c.put(req, copy).then(function () {
                if (t[0] !== t[1]) return notify();
              });
            }).catch(function () {}));
          } else { bg.push(c.put(req, copy).catch(function () {})); }
        }
        return r;
      }).catch(function () { return hit; });
      e.waitUntil(net.then(function () { return Promise.all(bg); }, function () {}));
      return hit || net;
    });
  }));
});
