/* Минимальное чтение zip в браузере: без библиотек, распаковка через DecompressionStream. */
(function (root) {
  'use strict';

  const EOCD = 0x06054b50, CENTRAL = 0x02014b50;

  async function inflate(bytes) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  /** Возвращает [{name, size, text()}] для всех файлов архива (папки пропускаются). */
  async function readZip(buffer) {
    const bytes = new Uint8Array(buffer);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = -1;
    for (let i = bytes.length - 22; i >= 0 && i >= bytes.length - 22 - 0xffff; i--) {
      if (view.getUint32(i, true) === EOCD) { end = i; break; }
    }
    if (end < 0) throw new Error('not-zip');
    const count = view.getUint16(end + 10, true);
    let pos = view.getUint32(end + 16, true);
    if (count === 0xffff || pos === 0xffffffff) throw new Error('zip64');
    const utf8 = new TextDecoder('utf-8');
    const files = [];
    for (let n = 0; n < count; n++) {
      if (view.getUint32(pos, true) !== CENTRAL) throw new Error('not-zip');
      const flags = view.getUint16(pos + 8, true);
      const method = view.getUint16(pos + 10, true);
      const packed = view.getUint32(pos + 20, true);
      const size = view.getUint32(pos + 24, true);
      const nameLen = view.getUint16(pos + 28, true);
      const extraLen = view.getUint16(pos + 30, true);
      const commentLen = view.getUint16(pos + 32, true);
      const local = view.getUint32(pos + 42, true);
      const name = utf8.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      pos += 46 + nameLen + extraLen + commentLen;
      if (name.endsWith('/')) continue;
      if (flags & 1) throw new Error('encrypted');
      files.push({
        name,
        size,
        async text() {
          const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
          const data = bytes.subarray(start, start + packed);
          if (method !== 0 && method !== 8) throw new Error('method');
          return utf8.decode(method === 8 ? await inflate(data) : data);
        },
      });
    }
    return files;
  }

  const api = { readZip };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.Zalip = root.Zalip || {}).zip = api;
})(typeof window !== 'undefined' ? window : globalThis);
