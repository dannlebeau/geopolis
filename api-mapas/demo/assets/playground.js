/*
 * Playground del demo API de Mapas: mapa base vectorial, autocompletado, geocodificación directa e inversa,
 * zona horaria, rutas y matriz. Cada respuesta se muestra en formato abierto (la del servidor) y en formato
 * compatible con las APIs comerciales (assets/formatos.js).
 *
 * Usa servidores públicos de prueba: Photon (geocodificación), OSRM de FOSSGIS (rutas y matriz) y
 * OpenFreeMap (teselas). Las peticiones se espacian (autocompletado tras 300 ms sin escribir) por cortesía.
 */
(function () {
    'use strict';

    var $ = function (s, r) { return (r || document).querySelector(s); };
    var F = window.Formatos;
    var PHOTON = 'https://photon.komoot.io';
    var OSRM = 'https://routing.openstreetmap.de/routed-';
    var ESTILOS = 'https://tiles.openfreemap.org/styles/';
    // Caja que cubre Chile continental, insular y Rapa Nui; lo que caiga fuera de Chile se descarta después.
    var CAJA_CHILE = '-110,-56.6,-66.2,-17.4';
    var nf = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 5 });

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    // ── Contador de llamadas ────────────────────────────────────────────
    var CONTADORES = [['mapa', 'Cargas de mapa'], ['autocompletado', 'Autocompletado'], ['geocodificacion', 'Geocodificación'], ['inversa', 'Geocodificación inversa'],
        ['zona', 'Zona horaria'], ['rutas', 'Rutas'], ['matriz', 'Matriz (elementos)']];
    var cuenta = {};
    function contar(tipo, n) { cuenta[tipo] = (cuenta[tipo] || 0) + (n || 1); pintarContador(); }
    function pintarContador() {
        var c = $('#contador'); c.textContent = '';
        CONTADORES.forEach(function (x) {
            var d = document.createElement('div');
            var s = document.createElement('span'); s.textContent = x[1];
            var b = document.createElement('b'); b.textContent = cuenta[x[0]] || 0;
            d.append(s, b); c.append(d);
        });
    }
    pintarContador();

    // ── Peticiones ──────────────────────────────────────────────────────
    var pendientes = 0;
    function pedir(url, signal) {
        pendientes++; $('#cargando').hidden = false;
        return fetch(url, { signal: signal }).then(function (r) {
            if (!r.ok) throw new Error('El servidor de prueba respondió HTTP ' + r.status + '. Intenta de nuevo en un momento.');
            return r.json();
        }, function (e) {
            if (e.name === 'AbortError') throw e;
            throw new Error('El servidor de prueba no respondió. Intenta de nuevo en un momento.');
        }).finally(function () { pendientes--; $('#cargando').hidden = pendientes === 0; });
    }

    // ── Panel de respuesta ──────────────────────────────────────────────
    var ultima = null, formato = 'compatible';
    function resaltar(txt) {
        return esc(txt).replace(/(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|(-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b)/gi, function (m, cadena, dosPuntos, numero) {
            if (cadena) return dosPuntos ? '<span class="k">' + cadena + '</span>' + dosPuntos : '<span class="s">' + cadena + '</span>';
            return '<span class="n">' + numero + '</span>';
        });
    }
    function pintarRespuesta() {
        var p = $('#peticion'), pre = $('#json');
        if (!ultima) return;
        var r = ultima[formato];
        var txt = JSON.stringify(r.datos, null, 2);
        if (txt.length > 20000) txt = txt.slice(0, 20000) + '\n… (recortado para mostrarlo aquí)';
        pre.innerHTML = resaltar(txt);
        pre.scrollTop = 0;
        if (formato === 'compatible') {
            p.innerHTML = '<b>GET</b> https://{servidor}' + esc(r.peticion) + '<br>Misma ruta y parámetros que la API comercial: solo cambian el servidor y la clave.';
        } else {
            p.innerHTML = '<b>GET</b> <a target="_blank" rel="noopener" href="' + esc(r.peticion) + '">' + esc(r.peticion) + '</a><br>' + esc(r.nota || 'Servidor público de prueba.');
        }
        $('#btnCopiar').disabled = false;
    }
    function mostrar(respuesta) { ultima = respuesta; pintarRespuesta(); }
    document.querySelectorAll('[data-formato]').forEach(function (b) {
        b.addEventListener('click', function () {
            formato = b.dataset.formato;
            document.querySelectorAll('[data-formato]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
            pintarRespuesta();
        });
    });
    $('#btnCopiar').addEventListener('click', function () {
        if (!ultima) return;
        var b = $('#btnCopiar');
        navigator.clipboard.writeText(JSON.stringify(ultima[formato].datos, null, 2)).then(function () {
            b.innerHTML = '<i class="fas fa-check"></i> Copiado'; setTimeout(function () { b.innerHTML = '<i class="fas fa-copy"></i> Copiar JSON'; }, 1500);
        }, function () { b.textContent = 'No se pudo copiar'; });
    });

    // ── Mapa ────────────────────────────────────────────────────────────
    var estilo = 'auto';
    function urlEstilo() {
        var e = estilo === 'auto' ? (window.esTemaOscuro() ? 'dark' : 'positron') : estilo;
        return ESTILOS + e;
    }
    var mapa;
    try {
        mapa = new maplibregl.Map({
            container: 'mapa', style: urlEstilo(), center: [-70.65, -33.45], zoom: 11,
            preserveDrawingBuffer: true, attributionControl: { compact: true }
        });
    } catch (e) {
        $('#mapa').innerHTML = '<p class="aviso mal" style="margin:2rem">El navegador no pudo iniciar el mapa (necesita WebGL). Las búsquedas siguen funcionando.</p>';
        console.error('Mapa:', e);
    }
    if (mapa) {
        mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
        mapa.once('load', function () { contar('mapa'); });
        mapa.on('style.load', ponerCapas);
        // El estilo «A color» de OpenFreeMap usa un patrón que no viene en su set de íconos: se entrega vacío.
        mapa.on('styleimagemissing', function (e) {
            if (!mapa.hasImage(e.id)) mapa.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) });
        });
        document.addEventListener('cambio-tema', function () { if (estilo === 'auto') mapa.setStyle(urlEstilo()); });
    }

    // La línea de la ruta vive en el estilo: hay que volver a ponerla cada vez que el estilo cambia.
    var lineaRuta = { type: 'FeatureCollection', features: [] };
    function ponerCapas() {
        if (mapa.getSource('ruta')) return;
        mapa.addSource('ruta', { type: 'geojson', data: lineaRuta });
        mapa.addLayer({ id: 'ruta-borde', type: 'line', source: 'ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 8, 'line-opacity': 0.9 } });
        mapa.addLayer({ id: 'ruta', type: 'line', source: 'ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#2f6fd0', 'line-width': 5 } });
        verCapas();
    }
    function ponerLinea(coords) {
        lineaRuta = { type: 'FeatureCollection', features: coords ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } }] : [] };
        if (mapa && mapa.getSource('ruta')) mapa.getSource('ruta').setData(lineaRuta);
    }

    function marcador(clase, texto, lngLat, arrastrable) {
        if (!mapa) return null;
        var el = document.createElement('div');
        el.className = 'marcador ' + (clase || '');
        el.textContent = texto || '';
        return new maplibregl.Marker({ element: el, draggable: !!arrastrable }).setLngLat(lngLat).addTo(mapa);
    }
    function encuadrar(puntos, zoomMax) {
        if (!mapa || !puntos.length) return;
        if (puntos.length === 1) { mapa.flyTo({ center: puntos[0], zoom: zoomMax || 16 }); return; }
        var b = new maplibregl.LngLatBounds(puntos[0], puntos[0]);
        puntos.forEach(function (p) { b.extend(p); });
        mapa.fitBounds(b, { padding: 60, maxZoom: zoomMax || 16 });
    }

    // ── Pestañas ────────────────────────────────────────────────────────
    var modo = 'buscar';
    var tabs = [].slice.call(document.querySelectorAll('[role=tab]'));
    function activar(tab) {
        tabs.forEach(function (t) {
            var si = t === tab;
            t.setAttribute('aria-selected', String(si)); t.tabIndex = si ? 0 : -1;
            $('#' + t.getAttribute('aria-controls')).hidden = !si;
        });
        modo = tab.id.replace('tab-', '');
        if (popup) popup.remove();
        verCapas();
    }
    tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { activar(t); });
        t.addEventListener('keydown', function (e) {
            var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (!d) return;
            var sig = tabs[(i + d + tabs.length) % tabs.length]; sig.focus(); activar(sig);
        });
    });
    // Cada pestaña muestra solo lo suyo en el mapa.
    function verCapas() {
        var ver = function (m, si) { if (m) m.getElement().style.display = si ? '' : 'none'; };
        ver(mBusqueda, modo === 'buscar' || modo === 'mapa');
        ver(ruta.mA, modo === 'rutas'); ver(ruta.mB, modo === 'rutas');
        puntos.forEach(function (p) { ver(p.m, modo === 'matriz'); });
        if (mapa && mapa.getLayer('ruta')) {
            ['ruta', 'ruta-borde'].forEach(function (id) { mapa.setLayoutProperty(id, 'visibility', modo === 'rutas' ? 'visible' : 'none'); });
        }
    }

    // ── Autocompletado (combobox ARIA) ──────────────────────────────────
    var nCombo = 0;
    function enChile(f) { return (f.properties || {}).countrycode === 'CL'; }
    function urlBusqueda(q, limite) {
        var c = mapa ? mapa.getCenter() : { lat: -33.45, lng: -70.65 };
        // lang=default: nombres locales de OpenStreetMap, sin importar el idioma del navegador.
        return PHOTON + '/api/?' + new URLSearchParams({ q: q, limit: String(limite), lang: 'default', bbox: CAJA_CHILE, lat: c.lat.toFixed(4), lon: c.lng.toFixed(4) });
    }
    function chipPrecision(p) {
        var pr = F.precision(p);
        return '<span class="chip ' + (pr.nivel === 3 ? 'ok' : pr.nivel === 2 ? 'acento' : 'alerta') + '">' + pr.texto + '</span>';
    }

    function combo(caja, alElegir) {
        var input = $('input', caja), lista = document.createElement('ul'), id = 'sug' + (++nCombo);
        lista.className = 'sugerencias'; lista.id = id; lista.setAttribute('role', 'listbox'); lista.hidden = true;
        caja.append(lista);
        input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list');
        input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-controls', id);
        var items = [], activo = -1, espera = null, ctrl = null, ultimaUrl = '', ultimaFc = null;

        function cerrar() { lista.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); activo = -1; }
        function marcar(i) {
            activo = i;
            [].forEach.call(lista.children, function (li, k) { li.setAttribute('aria-selected', String(k === i)); });
            if (i >= 0 && lista.children[i]) { input.setAttribute('aria-activedescendant', lista.children[i].id); lista.children[i].scrollIntoView({ block: 'nearest' }); }
        }
        function pintar(fc) {
            items = fc.features;
            lista.textContent = '';
            if (!items.length) {
                lista.innerHTML = '<li class="vacio" role="option" aria-disabled="true">Sin resultados en Chile. Prueba agregando la comuna, por ejemplo «Moneda 1160, Santiago».</li>';
            }
            items.forEach(function (f, i) {
                var p = f.properties, s = F.partesSugerencia(p);
                var li = document.createElement('li');
                li.id = id + '-' + i; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false');
                li.innerHTML = esc(s.principal) + ' ' + chipPrecision(p) + '<span class="s-sub">' + esc(s.secundario) + '</span>';
                li.addEventListener('mousedown', function (e) { e.preventDefault(); elegir(i); });
                lista.append(li);
            });
            lista.hidden = false; input.setAttribute('aria-expanded', 'true'); activo = -1;
        }
        function elegir(i) {
            var f = items[i]; if (!f) return;
            input.value = F.direccion(f.properties).replace(/, Chile$/, '');
            cerrar();
            alElegir(f, { url: ultimaUrl, fc: ultimaFc, texto: input.value });
        }
        function buscar(q) {
            if (ctrl) ctrl.abort();
            ctrl = new AbortController();
            var url = urlBusqueda(q, 10);
            contar('autocompletado');
            return pedir(url, ctrl.signal).then(function (fc) {
                var filtrado = { type: 'FeatureCollection', features: fc.features.filter(enChile).slice(0, 6) };
                ultimaUrl = url; ultimaFc = filtrado;
                pintar(filtrado);
                mostrar({
                    compatible: { peticion: '/maps/api/place/autocomplete/json?input=' + encodeURIComponent(q) + '&components=country:cl&key=TU_CLAVE', datos: F.autocompletado(filtrado) },
                    abierto: { peticion: url, datos: fc, nota: 'Servidor público de prueba (Photon). Se descartan los resultados fuera de Chile.' }
                });
            }, function (e) { if (e.name !== 'AbortError') { lista.innerHTML = '<li class="vacio" role="option" aria-disabled="true">' + esc(e.message) + '</li>'; lista.hidden = false; } });
        }
        input.addEventListener('input', function () {
            clearTimeout(espera);
            var q = input.value.trim();
            if (q.length < 3) { if (ctrl) ctrl.abort(); cerrar(); return; }
            espera = setTimeout(function () { buscar(q); }, 300);
        });
        input.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowDown' && !lista.hidden) { e.preventDefault(); marcar(Math.min(items.length - 1, activo + 1)); }
            else if (e.key === 'ArrowUp' && !lista.hidden) { e.preventDefault(); marcar(Math.max(0, activo - 1)); }
            else if (e.key === 'Escape') { cerrar(); }
            else if (e.key === 'Enter') {
                e.preventDefault();
                if (!lista.hidden && activo >= 0) return elegir(activo);
                var q = input.value.trim();
                if (q.length < 3) return;
                // Enter sin elegir: geocodificación completa y se toma el mejor resultado.
                clearTimeout(espera); if (ctrl) ctrl.abort();
                ctrl = new AbortController();
                var url = urlBusqueda(q, 5);
                contar('geocodificacion');
                pedir(url, ctrl.signal).then(function (fc) {
                    var filtrado = { type: 'FeatureCollection', features: fc.features.filter(enChile) };
                    ultimaUrl = url; ultimaFc = filtrado; items = filtrado.features;
                    if (!items.length) { pintar(filtrado); return; }
                    cerrar();
                    alElegir(items[0], { url: url, fc: filtrado, texto: q, geocodificacion: true });
                }, function (e2) { if (e2.name !== 'AbortError') { lista.innerHTML = '<li class="vacio">' + esc(e2.message) + '</li>'; lista.hidden = false; } });
            }
        });
        input.addEventListener('blur', function () { setTimeout(cerrar, 120); });
        return { input: input };
    }

    // ── Buscar e inversa ────────────────────────────────────────────────
    var mBusqueda = null, popup = null;
    function lngLatDe(f) { return [f.geometry.coordinates[0], f.geometry.coordinates[1]]; }

    function tarjetaLugar(f, extra) {
        var p = f.properties, s = F.partesSugerencia(p), ll = lngLatDe(f);
        var zona = F.zonaChile(ll[0], p.state, p.countrycode);
        var tz = zona ? F.zonaHoraria(zona, new Date()) : null;
        if (tz) contar('zona');
        var off = tz ? (tz.rawOffset + tz.dstOffset) / 3600 : 0;
        var html = '<h3>' + esc(s.principal || 'Punto sin nombre') + ' ' + chipPrecision(p) + '</h3>' +
            '<div>' + esc(F.direccion(p)) + '</div><dl>' +
            '<dt>Coordenadas</dt><dd class="mono">' + nf.format(ll[1]) + ', ' + nf.format(ll[0]) + '</dd>' +
            (p.city ? '<dt>Comuna</dt><dd>' + esc(p.city) + '</dd>' : '') +
            (p.state ? '<dt>Región</dt><dd>' + esc(p.state) + '</dd>' : '') +
            (tz ? '<dt>Zona horaria</dt><dd>' + esc(zona) + ' (UTC' + (off < 0 ? '−' : '+') + Math.abs(off) + ') · son las ' + new Intl.DateTimeFormat('es-CL', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()) + '</dd>' : '') +
            (extra || '') + '</dl>';
        if (tz) html += '<div class="acciones-fila"><button class="btn chico" type="button" data-ver-zona><i class="fas fa-clock"></i> Ver respuesta de zona horaria</button></div>';
        var caja = $('#resBuscar');
        caja.innerHTML = html; caja.hidden = false;
        var b = $('[data-ver-zona]', caja);
        if (b) b.addEventListener('click', function () {
            var ts = Math.floor(Date.now() / 1000);
            mostrar({
                compatible: { peticion: '/maps/api/timezone/json?location=' + ll[1].toFixed(5) + ',' + ll[0].toFixed(5) + '&timestamp=' + ts + '&key=TU_CLAVE', datos: tz },
                abierto: { peticion: 'https://www.iana.org/time-zones', datos: { zona: zona, region: p.state || null, desfase_segundos: tz.rawOffset + tz.dstOffset }, nota: 'Calculada con la base de zonas horarias IANA; Magallanes y Rapa Nui tienen zona propia.' }
            });
        });
    }

    function ponerBusqueda(f) {
        var ll = lngLatDe(f);
        if (mBusqueda) mBusqueda.remove();
        mBusqueda = marcador('', '', ll, false);
        var e = f.properties.extent;
        if (e && mapa) mapa.fitBounds([[e[0], e[3]], [e[2], e[1]]], { padding: 60, maxZoom: 17 });
        else encuadrar([ll], 16);
        verCapas();
    }

    combo($('[data-combo=buscar]'), function (f, ctx) {
        ponerBusqueda(f);
        tarjetaLugar(f);
        var fc1 = { type: 'FeatureCollection', features: [f] };
        mostrar(ctx.geocodificacion ? {
            compatible: { peticion: '/maps/api/geocode/json?address=' + encodeURIComponent(ctx.texto) + '&components=country:cl&key=TU_CLAVE', datos: F.geocodificacion(ctx.fc) },
            abierto: { peticion: ctx.url, datos: ctx.fc, nota: 'Servidor público de prueba (Photon). Se descartan los resultados fuera de Chile.' }
        } : {
            // Al elegir una sugerencia no hay llamada nueva: se muestra el resultado como lo daría la geocodificación por place_id.
            compatible: { peticion: '/maps/api/geocode/json?place_id=' + encodeURIComponent('osm:' + f.properties.osm_type + f.properties.osm_id) + '&key=TU_CLAVE', datos: F.geocodificacion(fc1) },
            abierto: { peticion: ctx.url, datos: fc1, nota: 'La sugerencia elegida, tal como llegó en el autocompletado: no se hizo otra llamada.' }
        });
    });
    $('#frmBuscar').addEventListener('submit', function (e) { e.preventDefault(); });

    var ctrlInversa = null;
    function inversa(lngLat) {
        if (ctrlInversa) ctrlInversa.abort();
        ctrlInversa = new AbortController();
        var url = PHOTON + '/reverse?' + new URLSearchParams({ lon: lngLat[0].toFixed(6), lat: lngLat[1].toFixed(6), limit: '1', lang: 'default' });
        contar('inversa');
        return pedir(url, ctrlInversa.signal).then(function (fc) {
            return { url: url, fc: fc, f: fc.features && fc.features[0] };
        });
    }
    function distanciaM(a, b) {
        var R = 6371000, r = Math.PI / 180, dLat = (b[1] - a[1]) * r, dLng = (b[0] - a[0]) * r;
        var h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLng / 2) ** 2;
        return 2 * R * Math.asin(Math.sqrt(h));
    }
    function clicBuscar(ll) {
        inversa(ll).then(function (r) {
            if (!r.f) { $('#resBuscar').innerHTML = '<p>No hay una dirección conocida cerca de ese punto.</p>'; $('#resBuscar').hidden = false; return; }
            var pt = lngLatDe(r.f);
            if (mBusqueda) mBusqueda.remove();
            mBusqueda = marcador('', '', ll, false);
            verCapas();
            tarjetaLugar(r.f, '<dt>Distancia</dt><dd>' + F.textoDistancia(distanciaM(ll, pt)) + ' entre el punto tocado y la dirección</dd>');
            $('#txtBuscar').value = '';
            mostrar({
                compatible: { peticion: '/maps/api/geocode/json?latlng=' + ll[1].toFixed(6) + ',' + ll[0].toFixed(6) + '&key=TU_CLAVE', datos: F.geocodificacion(r.fc) },
                abierto: { peticion: r.url, datos: r.fc }
            });
        }, function (e) { if (e.name !== 'AbortError') { $('#resBuscar').innerHTML = '<p class="error">' + esc(e.message) + '</p>'; $('#resBuscar').hidden = false; } });
    }

    // ── Rutas ───────────────────────────────────────────────────────────
    var ruta = { perfil: 'car', A: null, B: null, mA: null, mB: null };
    var MODOS = { car: 'driving', foot: 'walking', bike: 'bicycling' };
    var ctrlRuta = null;

    function fijar(cual, lngLat, nombre) {
        ruta[cual] = { lngLat: lngLat, nombre: nombre || nf.format(lngLat[1]) + ', ' + nf.format(lngLat[0]) };
        var m = 'm' + cual;
        if (ruta[m]) ruta[m].setLngLat(lngLat);
        else if (mapa) {
            ruta[m] = marcador(cual === 'B' ? 'b' : '', cual, lngLat, true);
            ruta[m].on('dragend', function () {
                var p = ruta[m].getLngLat(), ll = [p.lng, p.lat];
                ruta[cual].lngLat = ll;
                nombrar(cual, ll);
                calcularRuta();
            });
        }
        $(cual === 'A' ? '#txtOrigen' : '#txtDestino').value = ruta[cual].nombre;
        verCapas();
    }
    // El nombre de un punto tocado sale de la geocodificación inversa; mientras tanto se muestran las coordenadas.
    function nombrar(cual, ll) {
        inversa(ll).then(function (r) {
            if (!r.f || !ruta[cual]) return;
            ruta[cual].nombre = F.direccion(r.f.properties).replace(/, Chile$/, '');
            $(cual === 'A' ? '#txtOrigen' : '#txtDestino').value = ruta[cual].nombre;
        }, function () { /* queda con las coordenadas */ });
    }

    function calcularRuta() {
        var caja = $('#resRuta');
        if (!ruta.A || !ruta.B) { ponerLinea(null); caja.hidden = true; return; }
        if (ctrlRuta) ctrlRuta.abort();
        ctrlRuta = new AbortController();
        var a = ruta.A.lngLat, b = ruta.B.lngLat;
        var url = OSRM + ruta.perfil + '/route/v1/driving/' + a[0].toFixed(6) + ',' + a[1].toFixed(6) + ';' + b[0].toFixed(6) + ',' + b[1].toFixed(6) + '?overview=full&geometries=polyline&steps=false';
        contar('rutas');
        pedir(url, ctrlRuta.signal).then(function (osrm) {
            var compat = F.rutas(osrm, ruta.A, ruta.B);
            mostrar({
                compatible: { peticion: '/maps/api/directions/json?origin=' + a[1].toFixed(6) + ',' + a[0].toFixed(6) + '&destination=' + b[1].toFixed(6) + ',' + b[0].toFixed(6) + '&mode=' + MODOS[ruta.perfil] + '&key=TU_CLAVE', datos: compat },
                abierto: { peticion: url, datos: osrm, nota: 'Servidor público de prueba (OSRM de FOSSGIS).' }
            });
            if (compat.status !== 'OK') { ponerLinea(null); caja.innerHTML = '<p>No se encontró una ruta entre esos puntos.</p>'; caja.hidden = false; return; }
            var pts = F.decodificarPolilinea(osrm.routes[0].geometry).map(function (p) { return [p[1], p[0]]; });
            ponerLinea(pts);
            encuadrar(pts, 16);
            var leg = compat.routes[0].legs[0];
            caja.innerHTML = '<div class="cifras"><div><strong>' + esc(leg.duration.text) + '</strong><span>' + { car: 'en auto', foot: 'a pie', bike: 'en bicicleta' }[ruta.perfil] + '</span></div>' +
                '<div><strong>' + esc(leg.distance.text) + '</strong><span>de recorrido</span></div></div>' +
                '<p style="font-size:.76rem;color:var(--muted);margin-top:.4rem">Arrastra A o B en el mapa para cambiar el recorrido. Tiempos sin tráfico.</p>';
            caja.hidden = false;
        }, function (e) { if (e.name !== 'AbortError') { caja.innerHTML = '<p class="error">' + esc(e.message) + '</p>'; caja.hidden = false; } });
    }

    combo($('[data-combo=origen]'), function (f) { fijar('A', lngLatDe(f), F.direccion(f.properties).replace(/, Chile$/, '')); if (!ruta.B) encuadrar([lngLatDe(f)], 15); calcularRuta(); });
    combo($('[data-combo=destino]'), function (f) { fijar('B', lngLatDe(f), F.direccion(f.properties).replace(/, Chile$/, '')); calcularRuta(); });
    document.querySelectorAll('[data-perfil]').forEach(function (b) {
        b.addEventListener('click', function () {
            ruta.perfil = b.dataset.perfil;
            document.querySelectorAll('[data-perfil]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
            calcularRuta();
        });
    });
    $('#btnInvertir').addEventListener('click', function () {
        if (!ruta.A && !ruta.B) return;
        var A = ruta.A, B = ruta.B;
        ruta.A = null; ruta.B = null;
        if (B) fijar('A', B.lngLat, B.nombre); else { if (ruta.mA) { ruta.mA.remove(); ruta.mA = null; } $('#txtOrigen').value = ''; }
        if (A) fijar('B', A.lngLat, A.nombre); else { if (ruta.mB) { ruta.mB.remove(); ruta.mB = null; } $('#txtDestino').value = ''; }
        calcularRuta();
    });
    function limpiarRuta() {
        ['A', 'B'].forEach(function (c) { ruta[c] = null; if (ruta['m' + c]) { ruta['m' + c].remove(); ruta['m' + c] = null; } });
        $('#txtOrigen').value = ''; $('#txtDestino').value = '';
        ponerLinea(null); $('#resRuta').hidden = true;
    }
    $('#btnLimpiarRuta').addEventListener('click', limpiarRuta);
    function clicRuta(ll) {
        if (!ruta.A || (ruta.A && ruta.B)) { if (ruta.A && ruta.B) limpiarRuta(); fijar('A', ll); nombrar('A', ll); return; }
        fijar('B', ll); nombrar('B', ll); calcularRuta();
    }

    // ── Matriz ──────────────────────────────────────────────────────────
    var puntos = [], LETRAS = 'ABCDEF', ctrlMatriz = null;
    var EJEMPLO = [
        { ll: [-70.6505, -33.4378], nombre: 'Plaza de Armas, Santiago' },
        { ll: [-70.6790, -33.4514], nombre: 'Estación Central' },
        { ll: [-70.5975, -33.4569], nombre: 'Plaza Ñuñoa' },
        { ll: [-70.6065, -33.4175], nombre: 'Costanera Center, Providencia' }
    ];
    function pintarPuntos() {
        var ul = $('#listaPuntos'); ul.textContent = '';
        puntos.forEach(function (p, i) {
            p.letra = LETRAS[i];
            if (p.m) p.m.getElement().textContent = p.letra;
            var li = document.createElement('li');
            li.innerHTML = '<span class="letra" style="background:#2f6fd0;color:#fff"></span><span style="flex:1"></span><button class="capa-quitar btn chico" type="button" aria-label="Quitar punto"><i class="fas fa-xmark"></i></button>';
            li.children[0].textContent = p.letra; li.children[1].textContent = p.nombre;
            li.children[2].addEventListener('click', function () { if (p.m) p.m.remove(); puntos.splice(puntos.indexOf(p), 1); pintarPuntos(); calcularMatriz(); });
            ul.append(li);
        });
    }
    function agregarPunto(ll, nombre) {
        if (puntos.length >= 6) { $('#resMatriz').innerHTML = '<p class="error">Máximo 6 puntos en la demo. Quita uno para agregar otro.</p>'; return null; }
        var p = { ll: ll, nombre: nombre || nf.format(ll[1]) + ', ' + nf.format(ll[0]) };
        p.m = marcador('punto', '', ll, false);
        puntos.push(p);
        pintarPuntos(); verCapas();
        return p;
    }
    function calcularMatriz() {
        var caja = $('#resMatriz');
        if (puntos.length < 2) { caja.innerHTML = puntos.length ? '<p class="ayuda" style="margin-top:.6rem">Agrega al menos otro punto.</p>' : ''; return; }
        if (ctrlMatriz) ctrlMatriz.abort();
        ctrlMatriz = new AbortController();
        var coords = puntos.map(function (p) { return p.ll[0].toFixed(6) + ',' + p.ll[1].toFixed(6); }).join(';');
        var url = OSRM + 'car/table/v1/driving/' + coords + '?annotations=duration,distance';
        contar('matriz', puntos.length * puntos.length);
        pedir(url, ctrlMatriz.signal).then(function (osrm) {
            var nombres = puntos.map(function (p) { return p.nombre; });
            var compat = F.matriz(osrm, nombres);
            var latlng = puntos.map(function (p) { return p.ll[1].toFixed(5) + ',' + p.ll[0].toFixed(5); }).join('|');
            mostrar({
                compatible: { peticion: '/maps/api/distancematrix/json?origins=' + latlng + '&destinations=' + latlng + '&mode=driving&key=TU_CLAVE', datos: compat },
                abierto: { peticion: url, datos: osrm, nota: 'Servidor público de prueba (OSRM de FOSSGIS).' }
            });
            if (compat.status !== 'OK') { caja.innerHTML = '<p class="error">El servidor no pudo calcular la matriz.</p>'; return; }
            var h = '<table class="tabla-matriz"><caption class="sr">Tiempo y distancia en auto entre los puntos</caption><thead><tr><th scope="col"><span class="sr">Origen y destino</span></th>' +
                puntos.map(function (p) { return '<th scope="col">' + p.letra + '</th>'; }).join('') + '</tr></thead><tbody>';
            compat.rows.forEach(function (fila, i) {
                h += '<tr><th scope="row">' + puntos[i].letra + '</th>' + fila.elements.map(function (el, j) {
                    if (i === j) return '<td class="diag">—</td>';
                    if (el.status !== 'OK') return '<td>s/r</td>';
                    return '<td>' + esc(el.duration.text) + '<small>' + esc(el.distance.text) + '</small></td>';
                }).join('') + '</tr>';
            });
            caja.innerHTML = h + '</tbody></table><p style="font-size:.74rem;color:var(--muted);margin-top:.4rem">Filas: origen. Columnas: destino. En auto y sin tráfico; ida y vuelta pueden diferir por los sentidos de las calles. Esta llamada equivale a ' + (puntos.length * puntos.length) + ' elementos.</p>';
        }, function (e) { if (e.name !== 'AbortError') caja.innerHTML = '<p class="error">' + esc(e.message) + '</p>'; });
    }
    function limpiarMatriz() { puntos.forEach(function (p) { if (p.m) p.m.remove(); }); puntos = []; pintarPuntos(); $('#resMatriz').innerHTML = ''; }
    $('#btnLimpiarMatriz').addEventListener('click', limpiarMatriz);
    $('#btnEjemploMatriz').addEventListener('click', function () {
        limpiarMatriz();
        EJEMPLO.forEach(function (e) { agregarPunto(e.ll, e.nombre); });
        encuadrar(EJEMPLO.map(function (e) { return e.ll; }), 14);
        calcularMatriz();
    });
    function clicMatriz(ll) {
        var p = agregarPunto(ll);
        if (!p) return;
        inversa(ll).then(function (r) {
            if (r.f) { p.nombre = F.partesSugerencia(r.f.properties).principal || p.nombre; pintarPuntos(); }
        }, function () {}).finally(calcularMatriz);
    }

    // ── Mapa base ───────────────────────────────────────────────────────
    function pintarCodigo() {
        $('#codigoMapa').textContent = "const mapa = new maplibregl.Map({\n  container: 'mapa',\n  style: '" + urlEstilo() + "',\n  center: [-70.65, -33.45],\n  zoom: 11\n});";
    }
    pintarCodigo();
    document.addEventListener('cambio-tema', pintarCodigo);
    document.querySelectorAll('[data-estilo]').forEach(function (b) {
        b.addEventListener('click', function () {
            estilo = b.dataset.estilo;
            document.querySelectorAll('[data-estilo]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
            if (mapa) mapa.setStyle(urlEstilo());
            pintarCodigo();
        });
    });
    $('#btnImagen').addEventListener('click', function () {
        if (!mapa) return;
        mapa.once('render', function () {
            mapa.getCanvas().toBlob(function (blob) {
                if (!blob) return;
                var a = document.createElement('a');
                a.href = URL.createObjectURL(blob); a.download = 'mapa-geopolis.png';
                document.body.append(a); a.click(); a.remove();
                setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
            }, 'image/png');
        });
        mapa.triggerRepaint();
    });

    // ── Clic en el mapa según la pestaña ────────────────────────────────
    if (mapa) mapa.on('click', function (e) {
        var ll = [e.lngLat.lng, e.lngLat.lat];
        if (modo === 'rutas') clicRuta(ll);
        else if (modo === 'matriz') clicMatriz(ll);
        else clicBuscar(ll);
    });
})();
