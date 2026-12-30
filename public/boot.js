// Runs before first paint, so saved colours never flash and slow devices start in light mode.
(function () {
  var root = document.documentElement;
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem('fontpeddler') || '{}'); } catch (e) {}
  var net = navigator.connection || {};
  var slow = Boolean(net.saveData) || /2g$/.test(net.effectiveType || '');
  var weak = (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lite = saved.effects ? saved.effects === 'light' : slow || weak || calm;
  root.dataset.theme = saved.theme || 'dark';
  root.dataset.accent = saved.accent || 'green';
  root.dataset.effects = lite ? 'light' : 'full';
  if (slow) root.dataset.slow = '';
})();
