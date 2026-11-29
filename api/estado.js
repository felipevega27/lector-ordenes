// GET /api/estado?id=...
// Consulta la predicción en Replicate. Cuando termina, interpreta el JSON del modelo
// y cruza los exámenes con el catálogo del laboratorio.
//
// Nunca se devuelve la entrada de la predicción (la imagen), solo el resultado procesado.

import { consultarPrediccion, ErrorApi, MODELO } from '../lib/replicate.js';
import { cruzarConCatalogo } from '../lib/cruce.js';
import { responderError } from '../lib/http.js';

const ID_VALIDO = /^[a-z0-9]{10,64}$/i;

// Los modelos a veces envuelven el JSON en ```json ... ``` o agregan texto.
// Se toma el bloque entre la primera "{" y la última "}".
function extraerJson(texto) {
  if (typeof texto !== 'string') return null;
  const inicio = texto.indexOf('{');
  const fin = texto.lastIndexOf('}');
  if (inicio === -1 || fin <= inicio) return null;
  try {
    return JSON.parse(texto.slice(inicio, fin + 1));
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método no permitido.' });
  }

  try {
    const id = req.query?.id;
    if (typeof id !== 'string' || !ID_VALIDO.test(id)) {
      throw new ErrorApi(400, 'Identificador de solicitud no válido.');
    }

    const p = await consultarPrediccion(id);

    if (p.status === 'starting' || p.status === 'processing') {
      return res.status(200).json({ estado: p.status });
    }

    if (p.status === 'failed' || p.status === 'canceled') {
      console.error('[api] predicción fallida', id, p.error);
      return res.status(200).json({
        estado: 'failed',
        error: 'El modelo no pudo procesar la imagen. Intenta con otra foto.',
      });
    }

    // succeeded
    const datos = extraerJson(p.salida);
    if (!datos || !Array.isArray(datos.examenes)) {
      console.error('[api] respuesta no interpretable', id, String(p.salida).slice(0, 300));
      return res.status(200).json({
        estado: 'failed',
        error: 'La respuesta del modelo no tuvo el formato esperado. Vuelve a intentarlo.',
      });
    }

    return res.status(200).json({
      estado: 'succeeded',
      resultado: {
        esOrdenMedica: datos.es_orden_medica !== false,
        legibilidad: ['buena', 'regular', 'mala'].includes(datos.legibilidad) ? datos.legibilidad : 'regular',
        observaciones: String(datos.observaciones ?? '').slice(0, 300),
        examenes: cruzarConCatalogo(datos.examenes.slice(0, 40)),
        modelo: MODELO,
        segundos: p.segundos,
      },
    });
  } catch (e) {
    return responderError(res, e);
  }
}
