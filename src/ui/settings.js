// The visitor's choices, remembered on this device. boot.js applies them before first paint.
import { $, h, segments } from './dom.js';

const KEY = 'fontpeddler';
const root = document.documentElement;
const listeners = new Set();

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
}
const saved = load();

export const DEFAULT_WORDS = 'Good type is quiet';
export const prefs = { words: saved.words ?? DEFAULT_WORDS, size: saved.size ?? 72 };

/** What this device should be asked to do. `slow` means the network, `lite` means motion and threads. */
export const tier = {
  get lite() {
    return root.dataset.effects === 'light';
  },
  slow: 'slow' in root.dataset,
};

export function setPref(key, value) {
  if (key in prefs) prefs[key] = value;
  else root.dataset[key] = value;
  saved[key] = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Private windows can refuse storage. The choice still works until the page closes.
  }
  listeners.forEach((listener) => listener(key));
}

export const onPref = (listener) => listeners.add(listener);

const SWATCHES = { green: '#52ff80', orange: '#ff9a2e', coral: '#ff7070', blue: '#4db5ff' };
const themeColor = () => ($('meta[name="theme-color"]').content = root.dataset.theme === 'light' ? '#ffffff' : '#000000');

export function initSettings() {
  const options = {
    theme: [['dark', 'Black'], ['light', 'White']],
    effects: [['full', 'Full'], ['light', 'Light']],
  };
  for (const [key, list] of Object.entries(options)) {
    $(`[data-setting="${key}"]`).append(...segments({ options: list, value: root.dataset[key], onchange: (id) => setPref(key, id) }));
  }
  $('[data-setting="accent"]').append(...Object.entries(SWATCHES).map(([id, color]) => {
    const swatch = h('span');
    swatch.style.setProperty('--swatch', color);
    return h('label', {},
      h('input', { type: 'radio', name: 'accent', value: id, 'aria-label': id, checked: root.dataset.accent === id, onchange: () => setPref('accent', id) }),
      swatch);
  }));
  onPref((key) => key === 'theme' && themeColor());
  themeColor();
}
