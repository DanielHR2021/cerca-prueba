/* Service worker mínimo de la PWA de prueba.
   Red primero para los archivos propios (siempre la versión publicada más reciente);
   la copia en caché solo se usa sin conexión. El mapa, las teselas y las fuentes externas no se guardan. */
var CACHE = 'cerca-v32';
var SHELL = ['./', 'index.html', 'css/styles.css?v=32', 'css/profiles.css?v=32', 'css/experiencia.css?v=32', 'js/config.js?v=32', 'js/data.js?v=32', 'js/store.js?v=32', 'js/map.js?v=32', 'js/geo.js?v=32', 'js/routing.js?v=32', 'js/search.js?v=32', 'js/brand.js?v=32',
  'js/profiles.js?v=32', 'js/app.js?v=32', 'js/nubi-mascota.min.js?v=32', 'js/assistant.js?v=32', 'js/auth.js?v=32', 'js/registro.js?v=32', 'js/moderacion.js?v=32', 'js/privacidad.js?v=32', 'js/reportes.js?v=32', 'js/patrocinios.js?v=32', 'js/anuncios.js?v=32', 'js/anuncios-admin.js?v=32', 'js/tutorial.js?v=32', 'js/bienvenida.js?v=32', 'js/inicio.js?v=32', 'manifest.webmanifest', 'assets/brand/icon-192.png', 'assets/brand/icon-512.png', 'assets/brand/icon-maskable-192.png', 'assets/brand/icon-maskable-512.png', 'assets/brand/apple-touch-icon.png', 'assets/brand/favicon.svg'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) { return; }
  /* cache: 'no-cache' revalida con el servidor (304 si no cambió) para no servir versiones viejas */
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(function (res) {
    if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    /* Sin conexión. Una página (navegación) puede llegar con ?parámetros o como index.html: se busca sin ellos y,
       si no está, se abre la app. Algunos servidores (Cloudflare Pages) redirigen «.html»; una respuesta guardada tras
       una redirección no sirve para navegar, así que se entrega una copia limpia. */
    var pagina = req.mode === 'navigate';
    return caches.match(req, { ignoreSearch: pagina }).then(function (hit) { return hit || (pagina ? caches.match('./') : undefined); }).then(function (r) {
      if (!r || !r.redirected) { return r || Response.error(); }
      return new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers });
    });
  }));
});
