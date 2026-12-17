import assert from 'node:assert/strict';
import test from 'node:test';
import { taskPlan, maxTaskMinutes, displayTaskDuration } from '../lib/independent-task-plan.ts';

test('titre seul : aucune date ni durée', () => {
  assert.deepEqual(taskPlan('', 'duration', '', ''), { start: null, end: null, minutes: null });
});

test('début + durée calcule la fin même le lendemain', () => {
  assert.deepEqual(taskPlan('2026-12-17T23:30', 'duration', '60', ''),
    { start: '2026-12-17T23:30', end: '2026-12-18T00:30', minutes: 60 });
});

test('début + fin calcule la durée, ignore le champ non choisi', () => {
  assert.equal(taskPlan('2026-12-17T08:00', 'end', '999', '2026-12-17T09:30')?.minutes, 90);
  assert.equal(displayTaskDuration(90), '1 h 30 min');
});

test('refuse dates inexistantes, créneaux inversés, bornes ou durée invalide', () => {
  assert.equal(taskPlan('2026-02-31T08:00', 'duration', '60', ''), null);
  assert.equal(taskPlan('2026-12-17T08:00', 'end', '', '2026-12-17T07:59'), null);
  assert.equal(taskPlan('2026-12-17T08:00', 'duration', '', ''), null);
  assert.equal(taskPlan('2026-12-17T08:00', 'duration', '0', ''), null);
  assert.equal(taskPlan('2026-12-17T08:00', 'duration', String(maxTaskMinutes + 1), ''), null);
  assert.equal(taskPlan('2099-12-31T23:30', 'duration', '60', ''), null);
});
