// Pulls letter outlines out of the fonts, for the homepage stage and the type notes.
// Also writes the stand-in logo files. Run with: npm run glyphs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { FONTS, STAGE_FONTS } from '../src/data/fonts.js';
import { openFontFile } from '../src/font/containers.js';
import { characterOutline, inspectFont, readCmap } from '../src/font/inspect.js';
import { packOutline } from '../src/font/pack.js';

const CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789&?!@';
const open = async (path) => (await openFontFile(new Uint8Array(readFileSync(path)))).fonts[0];
const write = (path, text) => {
  writeFileSync(path, text);
  console.log(path, `${(text.length / 1024).toFixed(1)} KB`);
};

function pack(font, chars) {
  const cmap = readCmap(font);
  return Object.fromEntries([...chars].map((char) => [char, packOutline(characterOutline(font, char, cmap))]));
}

mkdirSync('public/glyphs', { recursive: true });
for (const id of STAGE_FONTS) write(`public/glyphs/${id}.json`, JSON.stringify(pack(await open(`public/fonts/${id}.woff2`), CHARS)));

// An original PostScript font, for the note that compares the two kinds of curve.
if (process.argv[2]) write('public/glyphs/source-serif.json', JSON.stringify(pack(await open(process.argv[2]), 'aS&')));

// Credits. The Open Font License asks for these to travel with the fonts.
const credits = [];
for (const { id, name } of FONTS) credits.push(`${name}\n${inspectFont(await open(`public/fonts/${id}.woff2`)).licence.copyright}`);
write('public/fonts/LICENSES.txt', `These fonts are used under the SIL Open Font License 1.1.\nhttps://openfontlicense.org\n\n${credits.join('\n\n')}\n\n${readFileSync('scripts/OFL-body.txt', 'utf8')}`);
