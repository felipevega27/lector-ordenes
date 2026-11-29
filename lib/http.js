import { ErrorApi } from './replicate.js';

// Responde un error al cliente sin filtrar detalles internos.
export function responderError(res, e) {
  if (e instanceof ErrorApi) {
    if (e.detalle) console.error('[api]', e.detalle);
    return res.status(e.status).json({ error: e.message });
  }
  console.error('[api] error inesperado', e);
  return res.status(500).json({ error: 'Ocurrió un error inesperado en el servidor.' });
}
