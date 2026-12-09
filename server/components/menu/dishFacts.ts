// The dish facts, option groups and special dishes v2 adds (entities.md "Dish facts and options" [Q5]; BR2.3).
// One data table, used by the menu:1 data step on both an upgraded v1 database and a fresh one (BR2.5).

export const ALLERGEN_CODES = [
  'celery',
  'gluten',
  'crustaceans',
  'eggs',
  'fish',
  'lupin',
  'milk',
  'molluscs',
  'mustard',
  'tree-nuts',
  'peanuts',
  'sesame',
  'soya',
  'sulphites',
] as const;

export type AllergenCode = (typeof ALLERGEN_CODES)[number];

export type GroupKey = 'spice' | 'size' | 'extras';

export interface ChoiceFact {
  /** <groupKey>:<choice>, the same on every dish (e.g. spice:hot). */
  choiceId: string;
  name: string;
  priceCents: number;
}

export interface GroupFact {
  key: GroupKey;
  name: string;
  kind: 'one' | 'several';
  choices: ChoiceFact[];
}

export interface DishFact {
  itemId: string;
  allergens: AllergenCode[];
  prepMinutes: number;
  groups: GroupFact[];
}

export interface SpecialDish extends DishFact {
  categoryId: 'mains' | 'desserts';
  name: string;
  description: string;
  priceCents: number;
  image: string;
}

const choice = (choiceId: string, name: string, priceCents = 0): ChoiceFact => ({ choiceId, name, priceCents });

/** Spice level: Mild, Medium and Hot, each +$0.00, Mild first. */
const SPICE: GroupFact = {
  key: 'spice',
  name: 'Spice level',
  kind: 'one',
  choices: [choice('spice:mild', 'Mild'), choice('spice:medium', 'Medium'), choice('spice:hot', 'Hot')],
};

const size = (first: ChoiceFact): GroupFact => ({
  key: 'size',
  name: 'Size',
  kind: 'one',
  choices: [first, choice('size:large', 'Large', 100)],
});

const extras = (...choices: ChoiceFact[]): GroupFact => ({ key: 'extras', name: 'Extras', kind: 'several', choices });

/** v1's 12 dishes (ids from v1's seed). */
export const DISH_FACTS: DishFact[] = [
  { itemId: 'tomato-bruschetta', allergens: ['gluten'], prepMinutes: 8, groups: [extras(choice('extras:no-garlic', 'No garlic'), choice('extras:extra-basil', 'Extra basil', 50))] },
  { itemId: 'crispy-calamari', allergens: ['molluscs', 'gluten', 'eggs'], prepMinutes: 10, groups: [] },
  { itemId: 'garden-soup', allergens: ['celery', 'gluten'], prepMinutes: 6, groups: [] },
  {
    itemId: 'margherita-pizza',
    allergens: ['gluten', 'milk'],
    prepMinutes: 14,
    groups: [SPICE, extras(choice('extras:extra-cheese', 'Extra cheese', 150), choice('extras:no-basil', 'No basil'))],
  },
  {
    itemId: 'chicken-burger',
    allergens: ['gluten', 'eggs', 'mustard', 'sesame'],
    prepMinutes: 15,
    groups: [
      SPICE,
      extras(choice('extras:no-onions', 'No onions'), choice('extras:extra-cheese', 'Extra cheese', 150), choice('extras:add-bacon', 'Add bacon', 200)),
    ],
  },
  { itemId: 'mushroom-risotto', allergens: ['milk', 'celery'], prepMinutes: 18, groups: [SPICE] },
  { itemId: 'chocolate-lava-cake', allergens: ['gluten', 'eggs', 'milk', 'soya'], prepMinutes: 12, groups: [] },
  { itemId: 'lemon-cheesecake', allergens: ['gluten', 'eggs', 'milk'], prepMinutes: 3, groups: [] },
  { itemId: 'vanilla-ice-cream', allergens: ['milk', 'eggs'], prepMinutes: 2, groups: [] },
  { itemId: 'fresh-lemonade', allergens: [], prepMinutes: 3, groups: [size(choice('size:regular', 'Regular'))] },
  { itemId: 'iced-coffee', allergens: ['milk'], prepMinutes: 3, groups: [size(choice('size:regular', 'Regular'))] },
  { itemId: 'sparkling-water', allergens: [], prepMinutes: 1, groups: [size(choice('size:small', 'Small'))] },
];

/** The three special dishes, hidden from the Menu unless their special is running (BR6.2). */
export const SPECIAL_DISHES: SpecialDish[] = [
  {
    itemId: 'truffle-tagliatelle',
    categoryId: 'mains',
    name: 'Truffle Tagliatelle',
    description: 'Fresh egg pasta, black truffle and parmesan cream.',
    priceCents: 1600,
    image: '🍝',
    allergens: ['gluten', 'eggs', 'milk'],
    prepMinutes: 15,
    groups: [SPICE, extras(choice('extras:extra-parmesan', 'Extra parmesan', 150))],
  },
  {
    itemId: 'spiced-lamb-flatbread',
    categoryId: 'mains',
    name: 'Spiced Lamb Flatbread',
    description: 'Charred flatbread, spiced lamb, yoghurt and pomegranate.',
    priceCents: 1500,
    image: '🫓',
    allergens: ['gluten', 'sesame', 'milk'],
    prepMinutes: 14,
    groups: [SPICE],
  },
  {
    itemId: 'mango-passion-pavlova',
    categoryId: 'desserts',
    name: 'Mango Passion Pavlova',
    description: 'Crisp meringue, cream, mango and passion fruit.',
    priceCents: 850,
    image: '🥭',
    allergens: ['eggs', 'milk'],
    prepMinutes: 5,
    groups: [],
  },
];

/** Allergens are stored sorted by code, each once (entities: MenuItem.allergens). */
export function allergenText(codes: readonly string[]): string {
  return [...new Set(codes)].sort().join(',');
}

export function parseAllergens(text: string): string[] {
  return text === '' ? [] : text.split(',');
}
