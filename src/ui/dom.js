/** Tiny element builder: h('p', { class: 'hint' }, 'Hello'). Props starting with "on" become listeners. */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'style') Object.assign(el.style, value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  return el;
}

export const $ = (selector, root = document) => root.querySelector(selector);

/** A labelled slider that reports its value as you drag. */
export function slider({ label, min, max, step = 1, value, format = String, oninput }) {
  const output = h('output', {}, format(value));
  const input = h('input', { type: 'range', min, max, step, value, oninput: () => {
    output.textContent = format(input.valueAsNumber);
    input.setAttribute('aria-valuetext', output.textContent);
    oninput(input.valueAsNumber);
  } });
  return h('label', { class: 'slider' }, label, output, input);
}

let groups = 0;
/** One-of-many choice, built on radio buttons so keyboards and screen readers just work. */
export function segments({ options, value, onchange }) {
  const name = `choice-${groups++}`;
  return options.map(([id, label]) =>
    h('label', {}, h('input', { type: 'radio', name, value: id, checked: id === value, onchange: () => onchange(id) }), h('span', {}, label)),
  );
}

export async function copyText(button, text) {
  const label = button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Copying is blocked here';
  }
  setTimeout(() => (button.textContent = label), 1600);
}

export const formatSize = (bytes) => (bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`);

/** Run `start` when the element is about to scroll into view. */
export function whenNear(el, start, margin = '600px') {
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    start();
  }, { rootMargin: margin });
  observer.observe(el);
}
