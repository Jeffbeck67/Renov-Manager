export type ArchiveEntry = { name: string; data: Uint8Array<ArrayBuffer> };

const encoder = new TextEncoder();
const utf8Flag = 1 << 11;
const maximum = 0xffffffff;
const maxChunk = 256 * 1024;
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  return value >>> 0;
});

function crc32(data: Uint8Array) {
  let crc = maximum;
  for (const byte of data) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return (crc ^ maximum) >>> 0;
}

function safeEntryName(name: string) {
  return !/[\\\u0000-\u001f\u007f:]/u.test(name)
    && name.split('/').every(part => part && part !== '.' && part !== '..' && !/[ .]$/u.test(part));
}

/** ZIP with no extra compression: images and PDFs are already compressed.
 * Keep headers as separate chunks so the response does not copy every file.
 */
export function archiveZip(entries: ArchiveEntry[]): ReadableStream<Uint8Array<ArrayBuffer>> {
  if (entries.length >= 0xffff) throw new RangeError('Too many ZIP entries');
  const chunks: Uint8Array<ArrayBuffer>[] = [], central: Uint8Array<ArrayBuffer>[] = [];
  const names = new Set<string>();
  let offset = 0, centralSize = 0;
  for (const { name, data } of entries) {
    if (!safeEntryName(name) || names.has(name.toLocaleLowerCase('en'))) throw new Error('Invalid ZIP entry name');
    names.add(name.toLocaleLowerCase('en'));
    const bytes = encoder.encode(name);
    if (bytes.length > 0xffff || data.length >= maximum) throw new RangeError('ZIP entry too large');
    const checksum = crc32(data);
    const local = new Uint8Array(30 + bytes.length), x = new DataView(local.buffer);
    x.setUint32(0, 0x04034b50, true);
    x.setUint16(4, 20, true);
    x.setUint16(6, utf8Flag, true);
    x.setUint16(12, 0x21, true); // 1980-01-01. Real document dates are in the manifest.
    x.setUint32(14, checksum, true);
    x.setUint32(18, data.length, true);
    x.setUint32(22, data.length, true);
    x.setUint16(26, bytes.length, true);
    local.set(bytes, 30);
    const header = new Uint8Array(46 + bytes.length), y = new DataView(header.buffer);
    y.setUint32(0, 0x02014b50, true);
    y.setUint16(4, 20, true);
    y.setUint16(6, 20, true);
    y.setUint16(8, utf8Flag, true);
    y.setUint16(14, 0x21, true);
    y.setUint32(16, checksum, true);
    y.setUint32(20, data.length, true);
    y.setUint32(24, data.length, true);
    y.setUint16(28, bytes.length, true);
    y.setUint32(42, offset, true);
    header.set(bytes, 46);
    chunks.push(local);
    for (let start = 0; start < data.length; start += maxChunk) {
      chunks.push(data.subarray(start, start + maxChunk));
    }
    central.push(header);
    offset += local.length + data.length;
    centralSize += header.length;
    if (offset + centralSize >= maximum) throw new RangeError('ZIP too large');
  }
  const end = new Uint8Array(22), z = new DataView(end.buffer);
  z.setUint32(0, 0x06054b50, true);
  z.setUint16(8, entries.length, true);
  z.setUint16(10, entries.length, true);
  z.setUint32(12, centralSize, true);
  z.setUint32(16, offset, true);
  chunks.push(...central, end);
  let index = 0;
  return new ReadableStream({
    pull(controller) {
      if (index >= chunks.length) return controller.close();
      const chunk = chunks[index];
      delete chunks[index++];
      controller.enqueue(chunk);
    },
  });
}
