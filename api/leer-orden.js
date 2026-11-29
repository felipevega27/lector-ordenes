// POST /api/leer-orden
// Recibe { imagen: "data:image/jpeg;base64,..." } y crea la predicción en Replicate.
// Responde { id } para que el navegador consulte el estado en /api/estado?id=...

import { crearPrediccion, ErrorApi } from '../lib/replicate.js';
import { PROMPT, SISTEMA } from '../lib/prompt.js';
import { responderError } from '../lib/http.js';

// Replicate recomienda data URI solo para archivos de menos de 1 MB.
const TAMANO_MAXIMO = 1_400_000; // caracteres en base64 (~1 MB de imagen)
const FORMATO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método no permitido.' });
  }

  try {
    const imagen = req.body?.imagen;

    if (typeof imagen !== 'string' || imagen.length === 0) {
      throw new ErrorApi(400, 'No se recibió ninguna imagen.');
    }
    if (imagen.length > TAMANO_MAXIMO) {
      throw new ErrorApi(413, 'La imagen es demasiado grande. Intenta con una foto de menor resolución.');
    }
    if (!FORMATO.test(imagen)) {
      throw new ErrorApi(415, 'Formato de imagen no válido. Usa una foto JPG, PNG o WEBP.');
    }

    const { id } = await crearPrediccion({ prompt: PROMPT, sistema: SISTEMA, imagen });
    return res.status(202).json({ id });
  } catch (e) {
    return responderError(res, e);
  }
}
