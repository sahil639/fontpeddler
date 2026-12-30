// Lets a pick open the pair tester before that tool has loaded.
let wanted = null;
let listener = null;

export function openPair(fontId) {
  wanted = fontId;
  listener?.(fontId);
  document.querySelector('#tools').scrollIntoView();
}

export function onOpenPair(callback) {
  listener = callback;
  if (wanted) callback(wanted);
}
