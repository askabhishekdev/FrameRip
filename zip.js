// Pure JS ZIP builder — no dependencies, no CDN
// Implements ZIP 2.0 spec (stored, no compression) with CRC-32

const crc32Table = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c;
  }
  return t;
})();

function crc32(bytes) {
  let crc = -1 >>> 0;
  for (let i = 0; i < bytes.length; i++)
    crc = crc32Table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (~crc) >>> 0;
}

function u16(n) { return [(n) & 0xff, (n >> 8) & 0xff]; }
function u32(n) { return [(n) & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >> 24) & 0xff]; }

function concat(arrays) {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) { out.set(a, off); off += a.length; }
  return out;
}

function buildZip(files) {
  // files: [{name: string, data: Uint8Array}]
  const enc = new TextEncoder();
  const locals = [];
  const offsets = [];
  let offset = 0;

  for (const file of files) {
    const nameB = enc.encode(file.name);
    const crc = crc32(file.data);
    const sz = file.data.length;
    const hdr = new Uint8Array([
      0x50,0x4b,0x03,0x04,       // local sig
      0x14,0x00,                  // version needed
      0x00,0x00,                  // flags
      0x00,0x00,                  // compression: stored
      0x00,0x00,0x00,0x00,        // mod time+date
      ...u32(crc),
      ...u32(sz),
      ...u32(sz),
      ...u16(nameB.length),
      0x00,0x00,                  // extra len
      ...nameB
    ]);
    offsets.push(offset);
    locals.push(hdr, file.data);
    offset += hdr.length + sz;
    file._nameB = nameB;
    file._crc = crc;
  }

  // Central directory
  const cds = [];
  let cdSz = 0;
  const cdStart = offset;
  for (let i = 0; i < files.length; i++) {
    const { _nameB: nameB, _crc: crc, data } = files[i];
    const sz = data.length;
    const cd = new Uint8Array([
      0x50,0x4b,0x01,0x02,
      0x14,0x00,0x14,0x00,
      0x00,0x00,
      0x00,0x00,
      0x00,0x00,0x00,0x00,
      ...u32(crc),
      ...u32(sz),
      ...u32(sz),
      ...u16(nameB.length),
      0x00,0x00,
      0x00,0x00,
      0x00,0x00,
      0x00,0x00,
      0x20,0x00,0x00,0x00,
      ...u32(offsets[i]),
      ...nameB
    ]);
    cds.push(cd);
    cdSz += cd.length;
  }

  // End of central directory
  const eocd = new Uint8Array([
    0x50,0x4b,0x05,0x06,
    0x00,0x00,0x00,0x00,
    ...u16(files.length),
    ...u16(files.length),
    ...u32(cdSz),
    ...u32(cdStart),
    0x00,0x00
  ]);

  return concat([...locals, ...cds, eocd]);
}

function dataURLtoUint8(dataURL) {
  const b64 = dataURL.split(',')[1];
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
