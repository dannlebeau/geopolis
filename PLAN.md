# PLAN: nuevas líneas de servicio (Academia, API de Mapas, SIG Corporativo)

Objetivo: que Geopolis ofrezca tres líneas de servicio fijas, cada una con su página y, cuando corresponda, su plataforma.

## Pasos

1. [x] Páginas de servicio en el sitio (`academia.html`, `api-mapas.html`, `sig-corporativo.html`) y tarjetas en el inicio.
   - Prueba: abrir las páginas en el navegador, revisar enlaces, vista de escritorio y celular.
2. [ ] Moodle de prueba para validar paquetes SCORM (no público al principio).
   - Prueba: un SCORM de ejemplo con quiz y certificado funciona de punta a punta.
3. [ ] Prototipo de la API de mapas con datos de Chile (Photon o Pelias, Valhalla u OSRM, PMTiles).
   - Prueba: tasa de acierto de geocodificación sobre una muestra de direcciones reales, medida antes de ofrecer el servicio.

## Demos

- [x] Academia: módulo de ejemplo en `academia/demo/` (PR aparte).
- [x] SIG Corporativo: visor ArcGIS REST + OGC y mesa de soporte con niveles de servicio, en `sig-corporativo/demo/` (PR aparte).
- [x] API de Mapas: playground de geocodificación, rutas y matriz, en `api-mapas/demo/` (PR aparte).

## Pendiente del sitio

- El sitio no tiene selector de tema Sistema / Claro / Oscuro (convención de webs). Queda para un cambio aparte que abarque todas las páginas.
