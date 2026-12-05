/*
 * Mesa de soporte del demo SIG Corporativo: bolsa de horas, plazos por prioridad en horas hábiles,
 * registro de horas e informe. Todo queda en el navegador (localStorage); no hay servidor.
 */
(function () {
    'use strict';

    var H = window.HorasHabiles;
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var CLAVE = 'geopolis-sig-mesa-v1';
    var BOLSA = 100;
    var PRIORIDADES = {
        critica: { nombre: 'Crítica', resp: 1, sol: 4, uso: 'La plataforma o un servicio clave no funciona para nadie.' },
        alta: { nombre: 'Alta', resp: 2, sol: 8, uso: 'Una función importante falla y no hay alternativa.' },
        media: { nombre: 'Media', resp: 4, sol: 18, uso: 'Falla con alternativa, o un ajuste con fecha cercana.' },
        baja: { nombre: 'Baja', resp: 8, sol: 45, uso: 'Mejoras, consultas y cambios sin urgencia.' }
    };
    var ORDEN_PRIO = ['critica', 'alta', 'media', 'baja'];
    var nf1 = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
    var fFecha = new Intl.DateTimeFormat('es-CL', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

    // ── Datos ───────────────────────────────────────────────────────────
    // Los de ejemplo se arman hacia atrás desde ahora, en horas hábiles, para que los relojes tengan sentido cualquier día.
    function ejemplo() {
        var ahora = new Date();
        function req(n, titulo, componente, prioridad, hace, resp, sol, horas, detalle) {
            var creado = H.restar(ahora, hace);
            var r = { id: 'REQ-' + String(n).padStart(3, '0'), titulo: titulo, componente: componente, prioridad: prioridad, detalle: detalle || '',
                creado: creado.toISOString(), respondido: null, resuelto: null, registros: [] };
            if (resp != null) r.respondido = H.sumar(creado, resp).toISOString();
            var paso = (sol != null ? sol : hace) / (horas.length + 1);
            horas.forEach(function (h, i) { r.registros.push({ fecha: H.sumar(creado, Math.max(resp || 0, paso * (i + 1))).toISOString(), horas: h[0], detalle: h[1] }); });
            if (sol != null) r.resuelto = H.sumar(creado, sol).toISOString();
            return r;
        }
        return {
            sig: 8,
            reqs: [
                req(1, 'Carga mensual de datos desde la API de monitoreo', 'Integraciones', 'media', 120, 2, 16,
                    [[7, 'Script de ingesta con reintentos y validación de esquema'], [3.5, 'Pruebas en QA y documentación de la tarea programada']]),
                req(2, 'Ajuste de simbología de la capa de áreas protegidas', 'Visor web', 'baja', 95, 4, 20,
                    [[2, 'Nueva paleta por categoría y leyenda; validado con la contraparte']]),
                req(3, 'El servicio de mapas de humedales responde lento en el visor público', 'Servicios de mapas', 'alta', 70, 1.5, 7,
                    [[2, 'Diagnóstico: la consulta no usaba índice espacial'], [3.5, 'Índice espacial y caché de teselas; pruebas en QA'], [1, 'Paso a producción y verificación']]),
                req(4, 'El visor público no carga después de renovar el certificado del servidor', 'Visor web', 'critica', 52, 0.5, 5.5,
                    [[4.5, 'Cadena de certificados incompleta; se reinstala y se reinician servicios'], [1, 'Se agrega la revisión de certificados al monitoreo']],
                    'Pantalla en blanco para todos los usuarios externos desde la mañana.'),
                req(5, 'El geoproceso de cálculo de superficies falla con geometrías nulas', 'Geoprocesos', 'media', 14, 3, null,
                    [[3, 'Reproducido con capa de prueba; corrección en una rama aparte']]),
                req(6, 'Agregar la capa de sitios prioritarios al visor', 'Visor web', 'baja', 12, 5, null,
                    [[2.5, 'Publicación del servicio en desarrollo y configuración de la ventana emergente']]),
                req(7, 'La exportación a Excel corta los nombres con tildes', 'Integraciones', 'media', 1.5, null, null, [],
                    'Pasa con "Región de Ñuble" y "Los Ríos": quedan como "Regi" y "Los R".')
            ]
        };
    }

    var estado;
    function cargar() {
        try { var e = JSON.parse(localStorage.getItem(CLAVE)); if (e && Array.isArray(e.reqs)) return e; } catch (err) { /* datos dañados: se vuelve al ejemplo */ }
        return ejemplo();
    }
    function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch (e) { /* sin almacenamiento: el demo sigue en memoria */ } }
    estado = cargar();
    guardar();

    // ── Cálculos ────────────────────────────────────────────────────────
    function horasDe(r) { return r.registros.reduce(function (s, x) { return s + x.horas; }, 0); }
    function consumidas() { return estado.reqs.reduce(function (s, r) { return s + horasDe(r); }, 0); }

    // Estado de un plazo: { cumplido: true|false|null (aún corre), usadas, limite, resto, vence }
    function plazo(r, tipo) {
        var p = PRIORIDADES[r.prioridad], limite = tipo === 'resp' ? p.resp : p.sol;
        var fin = tipo === 'resp' ? r.respondido : r.resuelto;
        var creado = new Date(r.creado), vence = H.sumar(creado, limite);
        if (fin) { var usadas = H.entre(creado, new Date(fin)); return { cumplido: usadas <= limite + 1e-9, usadas: usadas, limite: limite, vence: vence }; }
        var u = H.entre(creado, new Date());
        return { cumplido: u > limite ? false : null, abierto: true, usadas: u, limite: limite, resto: limite - u, vence: vence };
    }
    function chipPlazo(pl) {
        var s = document.createElement('span'); s.className = 'chip';
        if (pl.abierto) {
            if (pl.resto < 0) { s.classList.add('mal'); s.textContent = 'Vencido hace ' + H.duracion(-pl.resto); }
            else { s.classList.add(pl.resto <= pl.limite * 0.25 ? 'alerta' : 'acento'); s.textContent = 'Quedan ' + H.duracion(pl.resto); }
        } else if (pl.cumplido) { s.classList.add('ok'); s.textContent = 'En plazo · ' + H.duracion(pl.usadas); }
        else { s.classList.add('mal'); s.textContent = 'Fuera de plazo · +' + H.duracion(pl.usadas - pl.limite); }
        return s;
    }
    function estadoReq(r) { return r.resuelto ? 'Resuelto' : r.respondido ? 'En curso' : 'Ingresado'; }
    function fmt(iso) { return fFecha.format(new Date(iso)); }

    // ── Pintar ──────────────────────────────────────────────────────────
    var seleccion = null;

    function pintarKpis() {
        var usadas = consumidas(), pct = usadas / BOLSA * 100, disp = BOLSA - usadas;
        $('#kpiConsumidas').textContent = nf1.format(usadas) + ' h';
        $('#kpiBolsa').textContent = 'de ' + BOLSA + ' h contratadas · ' + Math.round(pct) + ' %';
        var barra = $('#barraBolsa');
        barra.firstChild.style.width = Math.min(100, pct) + '%';
        barra.className = 'barra' + (pct >= 95 ? ' mal' : pct >= 80 ? ' alerta' : '');
        $('#kpiDisponibles').textContent = nf1.format(disp) + ' h';

        // Ritmo: horas por día hábil desde el primer requerimiento.
        var primero = estado.reqs.reduce(function (m, r) { return !m || r.creado < m ? r.creado : m; }, null);
        var dias = primero ? H.entre(new Date(primero), new Date()) / H.HORAS_DIA : 0;
        $('#kpiProyeccion').textContent = dias >= 1 && usadas > 0
            ? 'Al ritmo actual (' + nf1.format(usadas / dias) + ' h por día hábil) alcanzan para unos ' + Math.floor(disp / (usadas / dias)) + ' días hábiles.'
            : 'Sin consumo suficiente para proyectar.';

        var resp = { si: 0, n: 0 }, sol = { si: 0, n: 0 };
        estado.reqs.forEach(function (r) {
            var a = plazo(r, 'resp'), b = plazo(r, 'sol');
            if (a.cumplido !== null) { resp.n++; if (a.cumplido) resp.si++; }
            if (b.cumplido !== null) { sol.n++; if (b.cumplido) sol.si++; }
        });
        var tot = resp.n + sol.n;
        $('#kpiSla').textContent = tot ? Math.round((resp.si + sol.si) / tot * 100) + ' %' : '—';
        $('#kpiSlaDet').textContent = 'Respuesta ' + resp.si + ' de ' + resp.n + ' · solución ' + sol.si + ' de ' + sol.n;

        var abiertos = estado.reqs.filter(function (r) { return !r.resuelto; });
        var porVencer = 0, vencidos = 0;
        abiertos.forEach(function (r) {
            var pl = plazo(r, r.respondido ? 'sol' : 'resp');
            if (pl.resto < 0) vencidos++; else if (pl.resto <= pl.limite * 0.25) porVencer++;
        });
        $('#kpiAbiertos').textContent = abiertos.length;
        $('#kpiAbiertosDet').textContent = (vencidos ? vencidos + ' vencido' + (vencidos > 1 ? 's' : '') : 'Ninguno vencido') + ' · ' + porVencer + ' por vencer';

        var aviso = $('#avisoBolsa');
        aviso.hidden = pct < 80;
        if (pct >= 80) aviso.textContent = pct >= 100
            ? 'La bolsa de horas se agotó. Para seguir hay que acordar una ampliación con la contraparte.'
            : 'Se ha consumido el ' + Math.round(pct) + ' % de la bolsa. Conviene avisar a la contraparte y acordar una ampliación o repriorizar.';
    }

    function pintarTabla() {
        var tb = $('#tablaReq tbody');
        tb.textContent = '';
        estado.reqs.slice().sort(function (a, b) {
            // Abiertos primero, por prioridad; luego resueltos, del más reciente al más antiguo.
            if (!!a.resuelto !== !!b.resuelto) return a.resuelto ? 1 : -1;
            if (!a.resuelto) return ORDEN_PRIO.indexOf(a.prioridad) - ORDEN_PRIO.indexOf(b.prioridad) || (a.creado < b.creado ? -1 : 1);
            return a.resuelto < b.resuelto ? 1 : -1;
        }).forEach(function (r) {
            var tr = document.createElement('tr');
            tr.tabIndex = 0;
            tr.dataset.id = r.id;
            tr.setAttribute('aria-selected', String(r.id === seleccion));
            var td = function (cls) { var c = document.createElement('td'); if (cls) c.className = cls; tr.append(c); return c; };
            td('mono').textContent = r.id;
            var c2 = td('titulo'); c2.textContent = r.titulo;
            var sub = document.createElement('span'); sub.className = 'sub';
            sub.textContent = r.componente + ' · ' + fmt(r.creado) + ' · ' + estadoReq(r);
            c2.append(sub);
            var c3 = td('prio-' + r.prioridad); c3.textContent = PRIORIDADES[r.prioridad].nombre;
            td().append(chipPlazo(plazo(r, 'resp')));
            td().append(chipPlazo(plazo(r, 'sol')));
            td('num').textContent = nf1.format(horasDe(r));
            tr.addEventListener('click', function () { elegir(r.id); });
            tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); elegir(r.id); } });
            tb.append(tr);
        });
    }

    function pintarReloj() {
        var ahora = new Date();
        $('#txtReloj').innerHTML = 'Ahora: <strong>' + fFecha.format(ahora) + '</strong>';
        $('#txtHorario').textContent = H.enHorario(ahora)
            ? 'Horario hábil: los plazos están corriendo.'
            : 'Fuera de horario: los plazos siguen el ' + fFecha.format(H.proximaApertura(ahora)) + '.';
    }

    function pintarDetalle() {
        var caja = $('#detalle');
        var r = estado.reqs.find(function (x) { return x.id === seleccion; });
        caja.innerHTML = '<h2><i class="fas fa-circle-info"></i> Detalle</h2>';
        if (!r) { caja.insertAdjacentHTML('beforeend', '<p class="vacio">Elige un requerimiento de la lista.</p>'); return; }

        var h3 = document.createElement('h3'); h3.textContent = r.id + ' · ' + r.titulo;
        var meta = document.createElement('p'); meta.className = 'meta';
        meta.textContent = r.componente + ' · prioridad ' + PRIORIDADES[r.prioridad].nombre.toLowerCase() + ' · ' + estadoReq(r) + ' · ' + nf1.format(horasDe(r)) + ' h';
        caja.append(h3, meta);
        if (r.detalle) { var d = document.createElement('p'); d.style.fontSize = '.85rem'; d.textContent = r.detalle; caja.append(d); }

        var pr = plazo(r, 'resp'), ps = plazo(r, 'sol');
        var pl = document.createElement('p'); pl.style.cssText = 'font-size:.8rem;color:var(--muted);margin-top:.5rem';
        pl.textContent = 'Respuesta comprometida: ' + fmt(pr.vence.toISOString()) + ' · solución: ' + fmt(ps.vence.toISOString()) + '.';
        caja.append(pl);

        var ev = [{ f: r.creado, t: 'Ingreso del requerimiento' }];
        if (r.respondido) ev.push({ f: r.respondido, t: 'Primera respuesta: análisis y profesional asignado' });
        r.registros.forEach(function (x) { ev.push({ f: x.fecha, t: nf1.format(x.horas) + ' h · ' + x.detalle }); });
        if (r.resuelto) ev.push({ f: r.resuelto, t: 'Resuelto y validado' });
        ev.sort(function (a, b) { return a.f < b.f ? -1 : 1; });
        var ul = document.createElement('ul'); ul.className = 'linea';
        ev.forEach(function (e) { var li = document.createElement('li'); var t = document.createElement('time'); t.dateTime = e.f; t.textContent = fmt(e.f); li.append(t, document.createTextNode(e.t)); ul.append(li); });
        caja.append(ul);

        if (r.resuelto) return;
        if (!r.respondido) {
            var b = document.createElement('button'); b.type = 'button'; b.className = 'btn chico'; b.style.marginBottom = '.8rem';
            b.innerHTML = '<i class="fas fa-reply"></i> Registrar primera respuesta';
            b.addEventListener('click', function () { b.disabled = true; r.respondido = new Date().toISOString(); cambio(); });
            caja.append(b);
        }
        var f = document.createElement('form'); f.noValidate = true;
        f.innerHTML = '<div class="fila-campos"><div class="campo"><label for="hHoras">Horas</label><input type="number" id="hHoras" min="0.25" max="12" step="0.25" value="1"></div>' +
            '<div class="campo"><label for="hDetalle">Qué se hizo</label><input type="text" id="hDetalle" maxlength="160" autocomplete="off"></div></div>' +
            '<p class="error" role="alert" hidden></p>' +
            '<div style="display:flex;gap:.4rem;flex-wrap:wrap"><button class="btn chico primario" type="submit"><i class="fas fa-clock"></i> Registrar horas</button>' +
            '<button class="btn chico" type="button" data-cerrar><i class="fas fa-check"></i> Marcar resuelto</button></div>';
        caja.append(f);
        var err = $('.error', f);
        function error(m) { err.textContent = m; err.hidden = !m; }
        f.addEventListener('submit', function (e) {
            e.preventDefault();
            var horas = parseFloat($('#hHoras', f).value), det = $('#hDetalle', f).value.trim();
            var disp = BOLSA - consumidas();
            if (!(horas > 0) || Math.abs(horas * 4 - Math.round(horas * 4)) > 1e-9) return error('Las horas van en tramos de 15 minutos (0,25).');
            if (horas > 12) return error('Un registro no puede pasar de 12 horas; divide el trabajo en varios.');
            if (horas > disp + 1e-9) return error(disp <= 0 ? 'La bolsa está agotada: no se pueden registrar más horas.' : 'Solo quedan ' + nf1.format(disp) + ' h en la bolsa.');
            if (det.length < 5) return error('Describe en pocas palabras qué se hizo.');
            $('button[type=submit]', f).disabled = true;
            var ahora = new Date().toISOString();
            if (!r.respondido) r.respondido = ahora; // trabajar en el requerimiento cuenta como primera respuesta
            r.registros.push({ fecha: ahora, horas: horas, detalle: det });
            cambio();
        });
        $('[data-cerrar]', f).addEventListener('click', function (e) {
            if (!r.registros.length) return error('Registra antes las horas trabajadas.');
            e.currentTarget.disabled = true;
            var ahora = new Date().toISOString();
            if (!r.respondido) r.respondido = ahora;
            r.resuelto = ahora;
            cambio();
        });
    }

    function elegir(id) { seleccion = id; pintarTabla(); pintarDetalle(); }
    function pintar() { pintarReloj(); pintarKpis(); pintarTabla(); pintarDetalle(); }
    function cambio() { guardar(); pintar(); }

    // ── Tabla de niveles de servicio y formulario ───────────────────────
    var tSla = $('#tablaSla'), selP = $('#nPrioridad');
    ORDEN_PRIO.forEach(function (k) {
        var p = PRIORIDADES[k];
        var tr = document.createElement('tr');
        tr.innerHTML = '<td class="prio-' + k + '" style="font-weight:600"></td><td></td><td class="mono"></td><td class="mono"></td>';
        tr.children[0].textContent = p.nombre; tr.children[1].textContent = p.uso;
        tr.children[2].textContent = H.duracion(p.resp) + ' háb.'; tr.children[3].textContent = H.duracion(p.sol) + ' háb.';
        tSla.append(tr);
        var o = document.createElement('option'); o.value = k; o.textContent = p.nombre; if (k === 'media') o.selected = true; selP.append(o);
    });

    var frm = $('#frmNuevo'), errN = $('#errNuevo'), btnN = $('#btnNuevo');
    frm.addEventListener('submit', function (e) {
        e.preventDefault();
        if (btnN.disabled) return;
        var titulo = $('#nTitulo').value.trim();
        if (titulo.length < 8) { errN.textContent = 'Escribe en una frase qué pasa o qué se necesita (al menos 8 caracteres).'; errN.hidden = false; $('#nTitulo').focus(); return; }
        errN.hidden = true;
        btnN.disabled = true;
        var r = { id: 'REQ-' + String(estado.sig++).padStart(3, '0'), titulo: titulo, componente: $('#nComponente').value, prioridad: selP.value,
            detalle: $('#nDetalle').value.trim(), creado: new Date().toISOString(), respondido: null, resuelto: null, registros: [] };
        estado.reqs.push(r);
        frm.reset(); selP.value = 'media';
        seleccion = r.id;
        cambio();
        setTimeout(function () { btnN.disabled = false; }, 600);
    });

    // ── Informe ─────────────────────────────────────────────────────────
    function iso(d) { var x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0') + ' ' + String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); }
    function num(n) { return n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ','); }
    function celda(v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    $('#btnCsv').addEventListener('click', function () {
        var filas = [['N°', 'Requerimiento', 'Componente', 'Prioridad', 'Estado', 'Ingreso', 'Primera respuesta', 'Horas háb. a respuesta', 'Plazo respuesta (h)', 'Respuesta en plazo',
            'Resolución', 'Horas háb. a solución', 'Plazo solución (h)', 'Solución en plazo', 'Horas consumidas']];
        estado.reqs.forEach(function (r) {
            var a = plazo(r, 'resp'), b = plazo(r, 'sol');
            var si = function (p) { return p.cumplido === null ? 'En curso' : p.cumplido ? 'Sí' : 'No'; };
            filas.push([r.id, r.titulo, r.componente, PRIORIDADES[r.prioridad].nombre, estadoReq(r), iso(r.creado),
                r.respondido ? iso(r.respondido) : '', r.respondido ? num(a.usadas) : '', a.limite, si(a),
                r.resuelto ? iso(r.resuelto) : '', r.resuelto ? num(b.usadas) : '', b.limite, si(b), num(horasDe(r))]);
        });
        filas.push([]);
        filas.push(['Bolsa contratada (h)', BOLSA]);
        filas.push(['Horas consumidas', num(consumidas())]);
        filas.push(['Horas disponibles', num(BOLSA - consumidas())]);
        // BOM y punto y coma: Excel en español lo abre con tildes y columnas correctas.
        var csv = '﻿' + filas.map(function (f) { return f.map(celda).join(';'); }).join('\r\n');
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        a.download = 'informe-horas-' + iso(new Date()).slice(0, 10) + '.csv';
        document.body.append(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
    $('#btnImprimir').addEventListener('click', function () {
        var primero = estado.reqs.reduce(function (m, r) { return !m || r.creado < m ? r.creado : m; }, null);
        $('#impPeriodo').textContent = 'Periodo: ' + (primero ? iso(primero).slice(0, 10) : '—') + ' a ' + iso(new Date()).slice(0, 10) +
            '. Plazos en horas hábiles (lunes a viernes, 09:00 a 18:00). Documento de demostración.';
        window.print();
    });

    // Reinicio en dos toques, sin diálogos del navegador.
    var btnR = $('#btnReiniciar'), armado = null;
    btnR.addEventListener('click', function () {
        if (!armado) {
            btnR.innerHTML = '<i class="fas fa-triangle-exclamation"></i> Toca otra vez para borrar tus cambios';
            armado = setTimeout(function () { armado = null; btnR.innerHTML = '<i class="fas fa-rotate-left"></i> Volver a los datos de ejemplo'; }, 4000);
            return;
        }
        clearTimeout(armado); armado = null;
        btnR.innerHTML = '<i class="fas fa-rotate-left"></i> Volver a los datos de ejemplo';
        estado = ejemplo(); seleccion = null; cambio();
    });

    pintar();
    // Los relojes avanzan solos: se repinta cada 30 s, salvo la parte donde está el foco (alguien escribiendo o navegando con teclado).
    setInterval(function () {
        pintarReloj(); pintarKpis();
        var foco = document.activeElement;
        if (!foco || !$('#tablaReq').contains(foco)) pintarTabla();
        if (!foco || !$('#detalle').contains(foco)) pintarDetalle();
    }, 30000);
})();
