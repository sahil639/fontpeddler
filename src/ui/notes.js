// Four playable lessons. Each one is a function that returns its text and its demo.
import { toQuadratic } from '../font/outline.js';
import { unpackOutline } from '../font/pack.js';
import { h, segments, slider } from './dom.js';
import { Stage, loadGlyphs } from './stage.js';

const note = (title, body, say, ...demo) =>
  h('article', { class: 'note' },
    h('div', { class: 'note-text' }, h('h3', {}, title), h('p', {}, body), say),
    h('div', { class: 'demo' }, demo));

const sayLine = () => h('p', { class: 'say', 'aria-live': 'polite' });

function lineHeight() {
  const say = sayLine();
  const text = h('p', { style: { fontSize: '17px' } },
    'When a line is long, your eye has a long trip back to the start of the next one. If the lines sit too close together, it lands on the wrong one. A little more space gives it a clear path home, and reading feels easy again.');
  const box = h('div', { class: 'demo-box' }, text);
  let height = 1.3;
  let width = 100;
  const update = () => {
    text.style.lineHeight = height;
    text.style.width = `${width}%`;
    const characters = Math.round(text.clientWidth / 8.1); // average letter width at 17px
    const ideal = Math.min(1.75, Math.max(1.35, 1.35 + (characters - 35) * 0.0075));
    const gap = height - ideal;
    const verdict = characters > 85 ? 'The lines are too long. Make the text narrower first.'
      : gap < -0.12 ? 'Too tight. Give the lines more room.'
      : gap > 0.22 ? 'Too loose. The lines stop feeling like one paragraph.'
      : 'That reads well.';
    say.textContent = `About ${characters} letters a line at ${height.toFixed(2)}. ${verdict}`;
  };
  new ResizeObserver(update).observe(box);
  return note('Long lines need more air',
    'Line length and line height are one decision. Change one and the other has to follow.', say,
    box,
    slider({ label: 'Line height', min: 1, max: 2.2, step: 0.05, value: height, format: (v) => v.toFixed(2), oninput: (v) => { height = v; update(); } }),
    slider({ label: 'Text width', min: 35, max: 100, value: width, format: (v) => `${v}%`, oninput: (v) => { width = v; update(); } }));
}

function spacing() {
  const say = sayLine();
  const big = h('p', { style: { fontSize: 'clamp(40px, 8vw, 84px)', lineHeight: 1.1, fontWeight: 600, whiteSpace: 'nowrap' } }, 'Headline');
  const small = h('p', { style: { fontSize: '13px', marginTop: '16px' } }, 'Tiny caption text needs space between its letters to stay clear.');
  const update = (value) => {
    big.style.letterSpacing = small.style.letterSpacing = `${value / 100}em`;
    say.textContent = value <= -2 ? 'The headline looks solid. The caption is getting hard to read.'
      : value >= 2 ? 'The caption is clear. The headline is falling apart.'
      : 'Neither one is at its best here.';
  };
  update(0);
  return note('Big type wants to sit closer',
    'One spacing value can\'t suit both sizes. Tighten large headlines a little and open up small text.', say,
    h('div', { class: 'demo-box' }, big, small),
    slider({ label: 'Letter spacing', min: -7, max: 10, step: 0.5, value: 0, format: (v) => `${v}%`, oninput: update }));
}

const svg = (tag, props) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(props)) el.setAttribute(key, value);
  return el;
};

async function overshoot() {
  const glyphs = await loadGlyphs('bricolage-grotesque');
  const letters = [...'HOH'].map((char) => unpackOutline(glyphs[char]));
  const range = ({ contours }) => {
    const ys = contours.flatMap((c) => [c.y, ...c.segs.map((s) => s.y)]);
    return [Math.min(...ys), Math.max(...ys)];
  };
  const [flatLow, flatHigh] = range(letters[0]);
  const [roundLow, roundHigh] = range(letters[1]);
  const extra = Math.round(((roundHigh - roundLow) / (flatHigh - flatLow) - 1) * 100);
  const total = letters.reduce((sum, l) => sum + l.advance, 0);
  const path = ({ contours }) => contours.map((c) =>
    `M${c.x} ${c.y}${c.segs.map((s) => (s.t === 'Q' ? `Q${s.cx} ${s.cy} ${s.x} ${s.y}` : `L${s.x} ${s.y}`)).join('')}Z`).join('');

  const art = svg('svg', { viewBox: `-40 ${-flatHigh - 70} ${total + 80} ${flatHigh + 140}`, role: 'img', 'aria-label': 'The letters H, O and H between two guide lines' });
  const flip = svg('g', { transform: 'scale(1 -1)', fill: 'currentColor' });
  let x = 0;
  let round;
  letters.forEach((letter, i) => {
    const shape = svg('path', { d: path(letter), transform: `translate(${x} 0)` });
    if (i === 1) round = { shape, x, middle: letter.advance / 2 };
    flip.append(shape);
    x += letter.advance;
  });
  for (const y of [flatLow, flatHigh]) flip.append(svg('line', { x1: -40, x2: total + 40, y1: y, y2: y, stroke: 'var(--accent)', 'stroke-width': 3 }));
  art.append(flip);

  const say = sayLine();
  const update = (mode) => {
    const scale = mode === 'same' ? (flatHigh - flatLow) / (roundHigh - roundLow) : 1;
    const drop = flatLow - roundLow * scale;
    round.shape.setAttribute('transform', `translate(${round.x + round.middle * (1 - scale)} ${mode === 'same' ? drop : 0}) scale(${scale})`);
    say.textContent = mode === 'same' ? 'Now they measure the same, and the O looks too small.' : `The O is ${extra}% taller than the H, so they look the same height.`;
  };
  update('drawn');
  return note('Round letters cheat',
    'A curve only touches the line at one point, so it looks smaller than it is. Type designers push it past the line. Do the same with round icons and buttons.', say,
    h('div', { class: 'demo-box' }, art),
    h('div', { class: 'segments' }, segments({ options: [['drawn', 'As drawn'], ['same', 'Same height']], value: 'drawn', onchange: update })));
}

async function curves() {
  const cubic = unpackOutline((await loadGlyphs('source-serif')).S);
  const versions = {
    otf: cubic,
    ttf: { ...cubic, contours: cubic.contours.map((c) => toQuadratic(c, 0.5)) },
  };
  const count = ({ contours }) => contours.reduce((sum, c) => sum + c.segs.length, 0);
  const canvas = h('canvas', { role: 'img', 'aria-label': 'The letter S with its curve points', style: { aspectRatio: '4 / 3', touchAction: 'pan-y' } });
  const say = sayLine();
  const stage = new Stage(canvas);
  const update = (kind) => {
    stage.show(versions[kind]);
    say.textContent = kind === 'otf' ? `OTF style: ${count(cubic)} pieces, with two handles on each curve.` : `TTF style: ${count(versions.ttf)} pieces, with one handle on each curve.`;
  };
  update('otf');
  return note('OTF and TTF draw differently',
    'They look the same on the page. Inside, they use different curves, so changing the file name isn\'t enough. The converter above redraws every letter.', say,
    h('div', { class: 'demo-box' }, canvas),
    h('div', { class: 'segments' }, segments({ options: [['otf', 'OTF curves'], ['ttf', 'TTF curves']], value: 'otf', onchange: update })));
}

export async function init(section) {
  const slots = [lineHeight, spacing, overshoot, curves].map((make) => {
    const slot = h('div');
    section.append(slot);
    return Promise.resolve().then(make).then((el) => slot.replaceWith(el), () => slot.remove());
  });
  await Promise.all(slots);
}
