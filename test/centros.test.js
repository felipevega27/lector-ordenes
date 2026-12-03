import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clasificar, distanciaMetros, procesarResultados } from '../lib/centros.js';

test('clasifica cada centro en una categoría útil', () => {
  assert.equal(clasificar({ nombre: 'Laboratorios Médicos Santiago Centro', clave: 'amenity', valor: 'clinic' }), 'laboratorio');
  assert.equal(clasificar({ nombre: 'Unidad X', clave: 'healthcare', valor: 'laboratory' }), 'laboratorio');
  assert.equal(clasificar({ nombre: 'CESFAM Padre Orellana', clave: 'amenity', valor: 'clinic' }), 'cesfam');
  assert.equal(clasificar({ nombre: 'Hospital San Borja Arriarán', clave: 'amenity', valor: 'hospital' }), 'hospital');
  assert.equal(clasificar({ nombre: 'Clínica Santa María', clave: 'amenity', valor: 'hospital' }), 'clinica');
  assert.equal(clasificar({ nombre: 'Centro Médico Santa Lucía', clave: 'amenity', valor: 'clinic' }), 'centro');
});

test('excluye lugares que no toman muestras', () => {
  assert.equal(clasificar({ nombre: 'Clínica Dental Universidad de Chile', clave: 'amenity', valor: 'hospital' }), null);
  assert.equal(clasificar({ nombre: 'Clínica Psicológica UDP', clave: 'amenity', valor: 'clinic' }), null);
  assert.equal(clasificar({ nombre: '', clave: 'amenity', valor: 'clinic' }), null);
});

test('calcula la distancia en metros', () => {
  // Plaza de Armas a La Moneda: unos 750 m.
  const d = distanciaMetros(-33.4378, -70.6505, -33.4429, -70.6539);
  assert.ok(d > 550 && d < 800, `distancia ${d}`);
});

test('ordena por distancia y elimina repetidos', () => {
  const lugar = (nombre, lat, lng, valor = 'clinic') => ({
    properties: { name: nombre, osm_key: 'amenity', osm_value: valor, street: 'Calle', housenumber: '1' },
    geometry: { coordinates: [lng, lat] },
  });
  const centros = procesarResultados(
    [lugar('Centro Médico Lejos', -33.46, -70.65), lugar('Laboratorio Cerca', -33.4431, -70.6541), lugar('Laboratorio Cerca', -33.4431, -70.6541), lugar('Clínica Dental', -33.44, -70.65)],
    { lat: -33.443, lng: -70.654 },
  );
  assert.deepEqual(centros.map((c) => c.nombre), ['Laboratorio Cerca', 'Centro Médico Lejos']);
  assert.equal(centros[0].categoria, 'laboratorio');
});
