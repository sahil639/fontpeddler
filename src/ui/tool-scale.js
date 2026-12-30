// Pick a base size and a ratio, get a set of text sizes that belong together.
import { copyText, h, segments, slider } from './dom.js';

const STEPS = [
  [5, 'Hero', '3xl'], [4, 'Page title', '2xl'], [3, 'Section title', 'xl'],
  [2, 'Card title', 'lg'], [1, 'Large text', 'md'], [0, 'Body', 'base'], [-1, 'Small print', 'sm'],
];
const RATIOS = [['1.125', 'Calm'], ['1.2', 'Balanced'], ['1.25', 'Clear'], ['1.333', 'Bold'], ['1.5', 'Dramatic']];
const PHONE = 360;
const DESKTOP = 1280;

export function scaleTool() {
  let base = 16;
  let ratio = 1.25;
  let fluid = false;
  const size = (step, by = ratio) => base * by ** step;
  const rem = (px) => `${Number((px / 16).toFixed(3))}rem`;

  // On phones a gentler ratio keeps big sizes from filling the screen.
  const phoneRatio = () => 1 + (ratio - 1) * 0.6;
  function value(step) {
    const large = size(step);
    if (!fluid || step <= 0) return rem(large);
    const small = size(step, phoneRatio());
    const slope = (large - small) / (DESKTOP - PHONE);
    return `clamp(${rem(small)}, ${rem(small - slope * PHONE)} + ${(slope * 100).toFixed(2)}vw, ${rem(large)})`;
  }

  const list = h('div', { class: 'scale' });
  const note = h('p', { class: 'hint' });
  const render = () => {
    list.replaceChildren(...STEPS.map(([step, label]) =>
      h('div', {},
        h('span', { class: 'hint' }, `${label}, ${fluid && step > 0 ? `${Math.round(size(step, phoneRatio()))} to ` : ''}${Math.round(size(step))}px`),
        h('b', { style: { fontSize: value(step) } }, 'Sizes that belong'))));
    note.textContent = fluid ? 'Titles shrink smoothly on smaller screens. Resize the window to see it.' : 'Every size is the one below it, multiplied by the same number.';
  };
  const css = () => `:root {\n${[...STEPS].reverse().map(([step, , name]) => `  --text-${name}: ${value(step)};`).join('\n')}\n}\n`;
  render();

  return h('div', { class: 'tool-split' },
    h('div', { class: 'tool-side' },
      slider({ label: 'Body size', min: 14, max: 22, value: base, format: (v) => `${v}px`, oninput: (v) => { base = v; render(); } }),
      h('label', { class: 'field' }, h('span', { class: 'label' }, 'Contrast between sizes'),
        h('select', { class: 'select', onchange: (event) => { ratio = Number(event.target.value); render(); } },
          RATIOS.map(([number, name]) => h('option', { value: number, selected: Number(number) === ratio }, `${name} (${number})`)))),
      h('fieldset', { class: 'field' }, h('legend', {}, 'On phones'),
        h('div', { class: 'segments' }, segments({ options: [['fixed', 'Same sizes'], ['fluid', 'Shrink titles']], value: 'fixed', onchange: (id) => { fluid = id === 'fluid'; render(); } }))),
      h('button', { class: 'button primary', type: 'button', onclick: (event) => copyText(event.currentTarget, css()) }, 'Copy CSS'),
      note),
    list);
}
