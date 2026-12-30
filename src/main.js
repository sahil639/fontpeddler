import { initConverter } from './ui/converter.js';
import { $, whenNear } from './ui/dom.js';
import { initHero } from './ui/hero.js';
import { initSettings } from './ui/settings.js';

initSettings();
initHero();
initConverter();

// Everything below the converter loads only when someone scrolls towards it.
const sections = {
  picks: () => import('./ui/picks.js'),
  notes: () => import('./ui/notes.js'),
  tools: () => import('./ui/tools.js'),
};
for (const [id, load] of Object.entries(sections)) {
  const section = $(`#${id}`);
  section.dataset.pending = '';
  whenNear(section, async () => {
    try {
      (await load()).init(section);
    } catch {
      section.append('This part did not load. Refresh the page to try again.');
    }
    delete section.dataset.pending;
  });
}
