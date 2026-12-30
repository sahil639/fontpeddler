// Loads the site's fonts one at a time, only when something needs them.
const loading = new Map();

export function loadFont(font) {
  if (!loading.has(font.id)) {
    const face = new FontFace(font.family, `url(/fonts/${font.id}.woff2) format("woff2")`, {
      weight: font.weights ?? '400',
      stretch: font.stretch ?? '100%',
    });
    const ready = face.load().then((loaded) => void document.fonts.add(loaded));
    ready.catch(() => loading.delete(font.id)); // let a later try start again
    loading.set(font.id, ready);
  }
  return loading.get(font.id);
}
