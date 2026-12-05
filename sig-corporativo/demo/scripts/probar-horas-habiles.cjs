#!/usr/bin/env node
/*
 * Prueba del cálculo de horas hábiles de la mesa de soporte (assets/horas-habiles.js).
 * Uso (desde sig-corporativo/demo):  node scripts/probar-horas-habiles.cjs
 * Las fechas son de diciembre de 2026: el 4 es viernes y el 8 (martes) es feriado.
 */
const path = require('node:path');
const H = require(path.join(__dirname, '..', 'assets', 'horas-habiles.js'));

const f = (s) => new Date(s);
const corta = (d) => d.toString().slice(0, 21);
let bien = 0, mal = 0;
function igual(nombre, obtenido, esperado) {
    const ok = String(obtenido) === String(esperado);
    ok ? bien++ : mal++;
    console.log(ok ? 'ok ' : 'MAL', nombre, ok ? '' : `→ ${obtenido} (esperado ${esperado})`);
}

igual('viernes 17:00 + 2 h = lunes 10:00', corta(H.sumar(f('2026-12-04T17:00:00'), 2)), 'Mon Dec 07 2026 10:00');
igual('lunes 17:00 + 2 h salta el feriado del 8 = miércoles 10:00', corta(H.sumar(f('2026-12-07T17:00:00'), 2)), 'Wed Dec 09 2026 10:00');
igual('sábado 11:00 + 1 h = lunes 10:00', corta(H.sumar(f('2026-12-05T11:00:00'), 1)), 'Mon Dec 07 2026 10:00');
igual('lunes 07:30 + 4 h = lunes 13:00', corta(H.sumar(f('2026-12-07T07:30:00'), 4)), 'Mon Dec 07 2026 13:00');
igual('viernes 17:00 + 45 h (5 días hábiles)', corta(H.sumar(f('2026-12-04T17:00:00'), 45)), 'Mon Dec 14 2026 17:00');
igual('entre viernes 17:00 y lunes 10:00 = 2 h', H.entre(f('2026-12-04T17:00:00'), f('2026-12-07T10:00:00')), 2);
igual('fin de semana completo = 0 h', H.entre(f('2026-12-05T10:00:00'), f('2026-12-06T20:00:00')), 0);
igual('fechas al revés = 0 h', H.entre(f('2026-12-07T10:00:00'), f('2026-12-04T10:00:00')), 0);
igual('lunes 07:00 a miércoles 20:00 con feriado = 18 h', H.entre(f('2026-12-07T07:00:00'), f('2026-12-09T20:00:00')), 18);
igual('lunes 10:00 − 2 h = viernes 17:00', corta(H.restar(f('2026-12-07T10:00:00'), 2)), 'Fri Dec 04 2026 17:00');
igual('sábado 12:00 − 1 h = viernes 17:00', corta(H.restar(f('2026-12-05T12:00:00'), 1)), 'Fri Dec 04 2026 17:00');
igual('duración 0,75 h', H.duracion(0.75), '45 min');
igual('duración 3 h 20 min', H.duracion(10 / 3), '3 h 20 min');
igual('duración 22 h', H.duracion(22), '2 d 4 h');

// Ida y vuelta con fechas y plazos al azar: sumar, contar y restar tienen que coincidir.
let fallos = 0;
for (let i = 0; i < 2000; i++) {
    const a = new Date(2026, 0, 1 + Math.floor(Math.random() * 700), Math.floor(Math.random() * 24), Math.floor(Math.random() * 60));
    const h = Math.round(Math.random() * 480) / 4;
    const b = H.sumar(a, h);
    if (Math.abs(H.entre(a, b) - h) > 1e-9) fallos++;
    if (h > 0 && Math.abs(H.entre(H.restar(b, h), b) - h) > 1e-9) fallos++;
}
igual('2.000 idas y vueltas al azar', fallos, 0);

console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
