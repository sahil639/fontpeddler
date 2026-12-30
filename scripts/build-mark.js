// Draws the stand-in logo: "Fp" from Geist in a dashed box, like the original icon.
import { readFileSync, writeFileSync } from 'node:fs';
import { openFontFile } from '../src/font/containers.js';
import { characterOutline } from '../src/font/inspect.js';

const font = (await openFontFile(new Uint8Array(readFileSync(process.argv[2])))).fonts[0];
let x = 0;
const paths = [...'Fp'].map((char) => {
  const { contours, advance } = characterOutline(font, char);
  const d = contours.map((c) => `M${c.x + x} ${-c.y}${c.segs.map((s) => (s.t === 'Q' ? `Q${s.cx + x} ${-s.cy} ${s.x + x} ${-s.y}` : `L${s.x + x} ${-s.y}`)).join('')}Z`).join('');
  x += advance;
  return d;
});
const scale = 30 / 1000;
const mark = (extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${extra}<rect x="3" y="3" width="58" height="58" rx="16" fill="#000" stroke="#52ff80" stroke-width="3" stroke-dasharray="9 6.2"/><path transform="translate(${32 - (x * scale) / 2} 40) scale(${scale})" d="${paths.join('')}" fill="#fff" stroke="#fff" stroke-width="45"/></svg>\n`;
writeFileSync('public/logo.svg', mark());
writeFileSync('public/favicon.svg', mark());
