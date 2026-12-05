/*
 * Cálculo de plazos en horas hábiles: lunes a viernes de 09:00 a 18:00, sin feriados nacionales.
 * Usa la hora local del navegador. Funciona en el navegador (window.HorasHabiles) y en Node (module.exports),
 * para poder probarlo sin abrir la página.
 */
(function (global) {
    'use strict';

    var INICIO = 9, FIN = 18, HORAS_DIA = FIN - INICIO, MS_H = 3600000;

    // Feriados nacionales de Chile 2026-2027, con los traslados a lunes que fija la ley.
    // Es la lista del demo: en un contrato real se usa el calendario oficial vigente.
    var FERIADOS = [
        '2026-01-01', '2026-04-03', '2026-04-04', '2026-05-01', '2026-05-21', '2026-06-21', '2026-06-29',
        '2026-07-16', '2026-08-15', '2026-09-18', '2026-09-19', '2026-10-12', '2026-10-31', '2026-11-01',
        '2026-12-08', '2026-12-25',
        '2027-01-01', '2027-03-26', '2027-03-27', '2027-05-01', '2027-05-21', '2027-06-21', '2027-06-28',
        '2027-07-16', '2027-08-15', '2027-09-18', '2027-09-19', '2027-10-11', '2027-10-31', '2027-11-01',
        '2027-12-08', '2027-12-25'
    ];
    var esFeriado = {};
    FERIADOS.forEach(function (f) { esFeriado[f] = true; });

    function dos(n) { return (n < 10 ? '0' : '') + n; }
    function ymd(d) { return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()); }
    function diaHabil(d) { var s = d.getDay(); return s !== 0 && s !== 6 && !esFeriado[ymd(d)]; }
    function aLas(d, h) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, 0, 0, 0); }
    function diaSiguiente(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, INICIO, 0, 0, 0); }
    function diaAnterior(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, FIN, 0, 0, 0); }

    /** ¿El instante cae dentro del horario hábil? */
    function enHorario(d) { return diaHabil(d) && d >= aLas(d, INICIO) && d < aLas(d, FIN); }

    /** Horas hábiles transcurridas entre a y b (0 si b no es posterior a a). */
    function entre(a, b) {
        a = new Date(a); b = new Date(b);
        if (!(b > a)) return 0;
        var ms = 0, dia = aLas(a, 0);
        while (dia < b) {
            if (diaHabil(dia)) {
                var ini = Math.max(a, aLas(dia, INICIO)), fin = Math.min(b, aLas(dia, FIN));
                if (fin > ini) ms += fin - ini;
            }
            dia = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() + 1);
        }
        return ms / MS_H;
    }

    /** Instante en que se cumplen `horas` hábiles contadas desde `desde`. */
    function sumar(desde, horas) {
        var c = new Date(desde), resto = horas * MS_H;
        for (var i = 0; i < 4000; i++) {
            if (!diaHabil(c) || c >= aLas(c, FIN)) { c = diaSiguiente(c); continue; }
            if (c < aLas(c, INICIO)) c = aLas(c, INICIO);
            var disp = aLas(c, FIN) - c;
            if (resto <= disp) return new Date(c.getTime() + resto);
            resto -= disp;
            c = diaSiguiente(c);
        }
        throw new Error('Plazo fuera de rango');
    }

    /** Instante que queda `horas` hábiles antes de `hasta` (para armar los datos de ejemplo). */
    function restar(hasta, horas) {
        var c = new Date(hasta), resto = horas * MS_H;
        for (var i = 0; i < 4000; i++) {
            if (resto <= 0 && enHorario(c)) return c;
            if (!diaHabil(c) || c <= aLas(c, INICIO)) { c = diaAnterior(c); continue; }
            if (c > aLas(c, FIN)) c = aLas(c, FIN);
            var disp = c - aLas(c, INICIO);
            if (resto < disp) return new Date(c.getTime() - resto);
            resto -= disp;
            c = diaAnterior(c);
        }
        throw new Error('Plazo fuera de rango');
    }

    /** Próxima apertura (el mismo instante si ya está en horario). */
    function proximaApertura(d) { return sumar(d, 0); }

    /** "45 min", "3 h 20 min", "2 d 4 h" (días hábiles de 9 horas). */
    function duracion(horas) {
        var min = Math.round(Math.abs(horas) * 60);
        if (min < 60) return min + ' min';
        var h = Math.floor(min / 60), m = min % 60;
        if (h < HORAS_DIA) return h + ' h' + (m ? ' ' + m + ' min' : '');
        var d = Math.floor(h / HORAS_DIA), hr = h % HORAS_DIA;
        return d + ' d' + (hr ? ' ' + hr + ' h' : '');
    }

    var api = { INICIO: INICIO, FIN: FIN, HORAS_DIA: HORAS_DIA, FERIADOS: FERIADOS, diaHabil: diaHabil, enHorario: enHorario, entre: entre, sumar: sumar, restar: restar, proximaApertura: proximaApertura, duracion: duracion };
    if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.HorasHabiles = api;
})(this);
