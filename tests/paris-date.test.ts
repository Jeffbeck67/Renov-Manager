import test from 'node:test';
import assert from 'node:assert/strict';
import {parisDate} from '../lib/paris-date.ts';
test('Paris planning dates cross midnight with winter and summer offsets',()=>{
  assert.equal(parisDate(new Date('2026-12-31T23:30:00Z')),'2027-01-01');
  assert.equal(parisDate(new Date('2027-06-30T22:30:00Z')),'2027-07-01');
  assert.equal(parisDate(new Date('2027-06-30T21:30:00Z')),'2027-06-30');
});
