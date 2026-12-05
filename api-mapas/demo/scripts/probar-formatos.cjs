#!/usr/bin/env node
/*
 * Prueba de las conversiones al formato compatible (assets/formatos.js), con datos fijos: no usa la red.
 * Uso (desde api-mapas/demo):  node scripts/probar-formatos.cjs
 */
const path = require('node:path');
const F = require(path.join(__dirname, '..', 'assets', 'formatos.js'));

let bien = 0, mal = 0;
function igual(nombre, obtenido, esperado) {
    const a = JSON.stringify(obtenido), b = JSON.stringify(esperado);
    const ok = a === b;
    ok ? bien++ : mal++;
    console.log(ok ? 'ok ' : 'MAL', nombre, ok ? '' : `→ ${a} (esperado ${b})`);
}

// Polilínea: el ejemplo clásico de la documentación del formato.
igual('decodificar polilínea', F.decodificarPolilinea('_p~iF~ps|U_ulLnnqC_mqNvxq`@'), [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);

// Geocodificación: respuesta real de Photon para "Moneda 1160, Santiago" (recortada).
const photon = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [-70.6535, -33.4417] },
    properties: { osm_type: 'W', osm_id: 112503477, osm_key: 'place', osm_value: 'house_number', type: 'house', housenumber: '1160', street: 'Moneda',
        locality: 'Centro Histórico', city: 'Santiago', county: 'Provincia de Santiago', state: 'Región Metropolitana de Santiago', country: 'Chile', countrycode: 'CL', postcode: '8320000' } }] };
const g = F.geocodificacion(photon);
igual('geocodificación: estado', g.status, 'OK');
igual('geocodificación: dirección', g.results[0].formatted_address, 'Moneda 1160, Santiago, Región Metropolitana de Santiago, Chile');
igual('geocodificación: coordenadas', g.results[0].geometry.location, { lat: -33.4417, lng: -70.6535 });
igual('geocodificación: precisión', g.results[0].geometry.location_type, 'ROOFTOP');
igual('geocodificación: número y calle', g.results[0].address_components.slice(0, 2).map((c) => [c.long_name, c.types[0]]), [['1160', 'street_number'], ['Moneda', 'route']]);
igual('geocodificación: país corto', g.results[0].address_components.find((c) => c.types[0] === 'country').short_name, 'CL');
igual('geocodificación: sin resultados', F.geocodificacion({ features: [] }).status, 'ZERO_RESULTS');

// Autocompletado: un lugar con nombre muestra el nombre arriba y la dirección abajo.
const lugar = { features: [{ geometry: { type: 'Point', coordinates: [-70.6, -33.4] }, properties: { osm_type: 'N', osm_id: 1, name: 'Normandie', street: 'Avenida Providencia', housenumber: '1234', city: 'Providencia', state: 'Región Metropolitana de Santiago', country: 'Chile' } }] };
const ac = F.autocompletado(lugar);
igual('autocompletado: textos', ac.predictions[0].structured_formatting, { main_text: 'Normandie', secondary_text: 'Avenida Providencia 1234, Providencia, Región Metropolitana de Santiago' });
igual('autocompletado: descripción', ac.predictions[0].description, 'Normandie, Avenida Providencia 1234, Providencia, Región Metropolitana de Santiago, Chile');
igual('autocompletado: sin resultados', F.autocompletado({ features: [] }).status, 'ZERO_RESULTS');

// Rutas: respuesta mínima de OSRM.
const osrm = { code: 'Ok', routes: [{ geometry: '_p~iF~ps|U_ulLnnqC', legs: [{ distance: 6364.3, duration: 581.1, summary: 'Alameda' }] }],
    waypoints: [{ location: [-70.6532, -33.4429] }, { location: [-70.61, -33.417] }] };
const r = F.rutas(osrm, { nombre: 'A' }, { nombre: 'B' });
igual('rutas: distancia', r.routes[0].legs[0].distance, { text: '6,4 km', value: 6364 });
igual('rutas: duración', r.routes[0].legs[0].duration, { text: '10 min', value: 581 });
igual('rutas: polilínea intacta', r.routes[0].overview_polyline.points, '_p~iF~ps|U_ulLnnqC');
igual('rutas: caja', r.routes[0].bounds, { northeast: { lat: 40.7, lng: -120.2 }, southwest: { lat: 38.5, lng: -120.95 } });
igual('rutas: sin ruta', F.rutas({ code: 'NoRoute' }, {}, {}).status, 'ZERO_RESULTS');

// Matriz.
const m = F.matriz({ code: 'Ok', durations: [[0, 3725], [3600, null]], distances: [[0, 950], [41000, null]] }, ['A', 'B']);
igual('matriz: celda', m.rows[0].elements[1], { distance: { text: '950 m', value: 950 }, duration: { text: '1 h 2 min', value: 3725 }, status: 'OK' });
igual('matriz: sin ruta', m.rows[1].elements[1].status, 'ZERO_RESULTS');

// Zona horaria: diciembre es horario de verano en Santiago y Rapa Nui; Magallanes no cambia.
const dic = new Date(Date.UTC(2026, 11, 5, 15));
igual('zona: Santiago', F.zonaChile(-70.65, 'Región Metropolitana de Santiago', 'CL'), 'America/Santiago');
igual('zona: Punta Arenas', F.zonaChile(-70.9, 'Región de Magallanes y de la Antártica Chilena', 'CL'), 'America/Punta_Arenas');
igual('zona: Rapa Nui', F.zonaChile(-109.4, 'Región de Valparaíso', 'CL'), 'Pacific/Easter');
igual('zona: fuera de Chile', F.zonaChile(-58.4, 'Buenos Aires', 'AR'), null);
const z = (id) => { const x = F.zonaHoraria(id, dic); return [x.rawOffset, x.dstOffset]; };
igual('desfase Santiago en diciembre', z('America/Santiago'), [-14400, 3600]);
igual('desfase Punta Arenas en diciembre', z('America/Punta_Arenas'), [-10800, 0]);
igual('desfase Rapa Nui en diciembre', z('Pacific/Easter'), [-21600, 3600]);

console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
