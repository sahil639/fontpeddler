// Every font on the site. All are open source (SIL Open Font License).
// `pick` is Sahil's note. Edit the words here and the page updates.
const google = (name) => `https://fonts.google.com/specimen/${name.replaceAll(' ', '+')}`;

export const FONTS = [
  {
    id: 'climate-crisis',
    name: 'Climate Crisis',
    by: 'Daniel Coull and Eino Korkala',
    kb: 49,
    axis: { tag: 'YEAR', label: 'Year', min: 1979, max: 2050, value: 1979 },
    pick: 'The letters melt as you drag from 1979 to 2050. The font is the message.',
    use: 'One huge headline. Never small text.',
  },
  {
    id: 'bricolage-grotesque',
    name: 'Bricolage Grotesque',
    by: 'Mathieu Triay',
    kb: 46,
    weights: '200 800',
    axis: { tag: 'wght', label: 'Weight', min: 200, max: 800, value: 700 },
    pick: 'A sans with odd little cuts where strokes meet. Friendly, but not bland.',
    use: 'Product pages that need some character.',
  },
  {
    id: 'jacquard-24',
    name: 'Jacquard 24',
    by: 'Sarah Cadigan-Fried',
    kb: 35,
    pick: 'Blackletter built from tiny squares, like a chart for a knitted jumper.',
    use: 'Posters, game titles, album art.',
  },
  {
    id: 'special-gothic-expanded-one',
    name: 'Special Gothic Expanded One',
    by: 'Alistair McCready',
    kb: 23,
    pick: 'Wide, heavy and calm. It fills a page with two words.',
    use: 'Short headlines and big numbers.',
  },
  {
    id: 'young-serif',
    name: 'Young Serif',
    by: 'Bastien Sozeau',
    kb: 26,
    pick: 'An old-style serif that only comes in one heavy weight. It feels printed.',
    use: 'Titles for food, books and small brands.',
  },
  {
    id: 'anybody',
    name: 'Anybody',
    by: 'Tyler Finck',
    kb: 60,
    weights: '100 900',
    stretch: '50% 150%',
    axis: { tag: 'wdth', label: 'Width', min: 50, max: 150, value: 120 },
    settings: { wght: 800 },
    pick: 'Stretches from very narrow to very wide without breaking.',
    use: 'Layouts where one word must fit any box.',
  },
  {
    id: 'martian-mono',
    name: 'Martian Mono',
    by: 'Roman Shamin and Evil Martians',
    kb: 23,
    weights: '100 800',
    axis: { tag: 'wght', label: 'Weight', min: 100, max: 800, value: 400 },
    pick: 'A sturdy code font with big lowercase letters, so it stays clear when small.',
    use: 'Labels, data and code.',
  },
  {
    id: 'boldonse',
    name: 'Boldonse',
    by: 'Universitype',
    kb: 23,
    pick: 'Chunky and a bit strange. You notice the shapes before the words.',
    use: 'Logos and one-word posters.',
  },
  {
    id: 'hedvig-letters-serif',
    name: 'Hedvig Letters Serif',
    by: 'Kanon Foundry',
    kb: 22,
    pick: 'A soft serif first made for an insurance company. Warm without being cute.',
    use: 'Large quotes and quiet headlines.',
  },
  // Not picks, but good partners in the pair tester.
  { id: 'geist', name: 'Geist', by: 'Basement.studio and Vercel', kb: 29, weights: '100 900' },
  { id: 'literata', name: 'Literata', by: 'TypeTogether', kb: 58, weights: '200 900' },
  { id: 'familjen-grotesk', name: 'Familjen Grotesk', by: 'Familjen STHLM', kb: 19, weights: '400 700' },
  { id: 'atkinson', name: 'Atkinson Hyperlegible Next', by: 'Braille Institute', kb: 32, weights: '200 800' },
].map((font) => ({ ...font, link: google(font.name), family: `FP ${font.name}` }));

export const PICKS = FONTS.filter((font) => font.pick);
export const fontById = (id) => FONTS.find((font) => font.id === id);

/** Fonts whose letters can appear on the homepage stage. */
export const STAGE_FONTS = ['young-serif', 'bricolage-grotesque', 'boldonse', 'hedvig-letters-serif', 'special-gothic-expanded-one', 'climate-crisis'];
