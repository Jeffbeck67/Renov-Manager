import assert from 'node:assert/strict';
import test from 'node:test';
import { suggestMaterials } from '../lib/materials.ts';
import { quoteTotals } from '../lib/quote.ts';
import { safePath } from '../lib/safe-path.ts';

test('matériel suggéré selon le métier', () => {
  assert.ok(suggestMaterials('electricite').includes('Multimètre'));
  assert.equal(suggestMaterials('inconnu').length, 1);
  assert.equal(suggestMaterials('toString').length, 1);
});

test('totaux de devis avec plusieurs taux de TVA', () => {
  const t = quoteTotals([
    { quantity: 3, unit_price: 19.99, vat_rate: 20 },
    { quantity: '12.5', unit_price: '40', vat_rate: '10' },
  ]);
  assert.equal(t.ht, 559.97);
  assert.deepEqual(t.vat, [{ rate: 10, base: 500, amount: 50 }, { rate: 20, base: 59.97, amount: 11.99 }]);
  assert.equal(t.ttc, 621.96);
});

test('redirections externes refusées', () => {
  assert.equal(safePath('/invitation/abc'), '/invitation/abc');
  for (const bad of ['//evil.test', '/\\evil.test', 'https://evil.test', '/\t/evil.test', null]) assert.equal(safePath(bad), '/');
});
