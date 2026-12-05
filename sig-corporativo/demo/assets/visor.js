/*
 * Visor del demo SIG Corporativo: un mismo mapa consume servicios ArcGIS REST y estándares OGC.
 *
 * - Capas vectoriales (ArcGIS FeatureServer/MapServer y OGC API Features): se pide solo lo que
 *   cabe en la vista, con un margen, y simplificado según el zoom, como hace el visor de ArcGIS.
 *   Se vuelve a pedir cuando la vista sale de lo cargado o cambia el zoom.
 * - WMS: teselas de imagen; las capas se leen del GetCapabilities.
 * - Cada petición queda en el registro con su URL, estado, tamaño y tiempo.
 */
(function () {
    'use strict';

    var $ = function (s) { return document.querySelector(s); };
    var SBAP = 'https://services.arcgis.com/8NxRqxz24n3Tl3kM/arcgis/rest/services/SINAP/FeatureServer/0';
    var CAMPOS_SBAP = ['OBJECTID', 'Nombre', 'Categoría', 'Región', 'Año_Creac', 'Sup_Dec_ha', 'Norma_Crea'];
    var COLORES = {
        'Parque Nacional': '#2e8b3a',
        'Reserva Nacional': '#8ab83c',
        'Monumento Natural': '#c68a1f',
        'Santuario de la Naturaleza': '#7a5fb0',
        'Reserva Marina': '#2f8fc4',
        'Áreas de Conservación de MU': '#c0507e'
    };
    var COLOR_OTRO = '#6b7c72';
    var PALETA_EXTRA = ['#e0672c', '#2f8fc4', '#c0507e', '#8ab83c', '#7a5fb0'];
    var CHILE = [[-56, -76], [-17.5, -66]];
    var nf = new Intl.NumberFormat('es-CL');

    // ── Registro de consultas ───────────────────────────────────────────
    var lista = $('#registro'), pendientes = 0;
    function kb(n) { return n < 1024 ? n + ' B' : nf.format(Math.round(n / 1024)) + ' KB'; }
    function registrar(tipo, url, ok, detalle, ms) {
        var li = document.createElement('li');
        if (!ok) li.className = 'fallo';
        var cab = document.createElement('div'); cab.className = 'r-cab';
        var t = document.createElement('strong'); t.textContent = tipo;
        var d = document.createElement('span'); d.textContent = detalle;
        var m = document.createElement('span'); m.textContent = ms == null ? '' : Math.round(ms) + ' ms';
        cab.append(t, d, m);
        var a = document.createElement('a');
        a.href = url; a.target = '_blank'; a.rel = 'noopener';
        a.textContent = url.length > 140 ? url.slice(0, 137) + '…' : url;
        a.title = url;
        li.append(cab, a);
        lista.prepend(li);
        while (lista.children.length > 30) lista.lastChild.remove();
        return { li: li, d: d, a: a };
    }
    function cargando(delta) {
        pendientes = Math.max(0, pendientes + delta);
        $('#cargando').hidden = pendientes === 0;
    }

    // Pide una URL, la anota en el registro y devuelve JSON o texto. ArcGIS responde 200 con {error}, así que se revisa.
    function pedir(tipo, url, opciones) {
        opciones = opciones || {};
        var t0 = performance.now();
        cargando(1);
        return fetch(url, { signal: opciones.signal }).then(function (r) {
            return r.text().then(function (txt) {
                var ms = performance.now() - t0;
                if (!r.ok) { registrar(tipo, url, false, 'HTTP ' + r.status, ms); throw new Error('El servicio respondió HTTP ' + r.status); }
                var datos = txt;
                if (opciones.json) {
                    try { datos = JSON.parse(txt); } catch (e) { registrar(tipo, url, false, 'no es JSON', ms); throw new Error('La respuesta no es JSON'); }
                    if (datos && datos.error) {
                        var msg = datos.error.message || (datos.error.details || []).join(' ') || 'error ' + datos.error.code;
                        registrar(tipo, url, false, 'error ' + (datos.error.code || ''), ms);
                        throw new Error('El servicio respondió: ' + msg);
                    }
                }
                var extra = opciones.json && datos.features ? nf.format(datos.features.length) + ' entidades · ' : '';
                registrar(tipo, url, true, r.status + ' · ' + extra + kb(txt.length), ms);
                return datos;
            });
        }, function (e) {
            if (e.name !== 'AbortError') registrar(tipo, url, false, 'sin respuesta', performance.now() - t0);
            throw e.name === 'AbortError' ? e : new Error('No hubo respuesta (servidor caído o sin CORS)');
        }).finally(function () { cargando(-1); });
    }

    // ── Mapa ────────────────────────────────────────────────────────────
    // La vista va antes de cualquier capa: sin ella Leaflet no puede recortar los polígonos.
    var mapa = L.map('mapa', { zoomSnap: 0.25, preferCanvas: true }).setView([-37, -71], 4);
    mapa.createPane('relieve').style.zIndex = 250;
    var fondo = null;
    function ponerFondo() {
        if (fondo) mapa.removeLayer(fondo);
        var estilo = window.esTemaOscuro() ? 'World_Dark_Gray_Base' : 'World_Light_Gray_Base';
        fondo = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/' + estilo + '/MapServer/tile/{z}/{y}/{x}', {
            maxZoom: 19, maxNativeZoom: 16, attribution: 'Fondo: Esri'
        }).addTo(mapa);
        fondo.bringToBack();
    }
    ponerFondo();
    document.addEventListener('cambio-tema', ponerFondo);
    mapa.invalidateSize();
    mapa.fitBounds(CHILE);
    window.addEventListener('resize', function () { mapa.invalidateSize(); });

    var popup = L.popup({ maxWidth: 320 });
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function grados(z) { return 360 / (256 * Math.pow(2, z)); }

    // Encuadra un bbox [oeste, sur, este, norte] en grados, salvo que sea casi el mundo entero.
    function encuadrar(b) {
        if (!b || b.length < 4 || b.some(function (v) { return !isFinite(v); })) return;
        if (b[2] - b[0] > 300) return;
        mapa.fitBounds([[b[1], b[0]], [b[3], b[2]]], { maxZoom: 12 });
    }
    function extentA4326(ext) {
        if (!ext || !ext.spatialReference) return null;
        var wk = ext.spatialReference.latestWkid || ext.spatialReference.wkid;
        if (wk === 4326) return [ext.xmin, ext.ymin, ext.xmax, ext.ymax];
        if (wk === 3857 || wk === 102100) {
            var a = L.CRS.EPSG3857.unproject(L.point(ext.xmin, ext.ymin)), b = L.CRS.EPSG3857.unproject(L.point(ext.xmax, ext.ymax));
            return [a.lng, a.lat, b.lng, b.lat];
        }
        return null;
    }

    // ── Capa vectorial genérica, cargada por extensión ─────────────────
    // cfg: { tipo, url(bounds, zoom) -> URL, estilo(feature), popup(feature) -> html, alPedir(), alCargar(n, datos), alFallar(error) }
    function capaVectorial(cfg) {
        var capa = L.geoJSON(null, {
            style: function (f) { var c = cfg.estilo(f); return { color: c, weight: 1.2, fillColor: c, fillOpacity: 0.35 }; },
            pointToLayer: function (f, ll) { var c = cfg.estilo(f); return L.circleMarker(ll, { radius: 5, color: c, weight: 1.5, fillColor: c, fillOpacity: 0.7 }); },
            onEachFeature: function (f, l) {
                // Popup del mapa, no de la entidad: así no se cierra cuando la capa se recarga al mover la vista.
                l.on('click', function (e) { popup.setLatLng(e.latlng).setContent(cfg.popup(f)).openOn(mapa); });
            }
        });
        var cargado = null, zoomCargado = null, ctrl = null, activa = true;
        function cubre() {
            return cargado && zoomCargado != null && Math.abs(mapa.getZoom() - zoomCargado) < 1 && cargado.contains(mapa.getBounds());
        }
        function recargar(forzar) {
            if (!activa || (!forzar && cubre())) return Promise.resolve();
            if (ctrl) ctrl.abort();
            ctrl = new AbortController();
            var b = mapa.getBounds().pad(0.5), z = mapa.getZoom();
            var sur = Math.max(b.getSouth(), -89), norte = Math.min(b.getNorth(), 89);
            var oeste = Math.max(b.getWest(), -180), este = Math.min(b.getEast(), 180);
            var lim = L.latLngBounds([sur, oeste], [norte, este]);
            if (cfg.alPedir) cfg.alPedir();
            return pedir(cfg.tipo, cfg.url(lim, z), { json: true, signal: ctrl.signal }).then(function (datos) {
                capa.clearLayers();
                capa.addData(datos);
                cargado = lim; zoomCargado = z;
                if (cfg.alCargar) cfg.alCargar((datos.features || []).length, datos);
            }, function (e) {
                if (e.name === 'AbortError') return;
                if (cfg.alFallar) cfg.alFallar(e);
            });
        }
        var espera = null;
        mapa.on('moveend', function () { clearTimeout(espera); espera = setTimeout(function () { recargar(false); }, 250); });
        return {
            capa: capa,
            recargar: recargar,
            activar: function (si) {
                activa = si;
                if (si) { capa.addTo(mapa); recargar(false); } else { if (ctrl) ctrl.abort(); mapa.removeLayer(capa); }
            },
            olvidar: function () { cargado = null; },
            quitar: function () { activa = false; if (ctrl) ctrl.abort(); mapa.removeLayer(capa); }
        };
    }

    function urlArcgis(base, where, campos) {
        return function (b, z) {
            var p = new URLSearchParams({
                where: where(), outFields: campos, returnGeometry: 'true',
                geometry: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map(function (v) { return v.toFixed(4); }).join(','),
                geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects',
                outSR: '4326', maxAllowableOffset: grados(z).toPrecision(2), geometryPrecision: '5',
                resultRecordCount: '2000', f: 'geojson'
            });
            return base + '/query?' + p;
        };
    }

    // ArcGIS corta la respuesta en su máximo por consulta y lo marca; OGC API lo indica con numberMatched.
    function topeAlcanzado(d, n) {
        if (d.properties && d.properties.exceededTransferLimit) return true;
        return d.numberMatched != null && d.numberMatched > n;
    }
    var AVISO_TOPE = ' El servicio tiene más en esta vista: acerca el mapa para verlas todas.';

    function tablaAtributos(props, omitir) {
        var filas = Object.keys(props || {}).filter(function (k) { return !(omitir || []).includes(k) && props[k] !== null && props[k] !== ''; }).slice(0, 12);
        if (!filas.length) return '<p>Sin atributos.</p>';
        return '<table>' + filas.map(function (k) { return '<tr><td>' + esc(k) + '</td><td>' + esc(props[k]) + '</td></tr>'; }).join('') + '</table>';
    }

    // ── Áreas protegidas del SBAP (ArcGIS REST) ─────────────────────────
    var selCat = $('#selCategoria'), estadoSbap = $('#estadoSbap'), totales = {}, totalGeneral = 0;
    function whereSbap() { return selCat.value ? "Categoría = '" + selCat.value.replace(/'/g, "''") + "'" : '1=1'; }
    var sbap = capaVectorial({
        tipo: 'ArcGIS · query',
        url: urlArcgis(SBAP, whereSbap, CAMPOS_SBAP.join(',')),
        estilo: function (f) { return COLORES[f.properties['Categoría']] || COLOR_OTRO; },
        popup: function (f) {
            var p = f.properties;
            var sup = p.Sup_Dec_ha != null ? nf.format(Math.round(p.Sup_Dec_ha)) + ' ha' : 's/i';
            return '<h3>' + esc(p.Nombre) + '</h3><table>' +
                '<tr><td>Categoría</td><td>' + esc(p['Categoría']) + '</td></tr>' +
                '<tr><td>Región</td><td>' + esc(p['Región']) + '</td></tr>' +
                '<tr><td>Creación</td><td>' + esc(p['Año_Creac'] || 's/i') + '</td></tr>' +
                '<tr><td>Superficie</td><td>' + sup + ' (decreto)</td></tr>' +
                '<tr><td>Norma</td><td>' + esc(p.Norma_Crea || 's/i') + '</td></tr></table>' +
                '<p style="margin-top:.4rem"><a target="_blank" rel="noopener" href="' + SBAP + '/query?where=OBJECTID%3D' + encodeURIComponent(p.OBJECTID) + '&outFields=*&f=html">Ver el registro en el servicio</a></p>';
        },
        alCargar: function (n) {
            var total = selCat.value ? totales[selCat.value] : totalGeneral;
            estadoSbap.textContent = nf.format(n) + ' áreas en esta vista' + (total ? ' · ' + nf.format(total) + ' en total' : '') + '.';
            $('#btnGeojson').disabled = n === 0;
        },
        alFallar: function (e) { estadoSbap.textContent = 'No se pudo cargar: ' + e.message; }
    });
    sbap.capa.addTo(mapa);
    sbap.recargar(true);

    // Conteo por categoría con una consulta de estadísticas: el servidor agrupa, el visor no descarga nada más.
    var pStats = new URLSearchParams({
        where: '1=1', groupByFieldsForStatistics: 'Categoría',
        outStatistics: JSON.stringify([{ statisticType: 'count', onStatisticField: 'OBJECTID', outStatisticFieldName: 'n' }]),
        f: 'json'
    });
    pedir('ArcGIS · estadísticas', SBAP + '/query?' + pStats, { json: true }).then(function (d) {
        var cats = (d.features || []).map(function (f) { return [f.attributes['Categoría'], f.attributes.n]; })
            .sort(function (a, b) { return b[1] - a[1]; });
        var ley = $('#leyendaSbap');
        cats.forEach(function (c) {
            totales[c[0]] = c[1]; totalGeneral += c[1];
            var o = document.createElement('option'); o.value = c[0]; o.textContent = c[0] + ' (' + c[1] + ')'; selCat.append(o);
            var li = document.createElement('li');
            var i = document.createElement('i'); i.style.background = COLORES[c[0]] || COLOR_OTRO;
            var s = document.createElement('span'); s.textContent = c[0] === 'Áreas de Conservación de MU' ? 'Áreas de conservación de múltiples usos' : c[0];
            var n = document.createElement('span'); n.className = 'n'; n.textContent = c[1];
            li.append(i, s, n); ley.append(li);
        });
        selCat.options[0].textContent = 'Todas (' + totalGeneral + ')';
    }).catch(function () { /* queda en el registro; el filtro sigue funcionando sin conteos */ });

    selCat.addEventListener('change', function () { sbap.olvidar(); sbap.recargar(true); });
    $('#chkSbap').addEventListener('change', function (e) { sbap.activar(e.target.checked); if (!e.target.checked) popup.close(); });
    $('#btnGeojson').addEventListener('click', function () {
        var blob = new Blob([JSON.stringify(sbap.capa.toGeoJSON())], { type: 'application/geo+json' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'areas-protegidas-vista.geojson';
        document.body.append(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });

    // ── Teselas WMS: una sola fila del registro por capa, con el conteo de teselas ──
    function capaWms(base, nombreCapa, opciones) {
        var capa = L.tileLayer.wms(base, Object.assign({ layers: nombreCapa, format: 'image/png', transparent: true }, opciones));
        var fila = null, ok = 0, mal = 0;
        function anotar(e) {
            if (!fila) fila = registrar('WMS · GetMap', e.tile.src, true, '', null);
            fila.d.textContent = ok + ' teselas' + (mal ? ' · ' + mal + ' con error' : '');
            fila.li.className = mal && !ok ? 'fallo' : '';
            fila.a.href = e.tile.src; fila.a.title = e.tile.src;
            fila.a.textContent = e.tile.src.length > 140 ? e.tile.src.slice(0, 137) + '…' : e.tile.src;
        }
        capa.on('tileload', function (e) { ok++; anotar(e); });
        capa.on('tileerror', function (e) { mal++; anotar(e); });
        capa.reiniciarRegistro = function () { fila = null; ok = 0; mal = 0; };
        return capa;
    }
    var relieve = capaWms('https://ows.terrestris.de/osm/service', 'SRTM30-Colored-Hillshade', {
        opacity: 0.55, pane: 'relieve', attribution: 'Relieve: <a href="https://www.terrestris.de">terrestris</a>, SRTM'
    }).addTo(mapa);
    $('#chkRelieve').addEventListener('change', function (e) { if (e.target.checked) relieve.addTo(mapa); else mapa.removeLayer(relieve); });
    $('#rngRelieve').addEventListener('input', function (e) { relieve.setOpacity(e.target.value / 100); $('#txtRelieve').textContent = e.target.value + ' %'; });

    // ── Conectar un servicio ────────────────────────────────────────────
    var frm = $('#frmConectar'), txtUrl = $('#txtUrl'), err = $('#errConectar'), btnCon = $('#btnConectar');
    var extras = $('#capasExtra'), nExtra = 0;

    function mostrarError(m) { err.textContent = m; err.hidden = !m; }

    function tarjeta(nombre, tipo, alQuitar) {
        var div = document.createElement('div'); div.className = 'capa';
        var id = 'chkExtra' + (++nExtra);
        div.innerHTML = '<div class="capa-cab"><input type="checkbox" checked id="' + id + '">' +
            '<label class="capa-nombre" for="' + id + '" style="color:var(--text);margin:0"></label>' +
            '<button class="capa-quitar" type="button" aria-label="Quitar capa"><i class="fas fa-xmark"></i></button></div>' +
            '<div class="capa-cuerpo"><p class="capa-estado" aria-live="polite"></p></div>';
        var lbl = div.querySelector('label');
        lbl.textContent = nombre;
        var t = document.createElement('span'); t.className = 'capa-tipo'; t.textContent = tipo; lbl.append(t);
        div.querySelector('.capa-quitar').addEventListener('click', function () { alQuitar(); div.remove(); });
        extras.append(div);
        return { div: div, chk: div.querySelector('input'), estado: div.querySelector('.capa-estado'), cuerpo: div.querySelector('.capa-cuerpo') };
    }

    function colorExtra() { return PALETA_EXTRA[(nExtra) % PALETA_EXTRA.length]; }

    function conectarArcgisCapa(url) {
        return pedir('ArcGIS · metadatos', url + '?f=json', { json: true }).then(function (info) {
            if (!info.geometryType) throw new Error('Esa capa no tiene geometría vectorial que consultar (¿es una tabla o un ráster?).');
            var color = colorExtra();
            var v = capaVectorial({
                tipo: 'ArcGIS · query',
                url: urlArcgis(url, function () { return '1=1'; }, '*'),
                estilo: function () { return color; },
                popup: function (f) { return '<h3>' + esc(info.name) + '</h3>' + tablaAtributos(f.properties); },
                alCargar: function (n, d) { t.estado.textContent = n ? nf.format(n) + ' entidades en esta vista.' + (topeAlcanzado(d, n) ? AVISO_TOPE : '') : 'No hay entidades en esta vista: aleja o mueve el mapa.'; },
                alPedir: function () { t.estado.textContent = 'Consultando…'; },
                alFallar: function (e) { t.estado.textContent = 'No se pudo cargar: ' + e.message; }
            });
            var t = tarjeta(info.name || 'Capa ArcGIS', (/MapServer/i.test(url) ? 'MapServer' : 'FeatureServer') + ' · ' + new URL(url).hostname, v.quitar);
            t.chk.addEventListener('change', function () { v.activar(t.chk.checked); });
            v.capa.addTo(mapa);
            encuadrar(extentA4326(info.extent));
            return v.recargar(true);
        });
    }

    function conectarArcgisServicio(url) {
        return pedir('ArcGIS · metadatos', url + '?f=json', { json: true }).then(function (info) {
            var capas = (info.layers || []).filter(function (l) { return !l.subLayerIds; });
            if (!capas.length) throw new Error('El servicio no tiene capas consultables.');
            if (capas.length === 1) return conectarArcgisCapa(url + '/' + capas[0].id);
            // Varias capas: se ofrece elegir una.
            var t = tarjeta(info.documentInfo && info.documentInfo.Title || url.split('/').slice(-2, -1)[0], 'Elige una capa del servicio', function () {});
            t.chk.disabled = true;
            var sel = document.createElement('select');
            sel.setAttribute('aria-label', 'Capa del servicio');
            capas.forEach(function (l) { var o = document.createElement('option'); o.value = l.id; o.textContent = l.id + ' · ' + l.name; sel.append(o); });
            var b = document.createElement('button'); b.type = 'button'; b.className = 'btn chico'; b.style.marginTop = '.4rem'; b.textContent = 'Agregar esta capa';
            b.addEventListener('click', function () { b.disabled = true; conectarArcgisCapa(url + '/' + sel.value).then(function () { t.div.remove(); }, function (e) { b.disabled = false; t.estado.textContent = e.message; }); });
            t.cuerpo.prepend(sel, b);
        });
    }

    function conectarWms(u) {
        var base = u.origin + u.pathname;
        var p = new URLSearchParams(); u.searchParams.forEach(function (v, k) { if (!/^(service|request|version|layers)$/i.test(k)) p.set(k, v); });
        p.set('service', 'WMS'); p.set('request', 'GetCapabilities');
        return pedir('WMS · GetCapabilities', base + '?' + p, {}).then(function (xml) {
            var doc = new DOMParser().parseFromString(xml, 'text/xml');
            if (doc.querySelector('parsererror')) throw new Error('La respuesta no es un GetCapabilities válido.');
            var capas = [].slice.call(doc.getElementsByTagName('Layer')).map(function (l) {
                var n = [].find.call(l.children, function (c) { return c.localName === 'Name'; });
                var ti = [].find.call(l.children, function (c) { return c.localName === 'Title'; });
                var bb = [].find.call(l.children, function (c) { return c.localName === 'EX_GeographicBoundingBox' || c.localName === 'LatLonBoundingBox'; });
                var caja = null;
                if (bb) {
                    // WMS 1.3.0 trae los límites como elementos; 1.1.1, como atributos.
                    var g = function (k) { var e = [].find.call(bb.children, function (c) { return c.localName === k; }); return e ? parseFloat(e.textContent) : NaN; };
                    caja = bb.localName === 'LatLonBoundingBox'
                        ? ['minx', 'miny', 'maxx', 'maxy'].map(function (k) { return parseFloat(bb.getAttribute(k)); })
                        : [g('westBoundLongitude'), g('southBoundLatitude'), g('eastBoundLongitude'), g('northBoundLatitude')];
                }
                return n ? { nombre: n.textContent, titulo: ti ? ti.textContent : n.textContent, caja: caja } : null;
            }).filter(Boolean);
            if (!capas.length) throw new Error('El WMS no publica capas con nombre.');
            var titulo = doc.querySelector('Service > Title');
            var capa = null;
            // Algunos servicios usan una frase larga como título: se recorta.
            var nombre = titulo ? titulo.textContent.trim() : u.hostname;
            if (nombre.length > 40) nombre = nombre.slice(0, 38).trim() + '…';
            var t = tarjeta(nombre, 'WMS · ' + u.hostname, function () { if (capa) mapa.removeLayer(capa); });
            var sel = document.createElement('select');
            sel.setAttribute('aria-label', 'Capa WMS');
            capas.forEach(function (c, i) { var o = document.createElement('option'); o.value = i; o.textContent = c.titulo; sel.append(o); });
            var op = document.createElement('div'); op.className = 'opacidad'; op.style.marginTop = '.4rem';
            op.innerHTML = '<input type="range" min="0" max="100" value="70" aria-label="Opacidad">';
            t.cuerpo.prepend(sel, op);
            function poner() {
                if (capa) mapa.removeLayer(capa);
                var c = capas[sel.value];
                capa = capaWms(base, c.nombre, { opacity: op.firstChild.value / 100, attribution: 'WMS: ' + esc(u.hostname) });
                if (t.chk.checked) capa.addTo(mapa);
                t.estado.textContent = capas.length + ' capas en el servicio.';
            }
            sel.addEventListener('change', function () { poner(); encuadrar(capas[sel.value].caja); });
            op.firstChild.addEventListener('input', function () { if (capa) capa.setOpacity(op.firstChild.value / 100); });
            t.chk.addEventListener('change', function () { if (t.chk.checked) capa.addTo(mapa); else mapa.removeLayer(capa); });
            poner();
        });
    }

    function conectarOgcApi(u) {
        var col = (u.origin + u.pathname).replace(/\/items\/?$/, '').replace(/\/$/, '');
        return pedir('OGC API · colección', col + '?f=json', { json: true }).then(function (meta) {
            var color = colorExtra();
            var v = capaVectorial({
                tipo: 'OGC API · items',
                url: function (b) {
                    return col + '/items?' + new URLSearchParams({
                        f: 'json', limit: '1000',
                        bbox: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map(function (x) { return x.toFixed(4); }).join(',')
                    });
                },
                estilo: function () { return color; },
                popup: function (f) { return '<h3>' + esc(meta.title || meta.id) + '</h3>' + tablaAtributos(f.properties); },
                alCargar: function (n, d) {
                    if (!n) { t.estado.textContent = 'No hay entidades en esta vista: aleja o mueve el mapa.'; return; }
                    var tot = d.numberMatched != null ? ' de ' + nf.format(d.numberMatched) : '';
                    t.estado.textContent = nf.format(n) + tot + ' entidades en esta vista.' + (topeAlcanzado(d, n) ? AVISO_TOPE : '');
                },
                alPedir: function () { t.estado.textContent = 'Consultando…'; },
                alFallar: function (e) { t.estado.textContent = 'No se pudo cargar: ' + e.message; }
            });
            var t = tarjeta(meta.title || meta.id || 'Colección', 'OGC API Features · ' + u.hostname, v.quitar);
            t.chk.addEventListener('change', function () { v.activar(t.chk.checked); });
            v.capa.addTo(mapa);
            var bb = meta.extent && meta.extent.spatial && meta.extent.spatial.bbox && meta.extent.spatial.bbox[0];
            encuadrar(bb);
            return v.recargar(true);
        });
    }

    function conectar(texto) {
        mostrarError('');
        var u;
        try { u = new URL(texto.trim()); } catch (e) { mostrarError('Pega una URL completa, que empiece con https://'); return Promise.resolve(); }
        if (u.protocol !== 'https:') { mostrarError('El servicio tiene que usar https: el navegador bloquea http dentro de una página segura.'); return Promise.resolve(); }
        var ruta = u.pathname.replace(/\/$/, '');
        var claves = {}; u.searchParams.forEach(function (v, k) { claves[k.toLowerCase()] = v; });
        var tarea;
        if (/\/(FeatureServer|MapServer)\/\d+$/i.test(ruta)) tarea = conectarArcgisCapa(u.origin + ruta);
        else if (/\/(FeatureServer|MapServer)$/i.test(ruta)) tarea = conectarArcgisServicio(u.origin + ruta);
        else if ((claves.service || '').toUpperCase() === 'WMS' || /wms/i.test(ruta)) tarea = conectarWms(u);
        else if (/\/collections\/[^/]+(\/items)?$/i.test(ruta)) tarea = conectarOgcApi(u);
        else { mostrarError('No reconozco el tipo de servicio. Usa una capa ArcGIS (…/FeatureServer/0), un WMS (…?service=WMS) o una colección OGC API (…/collections/nombre).'); return Promise.resolve(); }
        btnCon.disabled = true;
        return tarea.then(function () { txtUrl.value = ''; }, function (e) { mostrarError(e.message); }).finally(function () { btnCon.disabled = false; });
    }

    frm.addEventListener('submit', function (e) {
        e.preventDefault();
        if (btnCon.disabled) return;
        if (!txtUrl.value.trim()) { mostrarError('Pega primero la URL del servicio.'); txtUrl.focus(); return; }
        conectar(txtUrl.value);
    });
    document.querySelectorAll('.ejemplos button').forEach(function (b) {
        b.addEventListener('click', function () { txtUrl.value = b.dataset.url; if (!btnCon.disabled) conectar(b.dataset.url); });
    });
})();
