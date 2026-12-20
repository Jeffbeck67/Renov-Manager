import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArtisanCreation } from '../lib/artisan-creation.ts';

function form(values: Record<string, string>) {
  const fields = new FormData();
  for (const [key, value] of Object.entries(values)) fields.set(key, value);
  return fields;
}

test('creates an assignable profile from a name alone', () => {
  assert.deepEqual(parseArtisanCreation(form({ name: '  Maçon  ' })), {
    kind: 'profile', profile: { name: 'Maçon', email: null, phone: null },
  });
});

test('keeps optional contacts without opting into account creation or a manager role', () => {
  assert.deepEqual(parseArtisanCreation(form({
    name: 'Lina', email: ' lina@example.test ', phone: ' +33 1 00 00 00 00 ', invite_role: 'manager',
  })), {
    kind: 'profile', profile: { name: 'Lina', email: 'lina@example.test', phone: '+33 1 00 00 00 00' },
  });
});

test('requires a valid email and allowed role for an explicit invitation', () => {
  for (const value of [
    { name: 'Lina', invite: 'yes', invite_role: 'artisan' },
    { name: 'Lina', invite: 'yes', invite_role: 'artisan', email: 'invalide' },
    { name: 'Lina', invite: 'yes', invite_role: 'owner', email: 'lina@example.test' },
    { name: 'Lina', invite: 'yes', email: 'lina@example.test' },
    { name: 'Lina', invite: 'unexpected', email: 'lina@example.test' },
  ]) assert.equal(parseArtisanCreation(form(value as Record<string, string>)).kind, 'invalid');
});

test('keeps both authorised account roles in the combined creation flow', () => {
  for (const role of ['artisan', 'manager']) {
    assert.deepEqual(parseArtisanCreation(form({
      name: 'Lina', invite: 'yes', invite_role: role, email: 'lina@example.test',
    })), { kind: 'invite', role, profile: { name: 'Lina', email: 'lina@example.test', phone: null } });
  }
});

test('rejects whitespace-only names, overlong input and uploaded files', () => {
  assert.equal(parseArtisanCreation(form({ name: '   ' })).kind, 'invalid');
  assert.equal(parseArtisanCreation(form({ name: 'a'.repeat(201) })).kind, 'invalid');
  assert.equal(parseArtisanCreation(form({ name: 'Lina', phone: '1'.repeat(101) })).kind, 'invalid');
  const fields = form({ name: 'Lina' });
  fields.set('email', new Blob(['lina@example.test']), 'email.txt');
  assert.equal(parseArtisanCreation(fields).kind, 'invalid');
});
