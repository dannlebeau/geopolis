# Changelog

Todos los cambios relevantes de este proyecto se documentan en este archivo.

El formato sigue [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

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

[0.2.0]: https://github.com/dannlebeau/geopolis/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/dannlebeau/geopolis/releases/tag/v0.1.1
