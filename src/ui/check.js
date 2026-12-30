// "Font check": try a font out and see what it can do and whether you may use it.
import { h, slider } from './dom.js';
import { prefs } from './settings.js';

const FEATURES = {
  liga: 'Ligatures', dlig: 'Fancy ligatures', calt: 'Smart alternates', smcp: 'Small caps', c2sc: 'Caps to small caps',
  onum: 'Old-style numbers', lnum: 'Lining numbers', tnum: 'Equal-width numbers', pnum: 'Natural-width numbers',
  frac: 'Fractions', zero: 'Slashed zero', swsh: 'Swashes', salt: 'Alternates', case: 'Capital punctuation',
  sups: 'Superscript', subs: 'Subscript', ordn: 'Ordinals', kern: 'Kerning', hist: 'Historic letters', titl: 'Titling caps',
};
const ON_BY_DEFAULT = new Set(['liga', 'calt', 'kern']);
const featureName = (tag) => FEATURES[tag] ?? (/^ss\d\d$/.test(tag) ? `Style set ${Number(tag.slice(2))}` : null);

function licenceText({ kind, embedding }) {
  if (kind === 'ofl' || kind === 'apache') return 'Open source. Free to use, even for paid work.';
  if (embedding === 2) return 'The maker marked this font as restricted. Ask them before you use it.';
  if (kind === 'other') return 'It has its own licence. Read it before you use the font.';
  return 'No licence inside this file. Find out where it came from before you use it.';
}

export function renderCheck({ face, info, unreadable, ready }) {
  const axes = Object.fromEntries(info.axes.map((axis) => [axis.tag, axis.default]));
  const features = {};
  const sampleHasLetters = info.languages.includes('English');
  const words = sampleHasLetters ? prefs.words : String.fromCodePoint(...info.sample.slice(0, 12));
  const type = h('div', {
    class: 'check-type', contenteditable: 'plaintext-only', role: 'textbox', 'aria-label': 'Preview text, click to edit', spellcheck: 'false',
    style: { fontFamily: `"${face}"`, fontSize: '56px' },
  }, words);

  const apply = () => {
    type.style.fontVariationSettings = Object.entries(axes).map(([tag, value]) => `"${tag}" ${value}`).join(', ') || 'normal';
    type.style.fontFeatureSettings = Object.entries(features).map(([tag, on]) => `"${tag}" ${on ? 1 : 0}`).join(', ') || 'normal';
  };
  const chip = (tag, label) => {
    const button = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(ON_BY_DEFAULT.has(tag)), onclick: () => {
      features[tag] = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(features[tag]));
      apply();
    } }, label);
    return button;
  };
  const known = info.features.map((tag) => [tag, featureName(tag)]).filter(([, label]) => label);
  const fact = (term, ...content) => h('div', {}, h('dt', {}, term), h('dd', {}, content));
  const warning = h('p', { class: 'bad', hidden: !unreadable }, 'This browser refused to show the font, so it may be damaged.');
  ready?.then(() => (warning.hidden = document.fonts.check(`16px "${face}"`)));

  return h('div', { class: 'check' },
    h('div', {},
      warning,
      type,
      h('div', { class: 'check-controls' },
        slider({ label: 'Size', min: 12, max: 160, value: 56, format: (v) => `${v}px`, oninput: (v) => (type.style.fontSize = `${v}px`) }),
        info.axes.map((axis) => slider({
          label: axis.name || axis.tag, min: axis.min, max: axis.max, value: axis.default,
          step: axis.max - axis.min > 20 ? 1 : 0.01,
          oninput: (v) => {
            axes[axis.tag] = v;
            apply();
          },
        }))),
      known.length > 0 && h('div', { class: 'chips', role: 'group', 'aria-label': 'Special features' }, known.map(([tag, label]) => chip(tag, label)))),
    h('dl', { class: 'facts' },
      fact('Can I use it?', licenceText(info.licence), info.licence.url && [' ', h('a', { href: info.licence.url, rel: 'noopener noreferrer', target: '_blank' }, 'Read the licence')]),
      fact('Characters', info.characters.toLocaleString(),
        info.characters < 260 && '. That is a small set, so this is probably a cut-down web copy. Look for the full font before you design with it.'),
      fact('Languages', info.languages.join(', ') || 'None of the 21 we check. It may be an icon font.'),
      fact('Drawn with', `${info.curves} curves, ${info.glyphs.toLocaleString()} letter shapes`),
      info.designer && fact('Designer', info.designer)),
  );
}
