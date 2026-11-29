// GET /api/catalogo
// Entrega el catálogo de exámenes al navegador (para corregir o agregar exámenes
// y calcular las indicaciones de preparación).

import { CATALOGO } from '../lib/catalogo.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=300');
  return res.status(200).json({ catalogo: CATALOGO });
}
