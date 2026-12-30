// Sahil's picks: big lines of type, set in the visitor's own words.
import { PICKS } from '../data/fonts.js';
import { h, slider, whenNear } from './dom.js';
import { prefs, setPref, tier } from './settings.js';
import { openPair } from './handoff.js';
import { loadFont } from './webfonts.js';

function pickRow(font) {
  const settings = { ...font.settings };
  if (font.axis) settings[font.axis.tag] = font.axis.value;
  const type = h('p', { class: 'pick-type', 'data-waiting': true }, prefs.words);
  const applyAxes = () => (type.style.fontVariationSettings = Object.entries(settings).map(([tag, v]) => `"${tag}" ${v}`).join(', ') || 'normal');
  applyAxes();

  const problem = h('p', { class: 'hint', role: 'status' });
  const load = async () => {
    problem.replaceChildren();
    try {
      await loadFont(font);
      type.style.fontFamily = `"${font.family}"`;
      delete type.dataset.waiting;
    } catch {
      problem.replaceChildren('This font did not load. ', h('button', { class: 'link', type: 'button', onclick: load }, 'Try again'));
    }
  };

  const row = h('article', { class: 'pick' },
    type,
    problem,
    h('div', { class: 'pick-info' },
      h('div', {}, h('h3', {}, font.name), h('p', { class: 'hint' }, font.by)),
      h('div', {},
        h('p', {}, font.pick),
        h('p', { class: 'hint' }, `Use it for: ${font.use}`),
        font.axis && slider({
          ...font.axis,
          oninput: (value) => {
            settings[font.axis.tag] = value;
            applyAxes();
          },
        })),
      h('div', { class: 'pick-links' },
        h('a', { href: font.link, target: '_blank', rel: 'noopener' }, 'Get it free'),
        h('button', { class: 'link', type: 'button', onclick: () => openPair(font.id) }, 'Find it a partner'))),
  );

  // On a slow connection, ask before spending someone's data.
  if (tier.slow) problem.append(h('button', { class: 'link', type: 'button', onclick: load }, `Show this font (${font.kb} KB)`));
  else whenNear(row, load, '300px');
  return { row, type };
}

export function init(section) {
  const rows = PICKS.map(pickRow);
  const update = () => {
    for (const { type } of rows) {
      type.textContent = prefs.words;
      type.style.fontSize = `min(${prefs.size}px, 16vw)`;
    }
  };
  update();
  section.append(
    h('div', { class: 'try' },
      h('label', { class: 'field' }, h('span', { class: 'label' }, 'Your words'),
        h('input', { class: 'input', type: 'text', maxlength: 60, value: prefs.words, oninput: (event) => {
          setPref('words', event.target.value || ' ');
          update();
        } })),
      slider({ label: 'Size', min: 24, max: 160, value: prefs.size, format: (v) => `${v}px`, oninput: (value) => {
        setPref('size', value);
        update();
      } })),
    ...rows.map(({ row }) => row),
  );
}
