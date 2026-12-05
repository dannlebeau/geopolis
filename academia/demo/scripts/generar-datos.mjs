#!/usr/bin/env node
/*
 * Prepara los datos del mapa del módulo de ejemplo de la Academia:
 * límite comunal y áreas verdes de Independencia (OpenStreetMap), más una grilla de
 * 100 m con la distancia en línea recta de cada celda al área verde más cercana.
 *
 * Uso (desde academia/demo):
 *   node scripts/generar-datos.mjs                 # consulta Overpass
 *   node scripts/generar-datos.mjs respuesta.json  # usa una respuesta de Overpass ya guardada
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SALIDA = join(dirname(fileURLToPath(import.meta.url)), '..', 'datos');
const SERVIDORES = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const CONSULTA = `[out:json][timeout:60];
area["name"="Independencia"]["admin_level"="8"]["boundary"="administrative"]->.a;
( way["leisure"~"^(park|garden|playground)$"](area.a); relation["leisure"="park"](area.a); );
out geom;
rel["name"="Independencia"]["admin_level"="8"]["boundary"="administrative"](-33.45,-70.70,-33.38,-70.63);
out geom;`;
const CELDA = 100; // metros
const r6 = (v) => Math.round(v * 1e6) / 1e6;

async function overpass() {
  for (let intento = 1; intento <= 4; intento++) {
    for (const s of SERVIDORES) {
      try {
        const res = await fetch(s, { method: 'POST', body: new URLSearchParams({ data: CONSULTA }), headers: { 'User-Agent': 'geopolis-academia-demo/1.0' }, signal: AbortSignal.timeout(90000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } catch (e) {
        console.warn(`   intento ${intento} · ${new URL(s).host}: ${e.message}`);
      }
    }
    await new Promise((r) => setTimeout(r, 10000 * intento));
  }
  throw new Error('Overpass no respondió');
}

/** Une los tramos exteriores de la relación en anillos cerrados. */
function anillos(rel) {
  const tramos = rel.members.filter((m) => m.type === 'way' && m.role === 'outer' && m.geometry).map((m) => m.geometry.map((p) => [p.lon, p.lat]));
  const clave = (p) => `${p[0]},${p[1]}`;
  const res = [];
  while (tramos.length) {
    let anillo = tramos.shift();
    let crecio = true;
    while (clave(anillo[0]) !== clave(anillo.at(-1)) && crecio) {
      crecio = false;
      for (let i = 0; i < tramos.length; i++) {
        const t = tramos[i];
        if (clave(t[0]) === clave(anillo.at(-1))) anillo = anillo.concat(t.slice(1));
        else if (clave(t.at(-1)) === clave(anillo.at(-1))) anillo = anillo.concat(t.slice(0, -1).reverse());
        else continue;
        tramos.splice(i, 1); crecio = true; break;
      }
    }
    res.push(anillo.map(([x, y]) => [r6(x), r6(y)]));
  }
  return res;
}

function dentro([x, y], anillo) {
  let d = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i], [xj, yj] = anillo[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}

async function main() {
  const datos = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : await overpass();
  const rel = datos.elements.find((e) => e.type === 'relation' && e.tags?.boundary === 'administrative');
  if (!rel) throw new Error('No vino el límite comunal');
  const limite = anillos(rel);

  // Áreas verdes de uso público: parques y juegos infantiles (los jardines suelen ser privados).
  const verdes = datos.elements
    .filter((e) => e.type === 'way' && /^(park|playground)$/.test(e.tags?.leisure) && e.geometry?.length >= 4)
    .map((e) => ({ id: e.id, nombre: e.tags.name || null, tipo: e.tags.leisure, coords: e.geometry.map((p) => [r6(p.lon), r6(p.lat)]) }));

  // Proyección local en metros, suficiente para una comuna.
  const lat0 = (rel.bounds.minlat + rel.bounds.maxlat) / 2;
  const kx = 111320 * Math.cos((lat0 * Math.PI) / 180), ky = 110540;
  const m = ([x, y]) => [x * kx, y * ky];
  const vertices = verdes.flatMap((v) => v.coords.map(m));

  const celdas = [];
  const dLon = CELDA / kx, dLat = CELDA / ky;
  for (let lat = rel.bounds.minlat + dLat / 2; lat < rel.bounds.maxlat; lat += dLat) {
    for (let lon = rel.bounds.minlon + dLon / 2; lon < rel.bounds.maxlon; lon += dLon) {
      if (!limite.some((a) => dentro([lon, lat], a))) continue;
      const [px, py] = m([lon, lat]);
      const enVerde = verdes.some((v) => dentro([lon, lat], v.coords));
      let min = Infinity;
      if (!enVerde) for (const [vx, vy] of vertices) min = Math.min(min, Math.hypot(vx - px, vy - py));
      celdas.push([r6(lon), r6(lat), enVerde ? 0 : Math.round(min)]);
    }
  }

  mkdirSync(SALIDA, { recursive: true });
  writeFileSync(join(SALIDA, 'independencia.json'), JSON.stringify({
    fuente: '© Colaboradores de OpenStreetMap (ODbL)',
    celda_m: CELDA, dLon: r6(dLon), dLat: r6(dLat),
    limite, verdes, celdas,
  }));
  console.log(`límite: ${limite.length} anillo(s) · áreas verdes: ${verdes.length} · celdas: ${celdas.length}`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
