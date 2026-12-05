#!/usr/bin/env node
/*
 * Arma el paquete SCORM 1.2 del módulo de ejemplo en descargas/modulo-calor-scorm12.zip.
 * Incluye solo los archivos que lista imsmanifest.xml, más el propio manifiesto.
 *
 * Uso (desde academia/demo):  node scripts/empaquetar-scorm.mjs
 * Usa `tar -a` (Windows 10+ y macOS) o `zip` (Linux).
 */
import { readFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const DESTINO = join('descargas', 'modulo-calor-scorm12.zip');

const manifiesto = readFileSync(join(RAIZ, 'imsmanifest.xml'), 'utf8');
const archivos = ['imsmanifest.xml', ...[...manifiesto.matchAll(/<file href="([^"]+)"/g)].map((m) => m[1])];
for (const a of archivos) if (!existsSync(join(RAIZ, a))) throw new Error(`Falta ${a}, que está en el manifiesto`);

mkdirSync(join(RAIZ, 'descargas'), { recursive: true });
rmSync(join(RAIZ, DESTINO), { force: true });

let r = spawnSync('tar', ['-a', '-cf', DESTINO, ...archivos], { cwd: RAIZ, encoding: 'utf8' });
if (r.status !== 0) r = spawnSync('zip', ['-q', DESTINO, ...archivos], { cwd: RAIZ, encoding: 'utf8' });
if (r.status !== 0) throw new Error(`No se pudo crear el zip: ${r.stderr || r.error}`);
console.log(`Listo: ${DESTINO} (${archivos.length} archivos)`);
