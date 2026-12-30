// Reading and writing the sfnt container that TTF and OTF files share.

export const viewOf = (bytes) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

export const FLAVOR = { TRUETYPE: 0x00010000, CFF: 0x4f54544f };

const tagAt = (bytes, at) => String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]);

/** Parse one font. `offset` is where its table directory starts (non-zero inside a collection). */
export function parseSfnt(bytes, offset = 0) {
  const view = viewOf(bytes);
  const count = view.getUint16(offset + 4);
  const tables = new Map();
  for (let i = 0; i < count; i++) {
    const at = offset + 12 + i * 16;
    const start = view.getUint32(at + 8);
    const length = view.getUint32(at + 12);
    if (start + length > bytes.length) throw new Error('The file is cut short or damaged.');
    tables.set(tagAt(bytes, at), bytes.subarray(start, start + length));
  }
  if (!tables.has('head') || !tables.has('maxp')) throw new Error('This is not a complete font file.');
  return { flavor: view.getUint32(offset), tables };
}

const align = (n) => (n + 3) & ~3;

function checksum(bytes) {
  let sum = 0;
  const whole = bytes.length & ~3;
  for (let i = 0; i < whole; i += 4) {
    sum = (sum + ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3])) >>> 0;
  }
  let tail = 0;
  for (let i = 0; i < 4 && whole < bytes.length; i++) tail = (tail << 8) | (bytes[whole + i] ?? 0);
  return (sum + (tail >>> 0)) >>> 0;
}

/** Write a font back out, with fresh checksums. */
export function buildSfnt({ flavor, tables }) {
  const tags = [...tables.keys()].sort();
  const power = Math.floor(Math.log2(tags.length));
  const headerSize = 12 + tags.length * 16;
  const total = tags.reduce((size, tag) => size + align(tables.get(tag).length), headerSize);

  const out = new Uint8Array(total);
  const view = viewOf(out);
  view.setUint32(0, flavor);
  view.setUint16(4, tags.length);
  view.setUint16(6, 16 * 2 ** power);
  view.setUint16(8, power);
  view.setUint16(10, tags.length * 16 - 16 * 2 ** power);

  let at = headerSize;
  let headAt = 0;
  tags.forEach((tag, i) => {
    const table = tables.get(tag);
    out.set(table, at);
    if (tag === 'head') {
      headAt = at;
      view.setUint32(at + 8, 0);
    }
    const entry = 12 + i * 16;
    for (let c = 0; c < 4; c++) out[entry + c] = tag.charCodeAt(c);
    view.setUint32(entry + 4, checksum(out.subarray(at, at + table.length)));
    view.setUint32(entry + 8, at);
    view.setUint32(entry + 12, table.length);
    at += align(table.length);
  });
  view.setUint32(headAt + 8, (0xb1b0afba - checksum(out)) >>> 0);
  return out;
}

export const unitsPerEm = (font) => viewOf(font.tables.get('head')).getUint16(18);
export const glyphCount = (font) => viewOf(font.tables.get('maxp')).getUint16(4);
export const isVariable = (font) => font.tables.has('fvar');

/** 'glyf' (TrueType curves), 'CFF' or 'CFF2' (PostScript curves). */
export function outlineKind(font) {
  for (const kind of ['glyf', 'CFF2']) if (font.tables.has(kind)) return kind;
  if (font.tables.has('CFF ')) return 'CFF';
  throw new Error('This font has no letter shapes that can be converted.');
}
