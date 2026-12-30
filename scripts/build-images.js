// Makes the share image and PNG icons from the SVG logo. Needs Google Chrome. Run with: npm run images
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { unpackOutline } from '../src/font/pack.js';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const work = mkdtempSync(join(tmpdir(), 'fontpeddler-'));
const asset = (path) => pathToFileURL(resolve('public', path)).href;

function shoot(name, width, height, body, transparent = false) {
  const page = join(work, `${name}.html`);
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}body{width:${width}px;height:${height}px;overflow:hidden}</style>${body}`);
  execFileSync(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1',
    ...(transparent ? ['--default-background-color=00000000'] : []),
    `--user-data-dir=${join(work, 'profile')}`, `--window-size=${width},${height}`, '--virtual-time-budget=2000',
    `--screenshot=${resolve('public', `${name}.png`)}`, pathToFileURL(page).href,
  ], { stdio: 'ignore', timeout: 30000 });
  console.log(`public/${name}.png`);
}

// The share image: the homepage letter, large, with its points showing.
const { contours } = unpackOutline(JSON.parse(readFileSync('public/glyphs/young-serif.json', 'utf8')).g);
const shape = contours.map((c) => `M${c.x} ${-c.y}${c.segs.map((s) => (s.t === 'Q' ? `Q${s.cx} ${-s.cy} ${s.x} ${-s.y}` : `L${s.x} ${-s.y}`)).join('')}Z`).join('');
const dots = contours.flatMap((c) => c.segs.flatMap((s) => [
  `<rect x="${s.x - 7}" y="${-s.y - 7}" width="14" height="14" fill="#000" stroke="#fff" stroke-width="3"/>`,
  s.t === 'Q' ? `<circle cx="${s.cx}" cy="${-s.cy}" r="6" fill="#fff"/>` : '',
])).join('');
const nodes = contours.flatMap((c) => c.segs);
const [xs, ys] = [nodes.map((n) => n.x), nodes.map((n) => -n.y)];
const [left, top] = [Math.min(...xs) - 20, Math.min(...ys) - 20];
const viewBox = `${left} ${top} ${Math.max(...xs) - left + 20} ${Math.max(...ys) - top + 20}`;

shoot('og', 1200, 630, `<style>
  @font-face{font-family:Geist;src:url(${asset('fonts/geist.woff2')});font-weight:100 900}
  body{background:#000;color:#fff;font-family:Geist;padding:72px;display:grid;grid-template-columns:1fr 400px;gap:56px;align-items:center}
  img{display:block;width:104px;height:104px;margin-bottom:40px}
  h1{font-size:92px;line-height:1;font-weight:500;letter-spacing:-.04em}
  p{margin-top:28px;font-size:34px;line-height:1.3;color:#a8a8a8}
  svg.g{height:500px;justify-self:end}
</style><div><img src="${asset('logo.svg')}"><h1>Font Peddler</h1><p>Convert fonts in your browser.<br>Then find a better one.</p></div>
<svg class="g" viewBox="${viewBox}"><path d="${shape}" fill="#52ff80" fill-opacity=".14" stroke="#52ff80" stroke-width="5"/>${dots}</svg>`);

const icon = (size) => `<img src="${asset('favicon.svg')}" style="display:block;width:${size}px;height:${size}px">`;
shoot('favicon', 48, 48, icon(48), true);
shoot('apple-touch-icon', 180, 180, `<body style="background:#000">${icon(180)}`);
