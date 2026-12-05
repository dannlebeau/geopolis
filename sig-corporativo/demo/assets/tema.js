/* Selector de tema Sistema / Claro / Oscuro, compartido por el visor y la mesa de soporte.
 * El script en <head> aplica el tema guardado antes de pintar; este archivo maneja el botón #btnTema
 * y avisa con el evento 'cambio-tema' para que el mapa cambie de fondo. */
(function () {
    'use strict';
    var CLAVE = 'geopolis-tema';
    var TEMAS = [['system', 'del sistema'], ['light', 'claro'], ['dark', 'oscuro']];
    var raiz = document.documentElement;

    function actual() { var t = raiz.dataset.theme; return t === 'light' || t === 'dark' ? t : 'system'; }
    function indice() { var a = actual(); for (var i = 0; i < TEMAS.length; i++) if (TEMAS[i][0] === a) return i; return 0; }

    window.esTemaOscuro = function () {
        var t = actual();
        return t === 'dark' || (t === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    };

    var btn = document.getElementById('btnTema');
    if (!btn) return;
    function rotular() {
        var i = indice(), sig = TEMAS[(i + 1) % TEMAS.length];
        btn.setAttribute('aria-label', 'Tema ' + TEMAS[i][1] + '. Cambiar a tema ' + sig[1]);
        btn.title = 'Tema ' + TEMAS[i][1];
    }
    btn.addEventListener('click', function () {
        var sig = TEMAS[(indice() + 1) % TEMAS.length][0];
        try {
            if (sig === 'system') { delete raiz.dataset.theme; localStorage.removeItem(CLAVE); }
            else { raiz.dataset.theme = sig; localStorage.setItem(CLAVE, sig); }
        } catch (e) { if (sig !== 'system') raiz.dataset.theme = sig; }
        rotular();
        document.dispatchEvent(new Event('cambio-tema'));
    });
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
        if (actual() === 'system') document.dispatchEvent(new Event('cambio-tema'));
    });
    rotular();
})();
