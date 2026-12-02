/* Bienvenida de Nubi (v31): al entrar a Nubi sin sesión. Tres caminos: entrar con Google (la autenticación existente),
   «Soy nuevo» (tutorial) y «Continuar como invitado». Sale una vez por visita (al abrir la app o la pestaña; no al
   recargar ni al cambiar de pantalla), en la portada y solo si no hay sesión guardada; los enlaces directos (una ficha,
   «Negocio», privacidad) entran sin interrupción. Es una capa sobre la página: no cambia el contenido que ven los
   buscadores. */
(function () {
  'use strict';
  window.Cerca = window.Cerca || {};
  var KEY = 'nubi.bienvenida', VERSION = 1, C = window.CERCA_CONFIG || {};
  var $ = function (s, el) { return (el || document).querySelector(s); };
  function leer() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  var VISITA = 'nubi.bienvenida.visita';
  function vistaEnEstaVisita() { try { return sessionStorage.getItem(VISITA) === '1'; } catch (e) { return false; } }
  function marcar(modo) {
    try { sessionStorage.setItem(VISITA, '1'); } catch (e) { /* sin almacenamiento: puede volver a salir */ }
    try { localStorage.setItem(KEY, JSON.stringify({ v: VERSION, modo: modo, en: new Date().toISOString() })); } catch (e) { /* nada */ }
  }
  function sesionGuardada() {
    try { var u = C.supabase && C.supabase.url; return !!(u && localStorage.getItem('sb-' + u.replace(/^https:\/\//, '').split('.')[0] + '-auth-token')); } catch (e) { return false; }
  }
  function enPortada() { var h = location.hash; return h === '' || h === '#' || h === '#/'; }
  var el = null, previo = null, aviso = '';

  var G = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';

  function plantilla() {
    var logo = $('.topbar .nubi-wordmark');
    return '<div class="welcome-card">' +
      '<div class="welcome-art" aria-hidden="true"><span class="w-dot w-dot--1"></span><span class="w-dot w-dot--2"></span><span class="w-dot w-dot--3"></span>' +
      '<span class="welcome-duo duo-vivo" data-duo>' + Cerca.brand.mascot('feliz') + '</span></div>' +
      '<div class="welcome-body"><div class="welcome-logo">' + (logo ? logo.outerHTML : '<strong>nubi</strong>') + '</div>' +
      '<h2 id="welcome-t" tabindex="-1">Los negocios de tu municipio, en un solo lugar</h2>' +
      '<p class="welcome-sub">Con local, a domicilio o en línea. Explorar es gratis y no necesita cuenta.</p>' +
      '<p class="welcome-msg" id="welcome-msg" role="alert" hidden></p>' +
      '<div class="welcome-acts">' +
      '<button type="button" class="btn welcome-btn welcome-google" data-welcome="google">' + G + '<span>Iniciar sesión con Google</span></button>' +
      '<button type="button" class="btn btn--accent welcome-btn" data-welcome="nuevo">Soy nuevo</button>' +
      '<button type="button" class="btn btn--ghost welcome-btn" data-welcome="invitado">Continuar como invitado</button></div>' +
      '<p class="welcome-note">Con Google entras o creas tu cuenta, según corresponda; no hay contraseñas nuevas. Recibimos tu correo, nombre y foto para identificarte. <a href="#/privacidad" data-welcome="privacidad">Privacidad y términos</a></p></div></div>';
  }
  function pintarAviso() { var m = el && $('#welcome-msg', el); if (m) { m.textContent = aviso; m.hidden = !aviso; } }
  function ocupado(on) {
    if (!el) { return; }
    var g = $('[data-welcome="google"]', el); g.disabled = on; g.setAttribute('aria-busy', on ? 'true' : 'false');
    $('span', g).textContent = on ? 'Abriendo Google…' : 'Iniciar sesión con Google';
  }
  function abrir(opciones) {
    if (el) { return; }
    previo = document.activeElement;
    el = document.createElement('div'); el.className = 'welcome'; el.id = 'welcome';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'welcome-t');
    el.innerHTML = plantilla(); document.body.appendChild(el);
    inactivar(true); document.documentElement.classList.add('con-capa');
    aviso = (opciones && opciones.mensaje) || aviso; pintarAviso();
    var t = $('#welcome-t', el); if (t) { t.focus({ preventScroll: true }); }
  }
  /* El resto de la página queda inactivo (teclado y lectores) mientras hay una capa delante. */
  function inactivar(on) {
    Array.prototype.forEach.call(document.body.children, function (n) {
      if (n === el || n.tagName === 'SCRIPT' || n.id === 'tutorial') { return; }
      if (on) { if (!n.inert) { n.inert = true; n.dataset.inertNubi = '1'; } } else if (n.dataset.inertNubi) { n.inert = false; delete n.dataset.inertNubi; }
    });
  }
  function cerrar() {
    if (!el) { return; }
    var viejo = el; el = null; aviso = '';
    inactivar(false); document.documentElement.classList.remove('con-capa');
    viejo.classList.add('is-out'); viejo.removeAttribute('role'); viejo.removeAttribute('aria-modal'); viejo.inert = true;
    var quitar = function () { if (viejo.parentNode) { viejo.parentNode.removeChild(viejo); } };
    viejo.addEventListener('animationend', function (e) { if (e.target === viejo) { quitar(); } });
    setTimeout(quitar, 400);
    if (previo && previo.focus && document.contains(previo) && previo !== document.body) { previo.focus({ preventScroll: true }); }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-welcome]'); if (!b || !el || !el.contains(b)) { return; }
    var a = b.dataset.welcome;
    if (a === 'google') {
      aviso = ''; pintarAviso(); ocupado(true);
      if (!/^#\//.test(location.hash)) { history.replaceState(null, '', location.pathname + location.search + '#/'); } // para volver a la portada
      Cerca.auth.signInWithGoogle().then(function (ok) { if (!ok) { ocupado(false); aviso = Cerca.auth.state().message || 'No se pudo abrir Google. Inténtalo de nuevo.'; pintarAviso(); } });
    }
    if (a === 'invitado') { marcar('invitado'); cerrar(); if (Cerca.tutorial) { setTimeout(Cerca.tutorial.ofrecer, 500); } }
    if (a === 'nuevo') {
      marcar('invitado'); cerrar();
      if (Cerca.tutorial) { Cerca.tutorial.abrir({ desdeBienvenida: true }); } else { marcar('invitado'); }
    }
    if (a === 'privacidad') { e.preventDefault(); cerrar(); location.hash = '#/privacidad'; }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && el) { marcar('invitado'); cerrar(); } });
  /* Tras «Cerrar sesión» (botón) se ofrece la bienvenida para elegir cómo seguir, sin cambiar de pantalla. */
  var salirPedido = false;
  document.addEventListener('click', function (e) { if (e.target.closest('[data-auth="out"]')) { salirPedido = true; } }, true);

  function alCambiarSesion(s) {
    if (s.status === 'signed_in') { var estaba = !!el; marcar('sesion'); salirPedido = false; cerrar(); if (Cerca.tutorial && enPortada()) { setTimeout(Cerca.tutorial.ofrecer, estaba ? 500 : 1500); } return; }
    if (salirPedido && s.status === 'signed_out') { salirPedido = false; abrir({ mensaje: 'Cerraste la sesión.' }); return; }
    if (el && s.status !== 'redirecting') { ocupado(false); if (s.message) { aviso = s.message; pintarAviso(); } }
  }
  function init() {
    if (Cerca.auth) { Cerca.auth.onChange(alCambiarSesion); }
    var visto = vistaEnEstaVisita(), s = Cerca.auth ? Cerca.auth.state() : { status: 'unavailable' };
    var volviendo = /[?&]code=/.test(location.search) || /[?&#]error=/.test(location.search + location.hash);
    var errorGoogle = s.status === 'error' ? s.message : '';
    if (!visto && !sesionGuardada() && (enPortada() || errorGoogle) && !(volviendo && !errorGoogle)) {
      // Si se estaba en el tutorial cuando se abrió Google (y se canceló), se retoma allí.
      if (Cerca.tutorial && Cerca.tutorial.pendiente()) { Cerca.tutorial.abrir({ desdeBienvenida: true, mensaje: errorGoogle }); return; }
      abrir({ mensaje: errorGoogle });
    } else {
      if (sesionGuardada() && !visto) { marcar('sesion'); }
      if (!Cerca.tutorial || !enPortada() || volviendo) { return; }
      // Tutorial a medias: se retoma. Nunca visto: se ofrece solo (se puede omitir).
      if (Cerca.tutorial.pendiente()) { Cerca.tutorial.abrir({}); } else { setTimeout(Cerca.tutorial.ofrecer, 1500); }
    }
  }
  Cerca.bienvenida = { abrir: abrir, cerrar: cerrar, visible: function () { return !!el; }, vista: leer, marcar: marcar, KEY: KEY };
  init();
})();
