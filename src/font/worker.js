// Font work runs here so the page never freezes. Files stay on this device.
import { unzipSync, zipSync } from 'fflate';
import { openFontFile } from './containers.js';
import { convertFont } from './convert.js';
import { characterOutline, inspectFont, readCmap } from './inspect.js';
import { buildSfnt, parseSfnt } from './sfnt.js';

const FONT_NAME = /\.(otf|ttf|ttc|otc|woff2?)$/i;

const jobs = {
  /** One file in, one entry per font inside it out. */
  async open({ bytes }) {
    const { format, fonts } = await openFontFile(bytes);
    return fonts.map((font) => ({ format, bytes: buildSfnt(font), info: inspectFont(font) }));
  },
  unzip({ bytes }) {
    const files = unzipSync(bytes, { filter: (f) => FONT_NAME.test(f.name) && !f.name.startsWith('__MACOSX') });
    return Object.entries(files).map(([path, data]) => ({ name: path.split('/').pop(), bytes: data.slice() }));
  },
  convert: ({ bytes, target }) => convertFont(parseSfnt(bytes), target),
  outline({ bytes, char }) {
    const font = parseSfnt(bytes);
    const cmap = readCmap(font);
    return characterOutline(font, char, cmap);
  },
  zip: ({ files }) => zipSync(files, { level: 6 }),
};

// The WOFF2 library can fail outside its own promise. Report that instead of leaving the page waiting.
const active = new Set();
self.addEventListener('unhandledrejection', () => {
  for (const id of active) self.postMessage({ id, error: 'The converter could not start in this browser.' });
  active.clear();
});

self.onmessage = async ({ data: { id, job, payload } }) => {
  active.add(id);
  try {
    self.postMessage({ id, result: await jobs[job](payload) });
  } catch (error) {
    self.postMessage({ id, error: error instanceof RangeError ? 'The file is cut short or damaged.' : String(error?.message ?? error) });
  }
  active.delete(id);
};
