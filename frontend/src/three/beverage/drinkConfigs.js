import { defaultOptionsFor } from '../../data/drinkOptions';

/**
 * Maps 3D interactive beverage definitions directly to verified backend menu slugs.
 * Zero prices are hardcoded here — prices, availability, and ratings always come from the backend API.
 */
export const BEVERAGE_CONFIGS = {
  mocha: {
    key: 'mocha',
    slug: 'sea-salt-mocha',
    fallbackName: 'Sea Salt Mocha',
    fallbackDesc: 'Velvety dark cacao, bold espresso, warm steamed milk and a soft cloud of sea-salt cream.',
    fallbackImg: '/images/sea-salt-mocha.webp',
    temperature: 'hot',
    brewSequence: 'espresso',
    supportsMilk: true,
    supportsIce: false,
    supportsSteam: true,
    supportsCondensation: false,
    accentColor: '#c49a6c',
    lightWarmth: 0xfff0d9,
    defaultOptions: {
      size: 'REGULAR',
      milk: 'WHOLE',
      sweetness: 'REGULAR',
      iceLevel: null,
      extras: [],
    },
    layers: [
      {
        key: 'cream',
        label: 'Sea Salt Cream',
        color: '#f4e7d3',
        note: 'Whipped vanilla cream with flaky sea salt & cocoa dusting.',
        originNote: 'House-whipped fresh daily · Maldon-style flaky finish',
        kind: 'cream',
        h: 0.36,
      },
      {
        key: 'milk',
        label: 'Steamed Milk',
        color: '#efe2ce',
        note: 'Glossy 60°C microfoam poured slowly for natural sweetness.',
        originNote: 'Customise Whole, Toned, Oat, Almond or Soy',
        kind: 'milk',
        h: 0.66,
      },
      {
        key: 'espresso',
        label: 'Double Espresso',
        color: '#593824',
        note: 'Chikmagalur & Coorg double shot pulled at nine bars.',
        originNote: 'Chikmagalur & Baba Budangiri · Medium roast',
        kind: 'espresso',
        h: 0.5,
      },
      {
        key: 'cocoa',
        label: 'Dark Cocoa',
        color: '#2b160c',
        note: 'Rich 70% dark chocolate ganache lining the base.',
        originNote: 'Single-origin Idukki cacao · 70% couverture',
        kind: 'cocoa',
        h: 0.35,
      },
    ],
  },
  coldbrew: {
    key: 'coldbrew',
    slug: 'citrus-cold-brew',
    fallbackName: 'Citrus Cold Brew',
    fallbackDesc: 'Eighteen-hour cold-steeped coffee brightened with sparkling tonic, crystal ice and orange peel.',
    fallbackImg: '/images/citrus-cold-brew.webp',
    temperature: 'cold',
    brewSequence: 'coldbrew',
    supportsMilk: false,
    supportsIce: true,
    supportsSteam: false,
    supportsCondensation: true,
    accentColor: '#d87e2b',
    lightWarmth: 0xfff5e8,
    defaultOptions: defaultOptionsFor({ slug: 'citrus-cold-brew', customizationType: 'COFFEE', iced: true }),
    layers: [
      {
        key: 'zest',
        label: 'Orange Zest',
        color: '#d87e2b',
        note: 'Freshly expressed orange peel aromatic twist.',
        originNote: 'Cold-pressed Nagpur & Seville orange peel',
        kind: 'zest',
        h: 0.32,
      },
      {
        key: 'ice',
        label: 'Crystal Ice',
        color: '#d4e4e8',
        note: 'Slow-melting rounded ice cubes for crisp clarity.',
        originNote: 'Filtered KDF crystal ice · slow dilution',
        kind: 'ice',
        h: 0.42,
      },
      {
        key: 'tonic',
        label: 'Botanical Tonic',
        color: '#e6ead5',
        note: 'Sparkling lightly bitter botanical lift.',
        originNote: 'Small-batch quinine & citrus blossom tonic',
        kind: 'tonic',
        h: 0.56,
      },
      {
        key: 'brew',
        label: 'Cold Brew',
        color: '#3b2112',
        note: 'Eighteen-hour Ratnagiri estate slow steep.',
        originNote: 'Ratnagiri Estate · Natural process steep',
        kind: 'coldbrew',
        h: 0.68,
      },
    ],
  },
  matcha: {
    key: 'matcha',
    slug: 'iced-strawberry-matcha-cloud',
    fallbackName: 'Iced Strawberry Matcha Cloud',
    fallbackDesc: 'Ceremonial Kyoto matcha floated over chilled milk, clear ice and ripe strawberry compote.',
    fallbackImg: '/images/strawberry-matcha.webp',
    temperature: 'cold',
    brewSequence: 'matcha',
    supportsMilk: true,
    supportsIce: true,
    supportsSteam: false,
    supportsCondensation: true,
    accentColor: '#64745a',
    lightWarmth: 0xf6f9ef,
    defaultOptions: {
      size: 'REGULAR',
      milk: 'OAT',
      sweetness: 'LIGHT',
      iceLevel: 'REGULAR_ICE',
      extras: [],
    },
    layers: [
      {
        key: 'matcha',
        label: 'Uji Matcha',
        color: '#557b3c',
        note: 'First-harvest Kyoto green tea hand-whisked fresh.',
        originNote: 'Uji, Kyoto · Ceremonial first harvest',
        kind: 'matcha',
        h: 0.48,
      },
      {
        key: 'ice',
        label: 'Crystal Ice',
        color: '#d4e4e8',
        note: 'Clear rounded ice keeping every layer crisp.',
        originNote: 'Filtered crystal ice · adjustable level',
        kind: 'ice',
        h: 0.36,
      },
      {
        key: 'oat',
        label: 'Chilled Milk',
        color: '#e8dac2',
        note: 'Silky barista milk balancing bright berry acidity.',
        originNote: 'Default Oat · switch Whole, Toned, Almond or Soy',
        kind: 'milk',
        h: 0.62,
      },
      {
        key: 'berry',
        label: 'Strawberry Compote',
        color: '#a83c43',
        note: 'Macerated Mahabaleshwar berries at the base.',
        originNote: 'Mahabaleshwar seasonal strawberries',
        kind: 'berry',
        h: 0.42,
      },
    ],
  },
};

export const BEVERAGE_KEYS = Object.keys(BEVERAGE_CONFIGS);

const SLUG_TO_BEVERAGE_KEY = Object.fromEntries(
  Object.values(BEVERAGE_CONFIGS).map((cfg) => [cfg.slug, cfg.key])
);

export const MILK_APPEARANCE = {
  WHOLE: { color: '#f3e7d3', opacity: 1.0, roughness: 0.22, label: 'Whole Milk' },
  TONED: { color: '#f6f0e6', opacity: 0.96, roughness: 0.18, label: 'Toned Milk' },
  OAT: { color: '#e4d2b3', opacity: 1.0, roughness: 0.32, label: 'Oat Milk' },
  ALMOND: { color: '#eadbc6', opacity: 0.97, roughness: 0.26, label: 'Almond Milk' },
  SOY: { color: '#eee2c7', opacity: 0.98, roughness: 0.28, label: 'Soy Milk' },
};

export const ICE_COUNTS = {
  NO_ICE: 0,
  LESS_ICE: 2,
  REGULAR_ICE: 4,
  EXTRA_ICE: 6,
};

export const BREW_EXTRA_KEYS = [
  'EXTRA_SHOT',
  'VANILLA_SYRUP',
  'CARAMEL_SYRUP',
  'CHOCOLATE_DRIZZLE',
  'WHIPPED_CREAM',
  'SEA_SALT_CREAM',
];

export function resolveSupportedDrinkSlug(slug) {
  return SLUG_TO_BEVERAGE_KEY[slug] || null;
}

export function getDrinkConfig(keyOrSlug) {
  if (!keyOrSlug) return BEVERAGE_CONFIGS.mocha;
  if (BEVERAGE_CONFIGS[keyOrSlug]) return BEVERAGE_CONFIGS[keyOrSlug];
  const mapped = SLUG_TO_BEVERAGE_KEY[keyOrSlug];
  return mapped ? BEVERAGE_CONFIGS[mapped] : BEVERAGE_CONFIGS.mocha;
}
