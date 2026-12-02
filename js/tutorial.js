/* Tutorial de Nubi (v30): breve, visual y opcional. Enseña solo funciones que existen. No pide ubicación ni
   bloquea el acceso. Se recuerda si se completó u omitió y por qué versión iba; cuando haya funciones nuevas,
   se suma un paso con «desde: N» y se sube VERSION: quien ya lo vio solo verá las novedades. */
(function () {
  'use strict';
  window.Cerca = window.Cerca || {};
  var KEY = 'nubi.tutorial', VERSION = 1, C = window.CERCA_CONFIG || {};
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  function leer() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
  function guardar(o) { try { localStorage.setItem(KEY, JSON.stringify(Object.assign({ v: VERSION }, o))); } catch (e) { /* sin almacenamiento */ } }

  var I = function (d) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
  var IC = {
    lupa: I('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'), pin: I('<path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>'),
    chat: I('<path d="M5 5h14v11H9l-4 3z"/>'), guardar: I('<path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/>'), ruta: I('<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8 17c6-1 1-9 8-10"/>'),
    tienda: I('<path d="M4 10v10h16V10M3 10l2-6h14l2 6zM9.5 20v-5h5v5"/>'), ajustes: I('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>')
  };
  var duo = function (estado) { return '<span class="duo-vivo tut-duo" data-duo>' + Cerca.brand.mascot(estado) + '</span>'; };
  /* Cada paso: título corto, una frase y una demostración dibujada con las piezas reales de la interfaz. */
  var PASOS = [
    { desde: 1, titulo: 'Esto es Nubi', texto: 'Reúne los negocios de ' + esc(C.municipios && C.municipios[C.municipio] ? C.municipios[C.municipio].nombre : 'tu municipio') + ': los de siempre y los que venden desde casa o por internet.',
      demo: function () { return '<div class="d-hola">' + duo('celebrando') + '<ul><li>Con local</li><li>A domicilio</li><li>En línea</li></ul></div>'; } },
    { desde: 1, titulo: 'Busca como hablas', texto: 'Escribe lo que necesitas o toca una categoría. «Abierto ahora» muestra quién atiende en este momento.',
      demo: function () { return '<div class="d-buscar"><div class="d-search">' + IC.lupa + '<span class="d-type">pan</span></div><div class="d-chips"><span class="on">Todos</span><span>Comida</span><span>Tiendas</span><span class="open">Abierto ahora</span></div></div>'; } },
    { desde: 1, titulo: 'Lista o mapa', texto: 'La lista tiene todos los negocios. El mapa muestra los que tienen local y te ubica solo si tocas «Mi ubicación».',
      demo: function () { return '<div class="d-vista"><div class="d-toggle"><span>Lista</span><span>Mapa</span></div><div class="d-stage"><div class="d-list"><i></i><i></i><i></i></div><div class="d-map"><b></b><b></b><em>' + IC.pin + '</em></div></div></div>'; } },
    { desde: 1, titulo: 'Contacta, llega y guarda', texto: 'En cada ficha: WhatsApp o llamada, cómo llegar a pie si tiene local, y el marcador para guardarlo.',
      demo: function () { return '<div class="d-ficha"><div class="d-card"><strong></strong><i></i></div><div class="d-acts"><span>' + IC.chat + 'WhatsApp</span><span>' + IC.ruta + 'Cómo llegar</span><span class="d-save">' + IC.guardar + 'Guardar</span></div></div>'; } },
    { desde: 1, titulo: 'Pregúntale a Nubi', texto: 'Toca a Dúo, abajo en el centro: te ayuda a buscar y a usar la app. Funciona en tu celular, sin inteligencia artificial.',
      demo: function () { return '<div class="d-ayuda"><p class="d-burbuja">¿Qué está abierto cerca?</p>' + duo('curiosa') + '</div>'; } },
    { desde: 1, titulo: 'Tu negocio y tus ajustes', texto: 'En «Negocio» lo registras gratis (la administración lo revisa). En «Ajustes» cambias el tema, tu cuenta y vuelves a ver esta guía.',
      demo: function () { return '<div class="d-menu"><span>' + IC.tienda + 'Negocio</span><span>' + IC.ajustes + 'Ajustes</span></div>'; } }
  ];

  var el = null, pasos = [], i = 0, desdeBienvenida = false, previo = null;
  function plantilla() {
    return '<div class="tut-card"><div class="tut-top"><p class="tut-prog" id="tut-prog"></p><button type="button" class="tut-skip" data-tut="omitir">Omitir</button></div>' +
      '<div class="tut-stage" id="tut-stage" aria-live="polite"></div>' +
      '<p class="welcome-msg" id="tut-msg" role="alert" hidden></p>' +
      '<div class="tut-dots" aria-hidden="true">' + pasos.map(function () { return '<i></i>'; }).join('') + '</div>' +
      '<div class="tut-nav" id="tut-nav"></div></div>';
  }
  function pintar(dir) {
    var p = pasos[i], ultimo = i === pasos.length - 1;
    var st = $('#tut-stage', el);
    st.innerHTML = '<div class="tut-step' + (dir < 0 ? ' atras' : '') + '"><div class="tut-demo" aria-hidden="true">' + p.demo() + '</div>' +
      '<h2 id="tut-t" tabindex="-1">' + esc(p.titulo) + '</h2><p>' + p.texto + '</p></div>';
    $('#tut-prog', el).textContent = 'Paso ' + (i + 1) + ' de ' + pasos.length;
    Array.prototype.forEach.call(el.querySelectorAll('.tut-dots i'), function (d, k) { d.className = k === i ? 'on' : k < i ? 'hecho' : ''; });
    var sesion = Cerca.auth && Cerca.auth.state().status === 'signed_in';
    var atras = i > 0 ? '<button type="button" class="btn btn--ghost" data-tut="atras">Anterior</button>' : '<span></span>';
    $('#tut-nav', el).innerHTML = ultimo && desdeBienvenida && !sesion
      ? '<div class="tut-final"><button type="button" class="btn" data-tut="google">Entrar o crear cuenta con Google</button><button type="button" class="btn btn--accent" data-tut="fin">Explorar como invitado</button>' + (i > 0 ? '<button type="button" class="tut-skip" data-tut="atras">Anterior</button>' : '') + '</div>'
      : atras + (ultimo ? '<button type="button" class="btn btn--accent" data-tut="fin">Finalizar</button>' : '<button type="button" class="btn" data-tut="siguiente">Siguiente</button>');
    if (!ultimo || !desdeBienvenida) { guardar({ estado: 'en_curso', paso: i, desde: desdeBienvenida }); } else { guardar({ estado: 'en_curso', paso: i, desde: true }); }
    var t = $('#tut-t', el); if (t) { t.focus({ preventScroll: true }); }
  }
  function inactivar(on) {
    Array.prototype.forEach.call(document.body.children, function (n) {
      if (n === el || n.tagName === 'SCRIPT') { return; }
      if (on) { if (!n.inert) { n.inert = true; n.dataset.inertTut = '1'; } } else if (n.dataset.inertTut) { n.inert = false; delete n.dataset.inertTut; }
    });
  }
  function abrir(o) {
    o = o || {};
    if (el) { return; }
    var g = leer();
    // Quien ya vio una versión anterior solo ve los pasos nuevos (si se abre como novedades).
    pasos = o.novedadesDesde ? PASOS.filter(function (p) { return p.desde > o.novedadesDesde; }) : PASOS.slice();
    if (!pasos.length) { return; }
    desdeBienvenida = !!(o.desdeBienvenida || (g && g.estado === 'en_curso' && g.desde));
    i = g && g.estado === 'en_curso' && !o.reiniciar ? Math.min(g.paso || 0, pasos.length - 1) : 0;
    previo = document.activeElement;
    el = document.createElement('div'); el.className = 'tut'; el.id = 'tutorial';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'tut-t');
    el.innerHTML = plantilla(); document.body.appendChild(el);
    inactivar(true); document.documentElement.classList.add('con-capa');
    pintar(1);
    if (o.mensaje) { var m = $('#tut-msg', el); m.textContent = o.mensaje; m.hidden = false; }
  }
  function cerrar(estado) {
    if (!el) { return; }
    guardar({ estado: estado });
    if (desdeBienvenida && Cerca.bienvenida) { Cerca.bienvenida.marcar(Cerca.auth && Cerca.auth.state().status === 'signed_in' ? 'sesion' : 'invitado'); }
    var viejo = el; el = null;
    inactivar(false); document.documentElement.classList.remove('con-capa');
    viejo.classList.add('is-out'); viejo.inert = true; viejo.removeAttribute('role'); viejo.removeAttribute('aria-modal');
    setTimeout(function () { if (viejo.parentNode) { viejo.parentNode.removeChild(viejo); } }, 260);
    if (previo && previo.focus && document.contains(previo) && previo !== document.body) { previo.focus({ preventScroll: true }); }
  }
  function ir(d) { var n = Math.max(0, Math.min(pasos.length - 1, i + d)); if (n !== i) { i = n; pintar(d); } }

  document.addEventListener('click', function (e) {
    var abre = e.target.closest('[data-tutorial-abrir]'); if (abre) { abrir({ reiniciar: true }); return; }
    var b = e.target.closest('[data-tut]'); if (!b || !el || !el.contains(b)) { return; }
    var a = b.dataset.tut;
    if (a === 'siguiente') { ir(1); }
    if (a === 'atras') { ir(-1); }
    if (a === 'omitir') { cerrar('omitido'); }
    if (a === 'fin') { cerrar('completo'); }
    if (a === 'google') {
      b.disabled = true; b.textContent = 'Abriendo Google…';
      if (!/^#\//.test(location.hash)) { history.replaceState(null, '', location.pathname + location.search + '#/'); }
      Cerca.auth.signInWithGoogle().then(function (ok) { if (!ok && el) { var m = $('#tut-msg', el); m.textContent = Cerca.auth.state().message || 'No se pudo abrir Google.'; m.hidden = false; b.disabled = false; b.textContent = 'Entrar o crear cuenta con Google'; } });
    }
  });
  document.addEventListener('keydown', function (e) {
    if (!el) { return; }
    if (e.key === 'Escape') { cerrar('omitido'); }
    if (e.key === 'ArrowRight') { ir(1); }
    if (e.key === 'ArrowLeft') { ir(-1); }
  });
  /* Deslizar con el dedo entre pasos. */
  var x0 = null;
  document.addEventListener('touchstart', function (e) { x0 = el && el.contains(e.target) ? e.touches[0].clientX : null; }, { passive: true });
  document.addEventListener('touchend', function (e) { if (x0 === null || !el) { return; } var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) { ir(dx < 0 ? 1 : -1); } }, { passive: true });

  if (Cerca.auth) {
    Cerca.auth.onChange(function (s) {
      if (s.status === 'signed_in') { var g = leer(); if (el) { pintar(1); } else if (g && g.estado === 'en_curso') { guardar({ estado: 'completo' }); } }
    });
  }
  /* La primera vez (sin registro de haberlo visto u omitido) se ofrece solo, en la portada y sin otra capa delante.
     Siempre se puede omitir desde el primer paso. */
  function ofrecer() {
    var h = location.hash;
    if (el || leer() || !(h === '' || h === '#' || h === '#/') || document.documentElement.classList.contains('con-capa')) { return; }
    abrir({});
  }
  Cerca.tutorial = {
    ofrecer: ofrecer, abrir: abrir, cerrar: cerrar, visible: function () { return !!el; }, estado: leer, VERSION: VERSION, pasos: PASOS.length, KEY: KEY,
    pendiente: function () { var g = leer(); return !!(g && g.estado === 'en_curso'); }
  };
  // Novedades: quien completó una versión anterior ve solo los pasos nuevos (hoy no hay).
  var previo1 = leer();
  if (previo1 && previo1.estado !== 'en_curso' && previo1.v < VERSION) { abrir({ novedadesDesde: previo1.v, reiniciar: true }); }
})();
