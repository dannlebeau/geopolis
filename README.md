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
