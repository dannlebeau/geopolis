/*
 * Motor del módulo de ejemplo: navegación por pasos, avance guardado, cuestionarios,
 * cápsulas narradas, mapa de refugios de sombra, ejercicios y certificado.
 * El avance se guarda en el navegador y, si el curso corre dentro de un LMS, también en SCORM.
 */
(function () {
    'use strict';

    var CLAVE = 'geopolis-academia-demo-calor';
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

    // ── Estado ──────────────────────────────────────────────────────────
    var enLMS = window.Scorm && Scorm.iniciar();
    var estado = (enLMS && Scorm.leerEstado()) || leerLocal() || {};
    estado.hechos = estado.hechos || {};      // índice de paso → true
    estado.aprobados = estado.aprobados || {}; // formativo / final → true
    estado.notas = estado.notas || {};
    estado.actual = estado.actual || 0;

    function leerLocal() { try { return JSON.parse(localStorage.getItem(CLAVE)); } catch (e) { return null; } }
    function guardar() {
        try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (e) { /* modo privado: sigue sin guardar */ }
        if (enLMS) Scorm.guardarEstado(estado);
    }
    window.addEventListener('pagehide', function () { if (enLMS) Scorm.terminar(); });
    // Dentro de un LMS el enlace al sitio no existe en el paquete: el logo queda como texto.
    if (enLMS) $('.cab-logo').removeAttribute('href');

    // ── Tema: Sistema → Claro → Oscuro ──────────────────────────────────
    var TEMAS = [['system', 'Sistema'], ['light', 'Claro'], ['dark', 'Oscuro']];
    var btnTema = $('#btnTema');
    function temaActual() { var t = document.documentElement.dataset.theme; return t === 'light' || t === 'dark' ? t : 'system'; }
    function rotularTema() {
        var i = TEMAS.findIndex(function (t) { return t[0] === temaActual(); });
        var sig = TEMAS[(i + 1) % TEMAS.length];
        btnTema.setAttribute('aria-label', 'Tema: ' + TEMAS[i][1] + '. Cambiar a ' + sig[1]);
        btnTema.title = 'Tema: ' + TEMAS[i][1];
    }
    btnTema.addEventListener('click', function () {
        var i = TEMAS.findIndex(function (t) { return t[0] === temaActual(); });
        var sig = TEMAS[(i + 1) % TEMAS.length][0];
        if (sig === 'system') { delete document.documentElement.dataset.theme; localStorage.removeItem('geopolis-tema'); }
        else { document.documentElement.dataset.theme = sig; localStorage.setItem('geopolis-tema', sig); }
        rotularTema();
        document.dispatchEvent(new Event('cambio-tema'));
    });
    rotularTema();
    function esOscuro() {
        var t = temaActual();
        return t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }

    // ── Pasos e índice ──────────────────────────────────────────────────
    var pasos = $$('.paso');
    var lista = $('#listaPasos');
    pasos.forEach(function (p, i) {
        var li = document.createElement('li');
        var b = document.createElement('button');
        b.type = 'button';
        b.innerHTML = '<span class="estado"></span><span></span>';
        b.lastChild.textContent = p.dataset.titulo;
        b.addEventListener('click', function () { irA(i); cerrarMenu(); });
        li.appendChild(b); lista.appendChild(li);
    });
    var botones = $$('button', lista);

    function bloqueado(i) { var r = pasos[i].dataset.requiere; return !!r && !estado.aprobados[r]; }
    // Los pasos con actividad se dan por hechos al completarla; el resto, al visitarlos.
    function conActividad(i) { return !!$('.quiz, #txtTrabajo, #certCanvas', pasos[i]); }

    function pintarIndice() {
        botones.forEach(function (b, i) {
            var bloq = bloqueado(i);
            b.disabled = bloq;
            b.parentNode.className = estado.hechos[i] ? 'hecho' : '';
            b.firstChild.innerHTML = bloq ? '<i class="fas fa-lock" aria-hidden="true"></i>' : estado.hechos[i] ? '<i class="fas fa-circle-check" aria-hidden="true"></i>' : '<i class="far fa-circle" aria-hidden="true"></i>';
            b.setAttribute('aria-label', (i + 1) + '. ' + pasos[i].dataset.titulo + (bloq ? ' (bloqueado)' : estado.hechos[i] ? ' (completado)' : ''));
            if (i === estado.actual) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
        });
        var n = Object.keys(estado.hechos).length;
        var pct = Math.round((n / pasos.length) * 100);
        $('#barraProgreso').style.width = pct + '%';
        $('#txtProgreso').textContent = pct + ' %';
        $('#btnAnterior').disabled = estado.actual === 0;
        var sig = estado.actual + 1;
        var btnSig = $('#btnSiguiente');
        btnSig.disabled = sig >= pasos.length || bloqueado(sig);
        btnSig.title = sig < pasos.length && bloqueado(sig) ? 'Aprueba la evaluación para seguir' : '';
    }

    function marcar(i) { if (!estado.hechos[i]) { estado.hechos[i] = true; guardar(); pintarIndice(); } }

    function irA(i, sinFoco) {
        if (i < 0 || i >= pasos.length || bloqueado(i)) return;
        detenerCapsulas();
        pasos.forEach(function (p, j) { p.hidden = j !== i; });
        estado.actual = i;
        if (!conActividad(i)) marcar(i);
        guardar(); pintarIndice();
        window.scrollTo(0, 0);
        if (!sinFoco) $('#contenido').focus({ preventScroll: true });
        document.dispatchEvent(new CustomEvent('paso', { detail: pasos[i] }));
    }
    $('#btnAnterior').addEventListener('click', function () { irA(estado.actual - 1); });
    $('#btnSiguiente').addEventListener('click', function () { irA(estado.actual + 1); });

    // Menú del índice en celular
    var indice = $('#indice'), btnMenu = $('#btnMenu');
    function cerrarMenu() { indice.classList.remove('abierto'); btnMenu.setAttribute('aria-expanded', 'false'); }
    btnMenu.addEventListener('click', function () {
        var abierto = indice.classList.toggle('abierto');
        btnMenu.setAttribute('aria-expanded', String(abierto));
    });

    // ── Cuestionarios ───────────────────────────────────────────────────
    $$('form.quiz').forEach(function (form) {
        var tipo = form.dataset.quiz, min = Number(form.dataset.min);
        var res = $('.resultado', form);
        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var preguntas = $$('fieldset', form);
            var sinResponder = preguntas.filter(function (f) { return !$('input:checked', f); });
            if (sinResponder.length) {
                res.className = 'resultado mal';
                res.textContent = 'Te falta responder ' + sinResponder.length + (sinResponder.length === 1 ? ' pregunta.' : ' preguntas.');
                $('input', sinResponder[0]).focus();
                return;
            }
            var buenas = 0;
            preguntas.forEach(function (f) {
                var ok = $('input:checked', f).value === f.dataset.correcta;
                if (ok) buenas++;
                var fb = $('.fb', f);
                if (!fb) { fb = document.createElement('div'); f.appendChild(fb); }
                if (tipo === 'diagnostico') { fb.remove(); return; }
                fb.className = 'fb ' + (ok ? 'ok' : 'mal');
                fb.textContent = ok ? '✓ Correcto. ' + (f.dataset.explica || '') : '✗ No es correcta. ' + (f.dataset.explica || 'Repasa la cápsula y vuelve a intentarlo.');
            });
            var pct = Math.round((buenas / preguntas.length) * 100);
            estado.notas[tipo] = pct;
            var i = pasos.indexOf(form.closest('.paso'));

            if (tipo === 'diagnostico') {
                res.className = 'resultado ok';
                res.textContent = '¡Gracias! Al final del módulo vas a ver cuánto avanzaste.';
                marcar(i);
            } else if (pct >= min) {
                estado.aprobados[tipo] = true;
                res.className = 'resultado ok';
                res.textContent = 'Lograste ' + buenas + ' de ' + preguntas.length + ' (' + pct + ' %). ' + (tipo === 'final' ? '¡Aprobaste! Ya puedes descargar tu certificado.' : 'Se abrió la segunda parte del módulo.');
                marcar(i);
                if (tipo === 'final' && enLMS) { Scorm.nota(pct); Scorm.estado('passed'); }
            } else {
                res.className = 'resultado mal';
                res.textContent = 'Lograste ' + buenas + ' de ' + preguntas.length + ' (' + pct + ' %). Necesitas ' + min + ' %. Revisa las explicaciones e inténtalo de nuevo.';
                if (tipo === 'final' && enLMS) { Scorm.nota(pct); Scorm.estado('failed'); }
            }
            guardar(); pintarIndice();
        });
    });

    // ── Cápsulas narradas ───────────────────────────────────────────────
    var voz = 'speechSynthesis' in window ? window.speechSynthesis : null;
    var reproductores = [];
    function vozEspanol() {
        if (!voz) return null;
        var vs = voz.getVoices().filter(function (v) { return /^es/i.test(v.lang); });
        return vs.find(function (v) { return /CL|419|MX|US/i.test(v.lang); }) || vs[0] || null;
    }
    function detenerCapsulas() { reproductores.forEach(function (r) { r.pausar(); }); }

    $$('.capsula').forEach(function (cont) {
        var escenas = window.CAPSULAS[cont.dataset.capsula];
        cont.innerHTML =
            '<div class="cap-escena"><div class="cap-contenido"></div><div class="cap-subt" aria-live="polite"></div></div>' +
            '<div class="cap-controles">' +
            '<button type="button" class="cap-play" aria-label="Reproducir"><i class="fas fa-play"></i></button>' +
            '<button type="button" class="cap-ant" aria-label="Escena anterior"><i class="fas fa-backward-step"></i></button>' +
            '<button type="button" class="cap-sig" aria-label="Escena siguiente"><i class="fas fa-forward-step"></i></button>' +
            '<div class="cap-barra" aria-hidden="true">' + escenas.map(function () { return '<i></i>'; }).join('') + '</div>' +
            '<span class="cap-tiempo"></span>' +
            '<button type="button" class="cap-cc" aria-pressed="true" aria-label="Subtítulos">CC</button>' +
            '</div>';
        var contenido = $('.cap-contenido', cont), subt = $('.cap-subt', cont), play = $('.cap-play', cont);
        var marcas = $$('.cap-barra i', cont), tiempo = $('.cap-tiempo', cont), cc = $('.cap-cc', cont);
        var n = 0, sonando = false, temporizador = null, turno = 0, conSubt = true;

        function pintar() {
            var e = escenas[n];
            contenido.innerHTML = '<div class="entra"><i class="fas ' + e.icono + '" aria-hidden="true"></i><h3></h3><p></p></div>';
            $('h3', contenido).textContent = e.titulo;
            $('p', contenido).textContent = e.texto;
            marcas.forEach(function (m, j) { m.className = j <= n ? 'ya' : ''; });
            tiempo.textContent = (n + 1) + ' / ' + escenas.length;
            subt.textContent = conSubt && sonando ? e.voz : '';
        }
        function siguiente() {
            if (n < escenas.length - 1) { n++; pintar(); hablar(); }
            else { pausar(); subt.textContent = ''; marcar(pasos.indexOf(cont.closest('.paso'))); }
        }
        function hablar() {
            var e = escenas[n], miTurno = ++turno;
            clearTimeout(temporizador);
            if (voz) voz.cancel();
            subt.textContent = conSubt ? e.voz : '';
            var v = vozEspanol();
            var palabras = e.voz.split(/\s+/).length;
            var respaldo = function () { temporizador = setTimeout(function () { if (miTurno === turno && sonando) siguiente(); }, palabras * 420 + 900); };
            if (!v) { respaldo(); return; }
            var u = new SpeechSynthesisUtterance(e.voz);
            u.voice = v; u.lang = v.lang; u.rate = 0.95;
            u.onend = function () { if (miTurno === turno && sonando) temporizador = setTimeout(siguiente, 500); };
            u.onerror = function () { if (miTurno === turno && sonando) respaldo(); };
            voz.speak(u);
        }
        function reproducir() { sonando = true; play.innerHTML = '<i class="fas fa-pause"></i>'; play.setAttribute('aria-label', 'Pausar'); pintar(); hablar(); }
        function pausar() { sonando = false; turno++; clearTimeout(temporizador); if (voz) voz.cancel(); play.innerHTML = '<i class="fas fa-play"></i>'; play.setAttribute('aria-label', 'Reproducir'); }
        play.addEventListener('click', function () { if (sonando) pausar(); else { if (n === escenas.length - 1 && !subt.textContent) n = 0; reproducir(); } });
        $('.cap-ant', cont).addEventListener('click', function () { if (n > 0) { n--; pintar(); if (sonando) hablar(); } });
        $('.cap-sig', cont).addEventListener('click', function () { if (n < escenas.length - 1) { n++; pintar(); if (sonando) hablar(); } });
        cc.addEventListener('click', function () { conSubt = !conSubt; cc.setAttribute('aria-pressed', String(conSubt)); subt.textContent = conSubt && sonando ? escenas[n].voz : ''; });
        reproductores.push({ pausar: function () { if (sonando) pausar(); } });
        pintar();
    });
    if (voz && voz.onvoiceschanged !== undefined) voz.onvoiceschanged = function () {};

    // ── Datos del mapa (se cargan una vez) ──────────────────────────────
    var datos = null;
    function cargarDatos() {
        if (!datos) datos = fetch('datos/independencia.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
        return datos;
    }
    var CLASES = [
        { max: 150, color: '#2e8b3a', txt: 'Menos de 150 m' },
        { max: 300, color: '#9bc53d', txt: '150 a 300 m' },
        { max: 500, color: '#e6a23c', txt: '300 a 500 m' },
        { max: Infinity, color: '#c0392b', txt: 'Más de 500 m' },
    ];
    function clase(d) { return CLASES.find(function (c) { return d < c.max; }); }

    // Distancias en metros con una proyección local, suficiente a escala de comuna.
    var KX = 111320 * Math.cos(-33.415 * Math.PI / 180), KY = 110540;
    function distSegmento(p, a, b) {
        var ax = a[0] * KX, ay = a[1] * KY, bx = b[0] * KX, by = b[1] * KY, px = p[0] * KX, py = p[1] * KY;
        var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
        var t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
        return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
    }
    function dentro(p, anillo) {
        var d = false;
        for (var i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
            var xi = anillo[i][0], yi = anillo[i][1], xj = anillo[j][0], yj = anillo[j][1];
            if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) d = !d;
        }
        return d;
    }
    function masCercana(p, verdes) {
        var mejor = null, dmin = Infinity;
        verdes.forEach(function (v) {
            var d = dentro(p, v.coords) ? 0 : Infinity;
            for (var i = 1; i < v.coords.length && d > 0; i++) d = Math.min(d, distSegmento(p, v.coords[i - 1], v.coords[i]));
            if (d < dmin) { dmin = d; mejor = v; }
        });
        return { verde: mejor, d: dmin };
    }
    function nombreVerde(v) { return v.nombre || (v.tipo === 'playground' ? 'Juegos infantiles sin nombre' : 'Plaza sin nombre en el mapa'); }

    // ── Actividad: mapa de refugios ─────────────────────────────────────
    var mapa = null, fondo = null, limites = null;
    function encuadrar() { if (!mapa) return; mapa.invalidateSize(); if (limites) mapa.fitBounds(limites, { padding: [10, 10] }); }
    function capaFondo() {
        var base = esOscuro() ? 'Canvas/World_Dark_Gray_Base' : 'Canvas/World_Light_Gray_Base';
        return L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/' + base + '/MapServer/tile/{z}/{y}/{x}', {
            maxNativeZoom: 16, maxZoom: 19, attribution: 'Base © Esri · Datos © colaboradores de OpenStreetMap',
        });
    }
    function iniciarMapa() {
        if (mapa || !window.L) return;
        // La vista va antes de cualquier capa: sin ella Leaflet no puede recortar los polígonos.
        mapa = L.map('mapaRefugio', { preferCanvas: true, zoomControl: true, zoomSnap: 0.25 }).setView([-33.415, -70.666], 14);
        fondo = capaFondo().addTo(mapa);
        document.addEventListener('cambio-tema', function () { mapa.removeLayer(fondo); fondo = capaFondo().addTo(mapa); fondo.bringToBack(); });
        $('#leyendaMapa').innerHTML = CLASES.map(function (c) { return '<span><b style="background:' + c.color + '"></b>' + c.txt + '</span>'; }).join('') + '<span><b style="background:transparent;border:2px solid #1b5e20"></b>Área verde</span>';
        var marcador = null;
        cargarDatos().then(function (d) {
            var grilla = L.layerGroup().addTo(mapa);
            d.celdas.forEach(function (c) {
                L.rectangle([[c[1] - d.dLat / 2, c[0] - d.dLon / 2], [c[1] + d.dLat / 2, c[0] + d.dLon / 2]], { stroke: false, fillColor: clase(c[2]).color, fillOpacity: 0.45, interactive: false }).addTo(grilla);
            });
            d.verdes.forEach(function (v) {
                L.polygon(v.coords.map(function (p) { return [p[1], p[0]]; }), { color: '#1b5e20', weight: 1.5, fillColor: '#2e8b3a', fillOpacity: 0.6 })
                    .bindTooltip(nombreVerde(v)).addTo(mapa);
            });
            var lim = L.polygon(d.limite.map(function (a) { return a.map(function (p) { return [p[1], p[0]]; }); }), { color: '#7a8a82', weight: 2.5, fill: false, dashArray: '6 4', interactive: false }).addTo(mapa);
            limites = lim.getBounds();
            encuadrar();
            mapa.on('click', function (ev) {
                var p = [ev.latlng.lng, ev.latlng.lat];
                var r = masCercana(p, d.verdes);
                var dentroComuna = d.limite.some(function (a) { return dentro(p, a); });
                if (marcador) mapa.removeLayer(marcador);
                marcador = L.marker(ev.latlng).addTo(mapa);
                var caja = $('#respuestaMapa');
                if (r.d === 0) {
                    caja.innerHTML = '<strong>Estás dentro de un área verde:</strong> <span></span>. ¡Este es tu refugio!';
                    caja.querySelector('span').textContent = nombreVerde(r.verde);
                } else {
                    var m = Math.round(r.d / 10) * 10;
                    caja.innerHTML = '<strong>Tu refugio más cercano:</strong> <span></span>, a unos <strong>' + m + ' m</strong> en línea recta. ' +
                        'Caminando, unos ' + Math.max(1, Math.round(r.d / 75)) + ' minutos a paso normal y ' + Math.max(1, Math.round(r.d / 45)) + ' a paso lento.' +
                        (r.d > 300 ? ' <br><em>En la hora de más calor, es un trayecto largo para una persona mayor.</em>' : '') +
                        (dentroComuna ? '' : ' <br><em>Ojo: marcaste fuera de Independencia; el mapa solo tiene sus áreas verdes.</em>');
                    caja.querySelector('span').textContent = nombreVerde(r.verde);
                }
                marcar(pasos.indexOf($('#mapaRefugio').closest('.paso')));
            });
        }).catch(function (e) { console.error('Mapa:', e); $('#respuestaMapa').textContent = 'No se pudieron cargar los datos del mapa. Recarga la página.'; });
    }

    // ── Análisis de caso: cifras de la comuna ───────────────────────────
    function pintarCifras() {
        cargarDatos().then(function (d) {
            var total = d.celdas.length;
            var lejos = d.celdas.filter(function (c) { return c[2] >= 300; }).length;
            var muyLejos = d.celdas.filter(function (c) { return c[2] >= 500; }).length;
            var conNombre = d.verdes.filter(function (v) { return v.nombre; }).length;
            var max = Math.max.apply(null, d.celdas.map(function (c) { return c[2]; }));
            var tarjeta = function (ico, num, txt) { return '<div class="tarjeta"><h3><i class="fas ' + ico + '"></i> ' + num + '</h3><p>' + txt + '</p></div>'; };
            $('#cifras').innerHTML =
                tarjeta('fa-tree', d.verdes.length, 'áreas verdes públicas registradas en OpenStreetMap (' + conNombre + ' con nombre).') +
                tarjeta('fa-person-walking', Math.round((lejos / total) * 100) + ' %', 'de la comuna está a 300 m o más del área verde más cercana.') +
                tarjeta('fa-triangle-exclamation', Math.round((muyLejos / total) * 100) + ' %', 'está a 500 m o más: zonas sin refugio de sombra cerca.') +
                tarjeta('fa-ruler', Math.round(max / 10) * 10 + ' m', 'es la mayor distancia en línea recta a un área verde dentro de la comuna.');
            marcar(pasos.indexOf($('#cifras').closest('.paso')));
        }).catch(function () { $('#cifras').textContent = 'No se pudieron cargar los datos.'; });
    }

    document.addEventListener('paso', function (e) {
        var p = e.detail;
        if ($('#mapaRefugio', p)) { iniciarMapa(); setTimeout(encuadrar, 60); }
        if ($('#cifras', p)) pintarCifras();
        if ($('#certCanvas', p)) dibujarCertificado();
    });

    // ── Ejercicio: plan de calor ────────────────────────────────────────
    $('#btnPlan').addEventListener('click', function () {
        var items = $$('#checksPlan input:checked').map(function (c) { return c.dataset.plan; });
        var caja = $('#miPlan');
        caja.hidden = false;
        if (!items.length) { caja.innerHTML = '<p>Marca al menos una acción para armar tu plan.</p>'; return; }
        caja.innerHTML = '<h2 style="margin-top:0">Mi plan de calor</h2><ol></ol><button class="btn" type="button" onclick="window.print()"><i class="fas fa-print"></i> Imprimir</button>';
        items.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; $('ol', caja).appendChild(li); });
        marcar(pasos.indexOf(caja.closest('.paso')));
    });

    // ── Foro ────────────────────────────────────────────────────────────
    function agregarPost(txt) {
        var div = document.createElement('div');
        div.className = 'post';
        div.innerHTML = '<b>Tú</b><small>ahora</small><p></p>';
        $('p', div).textContent = txt;
        $('#foro').appendChild(div);
    }
    (estado.foro || []).forEach(agregarPost);
    $('#btnForo').addEventListener('click', function () {
        var t = $('#txtForo').value.trim();
        if (!t) { $('#txtForo').focus(); return; }
        estado.foro = (estado.foro || []).concat(t);
        agregarPost(t); $('#txtForo').value = '';
        marcar(pasos.indexOf($('#foro').closest('.paso')));
    });

    // ── Trabajo breve ───────────────────────────────────────────────────
    var txtT = $('#txtTrabajo'), btnT = $('#btnTrabajo');
    if (estado.trabajo) { txtT.value = estado.trabajo; $('#resTrabajo').textContent = 'Entregado. Puedes editarlo y volver a entregar.'; $('#resTrabajo').className = 'resultado ok'; }
    function contar() { $('#cuentaTrabajo').textContent = txtT.value.trim().length; btnT.disabled = txtT.value.trim().length < 120; }
    txtT.addEventListener('input', contar); contar();
    btnT.addEventListener('click', function () {
        estado.trabajo = txtT.value.trim();
        $('#resTrabajo').className = 'resultado ok';
        $('#resTrabajo').textContent = '¡Entregado! En el curso real, un tutor lo revisa y te comenta.';
        marcar(pasos.indexOf(txtT.closest('.paso')));
    });

    // ── Certificado ─────────────────────────────────────────────────────
    var lienzo = $('#certCanvas'), txtNombre = $('#txtNombre'), btnCert = $('#btnCert');
    if (estado.nombre) txtNombre.value = estado.nombre;
    function codigo(texto) { // FNV-1a: código corto para identificar el certificado del demo
        var h = 0x811c9dc5;
        for (var i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
        var s = h.toString(16).toUpperCase().padStart(8, '0');
        return 'GEO-' + s.slice(0, 4) + '-' + s.slice(4);
    }
    function fechaLarga(d) { return d.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }); }
    function dibujarCertificado() {
        var c = lienzo.getContext('2d'), W = lienzo.width, H = lienzo.height;
        var nombre = txtNombre.value.trim();
        estado.fechaCert = estado.fechaCert || new Date().toISOString();
        var fecha = new Date(estado.fechaCert), nota = estado.notas.final || 0;
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
        c.strokeStyle = '#2e8b3a'; c.lineWidth = 14; c.strokeRect(40, 40, W - 80, H - 80);
        c.strokeStyle = '#a5d6a7'; c.lineWidth = 3; c.strokeRect(70, 70, W - 140, H - 140);
        c.textAlign = 'center'; c.fillStyle = '#13221a';
        c.font = '700 54px "Space Grotesk", sans-serif'; c.fillText('Geopolis · Academia', W / 2, 190);
        c.fillStyle = '#2e8b3a'; c.font = '600 34px "Space Grotesk", sans-serif'; c.fillText('CERTIFICADO DE APROBACIÓN', W / 2, 260);
        c.fillStyle = '#4d5f55'; c.font = '400 32px Inter, sans-serif'; c.fillText('Se certifica que', W / 2, 380);
        c.fillStyle = '#13221a'; c.font = '700 74px "Space Grotesk", sans-serif'; c.fillText(nombre || 'Tu nombre aquí', W / 2, 480, W - 260);
        c.fillStyle = '#4d5f55'; c.font = '400 32px Inter, sans-serif';
        c.fillText('aprobó el módulo de ejemplo', W / 2, 570);
        c.fillStyle = '#13221a'; c.font = '600 44px "Space Grotesk", sans-serif'; c.fillText('«El calor en tu barrio»', W / 2, 640);
        c.fillStyle = '#4d5f55'; c.font = '400 30px Inter, sans-serif';
        c.fillText('con ' + nota + ' % en la evaluación final · ' + fechaLarga(fecha), W / 2, 720);
        c.font = '400 24px "JetBrains Mono", monospace'; c.fillText('Código: ' + codigo(nombre + '|' + estado.fechaCert + '|' + nota), W / 2, 900);
        c.save(); c.translate(W / 2, H / 2); c.rotate(-0.35); c.fillStyle = 'rgba(192,57,43,.13)'; c.font = '700 150px "Space Grotesk", sans-serif'; c.fillText('DEMO', 0, 50); c.restore();
        c.fillStyle = '#b54708'; c.font = '600 24px Inter, sans-serif'; c.fillText('Certificado de demostración, sin validez oficial', W / 2, 990);
        btnCert.disabled = nombre.length < 3;
    }
    txtNombre.addEventListener('input', function () { estado.nombre = txtNombre.value.trim(); guardar(); dibujarCertificado(); });
    btnCert.addEventListener('click', function () {
        dibujarCertificado();
        var a = document.createElement('a');
        a.download = 'certificado-geopolis-demo.png';
        a.href = lienzo.toDataURL('image/png');
        a.click();
        marcar(pasos.indexOf(lienzo.closest('.paso')));
        if (enLMS) Scorm.estado('passed');
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!pasos[estado.actual].hidden && $('#certCanvas', pasos[estado.actual])) dibujarCertificado(); });

    // ── Arranque ────────────────────────────────────────────────────────
    if (bloqueado(estado.actual)) estado.actual = 0;
    irA(estado.actual, true);
})();
