import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluarCalidad } from '../public/calidad.js';

// Imagen sintética: papel blanco con "letras" (rayas negras de bordes duros).
function papelConTexto(ancho, alto, { fondo = 235, tinta = 30 } = {}) {
  const gris = new Uint8ClampedArray(ancho * alto).fill(fondo);
  for (let y = 20; y < alto - 20; y += 12) {
    for (let x = 20; x < ancho - 20; x++) {
      if (x % 7 < 3) for (let k = 0; k < 3; k++) gris[(y + k) * ancho + x] = tinta;
    }
  }
  return gris;
}

// Desenfoque simple (promedio de una ventana) para simular una foto movida.
function desenfocar(gris, ancho, alto, radio) {
  const salida = new Uint8ClampedArray(gris.length);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      let suma = 0;
      let n = 0;
      for (let dy = -radio; dy <= radio; dy++) {
        for (let dx = -radio; dx <= radio; dx++) {
          const yy = y + dy;
          const xx = x + dx;
          if (yy >= 0 && yy < alto && xx >= 0 && xx < ancho) { suma += gris[yy * ancho + xx]; n++; }
        }
      }
      salida[y * ancho + x] = suma / n;
    }
  }
  return salida;
}

const A = 600;
const H = 800;

test('una foto nítida y con buena luz no tiene problemas', () => {
  const r = evaluarCalidad({ gris: papelConTexto(A, H), ancho: A, alto: H });
  assert.deepEqual(r.problemas, []);
});

test('detecta una foto oscura', () => {
  const r = evaluarCalidad({ gris: papelConTexto(A, H, { fondo: 45, tinta: 10 }), ancho: A, alto: H });
  assert.ok(r.problemas.includes('oscura'));
});

test('no marca como oscura una foto de interior que se lee bien', () => {
  // Brillo cercano al de una foto real tomada en casa (≈ 96).
  const r = evaluarCalidad({ gris: papelConTexto(A, H, { fondo: 105, tinta: 20 }), ancho: A, alto: H });
  assert.ok(!r.problemas.includes('oscura'), `brillo ${r.brillo}`);
});

test('detecta una foto movida o desenfocada', () => {
  const borrosa = desenfocar(papelConTexto(A, H), A, H, 4);
  const r = evaluarCalidad({ gris: borrosa, ancho: A, alto: H });
  assert.ok(r.problemas.includes('movida'), `nitidez ${r.nitidez}`);
});

test('detecta una foto demasiado pequeña', () => {
  const r = evaluarCalidad({ gris: papelConTexto(A, H), ancho: A, alto: H, anchoOriginal: 300, altoOriginal: 400 });
  assert.ok(r.problemas.includes('pequena'));
});
