// POST /api/leer-orden
// Recibe { imagenes: ["data:image/jpeg;base64,...", ...] } (de 1 a 3 fotos de la misma orden)
// y crea la predicción en Replicate.
// Responde { id, restantes } para que el navegador consulte el estado en /api/estado?id=...

import { crearPrediccion, ErrorApi } from '../lib/replicate.js';
import { PROMPT, SISTEMA } from '../lib/prompt.js';
import { responderError } from '../lib/http.js';
import { limitarLecturas, ipDe, LECTURAS_POR_HORA } from '../lib/limite.js';

// Replicate recomienda data URI solo para archivos de menos de 1 MB.
const MAXIMO_IMAGENES = 3;
const TAMANO_MAXIMO = 1_400_000; // caracteres en base64 por foto (~1 MB)
const TAMANO_TOTAL = 4_000_000;  // bajo el límite de 4,5 MB por solicitud de Vercel
const FORMATO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function validarImagenes(cuerpo) {
  // Se acepta también { imagen } (una sola foto) por compatibilidad.
  const imagenes = cuerpo?.imagenes ?? (cuerpo?.imagen ? [cuerpo.imagen] : null);

  if (!Array.isArray(imagenes) || imagenes.length === 0) {
    throw new ErrorApi(400, 'No se recibió ninguna imagen.');
  }
  if (imagenes.length > MAXIMO_IMAGENES) {
    throw new ErrorApi(400, `Puedes enviar hasta ${MAXIMO_IMAGENES} fotos por orden.`);
  }
  let total = 0;
  for (const imagen of imagenes) {
    if (typeof imagen !== 'string' || imagen.length === 0) {
      throw new ErrorApi(400, 'Una de las fotos llegó vacía. Vuelve a elegirla.');
    }
    if (imagen.length > TAMANO_MAXIMO) {
      throw new ErrorApi(413, 'Una de las fotos es demasiado grande. Intenta con una de menor resolución.');
    }
    if (!FORMATO.test(imagen)) {
      throw new ErrorApi(415, 'Formato de imagen no válido. Usa fotos JPG, PNG o WEBP.');
    }
    total += imagen.length;
  }
  if (total > TAMANO_TOTAL) {
    throw new ErrorApi(413, 'Las fotos en conjunto son demasiado grandes. Prueba con menos fotos.');
  }
  return imagenes;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método no permitido.' });
  }

  try {
    const imagenes = validarImagenes(req.body);

    // Se cuenta la lectura solo cuando la solicitud es válida y va a costar dinero.
    const cupo = limitarLecturas(ipDe(req));
    if (!cupo.permitido) {
      res.setHeader('Retry-After', String(cupo.esperaMinutos * 60));
      throw new ErrorApi(
        429,
        `Alcanzaste el máximo de ${LECTURAS_POR_HORA} lecturas por hora. Podrás leer otra orden en ${cupo.esperaMinutos} min.`,
      );
    }

    const { id } = await crearPrediccion({ prompt: PROMPT, sistema: SISTEMA, imagenes });
    return res.status(202).json({ id, restantes: cupo.restantes });
  } catch (e) {
    return responderError(res, e);
  }
}
