export const OPTION_CATALOG = {
  sizes: [
    { key: 'REGULAR', label: 'Regular', priceDelta: 0, applicableTypes: ['COFFEE'] },
    { key: 'LARGE', label: 'Large', priceDelta: 60, applicableTypes: ['COFFEE'] },
  ],
  milks: [
    { key: 'WHOLE', label: 'Whole Milk', priceDelta: 0, applicableTypes: ['COFFEE'] },
    { key: 'TONED', label: 'Toned Milk', priceDelta: 0, applicableTypes: ['COFFEE'] },
    { key: 'OAT', label: 'Oat Milk', priceDelta: 60, applicableTypes: ['COFFEE'] },
    { key: 'ALMOND', label: 'Almond Milk', priceDelta: 60, applicableTypes: ['COFFEE'] },
    { key: 'SOY', label: 'Soy Milk', priceDelta: 40, applicableTypes: ['COFFEE'] },
  ],
  brewMethods: [
    { key: 'ORIGAMI', label: 'Origami', priceDelta: 0, applicableTypes: ['POUR_OVER'] },
    { key: 'V60', label: 'V60', priceDelta: 0, applicableTypes: ['POUR_OVER'] },
    { key: 'CHEMEX', label: 'Chemex', priceDelta: 40, applicableTypes: ['POUR_OVER'] },
    { key: 'AEROPRESS', label: 'AeroPress', priceDelta: 20, applicableTypes: ['POUR_OVER'] },
    { key: 'FRENCH_PRESS', label: 'French Press', priceDelta: 0, applicableTypes: ['POUR_OVER'] },
  ],
  sweetnessLevels: [
    { key: 'NO_SUGAR', label: 'No Sugar', priceDelta: 0, applicableTypes: ['COFFEE', 'POUR_OVER'] },
    { key: 'LIGHT', label: 'Light', priceDelta: 0, applicableTypes: ['COFFEE', 'POUR_OVER'] },
    { key: 'REGULAR', label: 'Regular', priceDelta: 0, applicableTypes: ['COFFEE', 'POUR_OVER'] },
    { key: 'EXTRA_SWEET', label: 'Extra Sweet', priceDelta: 0, applicableTypes: ['COFFEE', 'POUR_OVER'] },
  ],
  iceLevels: [
    { key: 'NO_ICE', label: 'No Ice', priceDelta: 0, applicableTypes: ['COFFEE'] },
    { key: 'LESS_ICE', label: 'Less Ice', priceDelta: 0, applicableTypes: ['COFFEE'] },
    { key: 'REGULAR_ICE', label: 'Regular Ice', priceDelta: 0, applicableTypes: ['COFFEE'] },
    { key: 'EXTRA_ICE', label: 'Extra Ice', priceDelta: 0, applicableTypes: ['COFFEE'] },
  ],
  extras: [
    { key: 'EXTRA_SHOT', label: 'Extra Espresso Shot', priceDelta: 60, applicableTypes: ['COFFEE', 'POUR_OVER'] },
    { key: 'VANILLA_SYRUP', label: 'Vanilla Syrup', priceDelta: 40, applicableTypes: ['COFFEE'] },
    { key: 'CARAMEL_SYRUP', label: 'Caramel Syrup', priceDelta: 40, applicableTypes: ['COFFEE'] },
    { key: 'CHOCOLATE_DRIZZLE', label: 'Chocolate Drizzle', priceDelta: 35, applicableTypes: ['COFFEE'] },
    { key: 'WHIPPED_CREAM', label: 'Whipped Cream', priceDelta: 45, applicableTypes: ['COFFEE'] },
    { key: 'SEA_SALT_CREAM', label: 'Sea Salt Cream', priceDelta: 50, applicableTypes: ['COFFEE'] },
    { key: 'SOURDOUGH_SIDE', label: 'Sourdough Side', priceDelta: 70, applicableTypes: ['FOOD'] },
    { key: 'AVOCADO_ADDON', label: 'Avocado Add-on', priceDelta: 90, applicableTypes: ['FOOD'] },
    { key: 'WITH_ICE_CREAM', label: 'Warm With Ice Cream', priceDelta: 90, applicableTypes: ['DESSERT'] },
  ],
};

export const SEATING_ZONES = [
  { key: 'WINDOW_SEAFACE', label: 'Window Seaface', desc: 'Sunlit sea-facing ledge for slow mornings' },
  { key: 'COFFEE_BAR', label: 'Coffee Bar', desc: 'Front-row view of the manual pour-over station' },
  { key: 'GARDEN_COURTYARD', label: 'Garden Courtyard', desc: 'Breezy shaded seating beneath palms' },
  { key: 'QUIET_BOOTH', label: 'Quiet Booth', desc: 'Cozy corner for reading or deep work' },
];

export const TIME_SLOTS = [
  '08:00',
  '09:30',
  '11:00',
  '12:30',
  '14:00',
  '16:00',
  '18:00',
  '19:30',
  '21:00',
];

export const ORDER_STATUS_FLOW = ['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED'];

export const ORDER_NEXT_STATUSES = {
  PLACED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export const MAX_CAPACITY_PER_SLOT = 20;
export const GST_RATE = 0.05;
export const DELIVERY_FEE = 40;
export const FREE_DELIVERY_THRESHOLD = 500;
