import assert from 'node:assert/strict';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const routing = await load('lib/order-routing.js');
const product = (internalIp) => ({ category: internalIp === undefined ? null : { internalIp } });

test('a cart takes the one server its routed products share', () => {
  const route = routing.cartServerIp([product(), product('10.0.0.5:25565'), product('10.0.0.5:25565')]);
  assert.equal(route.mixed, false);
  assert.equal(route.serverIp, '10.0.0.5:25565');
  assert.deepEqual([...route.ips], ['10.0.0.5:25565']);
  assert.equal(routing.cartServerIp([product(), product(null), product('')]).serverIp, null);
  assert.equal(routing.cartServerIp([]).mixed, false);
});

test('a cart spanning two servers is mixed whatever order the products come in', () => {
  for (const products of [[product('a'), product('b')], [product('b'), product(), product('a')]]) {
    const route = routing.cartServerIp(products);
    assert.equal(route.mixed, true);
    assert.equal(route.serverIp, null);
    assert.equal(routing.heldServerIp(route.ips), 'a + b');
  }
});
