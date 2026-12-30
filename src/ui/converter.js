// Choose files, group them into families, convert and download.
import { run } from '../font/client.js';
import { renderCheck } from './check.js';
import { $, formatSize, h, segments } from './dom.js';
import { stageFile } from './hero.js';
import { tier } from './settings.js';

const FONT_NAME = /\.(otf|ttf|ttc|otc|woff2?)$/i;
const TARGETS = [
  ['desktop', 'Design apps'],
  ['woff2', 'Websites'],
  ['otf', 'OTF'],
  ['ttf', 'TTF'],
  ['woff', 'WOFF'],
];
const HELP = {
  desktop: 'OTF or TTF, whichever matches how the font was drawn. Works in Figma, Adobe apps, Mac and Windows.',
  woff2: 'WOFF2, the smallest file for the web.',
  otf: 'TrueType letters are redrawn with PostScript curves.',
  ttf: 'PostScript letters are redrawn with TrueType curves.',
  woff: 'Only needed for very old browsers.',
};

const items = [];
let target = 'desktop';
let targetChosen = false;
let nextId = 0;

/** Every font the visitor has added, for the tools to use. */
export const myFonts = () => items;
const changed = new EventTarget();
export const onFontsChanged = (listener) => changed.addEventListener('change', listener);

/* ---------- Adding ---------- */

function say(message, bad = false) {
  const status = $('#status');
  status.textContent = message;
  status.classList.toggle('bad', bad);
}

async function expandZips(files) {
  const out = [];
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (/\.zip$/i.test(file.name)) out.push(...(await run('unzip', { bytes })));
    else if (FONT_NAME.test(file.name)) out.push({ name: file.name, bytes });
  }
  return out;
}

export async function addFiles(files) {
  if (!files.length) return;
  say('Reading your fonts…');
  let sources;
  try {
    sources = await expandZips(files);
  } catch {
    return say('That ZIP could not be opened. Try unzipping it first.', true);
  }
  if (!sources.length) return say('No fonts found. Try OTF, TTF, WOFF or WOFF2 files.', true);

  const fresh = sources.filter(({ name, bytes }) => !items.some((item) => item.source === name && item.sourceSize === bytes.length));
  const failed = [];
  const added = (await Promise.all(fresh.map(async ({ name, bytes }) => {
    try {
      const fonts = await run('open', { bytes });
      return fonts.map((font, i) => createItem(name, bytes.length, font, fonts.length > 1 ? i + 1 : 0));
    } catch (error) {
      failed.push(`${name}: ${error.message}`);
      return [];
    }
  }))).flat();

  if (added.length) {
    items.push(...added);
    // Someone adding desktop fonts most likely wants web fonts, and the other way round.
    if (!targetChosen) target = items.every((item) => ['otf', 'ttf', 'ttc'].includes(item.format)) ? 'woff2' : 'desktop';
    arrange();
    stageFile(added[0]);
  }
  if (failed.length) say(`Skipped ${failed.join(' ')}`, true);
  else if (!fresh.length) say('Those fonts are already here.');
  else say('');
}

function createItem(source, sourceSize, { format, bytes, info }, index) {
  const id = nextId++;
  const stem = source.replace(/\.[^.]+$/, '') + (index ? `-${index}` : '');
  const item = { id, source, sourceSize, format, bytes, info, stem, face: `FP file ${id}`, results: {} };
  item.info.family ||= stem;
  const face = new FontFace(item.face, bytes, { weight: '1 1000' });
  item.ready = face.load().then(() => document.fonts.add(face), () => (item.unreadable = true));
  item.row = buildRow(item);
  return item;
}

/* ---------- Showing ---------- */

function buildRow(item) {
  const detail = h('div', { id: `check-${item.id}`, hidden: true });
  const toggle = h('button', { class: 'button', type: 'button', 'aria-expanded': 'false', 'aria-controls': detail.id, onclick: () => {
    detail.hidden = !detail.hidden;
    toggle.setAttribute('aria-expanded', String(!detail.hidden));
    toggle.textContent = detail.hidden ? 'Check' : 'Close';
    if (!detail.hidden && !detail.childElementCount) detail.append(renderCheck(item));
  } }, 'Check');
  item.state = h('p', { class: 'hint' });
  const line = h('div', { class: 'font-line' },
    h('span', { class: 'font-face', style: { fontFamily: `"${item.face}"` }, 'aria-hidden': 'true' }, 'Aa'),
    h('div', {}, h('p', { class: 'font-name' }, item.info.style, item.info.variable ? ' (variable)' : ''), item.state),
    h('div', { class: 'font-actions' },
      item.stampSlot = h('span'),
      toggle,
      item.solo = h('button', { class: 'button', type: 'button', onclick: () => download([item]) }, 'Download'),
      h('button', { class: 'button icon', type: 'button', 'aria-label': `Remove ${item.stem}`, onclick: () => remove(item) }, '×')),
  );
  const row = h('div', { class: 'font-row' }, line, detail);
  row.style.viewTransitionName = `font-${item.id}`;
  return row;
}

function refreshRow(item) {
  const done = item.results[target];
  const [before, after] = [item.sourceSize, done?.bytes.length ?? item.sourceSize].map(formatSize);
  const parts = [item.source, before === after ? before : `${before} to ${after}`];
  if (done?.note) parts.push(done.note);
  item.state.textContent = item.error ?? parts.join(', ');
  item.state.classList.toggle('bad', Boolean(item.error));
  if (done && item.stampSlot.dataset.target !== target) item.stampSlot.replaceChildren(h('span', { class: 'stamp' }, done.ext.toUpperCase()));
  else if (!done) item.stampSlot.replaceChildren();
  item.solo.hidden = items.length === 1; // the main button already does this
  item.stampSlot.dataset.target = done ? target : '';
}

function families() {
  const map = new Map();
  for (const item of items) map.set(item.info.family, [...(map.get(item.info.family) ?? []), item]);
  for (const group of map.values()) group.sort((a, b) => a.info.weight - b.info.weight || a.info.style.localeCompare(b.info.style));
  return map;
}

function arrange() {
  if (tier.lite || !document.startViewTransition) render();
  else document.startViewTransition(render);
  changed.dispatchEvent(new Event('change'));
}

function render() {
  const results = $('#results');
  results.hidden = !items.length;
  results.replaceChildren();
  if (!items.length) return;
  const help = h('p', { class: 'hint' }, HELP[target]);
  results.append(
    h('div', { class: 'results-bar' },
      h('fieldset', { class: 'field' },
        h('legend', {}, 'What are they for?'),
        h('div', { class: 'segments' }, segments({ options: TARGETS, value: target, onchange: (id) => {
          target = id;
          targetChosen = true;
          help.textContent = HELP[id];
          items.forEach(refreshRow);
        } })),
        help),
      h('button', { class: 'button primary', type: 'button', onclick: () => download(items) }, items.length > 1 ? `Download all ${items.length}` : 'Download')),
    ...[...families()].map(([name, group]) =>
      h('article', { class: 'family' },
        h('div', { class: 'family-head' },
          h('h3', {}, name),
          group.length > 1 && families().size > 1 && h('button', { class: 'button', type: 'button', onclick: () => download(group) }, `Download ${group.length}`)),
        group.map((item) => item.row))),
  );
  items.forEach(refreshRow);
}

function remove(item) {
  items.splice(items.indexOf(item), 1);
  arrange();
  say(`Removed ${item.stem}.`);
}

/* ---------- Converting ---------- */

async function convert(item, to) {
  item.error = null;
  try {
    item.results[to] ??= await run('convert', { bytes: item.bytes, target: to });
  } catch (error) {
    item.error = `Could not convert this one. ${error.message}`;
  }
  if (to === target) refreshRow(item);
  return item.results[to];
}

async function download(list) {
  const to = target;
  let done = 0;
  say(`Converting ${list.length === 1 ? 'your font' : `${list.length} fonts`}…`);
  const converted = await Promise.all(list.map(async (item) => {
    const result = await convert(item, to);
    if (list.length > 1) say(`Converted ${++done} of ${list.length}…`);
    return result && { item, result };
  }));
  const good = converted.filter(Boolean);
  if (!good.length) return say('None of these could be converted.', true);

  if (good.length === 1) {
    const [{ item, result }] = good;
    save(`${item.stem}.${result.ext}`, result.bytes);
  } else {
    const files = {};
    const safe = (name) => name.replace(/[\\/:*?"<>|]/g, '-').trim() || 'fonts';
    const folders = new Set(good.map(({ item }) => item.info.family)).size > 1;
    for (const { item, result } of good) {
      const base = (folders ? `${safe(item.info.family)}/` : '') + safe(item.stem);
      let path = `${base}.${result.ext}`;
      for (let i = 2; path in files; i++) path = `${base}-${i}.${result.ext}`;
      files[path] = result.bytes;
    }
    save(`${folders ? 'fonts' : safe(good[0].item.info.family)}.zip`, await run('zip', { files }));
  }
  const missed = list.length - good.length;
  say(missed ? `Downloaded ${good.length}. ${missed} could not be converted.` : 'Done. Check your downloads.', missed > 0);
}

function save(name, bytes) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/* ---------- Input ---------- */

async function filesFromDrop(transfer) {
  const entries = [...transfer.items].map((item) => item.webkitGetAsEntry?.()).filter(Boolean);
  if (!entries.some((entry) => entry.isDirectory)) return [...transfer.files];
  const files = [];
  const walk = async (entry) => {
    if (entry.isFile) return void files.push(await new Promise((ok, no) => entry.file(ok, no)));
    const reader = entry.createReader();
    // A folder hands over its contents in batches, until it returns an empty one.
    for (let batch; (batch = await new Promise((ok, no) => reader.readEntries(ok, no))).length; ) await Promise.all(batch.map(walk));
  };
  await Promise.all(entries.map(walk));
  return files;
}

export function initConverter() {
  const input = $('#file');
  input.addEventListener('change', async () => {
    const files = [...input.files];
    input.value = '';
    await addFiles(files);
  });

  const hasFiles = (event) => event.dataTransfer?.types.includes('Files');
  let depth = 0;
  const highlight = (change) => {
    depth = Math.max(0, change === 0 ? 0 : depth + change);
    document.body.classList.toggle('dragging', depth > 0);
  };
  addEventListener('dragenter', (event) => hasFiles(event) && highlight(1));
  addEventListener('dragleave', (event) => hasFiles(event) && highlight(-1));
  addEventListener('dragover', (event) => hasFiles(event) && event.preventDefault());
  addEventListener('drop', async (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    highlight(0);
    try {
      await addFiles(await filesFromDrop(event.dataTransfer));
    } catch {
      say('Those files could not be read. Try choosing them with the button.', true);
    }
  });

  $('#sample').addEventListener('click', async () => {
    say('Loading Young Serif…');
    try {
      const response = await fetch('/samples/YoungSerif-Regular.ttf');
      if (!response.ok) throw new Error();
      await addFiles([new File([await response.blob()], 'YoungSerif-Regular.ttf')]);
    } catch {
      say('The sample did not load. Check your connection and try again.', true);
    }
  });
}
