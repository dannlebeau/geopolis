# Changelog

Todos los cambios relevantes de este proyecto se documentan en este archivo.

El formato sigue [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [0.12.0] - 2026-12-23

### Added

- Página `/trazo` con la ficha de **trazo · por Geopolis**, la app de terreno de la consultora: qué captura, dónde funciona, qué entrega, cómo se conecta con SITIC (terreno → GeoJSON → geoportal), lo que está en desarrollo (formularios georreferenciados, fotos, sincronización y trabajo en equipo) y una tabla de detalles técnicos. La ficha enlaza a la app publicada en `https://trazo.geopolis.cl` desde el aviso de estado y desde el botón "Abrir trazo".
- Tarjeta de trazo en I+D+I, con el ícono del propio producto, el estado "En prueba" y dos enlaces (la ficha y `trazo.geopolis.cl`), más una línea en las características de SITIC que enlaza a la ficha.
- `/trazo` en el `sitemap.xml`.

### Changed

- La grilla de I+D+I pasa de cuatro a tres columnas: con cinco productos, cuatro columnas dejaban una tarjeta sola en la segunda fila.

## [0.11.1] - 2026-12-20

### Changed

- `/territorio-nomade` actualiza su franja de cifras con las de territorionomade.cl: 95 % menos tiempo para armar la base de una comuna (unos 25 minutos en vez de 9 horas), 28,3 GB de datos nacionales que no se descargan (antes 8,3 GB), 99,9 % menos espacio en disco (la comuna típica guarda 26 MB) y más de 80 capas. Las notas explican el cálculo y la medición del servidor de Nomade.

## [0.11.0] - 2026-12-20

### Added

- Los dos plugins muestran su logo propio en la tarjeta de I+D+I y en su página, en lugar de un ícono genérico. El de Nomade (`assests/nomade/nomade-logo.svg`, copiado del plugin) va sobre una placa clara para que se lea en el fondo oscuro.
- Enlaces a la ficha de cada plugin en el repositorio oficial de QGIS (https://plugins.qgis.org/plugins/Nomade/ y https://plugins.qgis.org/plugins/Atalaya/) en las tarjetas y en el cierre de cada página. Mientras no estén publicados ahí, esos enlaces dan error 404.

## [0.10.0] - 2026-12-20

### Added

- Atalaya, el plugin de Geopolis para QGIS sobre amenazas naturales, se suma a I+D+I junto a Territorio Nomade:
  - tarjeta en la sección I+D+I del inicio, que pasa a una grilla de cuatro columnas;
  - página `/atalaya` con las tres preguntas que responde, las cuatro amenazas (tsunami, aluvión, incendio forestal y multiamenaza), lo que entrega, sus fuentes de datos, el aviso de que es un análisis preliminar y un enlace a su código público;
  - logo de Atalaya en `assests/atalaya/` y la página en `sitemap.xml`.

## [0.9.1] - 2026-12-17

### Changed

- `/academia` indica que el módulo de ejemplo es un caso real, elaborado para una propuesta presentada a un organismo público, y ya no nombra la comuna.
  - El demo (`academia/demo/`) tampoco la nombra en sus textos visibles: el aviso, el título del caso, la descripción del mapa, una pregunta del quiz y el mensaje al marcar fuera del mapa. El paquete SCORM se regeneró con estos cambios.

### Fixed

- Las comillas angulares se reemplazan por comillas rectas en todo el sitio: `academia.html`, el demo de la Academia, el playground de la API de Mapas, el brochure, el README y este CHANGELOG.
- La entrada 0.8.0 (programa de voluntariado) se había perdido de este CHANGELOG al resolver un conflicto de merge; se restaura.

## [0.9.0] - 2026-12-17

### Changed

- `/acerca-de` deja de repetir las secciones "Quiénes somos" y "El equipo" del inicio y pasa a tener contenido propio:
  - datos de la empresa: razón social, RUT, fecha de constitución, cobertura y contacto;
  - "Cómo trabajamos", con cuatro principios, entre ellos los resguardos de probidad del voluntariado;
  - una ficha por socio con formación, especialidad, experiencia, LinkedIn y correo. José Córdova-Fredes suma el diplomado en Formulación y Evaluación de Proyectos de la Universidad de Concepción.
- El nombre queda unificado como "Córdova-Fredes", igual que en el inicio, y los datos estructurados pasan a `AboutPage` con la organización, su RUT y sus socios.

## [0.8.0] - 2026-12-17

### Added

- Página `/voluntariado` del programa de voluntariado: Geopolis formula sin costo perfiles de inversión pública para comunas con poco equipo y los acompaña hasta la RS. Incluye qué se ofrece, qué incluye y qué no, los pasos, los resguardos de probidad, la experiencia del equipo y cómo postular (5 cupos al mes, respuesta en menos de 3 días hábiles).
  - Geopolis deja los antecedentes y las respuestas a las observaciones listos; el ingreso al BIP lo hace el municipio.
  - "Cómo postular" termina en un recuadro "Conversemos", cuyo botón abre un correo a José Córdova-Fredes con asunto y campos listos para completar.
- Enlaces al programa desde el menú superior, la tarjeta de Formulación de Proyectos y el pie del inicio, y desde el final de `/formulacion-proyectos`. Entre 901 y 1200 px el menú reduce el espacio entre enlaces para que quepa la nueva opción. La página entra en `sitemap.xml`.

## [0.7.0] - 2026-12-10

### Added

- Bloqueo del clic derecho en todas las páginas del sitio, incluidos los demos y el brochure. Con el clic derecho también se bloquean:
  - el arrastre de contenido;
  - F12;
  - Ctrl+Shift+I/J/C, para abrir las herramientas de desarrollo;
  - Ctrl+U, para ver el código fuente;
  - Ctrl+S, para guardar la página.
- La protección vive en un archivo común, `assests/js/proteccion.js`. Antes solo existía en el inicio, escrita dentro de la página; ahora el inicio también carga el archivo común.

## [0.6.1] - 2026-12-10

### Fixed

- La galería de `/territorio-nomade` muestra solo Quinta Normal. La captura de cobertura de salud a 800 m pasa de Puerto Montt a Quinta Normal, y las pestañas y los textos quedan estandarizados en esa comuna.

## [0.6.0] - 2026-12-10

### Added

- Sección I+D+I en el inicio (`#idi`), en el menú y en el pie, con las líneas de innovación de Geopolis:
  - Territorio Nomade, el plugin para QGIS, enlazado a su página de presentación.
  - GEOIA, en exploración: IA sobre imágenes satelitales para reconocer agua, vegetación y floraciones, y detectar cambios. Se investiga con Google Earth Engine y con el modelo fundacional abierto Clay.
- Página `/territorio-nomade` (`territorio-nomade.html`), presentación del plugin al estilo de GEOIA. Aún no enlaza a territorionomade.cl:
  - Cifras del servicio.
  - Galería con tres capturas de la demo (Quinta Normal y Puerto Montt), en `assests/nomade/`.
  - Comparación entre el trabajo de hoy y el trabajo con Nomade.
  - Qué incluye, por qué QGIS y un botón para pedir probarlo.
- Página `/geoia` (`geoia.html`), enlazada desde la tarjeta GEOIA y en el sitemap:
  - Mapa con los seis casos chilenos.
  - Ejemplos de reconocimiento satelital con su código para el Code Editor de Earth Engine, con botón para copiarlo: agua, desierto florido, vegetación, incendios, cobertura de suelo y nieve.
  - El código del desierto florido lleva el crédito y la licencia MIT de geoia-bloom-huasco.
  - Metro IA por WhatsApp, en diseño: asistente para pasajeros y consultas de geoanálisis para municipios y planificadores.

## [0.5.1] - 2026-12-06

### Changed

- Brochure en PDF actualizado con los servicios del sitio:
  - Catastro de Arbolado Urbano entre los servicios especializados, en lugar de la Plataforma Geoespacial Web.
  - Grupo "Plataformas y formación": Geoportal SITIC, Academia Geopolis, API de Mapas y SIG Corporativo.
  - Sección "Pruébalo en línea" con los cuatro demos públicos y sus enlaces, que en el PDF se pueden abrir.
- El brochure ahora tiene su fuente en `assests/brochure/brochure.html`, con las instrucciones para regenerarlo en el README.

## [0.5.0] - 2026-12-05

### Added

- Demo de la API de Mapas en `api-mapas/demo/`, enlazado desde `api-mapas.html` con el botón "Abrir el playground".
  - Mapa base con teselas vectoriales (MapLibre y OpenFreeMap), con estilo claro, oscuro o a color, y descarga como imagen.
  - Autocompletado y geocodificación de direcciones de Chile (Photon), con el nivel de precisión de cada resultado: número de casa, calle, lugar o zona.
  - Geocodificación inversa al tocar el mapa y zona horaria oficial del punto, con las zonas propias de Magallanes y Rapa Nui.
  - Rutas en auto, a pie y en bicicleta, con puntos arrastrables, y matriz de tiempos y distancias de hasta 6 puntos (OSRM de FOSSGIS).
  - Cada respuesta se ve en formato abierto y en formato compatible con las APIs comerciales de geocodificación, rutas, matriz, autocompletado y zona horaria.
  - Contador de las llamadas de la sesión por tipo de servicio.
  - Prueba de las conversiones de formato: `node scripts/probar-formatos.cjs`.
  - Selector de tema Sistema / Claro / Oscuro.

## [0.4.0] - 2026-12-05

### Added

- Demo de SIG Corporativo en `sig-corporativo/demo/`, enlazado desde `sig-corporativo.html` con los botones "Ver el visor" y "Ver la mesa de soporte".
  - Visor ArcGIS + OGC: las áreas protegidas del SBAP (ArcGIS REST) y un relieve SRTM por WMS en el mismo mapa. Pide solo lo que está a la vista, simplificado según el zoom, filtra por categoría en el servidor y cuenta por categoría con una consulta de estadísticas. Al tocar un área muestra su ficha y el enlace al registro en el servicio.
  - Campo para conectar cualquier capa ArcGIS REST, WMS u OGC API Features, con ejemplos. Avisa cuando el servicio corta la respuesta por su tope de entidades.
  - Registro de cada consulta con su URL, estado, tamaño y tiempo.
  - Mesa de soporte: bolsa de 100 horas, plazos de respuesta y solución por prioridad en horas hábiles (lunes a viernes de 09:00 a 18:00, sin feriados), relojes que se detienen fuera de horario, registro de horas, cumplimiento de plazos, aviso al 80 % de la bolsa e informe en CSV o impreso.
  - Prueba del cálculo de horas hábiles: `node scripts/probar-horas-habiles.cjs`.
  - Selector de tema Sistema / Claro / Oscuro.

## [0.3.0] - 2026-12-05

### Added

- Demo de la Academia en `academia/demo/`: módulo e-learning "El calor en tu barrio", enlazado desde `academia.html` con los botones "Ver demo" y "Descargar paquete SCORM".
  - Pasos con la estructura de un curso real: diagnóstico sin nota, cápsulas con voz del navegador y subtítulos, lectura descargable, infografía, caso práctico, quiz que desbloquea la segunda parte con 60 %, foro, trabajo breve, evaluación final con 70 % y certificado descargable marcado como demo.
  - Mapa de Independencia con la distancia de cada cuadro de 100 m al área verde pública más cercana (OpenStreetMap). Al tocarlo indica el refugio de sombra más cercano y los minutos caminando.
  - El avance se guarda en el navegador y, dentro de un LMS, por SCORM 1.2: estado, nota y datos para retomar.
  - Paquete `descargas/modulo-calor-scorm12.zip`, LMS simulado `prueba-scorm.html` y scripts `generar-datos.mjs` y `empaquetar-scorm.mjs`.
  - Selector de tema Sistema / Claro / Oscuro.

## [0.2.0] - 2026-12-05

### Added

- Tres líneas de servicio nuevas en la sección Servicios del inicio, cada una con su página:
  - `academia.html`: cursos e-learning con contenido local, accesibilidad DUA y paquetes SCORM probados en Moodle.
  - `api-mapas.html`: mapas, geocodificación, autocompletado y rutas sobre software abierto, como alternativa de costo fijo a las suscripciones comerciales.
  - `sig-corporativo.html`: desarrollo y soporte de plataformas SIG sobre ArcGIS Enterprise y .NET o sobre PostGIS, GeoServer y QGIS, con bolsa de horas.
- Grupo "Plataformas y formación" en Servicios, con SITIC y las tres líneas nuevas en una fila de cuatro. Arriba quedan nueve tarjetas en tres filas completas; antes Teledetección quedaba sola.
- Enlaces a las tres páginas en el pie del inicio y en `sitemap.xml`.
- `PLAN.md` con los pasos siguientes de estas líneas.

## [0.1.1] - 2026-12-05

### Fixed

- El visualizador de riesgo de incendio (`visualizador/demo/`) mostraba "Error al cargar datos forestales" y "Error al cargar datos urbanos": `overpass-api.de` responde 502 cuando está saturado y el código leía ese error como si fuera JSON.
  - La comuna de la demo (Arica) usa ahora datos de OpenStreetMap guardados en `data/overpass/`, que se generan con `scripts/generar-cache.mjs`.
  - El resto de las comunas se consulta en vivo y prueba un servidor de respaldo (`maps.mail.ru`) si el principal falla.
  - Las consultas se envían como formulario y viven en `assets/js/consultas.js`, compartido con el generador.
- Al colapsar el panel izquierdo del visualizador quedaba una franja negra de 300 px y el mapa no se ensanchaba: el panel solo se desplazaba con `transform`. Ahora colapsa con margen y el mapa recalcula su tamaño. El botón ☰ ya no tapa el título ni el zoom.

[0.12.0]: https://github.com/dannlebeau/geopolis/compare/v0.11.1...v0.12.0
[0.11.1]: https://github.com/dannlebeau/geopolis/compare/v0.11.0...v0.11.1
[0.11.0]: https://github.com/dannlebeau/geopolis/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/dannlebeau/geopolis/compare/v0.9.1...v0.10.0
[0.9.1]: https://github.com/dannlebeau/geopolis/compare/v0.9.0...v0.9.1
[0.9.0]: https://github.com/dannlebeau/geopolis/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/dannlebeau/geopolis/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/dannlebeau/geopolis/compare/v0.6.1...v0.7.0
[0.6.1]: https://github.com/dannlebeau/geopolis/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/dannlebeau/geopolis/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/dannlebeau/geopolis/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/dannlebeau/geopolis/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/dannlebeau/geopolis/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/dannlebeau/geopolis/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/dannlebeau/geopolis/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/dannlebeau/geopolis/releases/tag/v0.1.1
