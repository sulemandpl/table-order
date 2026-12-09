// Client-side fixtures for U5's unit tests: the burger and the lemonade as GET /api/menu (C9) describes them.
import type { OptionGroup } from '../../client/src/menu/optionsView.ts';
import type { MenuItem } from '../../client/src/screens/diner/parts/menuView.ts';

export const SPICE: OptionGroup = {
  optionGroupId: 'spice',
  name: 'Spice',
  kind: 'one',
  choices: [
    { choiceId: 'spice-mild', name: 'Mild', priceCents: 0 },
    { choiceId: 'spice-medium', name: 'Medium', priceCents: 0 },
    { choiceId: 'spice-hot', name: 'Hot', priceCents: 0 },
  ],
};

export const BURGER_EXTRAS: OptionGroup = {
  optionGroupId: 'extras',
  name: 'Extras',
  kind: 'several',
  choices: [
    { choiceId: 'no-onions', name: 'No onions', priceCents: 0 },
    { choiceId: 'extra-cheese', name: 'Extra cheese', priceCents: 150 },
    { choiceId: 'add-bacon', name: 'Add bacon', priceCents: 200 },
  ],
};

export const SIZE: OptionGroup = {
  optionGroupId: 'size',
  name: 'Size',
  kind: 'one',
  choices: [
    { choiceId: 'size-regular', name: 'Regular', priceCents: 0 },
    { choiceId: 'size-large', name: 'Large', priceCents: 100 },
  ],
};

export function menuItem(id: string, priceCents: number, extra: Partial<MenuItem> = {}): MenuItem {
  return {
    id,
    categoryId: 'mains',
    name: id,
    description: '',
    priceCents,
    image: '🍔',
    soldOut: false,
    position: 1,
    ...extra,
  };
}

export const burger = menuItem('chicken-burger', 1350, { name: 'Chicken Burger', optionGroups: [SPICE, BURGER_EXTRAS] });
export const lemonade = menuItem('fresh-lemonade', 400, { name: 'Fresh Lemonade', categoryId: 'drinks', optionGroups: [SIZE] });
export const soup = menuItem('garden-soup', 650, { name: 'Garden Soup', categoryId: 'starters', optionGroups: [] });
