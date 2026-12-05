/*
 * Conversión de las respuestas abiertas (Photon y OSRM) al formato que usan las APIs comerciales de
 * mapas más extendidas (geocodificación, rutas, matriz y zona horaria), para que una plataforma que ya
 * las consume solo tenga que cambiar la dirección del servicio.
 *
 * Funciones puras: sirven en el navegador (window.Formatos) y en Node (module.exports) para probarlas.
 */
(function (global) {
    'use strict';

    // ── Utilidades ──────────────────────────────────────────────────────
    var nf1 = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 });

    function textoDistancia(m) { return m < 1000 ? Math.round(m) + ' m' : nf1.format(m / 1000) + ' km'; }
    function textoDuracion(s) {
        var min = Math.round(s / 60);
        if (min < 60) return Math.max(1, min) + ' min';
        var h = Math.floor(min / 60), r = min % 60;
        return h + ' h' + (r ? ' ' + r + ' min' : '');
    }

    /** Polilínea codificada (precisión 5, la que usan OSRM y las APIs comerciales) → [[lat, lng], …]. */
    function decodificarPolilinea(txt) {
        var pts = [], i = 0, lat = 0, lng = 0;
        while (i < txt.length) {
            for (var k = 0; k < 2; k++) {
                var r = 0, sh = 0, b;
                do { b = txt.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32);
                var d = r & 1 ? ~(r >> 1) : r >> 1;
                if (k === 0) lat += d; else lng += d;
            }
            pts.push([lat / 1e5, lng / 1e5]);
        }
        return pts;
    }

    // ── Geocodificación (Photon → formato compatible) ───────────────────
    /** Nivel de precisión de un resultado de Photon, en palabras y en el código del formato compatible. */
    function precision(p) {
        if (p.housenumber) return { texto: 'Número de casa', tipo: 'ROOFTOP', nivel: 3 };
        if (p.type === 'street' || p.osm_key === 'highway') return { texto: 'Calle', tipo: 'GEOMETRIC_CENTER', nivel: 2 };
        if (p.name && p.type !== 'city' && p.type !== 'district' && p.type !== 'county' && p.type !== 'state') return { texto: 'Lugar', tipo: 'GEOMETRIC_CENTER', nivel: 2 };
        return { texto: 'Zona', tipo: 'APPROXIMATE', nivel: 1 };
    }

    /** Dirección legible en el orden chileno: nombre, calle número, barrio, comuna, región. */
    function direccion(p) {
        var calle = p.street ? p.street + (p.housenumber ? ' ' + p.housenumber : '') : '';
        var partes = [];
        if (p.name && p.name !== p.street) partes.push(p.name);
        if (calle) partes.push(calle);
        var comuna = p.city || p.district || p.locality;
        if (comuna && partes.indexOf(comuna) < 0) partes.push(comuna);
        if (p.state) partes.push(p.state);
        if (p.country) partes.push(p.country);
        return partes.join(', ');
    }

    function componentes(p) {
        var c = [];
        function add(v, tipos, corto) { if (v) c.push({ long_name: String(v), short_name: String(corto || v), types: tipos }); }
        add(p.housenumber, ['street_number']);
        add(p.street, ['route']);
        add(p.locality, ['neighborhood', 'political']);
        add(p.district && p.district !== p.city ? p.district : null, ['sublocality', 'political']);
        add(p.city, ['locality', 'political']);
        add(p.county, ['administrative_area_level_2', 'political']);
        add(p.state, ['administrative_area_level_1', 'political']);
        add(p.country, ['country', 'political'], p.countrycode);
        add(p.postcode, ['postal_code']);
        return c;
    }

    function tiposDe(p) {
        if (p.housenumber) return ['street_address'];
        if (p.type === 'street') return ['route'];
        if (p.type === 'city') return ['locality', 'political'];
        if (p.type === 'state') return ['administrative_area_level_1', 'political'];
        return ['point_of_interest', 'establishment'];
    }

    /** FeatureCollection de Photon → respuesta compatible de geocodificación. */
    function geocodificacion(fc) {
        var feats = (fc && fc.features) || [];
        return {
            results: feats.map(function (f) {
                var p = f.properties || {}, lng = f.geometry.coordinates[0], lat = f.geometry.coordinates[1];
                var e = p.extent; // [oeste, norte, este, sur]
                var vp = e ? { northeast: { lat: e[1], lng: e[2] }, southwest: { lat: e[3], lng: e[0] } }
                    : { northeast: { lat: lat + 0.0013, lng: lng + 0.0013 }, southwest: { lat: lat - 0.0013, lng: lng - 0.0013 } };
                return {
                    address_components: componentes(p),
                    formatted_address: direccion(p),
                    geometry: { location: { lat: lat, lng: lng }, location_type: precision(p).tipo, viewport: vp },
                    place_id: 'osm:' + p.osm_type + p.osm_id,
                    types: tiposDe(p)
                };
            }),
            status: feats.length ? 'OK' : 'ZERO_RESULTS'
        };
    }

    /** Texto principal y secundario de una sugerencia: qué es y dónde está. */
    function partesSugerencia(p) {
        var calle = p.street ? p.street + (p.housenumber ? ' ' + p.housenumber : '') : '';
        var principal = p.name || calle || p.city || p.state || '';
        var donde = [];
        if (p.name && calle) donde.push(calle);
        var comuna = p.city || p.district;
        if (comuna && comuna !== principal) donde.push(comuna);
        if (p.state && p.state !== principal) donde.push(p.state);
        return { principal: principal, secundario: donde.join(', ') };
    }

    /** FeatureCollection de Photon → respuesta compatible de autocompletado de lugares. */
    function autocompletado(fc) {
        var feats = (fc && fc.features) || [];
        return {
            predictions: feats.map(function (f) {
                var p = f.properties || {}, s = partesSugerencia(p);
                return {
                    description: direccion(p),
                    place_id: 'osm:' + p.osm_type + p.osm_id,
                    structured_formatting: { main_text: s.principal, secondary_text: s.secundario },
                    types: tiposDe(p)
                };
            }),
            status: feats.length ? 'OK' : 'ZERO_RESULTS'
        };
    }

    // ── Rutas (OSRM → formato compatible) ───────────────────────────────
    function caja(pts) {
        var n = -90, s = 90, e = -180, o = 180;
        pts.forEach(function (p) { n = Math.max(n, p[0]); s = Math.min(s, p[0]); e = Math.max(e, p[1]); o = Math.min(o, p[1]); });
        return { northeast: { lat: n, lng: e }, southwest: { lat: s, lng: o } };
    }

    /** Respuesta de OSRM /route (geometries=polyline) → respuesta compatible de rutas. */
    function rutas(osrm, origen, destino) {
        if (!osrm || osrm.code !== 'Ok' || !osrm.routes || !osrm.routes.length) {
            return { geocoded_waypoints: [], routes: [], status: osrm && osrm.code === 'NoRoute' ? 'ZERO_RESULTS' : 'NOT_FOUND' };
        }
        return {
            geocoded_waypoints: [{ geocoder_status: 'OK' }, { geocoder_status: 'OK' }],
            routes: osrm.routes.map(function (r) {
                var pts = decodificarPolilinea(r.geometry);
                return {
                    bounds: caja(pts),
                    copyrights: 'Datos del mapa © OpenStreetMap',
                    legs: r.legs.map(function (l) {
                        return {
                            distance: { text: textoDistancia(l.distance), value: Math.round(l.distance) },
                            duration: { text: textoDuracion(l.duration), value: Math.round(l.duration) },
                            start_address: origen.nombre, end_address: destino.nombre,
                            start_location: { lat: osrm.waypoints[0].location[1], lng: osrm.waypoints[0].location[0] },
                            end_location: { lat: osrm.waypoints[1].location[1], lng: osrm.waypoints[1].location[0] },
                            steps: []
                        };
                    }),
                    overview_polyline: { points: r.geometry },
                    summary: r.legs[0] && r.legs[0].summary || '',
                    warnings: [],
                    waypoint_order: []
                };
            }),
            status: 'OK'
        };
    }

    // ── Matriz (OSRM /table → formato compatible) ───────────────────────
    function matriz(osrm, nombres) {
        if (!osrm || osrm.code !== 'Ok') return { origin_addresses: [], destination_addresses: [], rows: [], status: 'INVALID_REQUEST' };
        return {
            destination_addresses: nombres.slice(),
            origin_addresses: nombres.slice(),
            rows: osrm.durations.map(function (fila, i) {
                return {
                    elements: fila.map(function (s, j) {
                        var m = osrm.distances ? osrm.distances[i][j] : null;
                        if (s == null) return { status: 'ZERO_RESULTS' };
                        return { distance: { text: textoDistancia(m), value: Math.round(m) }, duration: { text: textoDuracion(s), value: Math.round(s) }, status: 'OK' };
                    })
                };
            }),
            status: 'OK'
        };
    }

    // ── Zona horaria ────────────────────────────────────────────────────
    /** Zona horaria oficial de un punto de Chile: Magallanes y Rapa Nui tienen la suya. null fuera de Chile. */
    function zonaChile(lng, region, pais) {
        if (pais && pais !== 'CL') return null;
        if (lng < -100) return 'Pacific/Easter';
        if (/Magallanes/i.test(region || '')) return 'America/Punta_Arenas';
        return 'America/Santiago';
    }

    /** Desfase en segundos de una zona en un instante, leído de la base de zonas del propio navegador. */
    function desfase(zona, fecha) {
        var partes = new Intl.DateTimeFormat('en-US', { timeZone: zona, timeZoneName: 'longOffset' }).formatToParts(fecha);
        var t = (partes.find(function (x) { return x.type === 'timeZoneName'; }) || {}).value || 'GMT';
        var m = /GMT([+-])(\d{2}):(\d{2})/.exec(t);
        return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 3600 + +m[3] * 60) : 0;
    }

    /** Respuesta compatible de zona horaria. El desfase base es el del horario de invierno (el menor del año). */
    function zonaHoraria(zona, fecha) {
        if (!zona) return { status: 'ZERO_RESULTS' };
        var y = fecha.getUTCFullYear();
        var base = Math.min(desfase(zona, new Date(Date.UTC(y, 0, 15))), desfase(zona, new Date(Date.UTC(y, 6, 15))));
        var ahora = desfase(zona, fecha);
        var nombre = new Intl.DateTimeFormat('es-CL', { timeZone: zona, timeZoneName: 'long' }).formatToParts(fecha)
            .find(function (x) { return x.type === 'timeZoneName'; });
        return { dstOffset: ahora - base, rawOffset: base, status: 'OK', timeZoneId: zona, timeZoneName: nombre ? nombre.value : zona };
    }

    var api = {
        textoDistancia: textoDistancia, textoDuracion: textoDuracion, decodificarPolilinea: decodificarPolilinea,
        precision: precision, direccion: direccion, partesSugerencia: partesSugerencia, geocodificacion: geocodificacion, autocompletado: autocompletado, rutas: rutas, matriz: matriz,
        zonaChile: zonaChile, zonaHoraria: zonaHoraria
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.Formatos = api;
})(this);
