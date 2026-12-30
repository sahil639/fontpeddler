// Unwraps any supported file (TTF, OTF, WOFF, WOFF2, TTC) and wraps fonts for the web.
import { unzlibSync, zlibSync } from 'fflate';
import { FLAVOR, buildSfnt, parseSfnt, viewOf } from './sfnt.js';

const SIGNATURE = {
  0x00010000: 'ttf',
  0x74727565: 'ttf', // 'true', old Mac TrueType
  0x4f54544f: 'otf',
  0x774f4646: 'woff',
  0x774f4632: 'woff2',
  0x74746366: 'ttc',
};

/** Returns every font inside the file. Only collections hold more than one. */
export async function openFontFile(bytes) {
  if (bytes.length < 12) throw new Error('This file is empty.');
  const format = SIGNATURE[viewOf(bytes).getUint32(0)];
  switch (format) {
    case 'ttf':
    case 'otf':
      return { format, fonts: [parseSfnt(bytes)] };
    case 'woff':
      return { format, fonts: [unwrapWoff(bytes)] };
    case 'woff2': {
      const { default: decompress } = await import('woff2-encoder/decompress');
      return { format, fonts: [parseSfnt(await decompress(bytes))] };
    }
    case 'ttc': {
      const view = viewOf(bytes);
      const offsets = Array.from({ length: view.getUint32(8) }, (_, i) => view.getUint32(12 + i * 4));
      return { format, fonts: offsets.map((offset) => parseSfnt(bytes, offset)) };
    }
    default:
      throw new Error('This is not a font file we can read.');
  }
}

function unwrapWoff(bytes) {
  const view = viewOf(bytes);
  const tables = new Map();
  for (let i = 0; i < view.getUint16(12); i++) {
    const at = 44 + i * 20;
    const tag = String.fromCharCode(...bytes.subarray(at, at + 4));
    const [offset, packed, size] = [4, 8, 12].map((step) => view.getUint32(at + step));
    if (offset + packed > bytes.length) throw new Error('The file is cut short or damaged.');
    const data = bytes.subarray(offset, offset + packed);
    tables.set(tag, packed < size ? unzlibSync(data) : data);
  }
  return { flavor: view.getUint32(4), tables };
}

export function wrapWoff(font) {
  // Rebuild first so every table carries a correct checksum.
  const sfnt = buildSfnt(font);
  const source = viewOf(sfnt);
  const count = source.getUint16(4);
  const parts = [];
  let at = 44 + count * 20;
  for (let i = 0; i < count; i++) {
    const entry = 12 + i * 16;
    const start = source.getUint32(entry + 8);
    const raw = sfnt.subarray(start, start + source.getUint32(entry + 12));
    const packed = zlibSync(raw, { level: 9 });
    const data = packed.length < raw.length ? packed : raw;
    parts.push({ entry, data, size: raw.length, at });
    at += (data.length + 3) & ~3;
  }

  const out = new Uint8Array(at);
  const view = viewOf(out);
  view.setUint32(0, 0x774f4646);
  view.setUint32(4, font.flavor);
  view.setUint32(8, at);
  view.setUint16(12, count);
  view.setUint32(16, sfnt.length);
  view.setUint16(20, 1);
  parts.forEach(({ entry, data, size, at: start }, i) => {
    const to = 44 + i * 20;
    out.set(sfnt.subarray(entry, entry + 4), to);
    view.setUint32(to + 4, start);
    view.setUint32(to + 8, data.length);
    view.setUint32(to + 12, size);
    view.setUint32(to + 16, source.getUint32(entry + 4));
    out.set(data, start);
  });
  return out;
}

export async function wrapWoff2(font) {
  const { compress } = await import('woff2-encoder');
  // A digital signature no longer matches once the file is repacked.
  const tables = new Map(font.tables);
  tables.delete('DSIG');
  return compress(buildSfnt({ ...font, tables }));
}

export const nativeExtension = (font) => (font.flavor === FLAVOR.CFF ? 'otf' : 'ttf');
