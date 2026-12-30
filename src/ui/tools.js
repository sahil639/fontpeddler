// The tool shelf: pair tester, size scale and font check, in tabs.
import { h } from './dom.js';
import { onOpenPair } from './handoff.js';
import { fontCheckTool } from './tool-check.js';
import { pairTool } from './tool-pair.js';
import { scaleTool } from './tool-scale.js';

export function init(section) {
  const pair = pairTool();
  const tools = [
    ['pair', 'Pair tester', pair.el],
    ['scale', 'Size scale', scaleTool()],
    ['check', 'Font check', fontCheckTool()],
  ];
  const tabs = tools.map(([id, label]) =>
    h('button', { class: 'button', type: 'button', role: 'tab', id: `tab-${id}`, 'aria-controls': `tool-${id}`, onclick: () => open(id) }, label));
  const panels = tools.map(([id, , el]) => h('div', { class: 'tool', role: 'tabpanel', id: `tool-${id}`, 'aria-labelledby': `tab-${id}` }, el));

  function open(id, focus = false) {
    tools.forEach(([other], i) => {
      const on = other === id;
      tabs[i].setAttribute('aria-selected', String(on));
      tabs[i].tabIndex = on ? 0 : -1;
      panels[i].hidden = !on;
      if (on && focus) tabs[i].focus();
    });
  }
  const list = h('div', { class: 'tool-tabs', role: 'tablist', 'aria-label': 'Tools', onkeydown: (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const at = tabs.indexOf(document.activeElement);
    open(tools[(at + step + tools.length) % tools.length][0], true);
  } }, tabs);
  section.append(list, ...panels);
  open('pair');
  onOpenPair((fontId) => {
    open('pair');
    pair.setHeading(fontId);
  });
}
