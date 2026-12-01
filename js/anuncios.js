/* Espacio de anuncios de la portada (v30). Administrado por Nubi (Ajustes → Administración de anuncios).
   - Solo anuncios activos y vigentes (vista campanas_activas, migración 0009). Sin anuncios no ocupa nada.
   - Siempre rotulado «Publicidad». Sin redes externas, sin cookies ni seguimiento: todos ven lo mismo.
   - Un video a la vez, sin sonido; solo se descarga si se va a ver (o al tocar reproducir) y se pausa al salir de la
     vista. No se reproduce solo con ahorro de datos, red lenta o «reducir movimiento».
   - Con CERCA_CONFIG.anuncios.activo = false no se consulta nada. */
(function () {
  'use strict';
  window.Cerca = window.Cerca || {};
  var C = window.CERCA_CONFIG || {}, cfg = C.anuncios || {}, lista = [], base = null;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var RUTA = /^[a-f0-9]{24}\.(png|jpg|webp|mp4|webm)$/;
  var INTERNO = /^#\/negocio\/[a-z0-9-]{1,80}$/;
  /* Enlace seguro: ficha de un negocio de Nubi o https sin usuario/contraseña. Nada de javascript:, data: u otros. */
  function enlaceSeguro(v) {
    var s = String(v || '').trim(); if (!s) { return ''; }
    if (INTERNO.test(s)) { return s; }
    if (!/^https:\/\/[^\s<>"'`\\]{3,300}$/i.test(s)) { return null; }
    try { var u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.indexOf('.') > 0 ? u.href : null; } catch (e) { return null; }
  }
  function urlDe(ruta) { return base ? base + ruta : C.supabase.url + '/storage/v1/object/public/anuncios/' + ruta; }
  function vigente(a, ahora) {
    var ini = Date.parse(a.inicia), fin = a.termina ? Date.parse(a.termina) : Infinity;
    return !!a && (a.medio_tipo === 'imagen' || a.medio_tipo === 'video') && (a.url || RUTA.test(a.medio_ruta || '')) && isFinite(ini) && ini <= ahora && fin > ahora;
  }
  function lento() { var c = navigator.connection; return !!(c && (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || ''))); }
  function reducido() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function puedeAuto() { return !lento() && !reducido() && !document.hidden; }

  var I_PLAY = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';
  var I_PAUSE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
  var I_MUDO = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9v6h4l5 4V5L9 9zM17 9l5 6M22 9l-5 6"/></svg>';
  var I_SON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9v6h4l5 4V5L9 9zM17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12"/></svg>';

  /* Una diapositiva. También la usa la vista previa de la administración. */
  function diapositiva(a, i, primera) {
    var alt = esc(a.titulo || 'Anuncio'), href = enlaceSeguro(a.enlace), src = esc(a.url || urlDe(a.medio_ruta)), portada = a.portada_url || (a.portada_ruta && RUTA.test(a.portada_ruta) ? urlDe(a.portada_ruta) : '');
    var medio = a.medio_tipo === 'video'
      ? '<video data-src="' + src + '"' + (portada ? ' poster="' + esc(portada) + '"' : '') + ' muted playsinline preload="none" aria-label="' + alt + '"></video>' +
        '<div class="ad-ctrl"><button type="button" data-ad="play" aria-label="Reproducir el video">' + I_PLAY + '</button><button type="button" data-ad="sonido" aria-label="Activar el sonido" aria-pressed="false" hidden>' + I_MUDO + '</button></div>'
      : '<img src="' + src + '" alt="' + alt + '"' + (primera ? '' : ' loading="lazy"') + ' decoding="async">';
    var enlace = href ? '<a class="ad-link" href="' + esc(href) + '"' + (href.charAt(0) === '#' ? '' : ' target="_blank" rel="noopener sponsored"') + ' aria-label="' + alt + (href.charAt(0) === '#' ? '' : ' (se abre en otra pestaña)') + '" tabindex="-1"></a>' : '';
    return '<li class="ad-slide" data-i="' + i + '" data-tipo="' + a.medio_tipo + '">' + medio + enlace + '</li>';
  }
  function pie(a, n) {
    var href = enlaceSeguro(a.enlace);
    return '<span class="ad-label">Publicidad</span>' +
      (n > 1 ? '<span class="ad-dots" role="group" aria-label="Anuncios">' + lista.map(function (x, k) { return '<button type="button" data-ad="ir" data-k="' + k + '" aria-label="Anuncio ' + (k + 1) + ' de ' + n + '"></button>'; }).join('') + '</span>' : '') +
      (href ? '<a class="ad-cta" href="' + esc(href) + '"' + (href.charAt(0) === '#' ? '' : ' target="_blank" rel="noopener sponsored"') + '>' + esc(a.cta || 'Ver más') + '</a>' : '');
  }

  var caja = null, actual = 0, visible = false, reloj = null, pausadoPorPersona = false, obs = null;
  function pista() { return caja && $('.ad-track', caja); }
  function slide(i) { return caja && caja.querySelector('.ad-slide[data-i="' + i + '"]'); }
  function botonPlay(s, sonando) {
    var b = s && $('[data-ad="play"]', s); if (!b) { return; }
    b.innerHTML = sonando ? I_PAUSE : I_PLAY; b.setAttribute('aria-label', sonando ? 'Pausar el video' : 'Reproducir el video');
    var m = $('[data-ad="sonido"]', s); if (m) { m.hidden = !sonando && !(s.querySelector('video').currentTime > 0); }
  }
  function reproducir(s) {
    var v = s && $('video', s); if (!v) { return; }
    if (!v.src) { v.src = v.dataset.src; }
    var p = v.play(); if (p && p.catch) { p.catch(function () { botonPlay(s, false); }); }
  }
  function pausarTodos(menos) { if (!caja) { return; } Array.prototype.forEach.call(caja.querySelectorAll('video'), function (v) { if (v.closest('.ad-slide') !== menos && !v.paused) { v.pause(); } }); }
  function sincronizar() {
    var s = slide(actual); pausarTodos(visible ? s : null);
    if (visible && s && s.dataset.tipo === 'video' && puedeAuto() && !pausadoPorPersona) { var v = $('video', s); if (!v.ended) { reproducir(s); } }
    programar();
  }
  function programar() {
    clearTimeout(reloj);
    if (lista.length < 2 || !visible || reducido() || document.hidden) { return; }
    var s = slide(actual); if (!s || s.dataset.tipo === 'video') { return; } // los videos avanzan al terminar
    reloj = setTimeout(function () { if (caja && !caja.matches(':hover') && !caja.contains(document.activeElement)) { ir((actual + 1) % lista.length, true); } else { programar(); } }, cfg.intervaloMs || 7000);
  }
  function marcar() {
    if (!caja) { return; }
    Array.prototype.forEach.call(caja.querySelectorAll('.ad-dots button'), function (b, k) { b.setAttribute('aria-current', k === actual ? 'true' : 'false'); });
    Array.prototype.forEach.call(caja.querySelectorAll('.ad-slide'), function (s, k) { s.inert = k !== actual; });
    var f = $('.ad-pie', caja), a = lista[actual]; if (f && a) { var cta = $('.ad-cta', f), href = enlaceSeguro(a.enlace);
      if (href && cta) { cta.href = href; cta.textContent = a.cta || 'Ver más'; if (href.charAt(0) === '#') { cta.removeAttribute('target'); } else { cta.target = '_blank'; cta.rel = 'noopener sponsored'; } }
      if (cta) { cta.hidden = !href; } else if (href) { f.insertAdjacentHTML('beforeend', '<a class="ad-cta" href="' + esc(href) + '"' + (href.charAt(0) === '#' ? '' : ' target="_blank" rel="noopener sponsored"') + '>' + esc(a.cta || 'Ver más') + '</a>'); } }
  }
  function ir(k, auto) {
    var t = pista(); if (!t) { return; }
    actual = Math.max(0, Math.min(lista.length - 1, k)); if (!auto) { pausadoPorPersona = false; }
    t.scrollTo({ left: actual * t.clientWidth, behavior: reducido() ? 'auto' : 'smooth' }); marcar(); sincronizar();
  }
  function quitar() {
    clearTimeout(reloj); if (obs) { obs.disconnect(); obs = null; }
    if (caja) { caja.hidden = true; caja.innerHTML = ''; }
    var h = $('.hero'); if (h) { h.classList.remove('hero--anuncio'); }
    caja = null;
  }
  function pintar() {
    var host = $('#anuncios'); if (!host) { return; }
    var ahora = Date.now(); lista = lista.filter(function (a) { return vigente(a, ahora); });
    if (!lista.length) { quitar(); return; }
    caja = host; actual = 0; pausadoPorPersona = false;
    host.setAttribute('role', 'region'); host.setAttribute('aria-label', 'Publicidad');
    if (lista.length > 1) { host.setAttribute('aria-roledescription', 'carrusel'); } else { host.removeAttribute('aria-roledescription'); }
    host.innerHTML = '<ul class="ad-track">' + lista.map(function (a, i) { return diapositiva(a, i, i === 0); }).join('') + '</ul><div class="ad-pie">' + pie(lista[0], lista.length) + '</div>';
    host.hidden = false; $('.hero').classList.add('hero--anuncio'); marcar();
    var t = pista(), st = null;
    t.addEventListener('scroll', function () { clearTimeout(st); st = setTimeout(function () { var k = Math.round(t.scrollLeft / Math.max(1, t.clientWidth)); if (k !== actual && k >= 0 && k < lista.length) { actual = k; pausadoPorPersona = false; marcar(); sincronizar(); } }, 90); }, { passive: true });
    Array.prototype.forEach.call(host.querySelectorAll('img'), function (im) { im.addEventListener('error', function () { descartar(im); }); });
    Array.prototype.forEach.call(host.querySelectorAll('video'), function (v) {
      var s = v.closest('.ad-slide');
      v.addEventListener('play', function () { botonPlay(s, true); });
      v.addEventListener('pause', function () { botonPlay(s, false); });
      v.addEventListener('ended', function () { botonPlay(s, false); if (lista.length > 1 && !reducido()) { ir((actual + 1) % lista.length, true); } });
      v.addEventListener('error', function () { if (v.getAttribute('src')) { descartar(v); } });
    });
    if (window.IntersectionObserver) {
      obs = new IntersectionObserver(function (es) { visible = es[0].isIntersecting && es[0].intersectionRatio >= 0.6; sincronizar(); }, { threshold: [0, 0.6, 1] });
      obs.observe(t);
    }
  }
  function descartar(medio) { var k = +medio.closest('.ad-slide').dataset.i; lista.splice(k, 1); pintar(); }
  function cargar() {
    if (!cfg.activo || !C.supabase || !window.fetch) { return Promise.resolve([]); }
    var url = C.supabase.url + '/rest/v1/campanas_activas?select=id,titulo,medio_tipo,medio_ruta,portada_ruta,enlace,cta,prioridad,inicia,termina&formato=eq.anuncio&municipio_id=eq.' + encodeURIComponent(C.municipio) + '&order=prioridad.desc,inicia.desc&limit=8';
    return fetch(url, { headers: { apikey: C.supabase.publishableKey } }).then(function (r) { return r.ok ? r.json() : []; })
      .then(function (l) { lista = Array.isArray(l) ? l : []; pintar(); return lista; })
      .catch(function () { lista = []; return []; }); // sin conexión o sin la migración: simplemente no hay anuncios
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ad]'); if (!b || !caja || !caja.contains(b)) { return; }
    var a = b.dataset.ad, s = b.closest('.ad-slide');
    if (a === 'ir') { ir(+b.dataset.k); return; }
    var v = $('video', s);
    if (a === 'play') { if (v.paused) { pausadoPorPersona = false; pausarTodos(s); reproducir(s); } else { pausadoPorPersona = true; v.pause(); } }
    if (a === 'sonido') { v.muted = !v.muted; b.innerHTML = v.muted ? I_MUDO : I_SON; b.setAttribute('aria-pressed', String(!v.muted)); b.setAttribute('aria-label', v.muted ? 'Activar el sonido' : 'Silenciar'); }
  });
  document.addEventListener('visibilitychange', sincronizar);
  window.addEventListener('hashchange', function () { setTimeout(function () { var h = location.hash; if (h && h !== '#/') { visible = false; pausarTodos(null); clearTimeout(reloj); } }, 0); });

  Cerca.anuncios = {
    cargar: cargar, enlaceSeguro: enlaceSeguro, diapositiva: diapositiva, RUTA: RUTA, urlDe: urlDe, ir: ir,
    estado: function () { return { n: lista.length, actual: actual, visible: visible }; },
    _set: function (l, activo, urlBase) { base = urlBase || null; cfg.activo = activo; lista = activo ? l.slice() : []; pintar(); } // pruebas y vista previa
  };
  cargar();
})();
