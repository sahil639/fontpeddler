// Sahil's picks: one card per font. The card opens the foundry's page.
import { PICKS } from '../data/fonts.js';
import { h, whenNear } from './dom.js';
import { tier } from './settings.js';
import { loadFont } from './webfonts.js';

const axes = (settings) => Object.entries(settings).map(([tag, value]) => `"${tag}" ${value}`).join(', ') || 'normal';

function card(font) {
  const type = h('p', { class: 'card-type', 'data-waiting': true, 'aria-hidden': 'true' }, 'Aa');
  type.style.setProperty('--rest', axes(font.rest ?? {}));
  type.style.setProperty('--hover', axes(font.hover ?? font.rest ?? {}));

  const problem = h('p', { class: 'card-problem hint', role: 'status' });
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

  const el = h('li', { class: 'card' },
    type,
    problem,
    h('div', { class: 'card-info' },
      h('h3', {}, h('a', { class: 'card-link', href: font.page, target: '_blank', rel: 'noopener', 'aria-label': `${font.name}, by ${font.foundry}` }, font.name)),
      h('a', { class: 'card-free', href: font.link, target: '_blank', rel: 'noopener', 'aria-label': `Get ${font.name} free on Google Fonts` }, 'Get it free'),
      h('p', {}, font.foundry),
      h('p', {}, font.hover ? 'Variable' : '1 style')),
    h('p', { class: 'hint' }, font.pick));

  // On a slow connection, ask before spending someone's data.
  if (tier.slow) problem.append(h('button', { class: 'link', type: 'button', onclick: load }, `Show this font (${font.kb} KB)`));
  else whenNear(el, load, '300px');
  return el;
}

export function init(section) {
  section.append(h('ul', { class: 'cards' }, PICKS.map(card)));
}
