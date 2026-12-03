// Revisa la calidad de una foto ANTES de enviarla al modelo, para no gastar una
// lectura en una foto que no se va a poder leer. Todo ocurre en el navegador.
//
// Recibe la imagen en escala de grises (un número de 0 a 255 por píxel) y mide:
//   - brillo:  promedio de los píxeles. Una foto oscura tiene un promedio bajo.
//   - nitidez: qué tan marcados son los bordes de la letra. Se usa el operador
//              Laplaciano (diferencia entre cada píxel y sus 4 vecinos) y se toma
//              el percentil 99,5 de su valor absoluto: en una foto nítida los
//              bordes de la letra son fuertes; en una movida quedan suaves.
//              Se usa un percentil alto y no el promedio porque una orden tiene
//              mucho papel en blanco, que no aporta bordes.
//
// Es un módulo sin acceso al DOM, para poder probarlo con `npm test`.

// Calibrado con fotos de prueba: una foto real tomada en interior, legible, dio brillo 96;
// por eso el umbral queda bajo, para avisar solo cuando la foto está realmente oscura.
export const UMBRAL_OSCURA = 60;   // brillo promedio mínimo (0-255)
export const UMBRAL_NITIDEZ = 40;  // bordes mínimos para considerar la foto nítida
export const LADO_MINIMO = 500;    // px del lado más corto de la foto original

export const MENSAJES = {
  oscura: 'Está muy oscura. Busca un lugar con más luz.',
  movida: 'Parece movida o desenfocada. Apoya los codos y vuelve a tomarla.',
  pequena: 'Es muy pequeña. Acércate un poco más a la orden.',
};

export function evaluarCalidad({ gris, ancho, alto, anchoOriginal = ancho, altoOriginal = alto }) {
  let suma = 0;
  for (let i = 0; i < gris.length; i++) suma += gris[i];
  const brillo = gris.length ? suma / gris.length : 0;

  // Histograma del |Laplaciano| (valores posibles: 0 a 1020).
  const histograma = new Uint32Array(1021);
  let total = 0;
  for (let y = 1; y < alto - 1; y++) {
    for (let x = 1; x < ancho - 1; x++) {
      const i = y * ancho + x;
      const l = 4 * gris[i] - gris[i - 1] - gris[i + 1] - gris[i - ancho] - gris[i + ancho];
      histograma[Math.abs(l)]++;
      total++;
    }
  }
  let nitidez = 0;
  if (total > 0) {
    const objetivo = total * 0.995;
    let acumulado = 0;
    for (let v = 0; v < histograma.length; v++) {
      acumulado += histograma[v];
      if (acumulado >= objetivo) { nitidez = v; break; }
    }
  }

  const problemas = [];
  if (brillo < UMBRAL_OSCURA) problemas.push('oscura');
  if (nitidez < UMBRAL_NITIDEZ) problemas.push('movida');
  if (Math.min(anchoOriginal, altoOriginal) < LADO_MINIMO) problemas.push('pequena');

  return { brillo: Math.round(brillo), nitidez, problemas };
}
