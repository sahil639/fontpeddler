# Font Peddler

A font converter that runs in your browser, plus font picks, type notes and small tools.
Made by [Sahil Pednekar](https://sahildesign.xyz).

Fonts are never uploaded. The site's security policy only lets it talk to itself, and no code sends a file.

## Run it

```bash
npm install
npm run dev     # http://localhost:5210
npm test        # checks the converter
npm run build   # makes dist/
```

## Where things are

| To change | Edit |
| --- | --- |
| Font picks and what they say | `src/data/fonts.js` |
| Type notes | `src/ui/notes.js` |
| Tools | `src/ui/tool-*.js` |
| Colours and layout | `src/styles/main.css` |
| Logo and favicon | `public/logo.svg`, `public/favicon.svg`, then `npm run images` |
| The converter | `src/font/` |

After adding a font for the homepage letter, run `npm run glyphs`.

## What it converts

- **In:** OTF, TTF, WOFF, WOFF2, TTC, OTC, or a ZIP or folder of them.
- **Out:** OTF, TTF, WOFF, WOFF2.
- OTF to TTF and back redraws the curves. Hinting (tiny-size tuning for old screens) is not carried over.
- Variable fonts keep their own format.

The fonts on the site are open source. Credits are in `public/fonts/LICENSES.txt`.
