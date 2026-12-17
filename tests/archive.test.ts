import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archiveZip } from '../lib/archive-zip.ts';
import { archiveYears, matchesArchive } from '../lib/archive-filters.ts';

test('archive searches by name, address, client and observed year without accent sensitivity', () => {
  const years = archiveYears(['2025-01-01', '2026-03-01', '2026-03-02', null, 'invalid']);
  assert.deepEqual(years, ['2026', '2025']);
  const record = { name: 'Entrée rénovée', address: 'Rue des Prés', client: 'Mme André', years };
  assert.equal(matchesArchive(record, '  ANDRE entree  ', '2026'), true);
  assert.equal(matchesArchive(record, 'des pres', '2025'), true);
  assert.equal(matchesArchive(record, 'entree', '2024'), false);
  assert.equal(matchesArchive(record, 'autre client', ''), false);
});

test('ZIP emits interoperable headers, UTF-8 filenames and CRC checksums', async () => {
  const filename = 'photos/Étage/001.jpg';
  const file = new TextEncoder().encode('123456789');
  const bytes = await new Response(archiveZip([{ name: filename, data: file }])).arrayBuffer();
  const view = new DataView(bytes);
  const localNameLength = view.getUint16(26, true);
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint16(6, true), 0x800);
  assert.equal(view.getUint32(14, true), 0xcbf43926);
  assert.equal(view.getUint32(18, true), 9);
  assert.equal(new TextDecoder().decode(bytes.slice(30, 30 + localNameLength)), filename);
  assert.equal(new TextDecoder().decode(bytes.slice(30 + localNameLength, 39 + localNameLength)), '123456789');
  const footer = bytes.byteLength - 22;
  const central = view.getUint32(footer + 16, true);
  assert.equal(view.getUint32(central, true), 0x02014b50);
  assert.equal(view.getUint32(central + 42, true), 0);
  assert.equal(view.getUint32(footer, true), 0x06054b50);
  assert.equal(view.getUint16(footer + 10, true), 1);
});

test('ZIP blocks dangerous paths and ambiguous duplicate names', () => {
  const data = new Uint8Array();
  for (const name of ['../test', '/etc/test', 'drive:C/test', 'a\\b', 'Photos//test', 'Photos/..', 'file.']) {
    assert.throws(() => archiveZip([{ name, data }]), /Invalid ZIP entry/);
  }
  assert.throws(() => archiveZip([{ name: 'Docs/Photo.jpg', data }, { name: 'docs/photo.jpg', data }]), /Invalid ZIP entry/);
});
