import test from 'node:test';
import assert from 'node:assert/strict';
import { lineCents, quoteTotals } from '../lib/quote.ts';

for(const [q,p,n] of [[3,12.33,3699],[.005,1,1],[1.005,1,101],[0,20,0],[100,22,220000],[.333,9.99,333]] as const)test('line '+q+' × '+p,()=>assert.equal(lineCents(q,p),n));
test('quote mixed VAT',()=>assert.deepEqual(quoteTotals([{quantity:3,price:12.33,vat:20},{quantity:2,price:100,vat:10}]),{ht:23699,vat:2740}));
test('quote empty',()=>assert.deepEqual(quoteTotals([]),{ht:0,vat:0}));
test('quote half-cent VAT',()=>assert.deepEqual(quoteTotals([{quantity:1,price:.05,vat:10}]),{ht:5,vat:1}));
test('quote zero VAT',()=>assert.deepEqual(quoteTotals([{quantity:100,price:22,vat:0}]),{ht:220000,vat:0}));

test('quote rounds VAT separately for each line at the same rate', () => {
  const row = { quantity: 1, price: .03, vat: 20 };
  const totals = quoteTotals([row, row]);
  assert.deepEqual(totals, { ht: 6, vat: 2 });
  assert.equal(totals.ht + totals.vat, 8);
});

test('quote rounds HT before calculating VAT across different rates', () => {
  const totals = quoteTotals([
    { quantity: 3, price: 19.99, vat: 20 },
    { quantity: 12.5, price: 40, vat: 10 },
    { quantity: .005, price: 1, vat: 50 },
  ]);
  assert.deepEqual(totals, { ht: 55998, vat: 6200 });
  assert.equal(totals.ht + totals.vat, 62198);
});
