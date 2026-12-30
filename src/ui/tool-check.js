// Font check as its own tool. It works on fonts the visitor has already added.
import { renderCheck } from './check.js';
import { myFonts, onFontsChanged } from './converter.js';
import { h } from './dom.js';

export function fontCheckTool() {
  const root = h('div');
  let shown = null;

  function render() {
    const fonts = myFonts();
    if (fonts.includes(shown) && root.childElementCount > 1) {
      root.firstChild.replaceWith(picker(fonts));
      return;
    }
    shown = fonts[0] ?? null;
    if (!shown) {
      root.replaceChildren(h('div', { class: 'tool-side' },
        h('h3', {}, 'What can this font do, and may you use it?'),
        h('p', { class: 'hint' }, 'Add a font to see its languages, hidden features and licence.'),
        h('div', {}, h('label', { class: 'button primary', for: 'file' }, 'Choose fonts'))));
      return;
    }
    show(shown);
  }
  const picker = (fonts) => h('label', { class: 'field', style: { maxWidth: '360px', marginBottom: '24px' } },
    h('span', { class: 'label' }, 'Font'),
    h('select', { class: 'select', onchange: (event) => show(myFonts().find((item) => item.id === Number(event.target.value))) },
      fonts.map((item) => h('option', { value: item.id, selected: item === shown }, `${item.info.family} ${item.info.style}`))));
  function show(item) {
    shown = item;
    root.replaceChildren(picker(myFonts()), renderCheck(item));
  }

  render();
  onFontsChanged(render);
  return root;
}
