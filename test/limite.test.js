import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearLimitador, ipDe } from '../lib/limite.js';

const HORA = 60 * 60 * 1000;

test('permite hasta el límite y luego bloquea', () => {
  const registrar = crearLimitador({ limite: 3, ventanaMs: HORA });
  assert.equal(registrar('1.1.1.1', 0).restantes, 2);
  assert.equal(registrar('1.1.1.1', 1000).restantes, 1);
  assert.equal(registrar('1.1.1.1', 2000).restantes, 0);
  const bloqueado = registrar('1.1.1.1', 3000);
  assert.equal(bloqueado.permitido, false);
  assert.equal(bloqueado.esperaMinutos, 60);
});

test('cada usuario tiene su propio cupo', () => {
  const registrar = crearLimitador({ limite: 1, ventanaMs: HORA });
  assert.equal(registrar('a', 0).permitido, true);
  assert.equal(registrar('b', 0).permitido, true);
  assert.equal(registrar('a', 10).permitido, false);
});

test('el cupo se libera cuando pasa la hora', () => {
  const registrar = crearLimitador({ limite: 1, ventanaMs: HORA });
  registrar('a', 0);
  assert.equal(registrar('a', HORA - 1).permitido, false);
  assert.equal(registrar('a', HORA + 1).permitido, true);
});

test('obtiene la IP real detrás del proxy de Vercel', () => {
  assert.equal(ipDe({ headers: { 'x-forwarded-for': '200.1.2.3, 10.0.0.1' } }), '200.1.2.3');
  assert.equal(ipDe({ headers: {}, socket: { remoteAddress: '::1' } }), '::1');
});
