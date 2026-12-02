/* Service worker mínimo de la PWA de prueba.
   Red primero para los archivos propios (siempre la versión publicada más reciente);
   la copia en caché solo se usa sin conexión. El mapa, las teselas y las fuentes externas no se guardan. */
var CACHE = 'cerca-v33';
var SHELL = ['./', 'index.html', 'css/styles.css?v=33', 'css/profiles.css?v=33', 'css/experiencia.css?v=33', 'js/config.js?v=33', 'js/data.js?v=33', 'js/store.js?v=33', 'js/map.js?v=33', 'js/geo.js?v=33', 'js/routing.js?v=33', 'js/search.js?v=33', 'js/brand.js?v=33',
  'js/profiles.js?v=33', 'js/app.js?v=33', 'js/nubi-mascota.min.js?v=33', 'js/assistant.js?v=33', 'js/auth.js?v=33', 'js/registro.js?v=33', 'js/moderacion.js?v=33', 'js/privacidad.js?v=33', 'js/reportes.js?v=33', 'js/patrocinios.js?v=33', 'js/anuncios.js?v=33', 'js/anuncios-admin.js?v=33', 'js/tutorial.js?v=33', 'js/bienvenida.js?v=33', 'js/inicio.js?v=33', 'manifest.webmanifest', 'assets/brand/icon-192.png', 'assets/brand/icon-512.png', 'assets/brand/icon-maskable-192.png', 'assets/brand/icon-maskable-512.png', 'assets/brand/apple-touch-icon.png', 'assets/brand/favicon.svg'];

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
