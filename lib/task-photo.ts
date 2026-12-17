export const TASK_PHOTO_BUCKET = 'task-photos';
export const TASK_PHOTO_MAX_PIXELS = 2_000_000;
export const TASK_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const TASK_PHOTO_INPUT_MAX_BYTES = 30 * 1024 * 1024;

export const taskPhotoExtension = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

export type TaskPhotoMime = keyof typeof taskPhotoExtension | 'image/heic';

export function identifyTaskPhoto(bytes: Uint8Array): TaskPhotoMime | null {
  const startsWith = (signature: number[], offset = 0) =>
    signature.every((value, i) => bytes[offset + i] === value);
  const ascii = (offset: number, length: number) =>
    String.fromCharCode(...bytes.slice(offset, offset + length));
  if (startsWith([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return 'image/webp';
  if (ascii(4, 4) === 'ftyp') {
    // ISO base-media files can advertise the HEVC brand as major or compatible.
    const brands = [ascii(8, 4)];
    const boxLength = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0);
    for (let i = 16; i + 4 <= Math.min(bytes.length, boxLength); i += 4) brands.push(ascii(i, 4));
    if (brands.some(brand => ['heic', 'heix', 'hevc', 'hevx', 'heis', 'heim', 'hevm', 'hevs'].includes(brand))) return 'image/heic';
  }
  return null;
}

export function fitTaskPhoto(width: number, height: number) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new Error('Dimensions de photo invalides.');
  }
  const ratio = Math.min(1, Math.sqrt(TASK_PHOTO_MAX_PIXELS / (width * height)));
  const fittedWidth = Math.max(1, Math.min(TASK_PHOTO_MAX_PIXELS, Math.floor(width * ratio)));
  const fittedHeight = Math.max(1, Math.min(Math.floor(TASK_PHOTO_MAX_PIXELS / fittedWidth), Math.floor(height * ratio)));
  return { width: fittedWidth, height: fittedHeight };
}
