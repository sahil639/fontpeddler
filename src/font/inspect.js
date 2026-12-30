// Reads the facts a designer wants to know about a font.
import { readCff } from './cff.js';
import { readAdvances, readGlyf } from './glyf.js';
import { glyphCount, isVariable, outlineKind, unitsPerEm, viewOf } from './sfnt.js';

export function readName(font, id) {
  const table = font.tables.get('name');
  if (!table) return '';
  const view = viewOf(table);
  const storage = view.getUint16(4);
  let best = '';
  let bestScore = 0;
  for (let i = 0; i < view.getUint16(2); i++) {
    const at = 6 + i * 12;
    if (view.getUint16(at + 6) !== id) continue;
    const platform = view.getUint16(at);
    const english = [0x409, 0].includes(view.getUint16(at + 4));
    const score = (platform === 1 ? 1 : 2) + (english ? 2 : 0);
    if (score <= bestScore) continue;
    const start = storage + view.getUint16(at + 10);
    const raw = table.subarray(start, start + view.getUint16(at + 8));
    best = new TextDecoder(platform === 1 ? 'macintosh' : 'utf-16be').decode(raw).trim();
    bestScore = score;
  }
  return best;
}

/** Map of character code to glyph number. */
export function readCmap(font) {
  const table = font.tables.get('cmap');
  const map = new Map();
  if (!table) return map;
  const view = viewOf(table);
  const subtables = Array.from({ length: view.getUint16(2) }, (_, i) => {
    const at = 4 + i * 8;
    const offset = view.getUint32(at + 4);
    return { platform: view.getUint16(at), encoding: view.getUint16(at + 2), offset, format: view.getUint16(offset) };
  });
  const pick =
    subtables.find((s) => s.format === 12) ??
    subtables.find((s) => s.format === 4 && (s.platform === 0 || s.encoding === 1)) ??
    subtables.find((s) => s.format === 4);
  if (!pick) return map;
  const at = pick.offset;
  if (pick.format === 12) {
    for (let i = 0; i < view.getUint32(at + 12); i++) {
      const [from, to, gid] = [0, 4, 8].map((step) => view.getUint32(at + 16 + i * 12 + step));
      for (let code = from; code <= to && code <= 0x10ffff; code++) map.set(code, gid + code - from);
    }
    return map;
  }
  const segments = view.getUint16(at + 6) / 2;
  for (let i = 0; i < segments; i++) {
    const end = view.getUint16(at + 14 + i * 2);
    const start = view.getUint16(at + 16 + (segments + i) * 2);
    const delta = view.getUint16(at + 16 + (segments * 2 + i) * 2);
    const rangeAt = at + 16 + (segments * 3 + i) * 2;
    const range = view.getUint16(rangeAt);
    for (let code = start; code <= end && code !== 0xffff; code++) {
      let gid = code;
      if (range) {
        const slot = rangeAt + range + (code - start) * 2;
        gid = slot + 2 <= table.length ? view.getUint16(slot) : 0;
        if (!gid) continue;
      }
      gid = (gid + delta) & 0xffff;
      if (gid) map.set(code, gid);
    }
  }
  return map;
}

function readFeatures(font) {
  const tags = new Set();
  for (const name of ['GSUB', 'GPOS']) {
    const table = font.tables.get(name);
    if (!table || table.length < 10) continue;
    const at = viewOf(table).getUint16(6);
    for (let i = 0; i < viewOf(table).getUint16(at); i++) {
      const tag = at + 2 + i * 6;
      tags.add(String.fromCharCode(...table.subarray(tag, tag + 4)));
    }
  }
  return [...tags].sort();
}

function readAxes(font) {
  const table = font.tables.get('fvar');
  if (!table) return [];
  const view = viewOf(table);
  const fixed = (at) => view.getInt32(at) / 65536;
  return Array.from({ length: view.getUint16(8) }, (_, i) => {
    const at = view.getUint16(4) + i * view.getUint16(10);
    return {
      tag: String.fromCharCode(...table.subarray(at, at + 4)),
      min: fixed(at + 4),
      default: fixed(at + 8),
      max: fixed(at + 12),
      name: readName(font, view.getUint16(at + 18)),
    };
  });
}

// A few letters that a language can't be written without.
const LANGUAGES = {
  English: 'AZaz', French: 'éèêçœ', German: 'äöüß', Spanish: 'ñáí¿¡', Portuguese: 'ãõçâ', Polish: 'ąęłżźśćń',
  Czech: 'ěščřžů', Romanian: 'ăâîșț', Turkish: 'ğışİ', Icelandic: 'ðþæ', Vietnamese: 'ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ',
  Greek: 'αβγδωΩ', Russian: 'абвгдяЯ', Ukrainian: 'їєґі', Hebrew: 'אבגת', Arabic: 'ابتثم', Hindi: 'अआकखि', Thai: 'กขคงจ',
  Japanese: 'あいアイ日', Korean: '가나다한', Chinese: '的一是中',
};

function readLicence(font) {
  const text = readName(font, 13);
  const url = readName(font, 14);
  const copyright = readName(font, 0);
  const os2 = font.tables.get('OS/2');
  const embedding = os2 && os2.length >= 10 ? viewOf(os2).getUint16(8) & 0xf : null;
  const all = `${text} ${url} ${copyright}`;
  let kind = 'unknown';
  if (/open font licen[sc]e|openfontlicense|scripts\.sil\.org\/ofl/i.test(all)) kind = 'ofl';
  else if (/apache licen[sc]e/i.test(all)) kind = 'apache';
  else if (text || url) kind = 'other';
  return { kind, text: text.slice(0, 600), url: /^https?:\/\//i.test(url) ? url : '', copyright, embedding };
}

export function inspectFont(font) {
  const cmap = readCmap(font);
  const os2 = font.tables.get('OS/2');
  const codes = [...cmap.keys()].filter((code) => code > 32).sort((a, b) => a - b);
  return {
    family: readName(font, 16) || readName(font, 1),
    style: readName(font, 17) || readName(font, 2) || 'Regular',
    designer: readName(font, 9),
    weight: os2 ? viewOf(os2).getUint16(4) : 400,
    curves: outlineKind(font) === 'glyf' ? 'TrueType' : 'PostScript',
    variable: isVariable(font),
    axes: readAxes(font),
    glyphs: glyphCount(font),
    characters: codes.length,
    sample: codes.slice(0, 400),
    languages: Object.keys(LANGUAGES).filter((name) => [...LANGUAGES[name]].every((c) => cmap.has(c.codePointAt(0)))),
    features: readFeatures(font),
    licence: readLicence(font),
  };
}

/** The raw outline of one character, for drawing. */
export function characterOutline(font, char, cmap = readCmap(font)) {
  const gid = cmap.get(char.codePointAt(0));
  const kind = outlineKind(font);
  if (!gid || kind === 'CFF2') return null;
  const contours = (kind === 'glyf' ? readGlyf(font) : readCff(font)).contours(gid);
  return { upem: unitsPerEm(font), advance: readAdvances(font)(gid), curves: kind === 'glyf' ? 'quadratic' : 'cubic', contours };
}
