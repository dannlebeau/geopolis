/*
 * Consultas Overpass del visualizador. Las usan app.js (en el navegador) y
 * scripts/generar-cache.mjs (en Node), para que los datos guardados en data/overpass/
 * salgan de exactamente las mismas consultas.
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Consultas = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Nombre de archivo para los datos guardados de una comuna: "Arica" → "arica". */
  function slug(texto) {
    return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function forestal(comuna, { s, w, n, e }) {
    return {
      vegetacion: `
[out:json][timeout:35];
area["name"="${comuna}"]["admin_level"="8"]["boundary"="administrative"]->.a;
(
  way["landuse"~"^(forest|orchard|vineyard|grass)$"](area.a);
  way["natural"~"^(wood|scrub|heath|grassland)$"](area.a);
  relation["landuse"~"^(forest)$"](area.a);
  relation["natural"~"^(wood|scrub)$"](area.a);
);
out geom;`,
      vegetacionBbox: `
[out:json][timeout:35];
(
  way["landuse"~"^(forest|orchard|vineyard|grass)$"](${s},${w},${n},${e});
  way["natural"~"^(wood|scrub|heath|grassland)$"](${s},${w},${n},${e});
);
out geom;`,
      cuarteles: `
[out:json][timeout:20];
(
  node["amenity"="fire_station"](${s - 0.05},${w - 0.05},${n + 0.05},${e + 0.05});
  way["amenity"="fire_station"](${s - 0.05},${w - 0.05},${n + 0.05},${e + 0.05});
);
out center;`,
    };
  }

  function urbano(comuna, { s, w, n, e }) {
    return {
      urbano: `
[out:json][timeout:35];
area["name"="${comuna}"]["admin_level"="8"]["boundary"="administrative"]->.a;
(
  node["emergency"="fire_hydrant"](area.a);
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service|track|path|footway|cycleway|pedestrian|steps|living_street|road)$"](area.a);
  node["amenity"="fire_station"](area.a);
  way["amenity"="fire_station"](area.a);
);
out geom;`,
      urbanoBbox: `
[out:json][timeout:35];
(
  node["emergency"="fire_hydrant"](${s},${w},${n},${e});
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service|track|path|footway|cycleway|pedestrian|steps|living_street|road)$"](${s},${w},${n},${e});
  node["amenity"="fire_station"](${s - 0.05},${w - 0.05},${n + 0.05},${e + 0.05});
  way["amenity"="fire_station"](${s - 0.05},${w - 0.05},${n + 0.05},${e + 0.05});
);
out geom;`,
    };
  }

  return { slug, forestal, urbano };
});
