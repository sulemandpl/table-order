// Mockup match for the screens and states U6 owns (v2 refined mockups): menu.html (menu with Milk set,
// two-allergens, special, ready), cart.html (allergy-warning, special-ended, special-refused) and specials.html
// (choose, range, running, busy). For each state the app is put in the mockup's state, the mockup's headings,
// labels, buttons, messages and status words are checked on both, and the two screenshots are saved side by side
// in test-results/mockup-match/u6-diner-extras/. The parts U6 leaves out are listed in left-out.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import {
  PAVLOVA,
  TRUFFLE,
  blockStream,
  dropStreams,
  endAnySpecial,
  freeTable,
  launchViaApi,
  mockupsDir,
  moveOrder,
  openSpecials,
  placeOrderV2,
  resetMenu,
  seedCartV2,
  setAllergies,
  waitLive,
  type V2Line,
} from './helpers.ts';

const OUT_DIR = resolve('test-results', 'mockup-match', 'u6-diner-extras');
const PHONE = { width: 390, height: 800 };
const DESK = { width: 1280, height: 800 };
const TABLE = 5;
const OTHER_TABLE = 6;

/** The parts of these mockups U6 leaves out, and why. */
const LEFT_OUT = {
  'other Units': [
    'specials.html: the Sales and Ratings tabs in the staff navigation (U9)',
    'menu.html, cart.html: the 🛎 service button, the cart summary, "✓ 1 in cart" and the options hint (U2, U5)',
    'cart.html: the dialog frame of the unsafe-dish warning (U5 CartAddDialog draws it, without the mockup\'s 🛡 icon)',
  ],
  'added by the plan': [
    'specials.html running and busy: "End special now" is not in the mockup; the plan adds it [Q1]',
  ],
  'not compared': [
    'exact order numbers, the countdown seconds and "N min ago": the app runs on real time and numbers orders on the server',
    'the mockup illustrations (art/*.svg): the app shows each dish emoji on the same tinted tile',
    'the staff header title: the app shows the tab label "★ Specials" where the mockup shows "Specials" (U5 StaffShell)',
  ],
};

test.beforeAll(() => {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, 'left-out.json'), `${JSON.stringify(LEFT_OUT, null, 2)}\n`);
});

test.beforeEach(async ({ request }) => {
  await endAnySpecial(request);
  await resetMenu(request);
  await freeTable(request, TABLE);
  await freeTable(request, OTHER_TABLE);
});

test.afterAll(async ({ request }) => {
  await endAnySpecial(request);
  await resetMenu(request);
  await freeTable(request, TABLE);
  await freeTable(request, OTHER_TABLE);
});

async function openMockup(page: Page, file: string, state: string): Promise<Locator> {
  await page.goto(`${pathToFileURL(join(mockupsDir(), file)).href}?state=${state}`);
  const section = page.locator(`section.mock-state#${state}`);
  await expect(section).toBeVisible();
  // the mockup's own state switcher (not part of the app) would cover the top of the screenshot
  await page.addStyleTag({ content: '.mock-bar { display: none !important; }' });
  return section;
}

async function expectWords(scope: Locator, words: string[], label: string): Promise<void> {
  const text = ((await scope.textContent()) ?? '').replace(/\s+/g, ' ');
  for (const word of words) expect(text, `${label} should show "${word}"`).toContain(word);
}

async function saveSideBySide(page: Page, name: string, mockupPng: Buffer, appPng: Buffer): Promise<void> {
  writeFileSync(join(OUT_DIR, `${name}.mockup.png`), mockupPng);
  writeFileSync(join(OUT_DIR, `${name}.app.png`), appPng);
  const img = (png: Buffer, caption: string) => `<figure><figcaption>${caption}</figcaption><img src="data:image/png;base64,${png.toString('base64')}"></figure>`;
  await page.setViewportSize({ width: 2700, height: 1000 });
  await page.setContent(
    `<html><body style="margin:0;display:flex;gap:24px;align-items:flex-start;padding:16px;background:#eee;font:14px system-ui">${img(mockupPng, `Mockup: ${name}`)}${img(appPng, 'App (U6)')}</body></html>`,
  );
  await page.locator('body').screenshot({ path: join(OUT_DIR, `${name}.side-by-side.png`) });
}

/** Orders `quantity` of the running special from another table, so "N left" and "Ordered" match the mockup. */
async function orderSpecial(request: APIRequestContext, itemId: string, quantity: number): Promise<void> {
  const choiceIds = itemId === TRUFFLE ? ['spice:mild'] : undefined;
  await placeOrderV2(request, OTHER_TABLE, [{ itemId, quantity, ...(choiceIds ? { choiceIds } : {}) }]);
}

async function scrollToCategory(page: Page, id: string): Promise<void> {
  await page.getByTestId(`pill-${id}`).click();
  await expect(page.getByTestId(`pill-${id}`)).toHaveAttribute('aria-current', 'true');
  await page.waitForTimeout(600); // the smooth scroll has settled
}

interface Case {
  name: string;
  file: string;
  state: string;
  words: string[];
  /** The mockup part to compare (default the phone). */
  mockPart?: string;
  /** The app part to compare. */
  appPart: string;
  size: { width: number; height: number };
  arrange: (page: Page, request: APIRequestContext) => Promise<void>;
}

const MENU_WORDS = ['Menu', 'Table 5', 'Starters', 'Mains', 'Desserts', 'Drinks'];
const TRUFFLE_CART: V2Line = { itemId: TRUFFLE, quantity: 1, choiceIds: ['spice:mild', 'extras:extra-parmesan'] };
const SPECIALS_HEAD = ['Table Order · Staff', 'Specials', 'Live', 'Kitchen board', '★ Specials', 'Sign out'];

const cases: Case[] = [
  // ---------- menu.html ----------
  {
    name: 'menu-milk-set',
    file: 'menu.html',
    state: 'menu',
    words: [...MENU_WORDS, 'Tomato Bruschetta', 'Grilled bread, ripe tomatoes, basil and olive oil.', '$6.50', '+ Add', 'Crispy Calamari', 'Lightly fried squid with lemon and garlic mayo.', '$8.00', 'Garden Soup', '$5.50'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page) => {
      await page.goto(`/table/${TABLE}`);
      await setAllergies(page, ['milk']);
      await expect(page.getByTestId('allergy-mark-iced-coffee')).toHaveText('🛡Contains milk');
      await expect(page.getByTestId('allergy-mark-crispy-calamari')).toHaveCount(0);
    },
  },
  {
    name: 'menu-two-allergens',
    file: 'menu.html',
    state: 'two-allergens',
    words: [...MENU_WORDS, 'Chocolate Lava Cake', 'Warm chocolate cake with a molten centre.', '🛡', 'Contains eggs, milk', '$7.00', 'Lemon Cheesecake', 'Baked cheesecake with a zesty lemon top.', '$6.50', 'Vanilla Ice Cream', 'Two scoops with a crisp wafer.', '$4.50', '+ Add'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page) => {
      await page.goto(`/table/${TABLE}`);
      await setAllergies(page, ['milk', 'eggs']);
      await scrollToCategory(page, 'desserts');
      await expect(page.getByTestId('allergy-mark-vanilla-ice-cream')).toHaveText('🛡Contains eggs, milk');
    },
  },
  {
    name: 'menu-special',
    file: 'menu.html',
    state: 'special',
    words: [...MENU_WORDS, '★', 'Special', "Chef's special · today only", 'Truffle Tagliatelle', 'Fresh egg pasta, black truffle and parmesan cream.', '⏱', 'left', '🍽', '7 left', '🛡', 'Contains milk', '$16.00', '+ Add', 'Tomato Bruschetta', 'Crispy Calamari'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page, request) => {
      await launchViaApi(request, TRUFFLE, 25, 10);
      await orderSpecial(request, TRUFFLE, 3);
      await page.goto(`/table/${TABLE}`);
      await setAllergies(page, ['milk']);
      await expect(page.getByTestId('special-left')).toHaveText('🍽7 left');
      await expect(page.getByTestId('pill-special')).toHaveAttribute('aria-current', 'true');
    },
  },
  {
    name: 'menu-ready',
    file: 'menu.html',
    state: 'ready',
    words: [...MENU_WORDS, '✅', 'Order #', 'is ready', "It's on its way to your table.", '✕', 'Tomato Bruschetta', 'Crispy Calamari', '$8.00'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page, request) => {
      const order = await placeOrderV2(request, TABLE, [{ itemId: 'crispy-calamari', quantity: 1 }]);
      await page.goto(`/table/${TABLE}`);
      await setAllergies(page, []);
      await waitLive(page);
      await moveOrder(request, order.number, 'PENDING', 'PREPARING');
      await moveOrder(request, order.number, 'PREPARING', 'COMPLETED');
      const banner = page.getByTestId(`ready-banner-${order.number}`);
      await expect(banner).toBeVisible();
      await banner.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
    },
  },
  // ---------- cart.html ----------
  {
    name: 'cart-allergy-warning',
    file: 'cart.html',
    state: 'allergy-warning',
    words: ['Your cart', 'Table 5', 'Crispy Calamari', '$8.00', 'Iced Coffee', 'Regular', '$4.50', "This order has something you're allergic to", 'Before we send it to the kitchen:', 'Iced Coffee contains milk', 'Contains milk', 'Go back', 'Order anyway'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page) => {
      await page.goto(`/table/${TABLE}`);
      await setAllergies(page, ['milk']);
      await seedCartV2(page, TABLE, [
        { itemId: 'crispy-calamari', quantity: 1 },
        { itemId: 'iced-coffee', quantity: 1, choiceIds: ['size:regular'] },
      ]);
      await page.goto(`/table/${TABLE}/cart`);
      await expect(page.getByTestId('place-order')).toBeEnabled();
      await page.getByTestId('place-order').click();
      await expect(page.getByTestId('cart-add-cancel')).toBeFocused();
    },
  },
  {
    name: 'cart-special-ended',
    file: 'cart.html',
    state: 'special-ended',
    words: ['Your cart', 'Table 5', 'Truffle Tagliatelle', 'Extra parmesan', '⊘', 'No longer available', 'Not in your total', 'Remove', 'Crispy Calamari', '$8.00 each', 'Truffle Tagliatelle (ended)', '−$17.50', 'Total', 'Total · 1 item', '$8.00', 'Place order', 'The ended special stays out of your order.', 'Menu', 'Cart', 'My orders'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page, request) => {
      await launchViaApi(request, TRUFFLE, 30, 10);
      await page.goto(`/table/${TABLE}`);
      await setAllergies(page, []);
      await expect(page.getByTestId('special-card')).toBeVisible();
      await seedCartV2(page, TABLE, [TRUFFLE_CART, { itemId: 'crispy-calamari', quantity: 1 }]);
      await page.goto(`/table/${TABLE}/cart`);
      await waitLive(page);
      await expect(page.getByTestId('cart-total')).toHaveText('$25.50');
      await endAnySpecial(request);
      await expect(page.locator(`li[data-item="${TRUFFLE}"]`)).toHaveAttribute('data-gone', 'true');
      await expect(page.getByTestId('cart-total')).toHaveText('$8.00');
    },
  },
  {
    name: 'cart-special-refused',
    file: 'cart.html',
    state: 'special-refused',
    words: ['Your cart', 'Table 5', '⚠️', 'Only 2 Truffle Tagliatelle are left', 'Nothing was placed. Lower the quantity to 2 or fewer and press Place order again.', 'Truffle Tagliatelle', '★', '2 left', '$16.00 each', '$48.00', 'Total · 3 items', 'Place order'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page, request) => {
      await launchViaApi(request, TRUFFLE, 30, 10);
      await orderSpecial(request, TRUFFLE, 8);
      await page.goto(`/table/${TABLE}`);
      await setAllergies(page, []);
      await seedCartV2(page, TABLE, [{ itemId: TRUFFLE, quantity: 3, choiceIds: ['spice:mild'] }]);
      await page.goto(`/table/${TABLE}/cart`);
      await expect(page.getByTestId('cart-total')).toHaveText('$48.00');
      await page.getByTestId('place-order').click();
      await expect(page.getByTestId('cart-notice')).toContainText('Only 2 Truffle Tagliatelle are left');
    },
  },
  // ---------- specials.html ----------
  {
    name: 'specials-choose',
    file: 'specials.html',
    state: 'choose',
    words: [
      ...SPECIALS_HEAD, "Launch a chef's special", 'It appears on every open Menu within 2 seconds, with a countdown and the portions left. One special runs at a time.',
      'Truffle Tagliatelle', 'Fresh egg pasta, black truffle and parmesan cream.', 'Mains', '$16.00', '15 min', 'Gluten', 'Eggs', 'Milk',
      'Spiced Lamb Flatbread', 'Charred flatbread, spiced lamb, yoghurt and pomegranate.', '$15.00', '14 min', 'Sesame',
      'Mango Passion Pavlova', 'Crisp meringue, cream, mango and passion fruit.', 'Desserts', '$8.50', '5 min',
      'How long it runs', '5 to 120 minutes', 'How many portions', '1 to 99', '★ Launch Truffle Tagliatelle',
    ],
    mockPart: '.s-app',
    appPart: 'staff-shell',
    size: DESK,
    arrange: async (page) => {
      await openSpecials(page);
      await waitLive(page, 'staff-shell');
      await page.getByTestId(`special-dish-${TRUFFLE}`).click();
      await expect(page.getByTestId('special-launch')).toHaveText('★ Launch Truffle Tagliatelle');
    },
  },
  {
    name: 'specials-range',
    file: 'specials.html',
    state: 'range',
    words: [...SPECIALS_HEAD, "Launch a chef's special", 'Truffle Tagliatelle', 'Mains', '$16.00', '15 min', 'How long it runs', 'The time must be 5 to 120 minutes.', 'How many portions', '1 to 99', '★ Launch Truffle Tagliatelle'],
    mockPart: '.s-app',
    appPart: 'staff-shell',
    size: DESK,
    arrange: async (page) => {
      await openSpecials(page);
      await waitLive(page, 'staff-shell');
      await page.getByTestId(`special-dish-${TRUFFLE}`).click();
      await page.getByTestId('special-minutes').fill('3');
      await page.getByTestId('special-launch').click();
      await expect(page.getByTestId('special-minutes-hint')).toHaveText('The time must be 5 to 120 minutes.');
    },
  },
  {
    name: 'specials-running',
    file: 'specials.html',
    state: 'running',
    words: [...SPECIALS_HEAD, '★ Running now · on every Menu', 'Truffle Tagliatelle', 'Time left', '7', 'Portions left of 10', '3', 'Ordered'],
    mockPart: '.s-app',
    appPart: 'staff-shell',
    size: DESK,
    arrange: async (page, request) => {
      await launchViaApi(request, TRUFFLE, 25, 10);
      await orderSpecial(request, TRUFFLE, 3);
      await openSpecials(page);
      await waitLive(page, 'staff-shell');
      await expect(page.getByTestId('special-portions-left')).toHaveText('7');
      await expect(page.getByTestId('special-ordered')).toHaveText('3');
    },
  },
  {
    name: 'specials-busy',
    file: 'specials.html',
    state: 'busy',
    words: [...SPECIALS_HEAD, '⚠️', 'Truffle Tagliatelle is already running', 'Only one special runs at a time. Mango Passion Pavlova was not launched.', '★ Running now · on every Menu', 'Truffle Tagliatelle', 'Time left', '5', 'Portions left of 10', 'Ordered'],
    mockPart: '.s-app',
    appPart: 'staff-shell',
    size: DESK,
    arrange: async (page, request) => {
      await openSpecials(page);
      await waitLive(page, 'staff-shell');
      // another screen launches meanwhile, while this one hears nothing
      const unblock = await blockStream(page);
      await dropStreams(request);
      await launchViaApi(request, TRUFFLE, 19, 10);
      await orderSpecial(request, TRUFFLE, 5);
      await page.getByTestId(`special-dish-${PAVLOVA}`).click();
      await page.getByTestId('special-launch').click();
      await expect(page.getByTestId('specials-busy')).toBeVisible();
      await unblock();
      await waitLive(page, 'staff-shell');
      await expect(page.getByTestId('special-portions-left')).toHaveText('5');
    },
  },
];

test.describe('U6 mockup match', () => {
  for (const c of cases) {
    test(`${c.name} matches ${c.file}?state=${c.state}`, async ({ page, request }) => {
      test.info().annotations.push({ type: 'left out', description: JSON.stringify(LEFT_OUT) });
      await page.setViewportSize(c.size);
      const mockState = await openMockup(page, c.file, c.state);
      const mockPart = mockState.locator(c.mockPart ?? '.phone').first();
      await expectWords(mockPart, c.words, `mockup ${c.file}?state=${c.state}`);
      const mockupPng = await mockPart.screenshot({ animations: 'disabled' });

      await c.arrange(page, request);
      await expectWords(page.getByTestId(c.appPart), c.words, `app for ${c.name}`);
      const appPng = await page.screenshot({ animations: 'disabled' });

      await saveSideBySide(page, c.name, mockupPng, appPng);
    });
  }
});
