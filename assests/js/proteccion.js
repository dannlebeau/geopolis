/* Protección básica de contenido, común a todas las páginas de Geopolis.
   Desactiva el menú del clic derecho, el arrastre de contenido y los atajos para
   abrir las herramientas de desarrollo, ver el código fuente o guardar la página.
   Es disuasiva: no impide ver el código a quien lo busque de otra forma. */
(function () {
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    document.addEventListener('dragstart', function (e) { e.preventDefault(); });
    document.addEventListener('keydown', function (e) {
        var k = (e.key || '').toLowerCase();
        var mod = e.ctrlKey || e.metaKey;
        var bloquear =
            e.key === 'F12' ||
            (mod && e.shiftKey && ['i', 'j', 'c'].indexOf(k) !== -1) ||
            (mod && ['u', 's'].indexOf(k) !== -1);
        if (bloquear) e.preventDefault();
    });
    console.log('%cGeopolis Consultores', 'font-size:16px;font-weight:bold;color:#56bf56');
    console.log('%cEste sitio y su código son propiedad de Geopolis Consultores.', 'font-size:12px;color:#7a8fad');
})();
