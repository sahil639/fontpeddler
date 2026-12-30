// Try a heading font against a body font, then copy the CSS.
import { FONTS } from '../data/fonts.js';
import { myFonts, onFontsChanged } from './converter.js';
import { copyText, h } from './dom.js';
import { loadFont } from './webfonts.js';

// Pairs worth starting from. Shuffle walks through these.
const GOOD_PAIRS = [
  ['young-serif', 'geist'],
  ['bricolage-grotesque', 'literata'],
  ['special-gothic-expanded-one', 'atkinson'],
  ['hedvig-letters-serif', 'familjen-grotesk'],
  ['jacquard-24', 'martian-mono'],
  ['anybody', 'geist'],
  ['boldonse', 'familjen-grotesk'],
];
const FALLBACK = { literata: 'serif', 'young-serif': 'serif', 'hedvig-letters-serif': 'serif', 'martian-mono': 'monospace' };

function choices() {
  const mine = myFonts().map((item) => ({ id: `mine-${item.id}`, name: `${item.info.family} ${item.info.style}`, family: item.face, cssName: item.info.family, mine: true }));
  return [...FONTS, ...mine];
}

export function pairTool() {
  const pair = { heading: 'young-serif', body: 'geist' };
  const editable = (tag, className, label, text) =>
    h(tag, { class: className, contenteditable: 'plaintext-only', role: 'textbox', 'aria-label': label, spellcheck: 'false' }, text);
  const heading = editable('p', 'pair-head', 'Heading text, click to edit', 'The shop opens at dusk');
  const body = editable('p', 'pair-body', 'Body text, click to edit',
    'A good pair has one loud voice and one calm one. Let the heading carry the mood and let the body text disappear, so people read the words and not the font.');
  const problem = h('p', { class: 'bad', role: 'status' });
  const targets = { heading, body };

  const picker = (role) => h('select', { class: 'select', onchange: (event) => set(role, event.target.value) });
  const pickers = { heading: picker('heading'), body: picker('body') };
  const find = (id) => choices().find((font) => font.id === id);

  function fill() {
    const [site, mine] = [FONTS, choices().filter((font) => font.mine)];
    const option = (font) => h('option', { value: font.id }, font.name);
    for (const [role, select] of Object.entries(pickers)) {
      if (!find(pair[role])) set(role, role === 'heading' ? 'young-serif' : 'geist');
      select.replaceChildren(...(mine.length ? [h('optgroup', { label: 'Your fonts' }, mine.map(option))] : []), h('optgroup', { label: 'On this site' }, site.map(option)));
      select.value = pair[role];
    }
  }

  async function set(role, id) {
    pair[role] = id;
    pickers[role].value = id;
    const font = find(id);
    problem.textContent = '';
    try {
      if (!font.mine) await loadFont(font);
    } catch {
      problem.textContent = `${font.name} did not load. Check your connection and pick it again.`;
      return;
    }
    if (pair[role] !== id) return; // they already picked another
    const { style } = targets[role];
    style.fontFamily = `"${font.family}"`;
    style.fontWeight = role === 'heading' && font.weights ? 700 : 400;
  }

  function css() {
    const rule = (selector, role) => {
      const font = find(pair[role]);
      return `${selector} {\n  font-family: "${font.cssName ?? font.name}", ${FALLBACK[font.id] ?? 'sans-serif'};\n  font-weight: ${targets[role].style.fontWeight || 400};\n}`;
    };
    return `${rule('h1, h2, h3', 'heading')}\n\n${rule('body', 'body')}\n`;
  }

  let turn = 0;
  const button = (label, onclick, primary) => h('button', { class: `button${primary ? ' primary' : ''}`, type: 'button', onclick }, label);
  const el = h('div', { class: 'tool-split' },
    h('div', { class: 'tool-side' },
      h('label', { class: 'field' }, h('span', { class: 'label' }, 'Heading'), pickers.heading),
      h('label', { class: 'field' }, h('span', { class: 'label' }, 'Body'), pickers.body),
      button('Show me a good pair', () => {
        turn = (turn + 1) % GOOD_PAIRS.length;
        set('heading', GOOD_PAIRS[turn][0]);
        set('body', GOOD_PAIRS[turn][1]);
      }),
      button('Swap them', () => {
        const { heading: a, body: b } = pair;
        set('heading', b);
        set('body', a);
      }),
      button('Copy CSS', (event) => copyText(event.currentTarget, css()), true),
      problem),
    h('div', { class: 'pair' }, heading, body));

  fill();
  set('heading', pair.heading);
  set('body', pair.body);
  onFontsChanged(fill);
  return { el, setHeading: (id) => set('heading', id) };
}
