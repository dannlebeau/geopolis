#!/usr/bin/env node
/*
 * Guarda en data/overpass/ los datos de OpenStreetMap de las comunas de la demo, para que
 * el visualizador no dependa de que los servidores públicos de Overpass respondan
 * (suelen devolver 502/504 cuando están saturados).
 *
 * Usa las mismas consultas que el visualizador (assets/js/consultas.js) y la misma
 * búsqueda en Nominatim para el bbox. Solo guarda los campos que lee app.js.
 *
 * Uso (desde visualizador/demo):  node scripts/generar-cache.mjs "Arica" "Arica y Parinacota"
 * Requiere internet; reintenta con paciencia.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const Consultas = require('../assets/js/consultas.js');
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const SALIDA = join(RAIZ, 'data', 'overpass');
const AGENTE = 'geopolis-visualizador-cache/1.0';
const SERVIDORES = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const ETIQUETAS = ['highway', 'service', 'width', 'name', 'amenity', 'emergency', 'landuse', 'natural'];

const [comuna = 'Arica', region = 'Arica y Parinacota'] = process.argv.slice(2);
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const r6 = (v) => Math.round(v * 1e6) / 1e6;

async function overpass(query) {
  for (let intento = 1; intento <= 8; intento++) {
    for (const servidor of SERVIDORES) {
      try {
        const res = await fetch(servidor, {
          method: 'POST',
          headers: { 'User-Agent': AGENTE },
          body: new URLSearchParams({ data: query }),
          signal: AbortSignal.timeout(90000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const datos = await res.json();
        if (datos.remark && /error|timed out/i.test(datos.remark)) throw new Error(datos.remark);
        return datos;
      } catch (e) {
        console.warn(`   intento ${intento} · ${new URL(servidor).host}: ${e.message}`);
      }
    }
    await pausa(15000 * intento);
  }
  throw new Error('Overpass no respondió tras varios intentos');
}

/** Deja solo lo que usa app.js: tipo, id, etiquetas útiles y geometría redondeada. */
function recortar(datos) {
  return {
    elements: datos.elements.map((el) => {
      const r = { type: el.type, id: el.id };
      if (el.lat !== undefined) { r.lat = r6(el.lat); r.lon = r6(el.lon); }
      if (el.center) r.center = { lat: r6(el.center.lat), lon: r6(el.center.lon) };
      if (el.geometry) r.geometry = el.geometry.map((p) => ({ lat: r6(p.lat), lon: r6(p.lon) }));
      if (el.tags) {
        r.tags = {};
        for (const k of ETIQUETAS) if (el.tags[k] !== undefined) r.tags[k] = el.tags[k];
      }
      return r;
    }),
  };
}

function guardar(clave, datos) {
  const ruta = join(SALIDA, `${clave}.json`);
  writeFileSync(ruta, JSON.stringify(recortar(datos)));
  console.log(`   → data/overpass/${clave}.json (${datos.elements.length} elementos)`);
}

async function main() {
  console.log(`Comuna: ${comuna} (${region})`);
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${comuna}, ${region}, Chile`)}&format=json&limit=1&addressdetails=0`;
  const [lugar] = await (await fetch(url, { headers: { 'User-Agent': AGENTE } })).json();
  if (!lugar) throw new Error('Nominatim no encontró la comuna');
  const [s, n, w, e] = lugar.boundingbox.map(Number);
  const bbox = { s, w, n, e };
  const slug = Consultas.slug(comuna);
  mkdirSync(SALIDA, { recursive: true });

  const f = Consultas.forestal(comuna, bbox);
  console.log('Vegetación…');
  const veg = await overpass(f.vegetacion);
  guardar(`${slug}-vegetacion`, veg);
  // Igual que app.js: si el área no trae polígonos, usa el bbox.
  if (!veg.elements.some((el) => el.type === 'way' && el.geometry?.length >= 3)) {
    console.log('Vegetación (bbox)…');
    guardar(`${slug}-vegetacion-bbox`, await overpass(f.vegetacionBbox));
  }
  console.log('Cuarteles…');
  guardar(`${slug}-cuarteles`, await overpass(f.cuarteles));

  const u = Consultas.urbano(comuna, bbox);
  console.log('Urbano…');
  const urb = await overpass(u.urbano);
  guardar(`${slug}-urbano`, urb);
  if (!urb.elements.some((el) => el.tags?.highway)) {
    console.log('Urbano (bbox)…');
    guardar(`${slug}-urbano-bbox`, await overpass(u.urbanoBbox));
  }
  console.log('Listo.');
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
