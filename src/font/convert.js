// Turns one opened font into another format, redrawing the curves when it has to.
import { readCff, writeCff } from './cff.js';
import { nativeExtension, wrapWoff, wrapWoff2 } from './containers.js';
import { readAdvances, readGlyf, writeGlyf } from './glyf.js';
import { readName } from './inspect.js';
import { reverseContour, toCubic, toQuadratic } from './outline.js';
import { FLAVOR, buildSfnt, isVariable, outlineKind, unitsPerEm, viewOf } from './sfnt.js';

/** target: 'desktop' (keep the font's own curves) | 'otf' | 'ttf' | 'woff' | 'woff2' */
export async function convertFont(font, target) {
  if (target === 'woff') return { bytes: wrapWoff(font), ext: 'woff' };
  if (target === 'woff2') return { bytes: await wrapWoff2(font), ext: 'woff2' };

  const own = nativeExtension(font);
  if (target === 'desktop' || target === own) return { bytes: buildSfnt(font), ext: own };
  if (isVariable(font) || outlineKind(font) === 'CFF2') {
    return { bytes: buildSfnt(font), ext: own, note: `Variable font, so it stays ${own.toUpperCase()}` };
  }
  const redrawn = target === 'otf' ? trueTypeToPostScript(font) : postScriptToTrueType(font);
  return { bytes: buildSfnt(redrawn), ext: target, note: 'Curves redrawn' };
}

const copyWithout = (tables, ...tags) => new Map([...tables].filter(([tag]) => !tags.includes(tag)).map(([t, b]) => [t, b.slice()]));

export function trueTypeToPostScript(font) {
  const { count, contours } = readGlyf(font);
  const advance = readAdvances(font);
  const glyphs = Array.from({ length: count }, (_, gid) => contours(gid).map(reverseContour).map(toCubic));
  const psName = (readName(font, 6) || 'Converted').replace(/[^\x21-\x7e]|[[\](){}<>/%]/g, '').slice(0, 63);
  const plain = (text) => text.replace(/[^\x20-\x7e]/g, '');

  const tables = copyWithout(
    font.tables, 'glyf', 'loca', 'cvt ', 'fpgm', 'prep', 'gasp', 'hdmx', 'VDMX', 'LTSH', 'DSIG',
  );
  const head = viewOf(tables.get('head'));
  tables.set('CFF ', writeCff({
    psName,
    fullName: plain(readName(font, 4) || psName),
    family: plain(readName(font, 16) || readName(font, 1) || psName),
    upem: unitsPerEm(font),
    bbox: [36, 38, 40, 42].map((at) => head.getInt16(at)),
    glyphs,
    advances: glyphs.map((_, gid) => advance(gid)),
    glyphNames: glyphs.map((_, gid) => (gid ? `glyph${String(gid).padStart(5, '0')}` : '.notdef')),
  }));

  const maxp = new Uint8Array(6);
  viewOf(maxp).setUint32(0, 0x00005000);
  viewOf(maxp).setUint16(4, count);
  tables.set('maxp', maxp);
  head.setInt16(50, 0);
  dropGlyphNames(tables);
  return { flavor: FLAVOR.CFF, tables };
}

export function postScriptToTrueType(font) {
  const { count, contours } = readCff(font);
  const tolerance = (unitsPerEm(font) / 1000) * 0.5;
  const glyphs = Array.from({ length: count }, (_, gid) =>
    contours(gid).map(reverseContour).map((contour) => toQuadratic(contour, tolerance)),
  );
  const { glyf, loca, xMins, maxPoints, maxContours } = writeGlyf(glyphs);

  const tables = copyWithout(font.tables, 'CFF ', 'VORG', 'DSIG');
  tables.set('glyf', glyf);
  tables.set('loca', loca);
  viewOf(tables.get('head')).setInt16(50, 1);

  const maxp = new Uint8Array(32);
  const view = viewOf(maxp);
  view.setUint32(0, 0x00010000);
  [count, maxPoints, maxContours, 0, 0, 1].forEach((value, i) => view.setUint16(4 + i * 2, value));
  tables.set('maxp', maxp);

  // TrueType places letters by their left side bearing, so it must match the new outlines.
  const metrics = viewOf(tables.get('hhea')).getUint16(34);
  const advance = readAdvances(font);
  const hmtx = new Uint8Array(metrics * 4 + (count - metrics) * 2);
  const hmtxView = viewOf(hmtx);
  xMins.forEach((xMin, gid) => {
    if (gid < metrics) {
      hmtxView.setUint16(gid * 4, advance(gid));
      hmtxView.setInt16(gid * 4 + 2, xMin);
    } else hmtxView.setInt16(metrics * 4 + (gid - metrics) * 2, xMin);
  });
  tables.set('hmtx', hmtx);
  // Smooth the curves at every size, since the new outlines carry no hinting.
  tables.set('gasp', Uint8Array.of(0, 1, 0, 1, 0xff, 0xff, 0, 0x0f));
  dropGlyphNames(tables);
  return { flavor: FLAVOR.TRUETYPE, tables };
}

function dropGlyphNames(tables) {
  const post = tables.get('post')?.slice(0, 32);
  if (!post || post.length < 32) return;
  viewOf(post).setUint32(0, 0x00030000);
  tables.set('post', post);
}
