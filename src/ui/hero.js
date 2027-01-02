// The big letter beside the converter. Drag its points to redraw it. Any key changes the letter, "Next font" changes the font,
// and a font you drop takes the stage.
import { STAGE_FONTS, fontById } from '../data/fonts.js';
import { unpackOutline } from '../font/pack.js';
import { run } from '../font/client.js';
import { $ } from './dom.js';
import { Stage, loadGlyphs } from './stage.js';

let stage;
let letter = 'g';
let current = { id: STAGE_FONTS[0] };
let request = 0;

async function outlineOf(char) {
  if (current.bytes) return run('outline', { bytes: current.bytes, char });
  const packed = (await loadGlyphs(current.id))[char];
  return packed && unpackOutline(packed);
}

async function draw(char) {
  const mine = ++request;
  try {
    const outline = await outlineOf(char);
    if (mine !== request || !outline?.contours.length) return;
    letter = char;
    stage.show(outline);
  } catch {
    // The stage is decoration. If a letter fails to load, keep the last one.
  }
}

export async function stageFile({ name, bytes, info }) {
  current = { bytes };
  $('#stage-name').textContent = info.family || name;
  // Icon and non-Latin fonts may not have this letter, so fall back to the first one they do have.
  const has = info.sample.includes(letter.codePointAt(0));
  await draw(has || !info.sample.length ? letter : String.fromCodePoint(info.sample[0]));
}

export function initHero() {
  const reset = $('#stage-reset');
  stage = new Stage($('#stage'), (edited) => (reset.hidden = !edited));
  reset.addEventListener('click', () => stage.reset());
  draw(letter);

  $('#stage-next').addEventListener('click', () => {
    const next = STAGE_FONTS[(STAGE_FONTS.indexOf(current.id) + 1) % STAGE_FONTS.length];
    current = { id: next };
    $('#stage-name').textContent = fontById(next).name;
    draw(letter);
  });

  let inView = true;
  new IntersectionObserver(([entry]) => (inView = entry.isIntersecting)).observe($('#stage'));
  addEventListener('keydown', (event) => {
    if (!inView || event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1 || event.key === ' ') return;
    if (event.target.closest('input, textarea, select, [contenteditable]')) return;
    draw(event.key);
  });
}
