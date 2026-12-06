# Geopolis Consultores

Sitio web corporativo de **Sociedad de Profesionales Geopolis Consultores Limitada** — consultoría geoespacial, estudios ambientales e instrumentos de planificación territorial en Chile.

## Tecnologías

- HTML5 / CSS3 / JavaScript vanilla (sin frameworks)
- Google Fonts: Space Grotesk · Inter · JetBrains Mono
- Font Awesome 6.4.0
- Canvas API (animación de partículas y mockup geoespacial)
- IntersectionObserver (scroll reveal + contadores animados)

## Estructura

```
geopolis/
├── index.html        # Sitio completo (CSS + JS embebidos)
└── assests/
    └── css/
        └── style.css
```

## Visualizador de riesgo de incendio (demo)

`visualizador/demo/` consulta OpenStreetMap por Overpass. Los servidores públicos de Overpass suelen saturarse (502/504), así que la comuna de la demo (Arica) usa datos guardados en `visualizador/demo/data/overpass/`. El resto de las comunas se consulta en vivo, con un servidor de respaldo.

Para actualizar o agregar los datos guardados de una comuna (necesita internet):

```bash
cd visualizador/demo
node scripts/generar-cache.mjs "Arica" "Arica y Parinacota"
```

## Academia: módulo de ejemplo (demo)

`academia/demo/` es un módulo e-learning completo, «El calor en tu barrio», enlazado desde `academia.html`. No necesita servidor propio: todo es estático.

- `index.html` y `assets/`: el curso (pasos, cápsulas narradas con la voz del navegador, cuestionarios, mapa, certificado). El avance se guarda en el navegador y, dentro de un LMS, por SCORM 1.2 (`assets/scorm.js`).
- `datos/independencia.json`: límite comunal y áreas verdes de Independencia (OpenStreetMap) y una grilla de 100 m con la distancia al área verde más cercana.
- `prueba-scorm.html`: LMS simulado que muestra cada llamada SCORM del curso. No va en el paquete.
- `descargas/modulo-calor-scorm12.zip`: el paquete SCORM para subir a Moodle u otro LMS.

Para regenerar los datos o el paquete (desde `academia/demo`):

```bash
node scripts/generar-datos.mjs          # consulta Overpass; necesita internet
node scripts/empaquetar-scorm.mjs       # después de cambiar cualquier archivo del curso
```

## SIG Corporativo: visor y mesa de soporte (demo)

`sig-corporativo/demo/` es estático y está enlazado desde `sig-corporativo.html`.

- `index.html` y `assets/visor.js`: visor que consume a la vez ArcGIS REST (áreas protegidas del SBAP) y servicios OGC (WMS, OGC API Features). Depende de servicios públicos de terceros: si uno no responde, el registro de consultas lo muestra.
- `mesa.html`, `assets/mesa.js` y `assets/horas-habiles.js`: mesa de soporte con bolsa de horas y plazos en horas hábiles. Los datos quedan en el navegador. Los feriados están en `horas-habiles.js` (2026-2027).

Para probar el cálculo de horas hábiles (desde `sig-corporativo/demo`):

```bash
node scripts/probar-horas-habiles.cjs
```

## API de Mapas: playground (demo)

`api-mapas/demo/` es estático y está enlazado desde `api-mapas.html`.

- `index.html` y `assets/playground.js`: mapa base, autocompletado, geocodificación directa e inversa, zona horaria, rutas y matriz. Usa los servidores públicos de prueba de Photon, OSRM (FOSSGIS) y OpenFreeMap, que no son para producción.
- `assets/formatos.js`: convierte las respuestas abiertas al formato compatible con las APIs comerciales.

Para probar las conversiones (desde `api-mapas/demo`, sin red):

```bash
node scripts/probar-formatos.cjs
```

## Brochure

El PDF que se descarga desde Contacto (`assests/brochure-geopolis.pdf`) se genera desde `assests/brochure/brochure.html` (A4, dos páginas). Para actualizarlo, edita el HTML y vuelve a imprimirlo con Edge o Chrome sin interfaz (necesita red para las fuentes):

```bash
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --no-pdf-header-footer \
  --virtual-time-budget=10000 --print-to-pdf="$PWD/assests/brochure-geopolis.pdf" \
  "file:///$PWD/assests/brochure/brochure.html"
```

Revisa que siga en dos páginas antes de subirlo.

## Secciones

| Sección | Descripción |
|---|---|
| Hero | Partículas animadas, tagline, CTAs |
| Nosotros | Propuesta de valor, stats acumulados |
| Servicios | 6 cards con badges normativos |
| Plataforma | Visualizador geoespacial (en desarrollo) |
| Equipo | Tres socios con formación y experiencia real |
| Contacto | Formulario + email |

## Servicios y normativa

| Servicio | Referencia legal |
|---|---|
| Formulación de Proyectos | FNDR · BIP · SNI |
| PACCC | Ley 21.455 — Marco de Cambio Climático |
| PRRD | Ley 21.364 — Sistema Nacional PRRD |
| PCE | Ley 21.364 — SNPRD |
| Ordenamiento Territorial | LGUC DFL-458 · Ley 21.450 |
| DIA / EIA | Ley 19.300 — Bases del Medio Ambiente |

## Equipo

- **José Córdova Fredes** — Doctor(c) Planificación Territorial UB · Geógrafo PUC · Desarrollador geoespacial
- **Matías Galarce Molina** — Geógrafo PUC (dos votos de distinción) · Diploma SIG U. de Chile · Territorio comunitario y PRRD
- **Cristóbal Palma Torres** — Geógrafo PUC · Magíster(c) MAGAR UdeC · Gestión del riesgo y resiliencia

## Contacto

contacto@geopolis.cl · Chile
