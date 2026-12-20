import assert from 'node:assert/strict';
import test from 'node:test';
import { suggestMaterials } from '../lib/materials.ts';
import { safePath } from '../lib/safe-path.ts';

test('matériel suggéré selon le métier', () => {
  assert.ok(suggestMaterials('electricite').includes('Multimètre'));
  assert.equal(suggestMaterials('inconnu').length, 1);
  assert.equal(suggestMaterials('toString').length, 1);
});

test('redirections externes refusées', () => {
  assert.equal(safePath('/invitation/abc'), '/invitation/abc');
  for (const bad of ['//evil.test', '/\\evil.test', 'https://evil.test', '/\t/evil.test', null]) assert.equal(safePath(bad), '/');
});
