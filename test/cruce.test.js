import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buscarEnCatalogo, cruzarConCatalogo, normalizar } from '../lib/cruce.js';

test('normaliza tildes, mayúsculas y signos', () => {
  assert.equal(normalizar('Perfil  Lipídico.'), 'perfil lipidico');
});

test('reconoce abreviaturas comunes', () => {
  assert.equal(buscarEnCatalogo('HMG').codigo, 'HEMO');
  assert.equal(buscarEnCatalogo('PBQ').codigo, 'PBQ');
  assert.equal(buscarEnCatalogo('E.L.P.').codigo, 'ELP');
  assert.equal(buscarEnCatalogo('OC').codigo, 'OC');
});

test('reconoce el nombre oficial con paréntesis', () => {
  assert.equal(buscarEnCatalogo('Velocidad de sedimentación (VHS)').codigo, 'VHS');
});

test('tolera errores de lectura pequeños', () => {
  assert.equal(buscarEnCatalogo('hemogama').codigo, 'HEMO');
  assert.equal(buscarEnCatalogo('creatinnina').codigo, 'CREA');
});

test('no confunde abreviaturas cortas parecidas', () => {
  assert.equal(buscarEnCatalogo('PH').codigo, 'PH');
  assert.equal(buscarEnCatalogo('PL').codigo, 'PLIP');
  assert.equal(buscarEnCatalogo('XYZ'), null);
});

test('cruza la respuesta del modelo y elimina duplicados', () => {
  const r = cruzarConCatalogo([
    { texto_original: 'Hmg', interpretacion: 'Hemograma', confianza: 'alta' },
    { texto_original: 'hemograma', interpretacion: 'Hemograma', confianza: 'media' },
    { texto_original: '???', interpretacion: 'Examen raro', confianza: 'baja' },
    { texto_original: 'Gli', interpretacion: 'Glicemia', confianza: 'otro' },
  ]);
  assert.equal(r.length, 3);
  assert.equal(r[0].codigo, 'HEMO');
  assert.equal(r[1].codigo, null);
  assert.equal(r[2].confianza, 'baja');
});
