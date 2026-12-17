import assert from 'node:assert/strict';
import test from 'node:test';
import { previewPlan, validRows } from '../lib/renov-ai-plan.ts';

const id = '10000000-0000-0000-0000-000000000001';
const templates = [{ id, version: 3, name: 'Pose de carrelage' }];
const typed = { template_id: id, quantity: 22.23456 };
const unknown = { template_id: id, quantity: null };

test('existing project: do not infer missing quantities, reject untrusted templates', () => {
  const draft = previewPlan({ rows: [typed, unknown, { template_id: 'invented', quantity: 1 }] }, 'existing', templates);
  assert.equal(draft.rows.length, 1);
  assert.equal(draft.rows[0].quantity, 22.235);
  assert.equal(draft.rows[0].version, 3);
  assert.equal(draft.project, null);
  assert.equal(draft.warnings.length, 1);
  assert.equal(validRows(draft.rows, 'existing'), true);
});

test('new project: keep free tasks and unmeasured catalogue tasks, without inventing personal data', () => {
  const draft = previewPlan({
    project: { name: 'Salle de bain', address: 'Adresse inventée', description: 'Poser une douche' },
    rows: [unknown, { title: 'Récupérer les protections', template_id: null, quantity: 98 }],
  }, 'new', templates);
  assert.deepEqual(draft.project, { name: 'Salle de bain', address: '', description: 'Poser une douche' });
  assert.equal(draft.rows.length, 2);
  assert.equal(draft.rows[0].quantity, null);
  assert.equal(draft.rows[0].generate, false);
  assert.equal(draft.rows[1].quantity, null);
  assert.equal(validRows(draft.rows, 'new'), true);
  assert.equal(validRows(draft.rows, 'existing'), false);
});

test('server validation rejects overly large, malformed and non-numeric entries', () => {
  const [row] = previewPlan({ rows: [typed] }, 'existing', templates).rows;
  assert.equal(validRows(Array(51).fill(row), 'existing'), false);
  assert.equal(validRows([{ ...row, quantity: '22' }], 'existing'), false);
  assert.equal(validRows([{ ...row, quantity: Number.NaN }], 'existing'), false);
  assert.equal(validRows([{ ...row, notes: { bad: true } }], 'existing'), false);
  assert.equal(validRows([], 'existing'), false);
  assert.equal(validRows([], 'new'), true);
});
