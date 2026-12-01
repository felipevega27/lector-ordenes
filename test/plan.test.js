import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularPlan, pasosDelPlan, textoCompartir, crearIcs, formatoHora } from '../public/plan.js';
import { CATALOGO, buscarPorCodigo } from '../lib/catalogo.js';
import { buscarEnCatalogo } from '../lib/cruce.js';

const examenes = (...codigos) => codigos.map(buscarPorCodigo);

test('calcula la última comida con el ayuno más largo', () => {
  // Perfil lipídico (12 h) manda sobre glicemia (8 h).
  const plan = calcularPlan(examenes('HEMO', 'GLI', 'PLIP'), '2026-12-02', '08:00');
  assert.equal(plan.ayunoHoras, 12);
  assert.equal(plan.exigeAyuno.codigo, 'PLIP');
  assert.equal(plan.ultimaComida.getDate(), 1); // el día anterior
  assert.equal(formatoHora(plan.ultimaComida), '20:00');
});

test('sin ayuno no hay última comida', () => {
  const plan = calcularPlan(examenes('HEMO', 'TSH'), '2026-12-02', '09:30');
  assert.equal(plan.ayunoHoras, 0);
  assert.equal(plan.ultimaComida, null);
  assert.deepEqual(pasosDelPlan(plan).map((p) => p.titulo), ['Toma de muestra']);
});

test('agrega el paso de la orina cuando corresponde', () => {
  const plan = calcularPlan(examenes('GLI', 'OC'), '2026-12-02', '08:00');
  assert.deepEqual(pasosDelPlan(plan).map((p) => p.titulo), ['Última comida', 'Junta la muestra de orina', 'Toma de muestra']);
});

test('rechaza fecha u hora inválidas', () => {
  assert.equal(calcularPlan(examenes('GLI'), '', '08:00'), null);
  assert.equal(calcularPlan(examenes('GLI'), '2026-12-02', ''), null);
  assert.equal(calcularPlan(examenes('GLI'), 'mañana', '8'), null);
});

test('el texto para WhatsApp incluye la hora de la última comida', () => {
  const texto = textoCompartir(calcularPlan(examenes('PLIP'), '2026-12-02', '08:00'));
  assert.match(texto, /última comida antes de las 20:00/);
  assert.match(texto, /Perfil lipídico/);
});

test('el calendario tiene dos eventos con alarma', () => {
  const ics = crearIcs(calcularPlan(examenes('PLIP'), '2026-12-02', '08:00'), new Date('2026-12-01T12:00:00Z'));
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 2);
  assert.equal(ics.match(/BEGIN:VALARM/g).length, 2);
  assert.match(ics, /DTSTART:20261201T200000/);
  assert.match(ics, /DTSTART:20261202T080000/);
  assert.ok(ics.split('\r\n').every((linea) => linea.length <= 75), 'líneas de máximo 75 caracteres');
});

test('todos los exámenes del catálogo explican para qué sirven', () => {
  for (const e of CATALOGO) assert.ok(e.paraQue && e.paraQue.length > 20, `${e.codigo} sin explicación`);
});

test('reconoce los exámenes nuevos del catálogo', () => {
  assert.equal(buscarEnCatalogo('Calcio').codigo, 'CA');
  assert.equal(buscarEnCatalogo('Factor reumatoide (látex)').codigo, 'FR');
  assert.equal(buscarEnCatalogo('Microalbuminuria').codigo, 'MALB');
});
