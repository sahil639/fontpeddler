import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readCff } from '../src/font/cff.js';
import { openFontFile } from '../src/font/containers.js';
import { convertFont } from '../src/font/convert.js';
import { readGlyf } from '../src/font/glyf.js';
import { inspectFont } from '../src/font/inspect.js';
import { glyphCount } from '../src/font/sfnt.js';

const read = (path) => new Uint8Array(readFileSync(new URL(`../public/${path}`, import.meta.url)));
const open = async (bytes) => (await openFontFile(bytes)).fonts[0];
const source = await open(read('samples/YoungSerif-Regular.ttf'));

const box = (contours) => {
  const on = contours.flatMap((c) => [c, ...c.segs]);
  if (!on.length) return [0, 0, 0, 0];
  const [xs, ys] = [on.map((p) => p.x), on.map((p) => p.y)];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

function assertSameShapes(a, b, tolerance) {
  assert.equal(a.count, b.count);
  for (let gid = 0; gid < a.count; gid++) {
    const [before, after] = [box(a.contours(gid)), box(b.contours(gid))];
    before.forEach((edge, i) => assert.ok(Math.abs(edge - after[i]) <= tolerance, `glyph ${gid} moved`));
  }
}

test('TTF to OTF redraws the outlines as PostScript', async () => {
  const { bytes, ext } = await convertFont(source, 'otf');
  assert.equal(ext, 'otf');
  assert.equal(String.fromCharCode(...bytes.slice(0, 4)), 'OTTO');
  assertSameShapes(readGlyf(source), readCff(await open(bytes)), 1);
});

test('OTF back to TTF keeps every letter in place', async () => {
  const otf = await open((await convertFont(source, 'otf')).bytes);
  const { bytes, ext } = await convertFont(otf, 'ttf');
  assert.equal(ext, 'ttf');
  assertSameShapes(readCff(otf), readGlyf(await open(bytes)), 1.5);
});

for (const target of ['woff', 'woff2']) {
  test(`${target} survives a round trip`, async () => {
    const { bytes } = await convertFont(source, target);
    const back = await open(bytes);
    assert.equal(glyphCount(back), glyphCount(source));
    assertSameShapes(readGlyf(source), readGlyf(back), 0);
  });
}

test('variable fonts keep their format instead of being mislabelled', async () => {
  const variable = await open(read('fonts/geist.woff2'));
  const { ext, note } = await convertFont(variable, 'otf');
  assert.equal(ext, 'ttf');
  assert.match(note, /Variable/);
});

test('inspect reads the family, licence and languages', () => {
  const info = inspectFont(source);
  assert.equal(info.family, 'Young Serif');
  assert.equal(info.licence.kind, 'ofl');
  assert.ok(info.languages.includes('Polish'));
  assert.ok(!info.languages.includes('Greek'));
});

test('damaged and unrelated files give a clear error', async () => {
  await assert.rejects(openFontFile(new Uint8Array(4)), /empty/);
  await assert.rejects(openFontFile(new Uint8Array(100)), /not a font/);
  await assert.rejects(openFontFile(read('samples/YoungSerif-Regular.ttf').slice(0, 5000)), /damaged/);
});
