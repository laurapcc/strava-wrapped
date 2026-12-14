/* Lectura local de un export de Strava: .zip, carpeta descomprimida o activities.csv suelto. */
(function (root) {
  'use strict';

  async function inflate(bytes, format) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  const bytesOf = async (blob, a, b) => new Uint8Array(await blob.slice(a, b).arrayBuffer());

  // Devuelve Map<ruta, () => Promise<Uint8Array>> sin cargar el zip entero en memoria.
  async function readZip(file) {
    const tailStart = Math.max(0, file.size - 65557 - 20);
    const tail = await bytesOf(file, tailStart, file.size);
    const tv = new DataView(tail.buffer);
    let eocd = -1;
    for (let i = tail.length - 22; i >= 0; i--) {
      if (tv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('El archivo no parece un ZIP válido (¿descarga incompleta?).');

    let count = tv.getUint16(eocd + 10, true);
    let cdSize = tv.getUint32(eocd + 12, true);
    let cdOffset = tv.getUint32(eocd + 16, true);
    if ((count === 0xffff || cdOffset === 0xffffffff) && eocd >= 20 && tv.getUint32(eocd - 20, true) === 0x07064b50) {
      const at = Number(tv.getBigUint64(eocd - 12, true));
      const z = new DataView((await bytesOf(file, at, at + 56)).buffer);
      count = Number(z.getBigUint64(32, true));
      cdSize = Number(z.getBigUint64(40, true));
      cdOffset = Number(z.getBigUint64(48, true));
    }

    const cd = await bytesOf(file, cdOffset, cdOffset + cdSize);
    const v = new DataView(cd.buffer);
    const out = new Map();
    let p = 0;
    for (let n = 0; n < count && p + 46 <= cd.length; n++) {
      const method = v.getUint16(p + 10, true);
      let csize = v.getUint32(p + 20, true);
      const usize = v.getUint32(p + 24, true);
      const nameLen = v.getUint16(p + 28, true);
      const extraLen = v.getUint16(p + 30, true);
      const commentLen = v.getUint16(p + 32, true);
      let local = v.getUint32(p + 42, true);
      const name = new TextDecoder().decode(cd.subarray(p + 46, p + 46 + nameLen));
      // Campo extra ZIP64
      let e = p + 46 + nameLen;
      const eEnd = e + extraLen;
      while (e + 4 <= eEnd) {
        const id = v.getUint16(e, true), len = v.getUint16(e + 2, true);
        if (id === 1) {
          let q = e + 4;
          if (usize === 0xffffffff) q += 8;
          if (csize === 0xffffffff) { csize = Number(v.getBigUint64(q, true)); q += 8; }
          if (local === 0xffffffff) local = Number(v.getBigUint64(q, true));
        }
        e += 4 + len;
      }
      p += 46 + nameLen + extraLen + commentLen;
      out.set(name, async () => {
        const h = new DataView((await bytesOf(file, local, local + 30)).buffer);
        const start = local + 30 + h.getUint16(26, true) + h.getUint16(28, true);
        const data = await bytesOf(file, start, start + csize);
        if (method === 0) return data;
        if (method === 8) return inflate(data, 'deflate-raw');
        throw new Error('Compresión ZIP no soportada: ' + method);
      });
    }
    return out;
  }

  // Lista de {path, file} -> mismo formato que readZip.
  function fromFiles(list) {
    const out = new Map();
    for (const { path, file } of list) out.set(path, async () => new Uint8Array(await file.arrayBuffer()));
    return out;
  }

  // Localiza activities.csv y hace las rutas relativas a su carpeta.
  function rebase(entries) {
    const csv = [...entries.keys()]
      .filter((k) => /(^|\/)activities\.csv$/i.test(k) && !k.includes('__MACOSX'))
      .sort((a, b) => a.length - b.length)[0];
    if (!csv) throw new Error('No encuentro activities.csv. ¿Seguro que es el export de Strava?');
    const prefix = csv.slice(0, -'activities.csv'.length);
    const out = new Map();
    for (const [k, fn] of entries) if (k.startsWith(prefix)) out.set(k.slice(prefix.length), fn);
    return out;
  }

  root.Source = { readZip, fromFiles, rebase, inflate };
})(typeof window !== 'undefined' ? window : globalThis);
