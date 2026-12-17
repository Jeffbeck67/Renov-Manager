import assert from 'node:assert/strict';
import test from 'node:test';
import { fitTaskPhoto, identifyTaskPhoto, TASK_PHOTO_MAX_PIXELS } from '../lib/task-photo.ts';

test('photo: dimensions at most two million pixels and preserves portrait and landscape aspect', () => {
  for (const [width, height] of [[4000, 3000], [3000, 4000], [8000, 1500], [1, 3_000_000]]) {
    const result = fitTaskPhoto(width, height);
    assert(result.width * result.height <= TASK_PHOTO_MAX_PIXELS);
    if (width > 1) assert(Math.abs(result.width / result.height - width / height) < 0.01);
  }
  assert.deepEqual(fitTaskPhoto(800, 600), { width: 800, height: 600 });
  assert.throws(() => fitTaskPhoto(0, 600));
});

test('photo: actual binary format, including HEIC compatibility brands, not file name', () => {
  assert.equal(identifyTaskPhoto(new Uint8Array([0xff, 0xd8, 0xff, 0xf0])), 'image/jpeg');
  assert.equal(identifyTaskPhoto(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/png');
  assert.equal(identifyTaskPhoto(Buffer.from('RIFF0000WEBP')), 'image/webp');
  assert.equal(identifyTaskPhoto(Buffer.concat([Buffer.from([0, 0, 0, 20]), Buffer.from('ftypmif10000heic')])), 'image/heic');
  assert.equal(identifyTaskPhoto(Buffer.from('%PDF-1.6 fake.jpg')), null);
  assert.equal(identifyTaskPhoto(Buffer.from('RIFF0000WAVE')), null);
  assert.equal(identifyTaskPhoto(Buffer.alloc(0)), null);
});
