// GET /api/centros?lat=-33.44&lng=-70.65
// Lista de centros de salud cercanos (datos públicos de OpenStreetMap vía Photon).
// Se consulta desde el servidor para identificar la app ante el servicio (User-Agent)
// y para guardar los resultados en memoria y no repetir consultas.

import { procesarResultados } from '../lib/centros.js';
import { ErrorApi } from '../lib/replicate.js';
import { responderError } from '../lib/http.js';

const SANTIAGO_CENTRO = { lat: -33.443, lng: -70.654 };
const BUSQUEDAS = ['laboratorio', 'toma de muestras', 'clinica', 'centro medico', 'hospital', 'cesfam', 'salud'];
const ETIQUETAS = [
  'healthcare:laboratory', 'healthcare:sample_collection', 'healthcare:clinic', 'healthcare:hospital',
  'healthcare:centre', 'amenity:clinic', 'amenity:hospital', 'amenity:doctors',
];
const CACHE_MS = 24 * 60 * 60 * 1000;
const cache = new Map(); // "lat,lng" redondeado -> { hora, centros }

// Acepta solo coordenadas dentro de Chile continental; si no, usa Santiago Centro.
function punto(query) {
  const lat = Number(query?.lat);
  const lng = Number(query?.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng) && lat > -56 && lat < -17 && lng > -76 && lng < -66) {
    return { lat, lng, centro: false };
  }
  return { ...SANTIAGO_CENTRO, centro: true };
}

async function buscar(q, bbox) {
  const tags = ETIQUETAS.map((t) => `&osm_tag=${t}`).join('');
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&bbox=${bbox}&limit=50${tags}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'lector-ordenes-prototipo/1.0 (proyecto academico)' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Photon ${res.status}`);
  const datos = await res.json();
  return datos.features || [];
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método no permitido.' });
  }

  try {
    const { lat, lng, centro } = punto(req.query);
    const llave = `${lat.toFixed(2)},${lng.toFixed(2)}`;
    const guardado = cache.get(llave);
    if (guardado && Date.now() - guardado.hora < CACHE_MS) {
      return res.status(200).json({ centros: guardado.centros, centro });
    }

    // Caja de unos 3 km alrededor del punto: oeste, sur, este, norte.
    const bbox = [lng - 0.03, lat - 0.025, lng + 0.03, lat + 0.025].map((n) => n.toFixed(5)).join(',');
    const respuestas = await Promise.allSettled(BUSQUEDAS.map((q) => buscar(q, bbox)));
    const exitosas = respuestas.filter((r) => r.status === 'fulfilled');
    if (exitosas.length === 0) {
      throw new ErrorApi(502, 'No pudimos cargar la lista de centros en este momento. Usa el mapa.', String(respuestas[0]?.reason));
    }

    const centros = procesarResultados(exitosas.flatMap((r) => r.value), { lat, lng });
    cache.set(llave, { hora: Date.now(), centros });
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).json({ centros, centro });
  } catch (e) {
    if (e instanceof ErrorApi) return responderError(res, e);
    return responderError(res, new ErrorApi(502, 'No pudimos cargar la lista de centros en este momento. Usa el mapa.', String(e)));
  }
}
