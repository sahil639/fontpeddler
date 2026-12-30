// Makes the share image and PNG icons from the SVG logo. Needs Google Chrome. Run with: npm run images
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const work = mkdtempSync(join(tmpdir(), 'glyphcart-'));
const logoData = `data:image/svg+xml;base64,${readFileSync('public/logo.svg').toString('base64')}`;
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

// The share image: the raccoon and the name.
shoot('og', 1200, 630, `<style>
  @font-face{font-family:Geist;src:url(${asset('fonts/geist.woff2')});font-weight:100 900}
  body{background:#000;color:#fff;font-family:Geist;padding:0 64px 0 72px;display:grid;grid-template-columns:1fr 540px;gap:32px;align-items:center}
  h1{font-size:96px;line-height:.98;font-weight:500;letter-spacing:-.045em}
  p{margin-top:32px;font-size:32px;line-height:1.35;color:#a8a8a8}
  i{display:block;height:340px;background:#eedfdc;-webkit-mask:url(${logoData}) center/contain no-repeat}
</style><div><h1>Glyph<br>Cart</h1><p>Convert fonts in your browser.<br>Then find a better one.</p></div><i></i>`);

const icon = (size) => `<img src="${asset('favicon.svg')}" style="display:block;width:${size}px;height:${size}px">`;
shoot('favicon', 48, 48, icon(48), true);
shoot('apple-touch-icon', 180, 180, `<body style="background:#eedfdc">${icon(180)}`);
