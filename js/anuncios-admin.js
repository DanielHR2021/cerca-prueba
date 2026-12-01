/* Administración de anuncios (v30). Ruta #/admin-anuncios, enlazada en Ajustes solo para la administración.
   La seguridad NO está en ocultar el botón: la base de datos (migración 0009) solo permite crear, cambiar o
   eliminar anuncios y archivos a las cuentas de la tabla «administradores» (RLS y políticas de Storage). Esta
   pantalla consulta es_admin() solo para mostrar lo que corresponde. */
(function () {
  'use strict';
  window.Cerca = window.Cerca || {};
  var C = window.CERCA_CONFIG || {};
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var LIMITES = { imagen: 600 * 1024, video: 4 * 1024 * 1024, portada: 200 * 1024, segundos: 30 };
  var RECOMENDADO = { ancho: 1200, alto: 480 };
  var st = { admin: null, lista: [], cargando: false, error: '', form: null, msg: '', msgErr: false, subiendo: false };
  function cliente() { return Cerca.auth.ready(); }
  function ruta() { return location.hash === '#/admin-anuncios'; }

  /* ---------- Validación de archivos: por el contenido real (firma), no por la extensión ---------- */
  function firma(file) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(new Uint8Array(r.result)); }; r.onerror = rej; r.readAsArrayBuffer(file.slice(0, 16)); }); }
  function tipoReal(b) {
    var t = function (i, s) { return s.split('').every(function (c, k) { return b[i + k] === c.charCodeAt(0); }); };
    if (b[0] === 0x89 && t(1, 'PNG')) { return { tipo: 'imagen', mime: 'image/png', ext: 'png' }; }
    if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) { return { tipo: 'imagen', mime: 'image/jpeg', ext: 'jpg' }; }
    if (t(0, 'RIFF') && t(8, 'WEBP')) { return { tipo: 'imagen', mime: 'image/webp', ext: 'webp' }; }
    if (t(4, 'ftyp')) { return { tipo: 'video', mime: 'video/mp4', ext: 'mp4' }; }
    if (b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF && b[3] === 0xA3) { return { tipo: 'video', mime: 'video/webm', ext: 'webm' }; }
    return null;
  }
  function imagenDe(file) {
    return new Promise(function (res, rej) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { URL.revokeObjectURL(u); res(im); }; im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('La imagen está dañada o no se puede leer.')); }; im.src = u; });
  }
  function aWebp(fuente, ancho, alto, maximo) {
    var cv = document.createElement('canvas'); cv.width = ancho; cv.height = alto; cv.getContext('2d').drawImage(fuente, 0, 0, ancho, alto);
    return new Promise(function (res, rej) {
      var intento = function (q) { cv.toBlob(function (b) { if (!b) { rej(new Error('No se pudo optimizar la imagen.')); return; } if (b.size > maximo && q > 0.45) { intento(q - 0.1); return; } res(b); }, 'image/webp', q); };
      intento(0.86);
    });
  }
  function proporcion(w, h, avisos) {
    if (Math.abs(w / h - RECOMENDADO.ancho / RECOMENDADO.alto) > 0.03) { avisos.push('La proporción es ' + (w / h).toFixed(2) + ':1; la recomendada es 2,5:1 (1200 × 480). Se verá completa, con bandas a los lados.'); }
    if (w < 900) { avisos.push('Mide ' + w + ' px de ancho; con menos de 1200 px puede verse borrosa.'); }
  }
  function videoDe(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), v = document.createElement('video'); v.muted = true; v.preload = 'auto';
      var fallo = function () { URL.revokeObjectURL(u); rej(new Error('No se puede reproducir el video. Usa MP4 (H.264) o WebM.')); };
      var t = setTimeout(fallo, 12000);
      v.onloadeddata = function () { clearTimeout(t); res({ v: v, url: u }); }; v.onerror = function () { clearTimeout(t); fallo(); }; v.src = u;
    });
  }
  function portadaDe(v) {
    return new Promise(function (res) {
      var listo = function () { var w = Math.min(1200, v.videoWidth), h = Math.round(w * v.videoHeight / v.videoWidth); aWebp(v, w, h, LIMITES.portada).then(res, function () { res(null); }); };
      v.onseeked = listo; try { v.currentTime = Math.min(0.2, (v.duration || 1) / 2); } catch (e) { listo(); } setTimeout(listo, 2500);
    });
  }
  /* Devuelve { tipo, mime, ext, blob, ancho, alto, duracion, portada, avisos } o rechaza con un mensaje claro. */
  function validarArchivo(file) {
    if (!file) { return Promise.reject(new Error('Elige un archivo.')); }
    return firma(file).then(function (b) {
      var t = tipoReal(b), avisos = [];
      if (!t) { throw new Error('Formato no admitido. Usa PNG, JPG, WebP, MP4 o WebM.'); }
      if (t.tipo === 'imagen') {
        if (file.size > 10 * 1024 * 1024) { throw new Error('La imagen pesa más de 10 MB. Expórtala más liviana.'); }
        return imagenDe(file).then(function (im) {
          var w = im.naturalWidth, h = im.naturalHeight; proporcion(w, h, avisos);
          if (file.size <= LIMITES.imagen && w <= 2400) { return Object.assign(t, { blob: file, ancho: w, alto: h, avisos: avisos }); }
          var nw = Math.min(RECOMENDADO.ancho, w), nh = Math.round(h * nw / w);
          return aWebp(im, nw, nh, LIMITES.imagen).then(function (blob) {
            if (blob.size > LIMITES.imagen) { throw new Error('No se logró bajar la imagen de 600 KB. Simplifícala.'); }
            avisos.push('Se optimizó a WebP de ' + Math.round(blob.size / 1024) + ' KB.');
            return { tipo: 'imagen', mime: 'image/webp', ext: 'webp', blob: blob, ancho: nw, alto: nh, avisos: avisos };
          });
        });
      }
      if (file.size > LIMITES.video) { throw new Error('El video pesa ' + (file.size / 1048576).toFixed(1).replace('.', ',') + ' MB; el máximo es 4 MB.'); }
      return videoDe(file).then(function (r) {
        var v = r.v, w = v.videoWidth, h = v.videoHeight, d = v.duration;
        if (!w || !h) { URL.revokeObjectURL(r.url); throw new Error('El archivo no tiene imagen de video.'); }
        if (isFinite(d) && d > LIMITES.segundos + 0.5) { URL.revokeObjectURL(r.url); throw new Error('El video dura ' + Math.round(d) + ' s; el máximo es 30 s.'); }
        if (w > 1920) { URL.revokeObjectURL(r.url); throw new Error('El video mide ' + w + ' px de ancho; el máximo es 1920.'); }
        proporcion(w, h, avisos);
        return portadaDe(v).then(function (p) { URL.revokeObjectURL(r.url); return Object.assign(t, { blob: file, ancho: w, alto: h, duracion: d, portada: p, avisos: avisos }); });
      });
    });
  }

  /* ---------- Datos ---------- */
  function esAdmin() {
    if (!Cerca.auth || Cerca.auth.state().status !== 'signed_in') { st.admin = null; return Promise.resolve(false); }
    if (st.admin !== null) { return Promise.resolve(st.admin); }
    return cliente().then(function (c) { return c.rpc('es_admin'); }).then(function (r) { st.admin = !r.error && r.data === true; return st.admin; }, function () { return false; });
  }
  function cargar() {
    st.cargando = true; st.error = '';
    return cliente().then(function (c) { return c.rpc('anuncios_admin', { p_municipio: C.municipio }); }).then(function (r) {
      st.cargando = false;
      if (r.error) { throw r.error; } st.lista = r.data || [];
    }).catch(function (e) {
      st.cargando = false; st.lista = [];
      st.error = /anuncios_admin|PGRST202|does not exist/i.test(String(e && (e.message || e.code))) ? 'El sistema de anuncios todavía no está activo en el servidor (falta aplicar la migración 0009).' : 'No se pudo cargar la lista. Revisa tu conexión.';
    });
  }
  function estadoDe(a) {
    var ahora = Date.now();
    if (a.estado === 'borrador') { return ['Borrador', 'borrador']; }
    if (a.estado !== 'activa') { return ['Pausado', 'pausado']; }
    if (Date.parse(a.inicia) > ahora) { return ['Programado', 'programado']; }
    if (a.termina && Date.parse(a.termina) <= ahora) { return ['Vencido', 'vencido']; }
    return ['Visible', 'visible'];
  }
  function aleatorio() { var a = new Uint8Array(12); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function subir(c, blob, ext, mime) {
    var nombre = aleatorio() + '.' + ext;
    return c.storage.from('anuncios').upload(nombre, blob, { contentType: mime, cacheControl: '31536000', upsert: false }).then(function (r) { if (r.error) { throw r.error; } return nombre; });
  }
  function borrarArchivos(c, rutas) { var l = rutas.filter(Boolean); return l.length ? c.storage.from('anuncios').remove(l).catch(function () { /* queda huérfano; no afecta a nadie */ }) : Promise.resolve(); }
  function errorTexto(e) {
    var m = String((e && (e.message || e.error)) || '');
    if (/row-level security|permission denied|Unauthorized|403|42501/i.test(m + (e && e.code))) { return 'Tu cuenta no tiene permiso para esto.'; }
    if (/exceeded|too large|413/i.test(m)) { return 'El archivo supera el máximo permitido por el servidor.'; }
    if (navigator.onLine === false) { return 'Sin conexión. Inténtalo de nuevo.'; }
    return 'No se pudo guardar.' + (m ? ' (' + m.slice(0, 160) + ')' : '');
  }

  /* ---------- Formulario ---------- */
  function local(iso) { if (!iso) { return ''; } var d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); }
  function nuevoForm(a) {
    return { id: a ? a.id : null, original: a ? Object.assign({}, a) : null, // copia: las rutas anteriores no deben cambiar al guardar
      nombre_interno: a ? a.nombre_interno || '' : '', titulo: a ? a.titulo : '', enlace: a ? a.enlace || '' : '', cta: a ? a.cta || '' : '',
      activo: a ? a.estado === 'activa' : false, prioridad: a ? a.prioridad : siguientePrioridad(), inicia: local(a ? a.inicia : new Date().toISOString()), termina: local(a && a.termina), archivo: null, avisos: [], errores: {}, vista: null };
  }
  function siguientePrioridad() { return st.lista.reduce(function (m, a) { return Math.max(m, a.prioridad || 0); }, 0) + 10; }
  function leerForm() {
    var f = st.form, n = $('#ads-form'); if (!f || !n) { return; }
    ['nombre_interno', 'titulo', 'enlace', 'cta', 'inicia', 'termina'].forEach(function (k) { var i = n.elements[k]; if (i) { f[k] = i.value; } });
    f.activo = n.elements.activo.checked; f.prioridad = parseInt(n.elements.prioridad.value, 10);
  }
  function validarForm(f) {
    var e = {};
    if (!f.id && !f.archivo) { e.archivo = 'Elige la imagen o el video.'; }
    if (!f.nombre_interno.trim() || f.nombre_interno.length > 60) { e.nombre_interno = 'Escribe un nombre interno (hasta 60 caracteres).'; }
    if (f.titulo.trim().length < 3 || f.titulo.length > 60) { e.titulo = 'Describe el anuncio en 3 a 60 caracteres (lo leen quienes no ven la imagen).'; }
    var h = Cerca.anuncios.enlaceSeguro(f.enlace); if (h === null) { e.enlace = 'Usa una dirección https:// o una ficha de Nubi como #/negocio/nombre.'; }
    if (f.cta.length > 24) { e.cta = 'Máximo 24 caracteres.'; }
    if (f.cta.trim() && !f.enlace.trim()) { e.cta = 'El botón necesita un enlace.'; }
    if (!isFinite(f.prioridad) || f.prioridad < 0 || f.prioridad > 9999) { e.prioridad = 'Número entre 0 y 9999.'; }
    if (!f.inicia) { e.inicia = 'Indica desde cuándo.'; }
    if (f.termina && f.inicia && new Date(f.termina) <= new Date(f.inicia)) { e.termina = 'El final debe ser después del inicio.'; }
    return e;
  }
  function guardar() {
    leerForm(); var f = st.form; f.errores = validarForm(f);
    if (Object.keys(f.errores).length) { decir('Revisa los campos marcados.', true); pintar(); var p = $('[aria-invalid="true"]'); if (p) { p.focus(); } return Promise.resolve(false); }
    st.subiendo = true; decir(f.archivo ? 'Subiendo archivo…' : 'Guardando…'); pintar();
    var subidos = [];
    return cliente().then(function (c) {
      var fila = { nombre_interno: f.nombre_interno.trim(), titulo: f.titulo.trim(), enlace: Cerca.anuncios.enlaceSeguro(f.enlace) || null, cta: f.cta.trim() || null,
        estado: f.activo ? 'activa' : 'pausada', prioridad: f.prioridad, inicia: new Date(f.inicia).toISOString(), termina: f.termina ? new Date(f.termina).toISOString() : null, actualizada_en: new Date().toISOString() };
      var cadena = Promise.resolve();
      if (f.archivo) {
        var a = f.archivo;
        cadena = subir(c, a.blob, a.ext, a.mime).then(function (n) { subidos.push(n); fila.medio_ruta = n; fila.medio_tipo = a.tipo; fila.portada_ruta = null;
          return a.portada ? subir(c, a.portada, 'webp', 'image/webp').then(function (p) { subidos.push(p); fila.portada_ruta = p; }) : null; });
      }
      return cadena.then(function () {
        if (f.id) { return c.from('campanas').update(fila).eq('id', f.id).select('id'); }
        return c.from('campanas').insert(Object.assign({ formato: 'anuncio', municipio_id: C.municipio }, fila)).select('id');
      }).then(function (r) {
        if (r.error || !r.data || !r.data.length) { throw r.error || new Error('permission denied'); }
        var viejos = f.archivo && f.original ? [f.original.medio_ruta, f.original.portada_ruta] : [];
        return borrarArchivos(c, viejos);
      }).catch(function (e) { return borrarArchivos(c, subidos).then(function () { throw e; }); });
    }).then(function () {
      st.subiendo = false; st.form = null; decir(f.activo ? 'Guardado. Ya se ve en la portada (si está en fechas).' : 'Guardado como pausado.');
      return cargar().then(function () { pintar(); refrescarPublico(); return true; });
    }).catch(function (e) { st.subiendo = false; decir(errorTexto(e), true); pintar(); return false; });
  }
  function refrescarPublico() { if (Cerca.anuncios && (C.anuncios || {}).activo) { Cerca.anuncios.cargar(); } }
  function cambiar(id, cambios, texto) {
    decir('Guardando…'); pintar();
    return cliente().then(function (c) { return c.from('campanas').update(Object.assign({ actualizada_en: new Date().toISOString() }, cambios)).eq('id', id).select('id'); }).then(function (r) {
      if (r.error || !r.data || !r.data.length) { throw r.error || new Error('permission denied'); }
      decir(texto); return cargar().then(function () { pintar(); refrescarPublico(); });
    }).catch(function (e) { decir(errorTexto(e), true); pintar(); });
  }
  function mover(id, d) {
    var i = st.lista.findIndex(function (a) { return a.id === id; }), j = i + d; if (i < 0 || j < 0 || j >= st.lista.length) { return Promise.resolve(); }
    var orden = st.lista.slice(); var t = orden[i]; orden[i] = orden[j]; orden[j] = t;
    decir('Guardando el orden…'); pintar();
    return cliente().then(function (c) {
      return Promise.all(orden.map(function (a, k) { var p = (orden.length - k) * 10; return a.prioridad === p ? null : c.from('campanas').update({ prioridad: p }).eq('id', a.id).select('id').then(function (r) { if (r.error || !r.data.length) { throw r.error || new Error('permission denied'); } }); }));
    }).then(function () { decir('Orden guardado.'); return cargar().then(function () { pintar(); refrescarPublico(); }); }).catch(function (e) { decir(errorTexto(e), true); pintar(); });
  }
  function eliminar(id) {
    var a = st.lista.filter(function (x) { return x.id === id; })[0]; if (!a) { return Promise.resolve(); }
    if (!window.confirm('¿Eliminar el anuncio «' + (a.nombre_interno || a.titulo) + '» y su archivo? No se puede deshacer.')) { return Promise.resolve(); }
    decir('Eliminando…'); pintar();
    return cliente().then(function (c) {
      return c.from('campanas').delete().eq('id', id).select('id').then(function (r) { if (r.error || !r.data || !r.data.length) { throw r.error || new Error('permission denied'); } return borrarArchivos(c, [a.medio_ruta, a.portada_ruta]); });
    }).then(function () { decir('Eliminado.'); return cargar().then(function () { pintar(); refrescarPublico(); }); }).catch(function (e) { decir(errorTexto(e), true); pintar(); });
  }
  function decir(t, err) { st.msg = t || ''; st.msgErr = !!err; }

  /* ---------- Pantalla ---------- */
  function campo(id, etiqueta, control, ayuda, error) {
    return '<div class="reg-field"><label for="' + id + '">' + etiqueta + '</label>' + control + (ayuda ? '<p class="ed-hint" id="' + id + '-h">' + ayuda + '</p>' : '') + (error ? '<p class="reg-err" id="' + id + '-e" role="alert">' + esc(error) + '</p>' : '') + '</div>';
  }
  function entrada(name, tipo, valor, extra, e) { return '<input id="ads-' + name + '" name="' + name + '" type="' + tipo + '" value="' + esc(valor) + '"' + (extra || '') + (e ? ' aria-invalid="true" aria-describedby="ads-' + name + '-e"' : '') + '>'; }
  function vistaPrevia(f) {
    var a = f.vista ? f.vista : f.original;
    if (!a) { return '<div class="ads-vacia">La vista previa aparece al elegir un archivo.</div>'; }
    var d = Object.assign({}, a, { titulo: f.titulo || 'Anuncio', enlace: '' });
    return '<div class="anuncios anuncios--previa"><ul class="ad-track">' + Cerca.anuncios.diapositiva(d, 0, true).replace('<video data-src=', '<video controls src=') + '</ul><div class="ad-pie"><span class="ad-label">Publicidad</span>' + (f.enlace ? '<span class="ad-cta">' + esc(f.cta || 'Ver más') + '</span>' : '') + '</div></div>';
  }
  function formulario() {
    var f = st.form, e = f.errores;
    return '<form class="panel-card ads-form" id="ads-form" novalidate><h2>' + (f.id ? 'Editar anuncio' : 'Nuevo anuncio') + '</h2>' +
      campo('ads-archivo', f.id ? 'Sustituir el archivo <span class="reg-opt">opcional</span>' : 'Imagen o video', '<input id="ads-archivo" type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"' + (e.archivo ? ' aria-invalid="true"' : '') + '>', 'Medida recomendada 1200 × 480 px (2,5:1). Imagen hasta 600 KB (se optimiza sola). Video MP4 o WebM, hasta 4 MB y 30 s.', e.archivo) +
      (f.avisos.length ? '<ul class="ads-avisos">' + f.avisos.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="ads-previa" id="ads-previa">' + vistaPrevia(f) + '</div>' +
      campo('ads-nombre_interno', 'Nombre interno', entrada('nombre_interno', 'text', f.nombre_interno, ' maxlength="60" autocapitalize="sentences"', e.nombre_interno), 'Solo lo ves tú.', e.nombre_interno) +
      campo('ads-titulo', 'Descripción del anuncio', entrada('titulo', 'text', f.titulo, ' maxlength="60"', e.titulo), 'Texto alternativo público, para lectores de pantalla.', e.titulo) +
      campo('ads-enlace', 'Enlace <span class="reg-opt">opcional</span>', entrada('enlace', 'text', f.enlace, ' inputmode="url" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="300" placeholder="https://… o #/negocio/nombre"', e.enlace), '', e.enlace) +
      campo('ads-cta', 'Texto del botón <span class="reg-opt">opcional</span>', entrada('cta', 'text', f.cta, ' maxlength="24" placeholder="Ver más"', e.cta), '', e.cta) +
      '<div class="ads-fila">' + campo('ads-inicia', 'Desde', entrada('inicia', 'datetime-local', f.inicia, '', e.inicia), '', e.inicia) + campo('ads-termina', 'Hasta <span class="reg-opt">opcional</span>', entrada('termina', 'datetime-local', f.termina, '', e.termina), '', e.termina) + '</div>' +
      campo('ads-prioridad', 'Prioridad', entrada('prioridad', 'number', isFinite(f.prioridad) ? f.prioridad : '', ' min="0" max="9999" step="1" inputmode="numeric"', e.prioridad), 'El número más alto sale primero.', e.prioridad) +
      '<label class="reg-chk"><input type="checkbox" name="activo"' + (f.activo ? ' checked' : '') + '> Activo (visible en la portada dentro de las fechas)</label>' +
      '<div class="reg-nav"><button type="button" class="btn btn--ghost reg-nav-sec" data-ads="cancelar">Cancelar</button><button type="submit" class="btn btn--accent reg-nav-pri"' + (st.subiendo ? ' disabled aria-busy="true"' : '') + '>' + (st.subiendo ? 'Guardando…' : 'Guardar cambios') + '</button></div></form>';
  }
  function tarjeta(a, i) {
    var e = estadoDe(a), mini = a.medio_tipo === 'video' ? (a.portada_ruta ? '<img src="' + esc(Cerca.anuncios.urlDe(a.portada_ruta)) + '" alt="">' : '<span class="ads-mini-v">Video</span>') : '<img src="' + esc(a.url || Cerca.anuncios.urlDe(a.medio_ruta)) + '" alt="" loading="lazy">';
    var fecha = function (x) { return new Date(x).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); };
    return '<li class="ads-item" data-id="' + a.id + '"><div class="ads-mini">' + mini + '</div><div class="ads-info"><strong>' + esc(a.nombre_interno || a.titulo) + '</strong>' +
      '<span class="ads-estado ads-estado--' + e[1] + '">' + e[0] + '</span><span class="ads-meta">' + (a.medio_tipo === 'video' ? 'Video' : 'Imagen') + ' · desde ' + esc(fecha(a.inicia)) + (a.termina ? ' hasta ' + esc(fecha(a.termina)) : '') + (a.enlace ? ' · ' + esc(a.enlace) : '') + '</span></div>' +
      '<div class="auth-acts"><button type="button" class="btn btn--ghost" data-ads="subir" aria-label="Subir prioridad"' + (i === 0 ? ' disabled' : '') + '>↑</button><button type="button" class="btn btn--ghost" data-ads="bajar" aria-label="Bajar prioridad"' + (i === st.lista.length - 1 ? ' disabled' : '') + '>↓</button>' +
      '<button type="button" class="btn btn--ghost" data-ads="editar">Editar</button><button type="button" class="btn btn--ghost" data-ads="alternar">' + (a.estado === 'activa' ? 'Desactivar' : 'Activar') + '</button><button type="button" class="btn btn--danger" data-ads="eliminar">Eliminar</button></div></li>';
  }
  function pintar() {
    var host = $('#ads-admin'); if (!host || !ruta()) { return; }
    var s = Cerca.auth.state();
    var msg = st.msg ? '<p class="auth-msg' + (st.msgErr ? ' is-error' : '') + '" role="status">' + esc(st.msg) + '</p>' : '';
    if (s.status === 'loading' || s.status === 'idle' || s.status === 'returning') { host.innerHTML = '<p class="ed-hint" role="status">Comprobando tu cuenta…</p>'; return; }
    if (s.status !== 'signed_in') { host.innerHTML = '<section class="panel-card"><p>Esta sección es solo para la administración de Nubi. Entra con la cuenta administradora.</p><div class="auth-acts"><button type="button" class="btn" data-auth="google">Continuar con Google</button></div></section>'; return; }
    if (st.admin === null) { host.innerHTML = '<p class="ed-hint" role="status">Comprobando permisos…</p>'; return; }
    if (!st.admin) { host.innerHTML = '<section class="panel-card"><p><strong>Tu cuenta no es administradora.</strong> No puedes ver ni cambiar anuncios.</p><div class="auth-acts"><a class="btn btn--ghost" href="#/ajustes">Volver a Ajustes</a></div></section>'; return; }
    if (st.form) { host.innerHTML = msg + formulario(); return; }
    host.innerHTML = msg + '<div class="auth-acts"><button type="button" class="btn" data-ads="nuevo"' + (st.error ? ' disabled' : '') + '>Nuevo anuncio</button><a class="btn btn--ghost" href="#/ajustes">Volver a Ajustes</a></div>' +
      (st.error ? '<p class="auth-msg is-error" role="alert">' + esc(st.error) + '</p>' : st.cargando ? '<p class="ed-hint" role="status">Cargando…</p>' :
        st.lista.length ? '<ul class="ads-list">' + st.lista.map(tarjeta).join('') + '</ul><p class="ed-hint">Solo los anuncios «Visibles» se muestran en la portada. Los cambios se ven al abrir la app, sin nuevo APK.</p>' : '<p class="panel-card">Todavía no hay anuncios. Crea el primero.</p>');
  }
  function abrir() {
    pintar();
    var s = Cerca.auth.state(); if (s.status === 'idle') { cliente().catch(function () {}); }
    if (s.status !== 'signed_in') { return Promise.resolve(); }
    return esAdmin().then(function (ok) { pintar(); if (ok && !st.form) { return cargar().then(pintar); } });
  }
  function enlaceAjustes() { var b = $('#ajustes-admin'); if (b) { b.hidden = !(Cerca.auth.state().status === 'signed_in' && st.admin === true); } }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-ads]'); if (!b || !ruta()) { return; }
    var a = b.dataset.ads, li = b.closest('.ads-item'), id = li ? +li.dataset.id : null;
    if (a === 'nuevo') { st.form = nuevoForm(null); decir(''); pintar(); var f = $('#ads-archivo'); if (f) { f.focus(); } }
    if (a === 'cancelar') { st.form = null; decir(''); pintar(); }
    if (a === 'editar') { st.form = nuevoForm(st.lista.filter(function (x) { return x.id === id; })[0]); decir(''); pintar(); window.scrollTo(0, 0); }
    if (a === 'alternar') { var x = st.lista.filter(function (y) { return y.id === id; })[0]; cambiar(id, { estado: x.estado === 'activa' ? 'pausada' : 'activa' }, x.estado === 'activa' ? 'Anuncio desactivado.' : 'Anuncio activado.'); }
    if (a === 'subir') { mover(id, -1); }
    if (a === 'bajar') { mover(id, 1); }
    if (a === 'eliminar') { eliminar(id); }
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target; if (!ruta() || t.id !== 'ads-archivo' || !st.form) { return; }
    var archivo = t.files && t.files[0]; if (!archivo) { return; }
    leerForm(); decir('Revisando el archivo…'); pintar();
    var f = st.form;
    validarArchivo(archivo).then(function (r) {
      if (st.form !== f) { return; }
      if (f.vista && f.vista.url) { URL.revokeObjectURL(f.vista.url); }
      f.archivo = r; f.avisos = r.avisos; delete f.errores.archivo;
      f.vista = { medio_tipo: r.tipo, url: URL.createObjectURL(r.blob), portada_url: r.portada ? URL.createObjectURL(r.portada) : '' };
      decir('Archivo listo (' + Math.round(r.blob.size / 1024) + ' KB, ' + r.ancho + ' × ' + r.alto + ').'); pintar();
    }).catch(function (e) { if (st.form !== f) { return; } f.archivo = null; f.vista = null; f.avisos = []; f.errores.archivo = e.message; decir(e.message, true); pintar(); });
  });
  document.addEventListener('submit', function (ev) { if (ev.target && ev.target.id === 'ads-form') { ev.preventDefault(); if (!st.subiendo) { guardar(); } } });

  function init() {
    window.addEventListener('hashchange', function () { if (ruta()) { abrir(); } });
    Cerca.auth.onChange(function (s) {
      if (s.status !== 'signed_in') { st.admin = null; st.lista = []; st.form = null; enlaceAjustes(); if (ruta()) { pintar(); } return; }
      if (st.admin === null) { esAdmin().then(function () { enlaceAjustes(); if (ruta()) { abrir(); } }); } else { enlaceAjustes(); }
    });
    var s = Cerca.auth.state(); if (s.status === 'signed_in') { esAdmin().then(enlaceAjustes); }
    if (ruta()) { abrir(); }
  }
  Cerca.anunciosAdmin = { validarArchivo: validarArchivo, validarForm: validarForm, estado: function () { return st; }, estadoDe: estadoDe, LIMITES: LIMITES, abrir: abrir, _reset: function () { st.admin = null; st.lista = []; st.form = null; st.msg = ''; st.error = ''; enlaceAjustes(); } };
  if (Cerca.app) { init(); } else { document.addEventListener('nubi:app-lista', init, { once: true }); }
})();
