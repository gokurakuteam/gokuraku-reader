'use strict';

window.EditorFiles = (() => {
  // Indices start at zero. The width is independent of the chapter length.
  const pageNumber = index => String(index + 1).padStart(2, '0');
  const pageName = (index, extension) => `${pageNumber(index)}.${extension}`;
  const imageType = /\.(apng|avif|bmp|gif|hei[cf]|ico|jpe?g|jxl|png|svg|tiff?|webp)$/i;
  const collator = new Intl.Collator('uk', { numeric: true, sensitivity: 'base' });
  const zipUrl = new URL('vendor/fflate.min.js', document.currentScript.src);
  let loading;

  // Only ZIP and .typer imports need the decompressor. Allow a retry after a network error.
  function loadZip() {
    if (!loading) {
      loading = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = zipUrl;
        script.onload = () => resolve(window.fflate);
        script.onerror = () => {
          loading = null;
          script.remove();
          reject(new Error('Не вдалося завантажити модуль ZIP'));
        };
        document.head.append(script);
      });
    }
    return loading;
  }

  async function readImages(file) {
    const zip = await loadZip();
    const bytes = new Uint8Array(await file.arrayBuffer());
    const entries = await new Promise((resolve, reject) => {
      zip.unzip(
        bytes,
        {
          filter: ({ name }) =>
            imageType.test(name) &&
            !name.split(/[/\\]/).some(part => part.startsWith('.') || part === '__MACOSX'),
        },
        (error, content) => (error ? reject(error) : resolve(content)),
      );
    });
    return Object.keys(entries)
      .sort(collator.compare)
      .map(path => {
        const name = path.split(/[/\\]/).pop();
        const ext = name.match(imageType)[1].toLowerCase();
        const format = { jpg: 'jpeg', ico: 'x-icon', svg: 'svg+xml' }[ext] || ext;
        return new File([entries[path]], name, { type: `image/${format}` });
      });
  }

  // ZIP STORE with data descriptors: encoded images are streamed without recompression.
  class Zip {
    constructor(write) {
      this.write = write;
      this.offset = 0;
      this.entries = [];
    }
    async emit(bytes) {
      if (this.offset + bytes.byteLength > 0xffffffff) throw new Error('ZIP перевищує ліміт 4 ГБ');
      await this.write(bytes);
      this.offset += bytes.byteLength;
    }
    async add(name, blob) {
      if (this.entries.length >= 65535 || blob.size > 0xffffffff) throw new Error('Перевищено ліміт ZIP');
      const filename = new TextEncoder().encode(name),
        offset = this.offset;
      const header = new Uint8Array(30 + filename.length),
        h = new DataView(header.buffer);
      h.setUint32(0, 0x04034b50, true);
      h.setUint16(4, 20, true);
      h.setUint16(6, 0x808, true);
      h.setUint16(12, 33, true);
      h.setUint16(26, filename.length, true);
      header.set(filename, 30);
      await this.emit(header);
      let crc = 0xffffffff;
      const reader = blob.stream().getReader();
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          for (const byte of value) crc = Zip.table[(crc ^ byte) & 255] ^ (crc >>> 8);
          await this.emit(value);
        }
      } finally {
        reader.releaseLock();
      }
      crc = (crc ^ 0xffffffff) >>> 0;
      const descriptor = new Uint8Array(16),
        d = new DataView(descriptor.buffer);
      d.setUint32(0, 0x08074b50, true);
      d.setUint32(4, crc, true);
      d.setUint32(8, blob.size, true);
      d.setUint32(12, blob.size, true);
      await this.emit(descriptor);
      this.entries.push({ filename, offset, crc, size: blob.size });
    }
    async close() {
      const start = this.offset;
      for (const e of this.entries) {
        const bytes = new Uint8Array(46 + e.filename.length),
          d = new DataView(bytes.buffer);
        d.setUint32(0, 0x02014b50, true);
        d.setUint16(4, 20, true);
        d.setUint16(6, 20, true);
        d.setUint16(8, 0x808, true);
        d.setUint16(14, 33, true);
        d.setUint32(16, e.crc, true);
        d.setUint32(20, e.size, true);
        d.setUint32(24, e.size, true);
        d.setUint16(28, e.filename.length, true);
        d.setUint32(42, e.offset, true);
        bytes.set(e.filename, 46);
        await this.emit(bytes);
      }
      const end = new Uint8Array(22),
        d = new DataView(end.buffer);
      d.setUint32(0, 0x06054b50, true);
      d.setUint16(8, this.entries.length, true);
      d.setUint16(10, this.entries.length, true);
      d.setUint32(12, this.offset - start, true);
      d.setUint32(16, start, true);
      await this.emit(end);
    }
  }
  Zip.table = Uint32Array.from({ length: 256 }, (_, i) => {
    for (let n = 0; n < 8; n++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1;
    return i >>> 0;
  });

  return { pageNumber, pageName, imageType, collator, loadZip, readImages, Zip };
})();
