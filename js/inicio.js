/* Inicio de Nubi (v30):
   1. Acceso a la cuenta visible y opcional: botón en la cabecera y una tarjeta discreta (se puede cerrar).
      Todo usa la misma autenticación (js/auth.js); aquí no hay otro flujo.
   2. Mensaje del inicio que aparece un momento y se recoge con suavidad (queda para lectores de pantalla).
   3. Reacciones de Dúo, la mascota 2D oficial, sin cambiar su dibujo ni la función de abrir el asistente. */
(function () {
  'use strict';
  window.Cerca = window.Cerca || {};
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var reducido = function () { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
  var enPortada = function () { var h = location.hash; return h === '' || h === '#' || h === '#/'; };

  /* ---------- 1. Cuenta ---------- */
  var CERRADA = 'nubi.invitacion', DIAS = 14;
  var G = '<svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
  function invitacionCerrada() { try { var t = +localStorage.getItem(CERRADA); return !!t && Date.now() - t < DIAS * 86400000; } catch (e) { return false; } }
  function entrar(boton) {
    if (!/^#\//.test(location.hash)) { history.replaceState(null, '', location.pathname + location.search + '#/'); }
    if (boton) { boton.setAttribute('aria-busy', 'true'); }
    return Cerca.auth.signInWithGoogle().then(function (ok) { if (boton) { boton.removeAttribute('aria-busy'); } if (!ok) { aviso(Cerca.auth.state().message || 'No se pudo abrir Google. Inténtalo de nuevo.'); } });
  }
  var avisoT = null;
  function aviso(texto) {
    var t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = texto; t.hidden = false; clearTimeout(avisoT); avisoT = setTimeout(function () { t.hidden = true; }, 4500);
  }
  var ultimoEstado = null, ultimoMensaje = '';
  function pintarCuenta(s) {
    var b = $('#acct-btn'), card = $('#login-card');
    if (!b) { return; }
    var disponible = s.status !== 'unavailable', dentro = s.status === 'signed_in', ocupado = s.status === 'redirecting' || s.status === 'returning';
    b.hidden = !disponible;
    if (dentro) {
      var u = s.user || {}, nombre = u.name || u.email || 'Tu cuenta', inicial = (nombre.trim()[0] || 'N').toUpperCase();
      b.className = 'acct acct--in'; b.innerHTML = '<span class="acct-ini" aria-hidden="true">' + esc(inicial) + '</span><span class="sr-only">Tu cuenta: ' + esc(nombre) + '</span>';
      b.title = 'Tu cuenta';
    } else {
      b.className = 'acct'; b.innerHTML = G + '<span>' + (ocupado ? 'Entrando…' : 'Entrar') + '</span>';
      b.title = 'Entrar con Google (opcional: para explorar no necesitas cuenta)';
      b.setAttribute('aria-label', ocupado ? 'Entrando con Google' : 'Entrar con Google. Opcional');
    }
    if (dentro) { b.removeAttribute('aria-label'); }
    if (ocupado) { b.setAttribute('aria-busy', 'true'); } else { b.removeAttribute('aria-busy'); }
    if (card) { card.hidden = !disponible || dentro || invitacionCerrada(); var cb = $('[data-invita="entrar"]', card); if (cb) { cb.disabled = ocupado; } }
    // Mensajes del acceso (cancelado, error o sesión terminada) visibles también en la portada.
    var nuevo = s.message && s.message !== ultimoMensaje;
    if (nuevo && enPortada() && !(Cerca.bienvenida && Cerca.bienvenida.visible()) && !(Cerca.tutorial && Cerca.tutorial.visible()) && (s.status === 'error' || s.status === 'signed_out') && !/^Cerraste/.test(s.message)) { aviso(s.message); }
    if (dentro && ultimoEstado && ultimoEstado !== 'signed_in' && ultimoEstado !== 'idle' && ultimoEstado !== 'loading') { aviso('Sesión iniciada.'); }
    ultimoEstado = s.status; ultimoMensaje = s.message;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('#acct-btn'); if (a) { if (Cerca.auth.state().status === 'signed_in') { location.hash = '#/ajustes'; } else { entrar(a); } return; }
    var i = e.target.closest('[data-invita]'); if (!i) { return; }
    if (i.dataset.invita === 'entrar') { entrar(i); }
    if (i.dataset.invita === 'cerrar') {
      try { localStorage.setItem(CERRADA, String(Date.now())); } catch (x) { /* nada */ }
      var card = $('#login-card'); recoger(card, function () { card.hidden = true; card.removeAttribute('style'); }); var q = $('#q'); if (q) { q.focus({ preventScroll: true }); }
    }
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-bienvenida-abrir]') && Cerca.bienvenida) { location.hash = '#/'; Cerca.bienvenida.abrir(); }
  });

  /* ---------- 2. Recoger con suavidad (mensaje del inicio y tarjetas) ---------- */
  function recoger(n, fin) {
    if (!n) { return; }
    if (reducido() || !n.animate) { fin(); return; }
    var cs = getComputedStyle(n), h = n.getBoundingClientRect().height;
    var a = n.animate([{ height: h + 'px', opacity: 1, marginTop: cs.marginTop, marginBottom: cs.marginBottom, transform: 'translateY(0)', overflow: 'hidden' },
      { height: h + 'px', opacity: 0, marginTop: cs.marginTop, marginBottom: cs.marginBottom, transform: 'translateY(-6px)', overflow: 'hidden', offset: 0.45 },
      { height: 0, opacity: 0, marginTop: 0, marginBottom: 0, transform: 'translateY(-6px)', overflow: 'hidden' }], { duration: 520, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' });
    a.onfinish = function () { fin(); a.cancel(); };
  }
  var MSG = 'nubi.mensaje';
  function mensajeInicio() {
    var h = $('.hero h1'); if (!h) { return; }
    var visto = false; try { visto = sessionStorage.getItem(MSG) === '1'; } catch (e) { /* nada */ }
    var ocultar = function () { h.classList.add('sr-only'); };
    if (visto) { ocultar(); return; }
    var reloj = null;
    var intentar = function () {
      // Solo cuenta cuando se ve: en la portada, sin bienvenida ni tutorial delante.
      if (!enPortada() || document.documentElement.classList.contains('con-capa') || document.hidden) { reloj = setTimeout(intentar, 600); return; }
      reloj = setTimeout(function () {
        if (!enPortada() || document.documentElement.classList.contains('con-capa')) { intentar(); return; }
        try { sessionStorage.setItem(MSG, '1'); } catch (e) { /* nada */ }
        if (reducido()) { ocultar(); return; }
        recoger(h, ocultar);
      }, 2500);
    };
    intentar();
    void reloj;
  }

  /* ---------- 3. Dúo reacciona ---------- */
  var REACCIONES = ['saludo', 'salto', 'inclina', 'alegre', 'parpadeo'], ultima = '';
  function reaccionar(nodo, cual) {
    if (!nodo || reducido()) { return; }
    var r = cual; if (!r) { do { r = REACCIONES[Math.floor(Math.random() * REACCIONES.length)]; } while (r === ultima); }
    ultima = r;
    REACCIONES.forEach(function (x) { nodo.classList.remove('duo-' + x); });
    void nodo.getBoundingClientRect();
    nodo.classList.add('duo-' + r); nodo.dataset.reaccion = r;
    clearTimeout(nodo._duo); nodo._duo = setTimeout(function () { nodo.classList.remove('duo-' + r); }, 900);
  }
  document.addEventListener('pointerdown', function (e) {
    var dock = e.target.closest('.dock'); if (dock) { reaccionar($('.dock-fig', dock), 'saludo'); return; }
    var m = e.target.closest('#hero-mascot, [data-duo], #empty-mascot'); if (m) { reaccionar(m); }
  });
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('.dock')) { reaccionar($('.dock-fig'), 'saludo'); } });
  /* Parpadeo ocasional solo de las mascotas visibles de la bienvenida, el tutorial y la portada. */
  function parpadeoOcasional() {
    if (!document.hidden && !reducido()) {
      var v = Array.prototype.filter.call(document.querySelectorAll('.welcome [data-duo], .tut [data-duo], #hero-mascot'), function (n) { return n.offsetParent !== null; });
      if (v.length) { reaccionar(v[v.length - 1], 'parpadeo'); }
    }
    setTimeout(parpadeoOcasional, 5000 + Math.random() * 4000);
  }

  function init() {
    if (Cerca.auth) { Cerca.auth.onChange(pintarCuenta); pintarCuenta(Cerca.auth.state()); }
    mensajeInicio();
    setTimeout(parpadeoOcasional, 3000);
  }
  Cerca.inicio = { reaccionar: reaccionar, recoger: recoger, aviso: aviso, entrar: entrar, INVITACION: CERRADA };
  init();
})();
