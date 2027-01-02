// Every font on the site. All are open source (SIL Open Font License).
// `pick` is Sahil's note and `page` is where its card goes. `rest` and `hover` are the
// variable font settings the card moves between. Edit here and the page updates.
const google = (name) => `https://fonts.google.com/specimen/${name.replaceAll(' ', '+')}`;

export const FONTS = [
  {
    id: 'climate-crisis',
    name: 'Climate Crisis',
    by: 'Daniel Coull and Eino Korkala',
    foundry: 'Helsingin Sanomat',
    page: 'https://kampanjat.hs.fi/climatefont/',
    kb: 49,
    rest: { YEAR: 1979 },
    hover: { YEAR: 2050 },
    pick: 'The letters melt from 1979 to 2050, like the Arctic ice. The font is the message.',
  },
  {
    id: 'bricolage-grotesque',
    name: 'Bricolage Grotesque',
    by: 'Mathieu Triay',
    foundry: 'Atelier Triay',
    page: 'https://ateliertriay.github.io/bricolage/',
    kb: 46,
    weights: '200 800',
    rest: { wght: 800 },
    hover: { wght: 200 },
    pick: 'A sans with odd little cuts where strokes meet. Friendly, but not bland.',
  },
  {
    id: 'jacquard-24',
    name: 'Jacquard 24',
    by: 'Sarah Cadigan-Fried',
    foundry: 'Soft Type',
    page: 'https://www.sarahcadiganfried.com/jacquard',
    kb: 35,
    pick: 'Blackletter built from tiny squares, like a chart for a knitted jumper.',
  },
  {
    id: 'special-gothic-expanded-one',
    name: 'Special Gothic Expanded One',
    by: 'Alistair McCready',
    foundry: 'Monolith',
    page: 'https://monolith.nz/',
    kb: 23,
    pick: 'Wide, heavy and calm. It fills a page with two words.',
  },
  {
    id: 'young-serif',
    name: 'Young Serif',
    by: 'Bastien Sozeau',
    foundry: 'Noir Blanc Rouge',
    page: 'https://noirblancrouge.com/fonts/young-serif/',
    kb: 26,
    pick: 'An old-style serif that only comes in one heavy weight. It feels printed.',
  },
  {
    id: 'anybody',
    name: 'Anybody',
    by: 'Tyler Finck',
    foundry: 'Etcetera Type Co',
    page: 'https://etceteratype.co/',
    kb: 60,
    weights: '100 900',
    stretch: '50% 150%',
    rest: { wght: 800, wdth: 50 },
    hover: { wght: 800, wdth: 130 },
    pick: 'Stretches from very narrow to very wide without breaking.',
  },
  {
    id: 'martian-mono',
    name: 'Martian Mono',
    by: 'Roman Shamin and Evil Martians',
    foundry: 'Evil Martians',
    page: 'https://evilmartians.com/products/martian-mono',
    kb: 23,
    weights: '100 800',
    rest: { wght: 400 },
    hover: { wght: 800 },
    pick: 'A sturdy code font with big lowercase letters, so it stays clear when small.',
  },
  {
    id: 'boldonse',
    name: 'Boldonse',
    by: 'Universitype',
    foundry: 'Universitype',
    page: 'https://universitype.com/shop/ut-boldonse/',
    kb: 23,
    pick: 'Chunky and a bit strange. You notice the shapes before the words.',
  },
  {
    id: 'hedvig-letters-serif',
    name: 'Hedvig Letters Serif',
    by: 'Kanon Foundry',
    foundry: 'Kanon Foundry',
    page: 'https://www.kanonfoundry.com/hedvig-letters',
    kb: 22,
    pick: 'A soft serif first made for an insurance company. Warm without being cute.',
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
