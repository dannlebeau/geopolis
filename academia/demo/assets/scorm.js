/*
 * Comunicación SCORM 1.2 con la plataforma (Moodle u otro LMS).
 * Si el curso se abre fuera de una plataforma (como en el demo web), no hace nada
 * y el avance se guarda solo en el navegador.
 */
(function (raiz) {
    'use strict';
    var api = null;

    function buscarAPI(ventana) {
        var saltos = 0;
        while (ventana && saltos < 10) {
            try { if (ventana.API) return ventana.API; } catch (e) { return null; }
            if (ventana.parent === ventana) break;
            ventana = ventana.parent; saltos++;
        }
        return null;
    }

    function iniciar() {
        api = buscarAPI(window) || (window.opener ? buscarAPI(window.opener) : null);
        if (!api) return false;
        api.LMSInitialize('');
        var estado = api.LMSGetValue('cmi.core.lesson_status');
        if (estado === 'not attempted' || estado === '') api.LMSSetValue('cmi.core.lesson_status', 'incomplete');
        return true;
    }

    function poner(campo, valor) { if (api) api.LMSSetValue(campo, String(valor)); }
    function leer(campo) { return api ? api.LMSGetValue(campo) : ''; }
    function guardar() { if (api) api.LMSCommit(''); }
    function terminar() { if (api) { api.LMSCommit(''); api.LMSFinish(''); api = null; } }

    raiz.Scorm = {
        iniciar: iniciar,
        activo: function () { return !!api; },
        /** Guarda el avance para retomarlo (SCORM 1.2 admite hasta 4096 caracteres). */
        guardarEstado: function (obj) { var t = JSON.stringify(obj); if (t.length <= 4096) { poner('cmi.suspend_data', t); guardar(); } },
        leerEstado: function () { try { var t = leer('cmi.suspend_data'); return t ? JSON.parse(t) : null; } catch (e) { return null; } },
        nota: function (puntaje) { poner('cmi.core.score.min', 0); poner('cmi.core.score.max', 100); poner('cmi.core.score.raw', Math.round(puntaje)); guardar(); },
        estado: function (s) { poner('cmi.core.lesson_status', s); guardar(); }, // passed | failed | completed | incomplete
        terminar: terminar,
    };
})(window);
