import { CATALOGO } from './catalogo.js';

// Pasa un texto a minúsculas, sin tildes ni signos, con espacios simples.
// "Hemograma c/ VHS." -> "hemograma c vhs"
export function normalizar(texto) {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Distancia de Levenshtein: cuántas letras hay que cambiar para pasar de a a b.
// Sirve para tolerar errores de lectura ("hemogama" ~ "hemograma").
function distancia(a, b) {
  const fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previo = fila[0];
    fila[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = fila[j];
      fila[j] = Math.min(fila[j] + 1, fila[j - 1] + 1, previo + (a[i - 1] === b[j - 1] ? 0 : 1));
      previo = temp;
    }
  }
  return fila[b.length];
}

// Índice: cada nombre y alias normalizado apunta a su examen.
const INDICE = new Map();
for (const examen of CATALOGO) {
  for (const termino of [examen.nombre, examen.codigo, ...examen.alias]) {
    INDICE.set(normalizar(termino), examen);
  }
}

// Busca un examen del catálogo para un texto. Devuelve el examen o null.
export function buscarEnCatalogo(texto) {
  const t = normalizar(texto);
  if (!t) return null;

  // 1. Coincidencia exacta con nombre, código o alias.
  if (INDICE.has(t)) return INDICE.get(t);

  // 1b. Abreviaturas con puntos: "E.L.P." -> "e l p" -> "elp".
  const compacto = t.replace(/\s+/g, '');
  if (/^([a-z0-9] )+[a-z0-9]$/.test(t) && INDICE.has(compacto)) return INDICE.get(compacto);

  // 2. Sin el paréntesis final: "Velocidad de sedimentación (VHS)" -> "velocidad de sedimentacion".
  const sinParentesis = normalizar(String(texto).replace(/\(.*\)\s*$/, ''));
  if (INDICE.has(sinParentesis)) return INDICE.get(sinParentesis);

  // 3. Parecido: tolera 1 error en palabras cortas y 2 en largas (solo términos de 5+ letras,
  //    para no confundir abreviaturas como "ph" con "pl").
  let mejor = null;
  let mejorDist = Infinity;
  for (const [termino, examen] of INDICE) {
    if (termino.length < 5) continue;
    const tolerancia = termino.length >= 9 ? 2 : 1;
    const d = distancia(t, termino);
    if (d <= tolerancia && d < mejorDist) {
      mejor = examen;
      mejorDist = d;
    }
  }
  return mejor;
}

// Recibe la lista de exámenes que leyó el modelo y la cruza con el catálogo.
// Primero intenta con la interpretación del modelo y, si no, con el texto original.
export function cruzarConCatalogo(examenesLeidos) {
  const vistos = new Set();
  const resultado = [];

  for (const leido of examenesLeidos) {
    const examen = buscarEnCatalogo(leido.interpretacion) || buscarEnCatalogo(leido.texto_original);
    if (examen && vistos.has(examen.codigo)) continue; // la orden repite un examen
    if (examen) vistos.add(examen.codigo);

    resultado.push({
      textoOriginal: String(leido.texto_original ?? '').slice(0, 120),
      interpretacion: String(leido.interpretacion ?? '').slice(0, 120),
      confianza: ['alta', 'media', 'baja'].includes(leido.confianza) ? leido.confianza : 'baja',
      codigo: examen ? examen.codigo : null,
    });
  }
  return resultado;
}
