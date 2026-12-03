// Centros de salud cercanos, a partir de datos públicos de OpenStreetMap
// (buscador Photon: https://photon.komoot.io).
//
// No hay calificaciones con estrellas: OpenStreetMap no las tiene y no se inventan.
// En su lugar, cada centro se clasifica en una CATEGORÍA útil para el paciente.

export const CATEGORIAS = {
  laboratorio: { nombre: 'Laboratorio', orden: 1 },
  cesfam: { nombre: 'CESFAM', orden: 2 },
  hospital: { nombre: 'Hospital', orden: 3 },
  clinica: { nombre: 'Clínica', orden: 4 },
  centro: { nombre: 'Centro médico', orden: 5 },
};

// Lugares de salud que no toman muestras de laboratorio.
const EXCLUIR = /dental|odontol|psicol|psiqui|veterin|kinesi|[oó]ptica|est[eé]tic|fonoaudi|podolog|oftalmo/i;

// Decide la categoría de un lugar. Devuelve null si no corresponde mostrarlo.
export function clasificar({ nombre = '', clave = '', valor = '' }) {
  if (!nombre || EXCLUIR.test(nombre)) return null;
  const etiqueta = `${clave}=${valor}`;

  if (/laborator|toma de muestra/i.test(nombre) || /^healthcare=(laboratory|sample_collection)$/.test(etiqueta)) return 'laboratorio';
  if (/cesfam|salud familiar|consultorio|cecosf/i.test(nombre)) return 'cesfam';
  if (/^hospital/i.test(nombre)) return 'hospital';
  if (/cl[ií]nica/i.test(nombre)) return 'clinica';
  if (/=hospital$/.test(etiqueta)) return 'hospital';
  if (/=(clinic|doctors|centre)$/.test(etiqueta)) return 'centro';
  return null;
}

// Distancia en metros entre dos puntos (fórmula del haversine).
export function distanciaMetros(lat1, lng1, lat2, lng2) {
  const rad = (g) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

// Convierte las respuestas de Photon en una lista limpia, sin repetidos,
// ordenada por distancia al punto de búsqueda.
export function procesarResultados(features, { lat, lng, maximo = 40 }) {
  const vistos = new Set();
  const centros = [];

  for (const f of features) {
    const p = f?.properties || {};
    const [lngLugar, latLugar] = f?.geometry?.coordinates || [];
    if (typeof latLugar !== 'number' || typeof lngLugar !== 'number') continue;

    const categoria = clasificar({ nombre: p.name, clave: p.osm_key, valor: p.osm_value });
    if (!categoria) continue;

    const direccion = [p.street, p.housenumber].filter(Boolean).join(' ');
    const llave = `${p.name}|${direccion}`.toLowerCase();
    if (vistos.has(llave)) continue;
    vistos.add(llave);

    centros.push({
      nombre: String(p.name).slice(0, 120),
      categoria,
      direccion: direccion.slice(0, 120),
      comuna: String(p.district || p.city || '').slice(0, 60),
      lat: latLugar,
      lng: lngLugar,
      distancia: distanciaMetros(lat, lng, latLugar, lngLugar),
    });
  }

  return centros.sort((a, b) => a.distancia - b.distancia).slice(0, maximo);
}
