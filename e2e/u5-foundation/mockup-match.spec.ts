// Mockup match for the screens and states U5 owns (v2 refined mockups): menu.html (options, service, called,
// allergies, loading, reconnecting, and the Menu with no allergies set), cart.html (cart, line-limit, empty,
// placed), my-orders.html (orders with U5's option lines, empty, reconnecting), staff-pin.html (pin, typing, wrong,
// locked, expired), and the kitchen board and table bill for option lines. For each state the app is put in the
// mockup's state, the mockup's headings, labels, buttons, messages and status words are checked on both, and the
// two screenshots are saved side by side in test-results/mockup-match/u5-foundation/.
// The staff PIN comes from STAFF_PIN (test config); wrong-PIN counts and the staff clock are reset after.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type APIRequestContext, type Browser, type Locator, type Page } from '@playwright/test';
import { SIGNED_OUT } from '../staff-state.ts';
import { resetSignInAttempts, setStaffClock, signIn } from '../../test/helpers/staff.ts';
import {
  blockStream,
  dropStreams,
  endCalls,
  freeTable,
  mockupsDir,
  placeOrderV2,
  resetMenu,
  seedCartV2,
  setAllergies,
  setSoldOut,
  waitLive,
  type V2Line,
} from './helpers.ts';

const OUT_DIR = resolve('test-results', 'mockup-match', 'u5-foundation');
const PHONE = { width: 390, height: 800 };
const DESK = { width: 1280, height: 800 };
const TABLE = 5;

/** The parts of these mockups U5 leaves out, and why. */
const LEFT_OUT = {
  'later Units': [
    'menu.html: the allergy marks ("Contains milk") and unsafe card edge, the two-allergens state (U6)',
    'menu.html: the special card, the special pill and its countdown and portions (U6)',
    'menu.html: the order-ready banner (U7) and the recovery states (U8)',
    'cart.html: the allergy warning, special-ended and special-refused states (U6)',
    'my-orders.html: "⇄ Changed", "Removed: unavailable" and the offer states (U8); the rating states (U9)',
    'kitchen-board.html and table-bill.html: the ★ Specials, Sales and Ratings tabs (U6, U9); ticket timers, the chime toggle and the call chips and Done (U7); Unavailable and Delayed marks and "⇄ Changed" (U8)',
  ],
  'not compared': [
    'exact order numbers and "N min ago": the app numbers orders on the server and they are placed seconds before',
    'the mockup illustrations (art/*.svg): the app shows each dish emoji on the same tinted tile',
    'a line removed from an order (struck through at $0.00): no U5 route removes a line (U8 calls removeLine); the lines-view unit test covers it',
  ],
};

test.beforeAll(() => {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, 'left-out.json'), `${JSON.stringify(LEFT_OUT, null, 2)}\n`);
});

test.beforeEach(async ({ request }) => {
  await resetMenu(request);
  await endCalls(request);
  await freeTable(request, TABLE);
});

test.afterAll(async ({ request }) => {
  await resetSignInAttempts(request);
  await setStaffClock(request, 0);
  await resetMenu(request);
  await endCalls(request);
  await freeTable(request, TABLE);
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
    `<html><body style="margin:0;display:flex;gap:24px;align-items:flex-start;padding:16px;background:#eee;font:14px system-ui">${img(mockupPng, `Mockup: ${name}`)}${img(appPng, 'App (U5)')}</body></html>`,
  );
  await page.locator('body').screenshot({ path: join(OUT_DIR, `${name}.side-by-side.png`) });
}

const ORDER_18: V2Line[] = [
  { itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:mild'] },
  { itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:hot', 'extras:no-onions'] },
  { itemId: 'crispy-calamari', quantity: 1 },
];

async function withCart(page: Page, path: string, lines: V2Line[]): Promise<void> {
  await page.goto(`/table/${TABLE}`);
  await seedCartV2(page, TABLE, lines);
  if (path !== `/table/${TABLE}`) await page.goto(path);
}

const pin = () => process.env.STAFF_PIN ?? '';
const wrongPin = () => pin().replace(/\d$/, (d) => String((Number(d) + 1) % 10));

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
  /** Staff states that start signed out. */
  signedOut?: boolean;
  arrange: (page: Page, request: APIRequestContext, browser: Browser) => Promise<void>;
}

const MENU_WORDS = ['Menu', 'Table 5', 'Starters', 'Mains', 'Desserts', 'Drinks', '📖', 'Cart', 'My orders'];

const cases: Case[] = [
  // ---------- menu.html ----------
  {
    name: 'menu-no-allergies',
    file: 'menu.html',
    state: 'no-allergies',
    words: [...MENU_WORDS, 'Margherita Pizza', 'Tomato, mozzarella and fresh basil on a thin crust.', 'Choose spice · options available', '$12.00', '+ Add', 'Chicken Burger', '$13.50', 'Mushroom Risotto', '$14.00', '⊘ Sold out', 'Chocolate Lava Cake', '$7.00', '🛎'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page, request) => {
      await setSoldOut(request, 'mushroom-risotto', true);
      await page.goto(`/table/${TABLE}`);
      await setAllergies(page, []);
      await expect(page.getByTestId('menu-item-mushroom-risotto')).toHaveAttribute('data-sold-out', 'true');
      await page.getByTestId('pill-mains').click();
      await expect(page.getByTestId('pill-mains')).toHaveAttribute('aria-current', 'true');
      await page.waitForTimeout(600); // the smooth scroll has settled
    },
  },
  {
    name: 'menu-options',
    file: 'menu.html',
    state: 'options',
    words: ['Margherita Pizza', 'Tomato, mozzarella and fresh basil on a thin crust.', '$12.00', 'Spice level', 'Choose 1', 'Mild', '+$0.00', 'Medium', 'Hot', 'Extras', 'Choose any', 'Extra cheese', '+$1.50', 'No basil', 'Quantity', 'Add 2 to cart', '$27.00'],
    mockPart: '.sheet',
    appPart: 'options-sheet',
    size: PHONE,
    arrange: async (page) => {
      await page.goto(`/table/${TABLE}`);
      await page.getByTestId('add-margherita-pizza').click();
      const sheet = page.getByTestId('options-sheet');
      await sheet.getByTestId('choice-spice:medium').check();
      await sheet.getByTestId('choice-extras:extra-cheese').check();
      await sheet.getByTestId('options-plus').click();
      await expect(sheet.getByTestId('options-price')).toHaveText('$27.00');
    },
  },
  {
    name: 'menu-service',
    file: 'menu.html',
    state: 'service',
    words: ['How can we help?', 'Table 5', 'Call the waiter', 'Someone comes to your table', 'Ask for the bill', "Staff bring your table's bill", 'My allergies', 'Milk, Peanuts'],
    mockPart: '.sheet',
    appPart: 'service-sheet',
    size: PHONE,
    arrange: async (page) => {
      await page.goto(`/table/${TABLE}`);
      await setAllergies(page, ['milk', 'peanuts']);
      await page.getByTestId('service-button').click();
    },
  },
  {
    name: 'menu-called',
    file: 'menu.html',
    state: 'called',
    words: ['How can we help?', 'Staff are on the way', "We've let the team know you called the waiter.", 'Call the waiter', 'Called just now', '✓ Waiting', 'Ask for the bill', 'My allergies', 'Milk, Peanuts'],
    mockPart: '.sheet',
    appPart: 'service-sheet',
    size: PHONE,
    arrange: async (page, request) => {
      await placeOrderV2(request, TABLE, [{ itemId: 'crispy-calamari', quantity: 1 }]);
      await page.goto(`/table/${TABLE}`);
      await setAllergies(page, ['milk', 'peanuts']);
      await page.getByTestId('service-button').click();
      await page.getByTestId('call-waiter').click();
      await expect(page.getByTestId('call-waiter-waiting')).toBeVisible();
    },
  },
  {
    name: 'menu-allergies',
    file: 'menu.html',
    state: 'allergies',
    words: [
      'My allergies', 'Kept on this phone for your next visits. We mark dishes that contain them and warn you before you order one.', 'Choose any', '2 chosen',
      'Celery', 'Gluten', 'Crustaceans', 'Eggs', 'Fish', 'Lupin', 'Milk', 'Molluscs', 'Mustard', 'Tree nuts', 'Peanuts', 'Sesame', 'Soya', 'Sulphites', 'Clear all', 'Save',
    ],
    mockPart: '.sheet',
    appPart: 'allergy-sheet',
    size: PHONE,
    arrange: async (page) => {
      await page.goto(`/table/${TABLE}`);
      await setAllergies(page, ['milk', 'peanuts']);
      await page.getByTestId('service-button').click();
      await page.getByTestId('open-allergies').click();
      await expect(page.getByTestId('allergies-count')).toHaveText('2 chosen');
    },
  },
  {
    name: 'menu-loading',
    file: 'menu.html',
    state: 'loading',
    words: ['Menu', 'Table 5', 'Loading the menu…', '📖', 'Cart', 'My orders'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page) => {
      await page.route('**/api/menu', async (route) => {
        await new Promise((r) => setTimeout(r, 4000));
        await route.continue().catch(() => undefined);
      });
      await page.goto(`/table/${TABLE}`);
      await expect(page.getByTestId('menu-loading')).toBeVisible();
    },
  },
  {
    name: 'menu-reconnecting',
    file: 'menu.html',
    state: 'reconnecting',
    words: ['Reconnecting… live updates will catch up.', 'Starters', 'Tomato Bruschetta', 'Grilled bread, ripe tomatoes, basil and olive oil.', '$6.50', '+ Add', '🛎'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page, request) => {
      await page.goto(`/table/${TABLE}`);
      await waitLive(page);
      await blockStream(page);
      await dropStreams(request);
      await expect(page.getByTestId('reconnecting-banner')).toBeVisible();
    },
  },
  // ---------- cart.html ----------
  {
    name: 'cart',
    file: 'cart.html',
    state: 'cart',
    words: ['Your cart', 'Table 5', 'Crispy Calamari', '$8.00 each', 'Chicken Burger', 'Mild', '$13.50 each', 'Hot · No onions', 'Total · 3 items', '$35.00', 'Place order', '🛎'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page) => {
      await withCart(page, `/table/${TABLE}/cart`, [ORDER_18[2], ORDER_18[0], ORDER_18[1]]);
      await expect(page.getByTestId('cart-total')).toHaveText('$35.00');
    },
  },
  {
    name: 'cart-line-limit',
    file: 'cart.html',
    state: 'line-limit',
    words: ['An order holds at most 12 lines', 'Place this order first, then start another one for the rest.', 'Chicken Burger', 'Medium · Add bacon', '$15.50 each', 'Place order'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page) => {
      const twelve = Array.from({ length: 12 }, () => ({ itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:medium', 'extras:add-bacon'] }));
      await withCart(page, `/table/${TABLE}/cart`, twelve);
      await expect(page.getByTestId('line-limit-notice')).toBeVisible();
    },
  },
  {
    name: 'cart-empty',
    file: 'cart.html',
    state: 'empty',
    words: ['Your cart', 'Your cart is empty', 'Add something from the menu to get started.', 'Browse the menu', 'Total', '$0.00', 'Place order', 'Add an item to place an order.', '🛎'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page) => {
      await page.goto(`/table/${TABLE}`);
      await seedCartV2(page, TABLE, []);
      await page.goto(`/table/${TABLE}/cart`);
      await expect(page.getByTestId('cart-empty')).toBeVisible();
    },
  },
  {
    name: 'cart-placed',
    file: 'cart.html',
    state: 'placed',
    words: ['Order placed', 'The kitchen has your order. Follow its status under My orders.', 'See My orders', 'Back to the menu', '🛎'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page) => {
      await withCart(page, `/table/${TABLE}/cart`, ORDER_18);
      await page.getByTestId('place-order').click();
      await expect(page.getByTestId('order-placed')).toBeVisible();
    },
  },
  // ---------- my-orders.html ----------
  {
    name: 'my-orders',
    file: 'my-orders.html',
    state: 'orders',
    words: ['My orders', 'Live', 'Pending', 'Chicken Burger', '$13.50', 'Mild', 'Hot · No onions', 'Crispy Calamari', '$8.00', 'Cancel order', '$35.00', '🛎'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page, request) => {
      await placeOrderV2(request, TABLE, ORDER_18);
      await page.goto(`/table/${TABLE}/orders`);
      await waitLive(page);
      await expect(page.locator('article.order')).toHaveCount(1);
    },
  },
  {
    name: 'my-orders-empty',
    file: 'my-orders.html',
    state: 'empty',
    words: ['My orders', 'No orders yet', 'Orders placed at Table 5 show up here, with their status.', 'Browse the menu', '🛎'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page) => {
      await page.goto(`/table/${TABLE}/orders`);
      await expect(page.getByText('No orders yet')).toBeVisible();
    },
  },
  {
    name: 'my-orders-reconnecting',
    file: 'my-orders.html',
    state: 'reconnecting',
    words: ['My orders', 'Reconnecting', 'Reconnecting… live updates will catch up.', 'Pending', 'Crispy Calamari', '$8.00', '🛎'],
    appPart: 'diner-shell',
    size: PHONE,
    arrange: async (page, request) => {
      await placeOrderV2(request, TABLE, [{ itemId: 'crispy-calamari', quantity: 1 }]);
      await page.goto(`/table/${TABLE}/orders`);
      await waitLive(page);
      await blockStream(page);
      await dropStreams(request);
      await expect(page.getByTestId('reconnecting-banner')).toBeVisible();
    },
  },
  // ---------- staff-pin.html ----------
  {
    name: 'staff-pin',
    file: 'staff-pin.html',
    state: 'pin',
    words: ['Staff sign-in', 'Enter the staff PIN to open the kitchen board.', 'Staff PIN', '1', '9', 'Clear', '0', '⌫', 'Sign in'],
    mockPart: 'main.pin-page',
    appPart: 'pin-screen',
    size: DESK,
    signedOut: true,
    arrange: async (page) => {
      await page.goto('/staff');
      await expect(page.getByTestId('pin-screen')).toBeVisible();
    },
  },
  {
    name: 'staff-pin-typing',
    file: 'staff-pin.html',
    state: 'typing',
    words: ['Staff sign-in', '3 digits entered', 'Clear', 'Sign in'],
    mockPart: 'main.pin-page',
    appPart: 'pin-screen',
    size: DESK,
    signedOut: true,
    arrange: async (page) => {
      await page.goto('/staff');
      for (const digit of pin().slice(0, 3)) await page.getByTestId(`pin-key-${digit}`).click();
      await expect(page.getByTestId('pin-dots').locator('span.on')).toHaveCount(3);
    },
  },
  {
    name: 'staff-pin-wrong',
    file: 'staff-pin.html',
    state: 'wrong',
    words: ['Staff sign-in', 'Enter the staff PIN to open the kitchen board.', "That PIN isn't right.", 'left before a short wait.', 'Sign in'],
    mockPart: 'main.pin-page',
    appPart: 'pin-screen',
    size: DESK,
    signedOut: true,
    arrange: async (page) => {
      await resetSignInAttempts(page.request);
      await page.goto('/staff');
      await page.getByTestId('pin-input').fill(wrongPin());
      await page.getByTestId('pin-submit').click();
      await expect(page.getByTestId('pin-message')).toContainText("That PIN isn't right. 4 tries left before a short wait.");
      await page.waitForTimeout(400); // the shake has finished
      await resetSignInAttempts(page.request);
    },
  },
  {
    name: 'staff-pin-locked',
    file: 'staff-pin.html',
    state: 'locked',
    words: ['Staff sign-in', 'Too many wrong PINs. Try again in', 'seconds.', 'Sign in'],
    mockPart: 'main.pin-page',
    appPart: 'pin-screen',
    size: DESK,
    signedOut: true,
    arrange: async (page) => {
      await resetSignInAttempts(page.request);
      await page.goto('/staff');
      for (let i = 0; i < 5; i += 1) {
        await page.getByTestId('pin-input').fill(wrongPin());
        await page.getByTestId('pin-submit').click();
        await expect(page.getByTestId('pin-message')).not.toHaveText('');
      }
      await expect(page.getByTestId('pin-message')).toContainText('Too many wrong PINs.');
      await expect(page.getByTestId('pin-key-1')).toBeDisabled();
      await resetSignInAttempts(page.request);
    },
  },
  {
    name: 'staff-pin-expired',
    file: 'staff-pin.html',
    state: 'expired',
    words: ['Please sign in again', 'Your sign-in on this device has ended. Enter the staff PIN to carry on.', 'Clear', 'Sign in'],
    mockPart: 'main.pin-page',
    appPart: 'pin-screen',
    size: DESK,
    signedOut: true,
    arrange: async (page) => {
      await signIn(page);
      await page.goto('/staff');
      await waitLive(page, 'staff-shell');
      await setStaffClock(page.request, 12 * 60 * 60 * 1000 + 60_000);
      await dropStreams(page.request);
      await expect(page.getByTestId('pin-title')).toHaveText('Please sign in again', { timeout: 10_000 });
      await setStaffClock(page.request, 0);
    },
  },
  // ---------- kitchen-board.html and table-bill.html: option lines ----------
  {
    name: 'kitchen-board-options',
    file: 'kitchen-board.html',
    state: 'board',
    words: ['Table Order · Staff', 'Kitchen board', 'Live', 'Menu availability', 'Sign out', 'Table 1', 'Free', 'No orders this visit.', 'Table 5', 'Chicken Burger', 'Mild', 'Hot · No onions', 'Crispy Calamari', 'New', 'Pending', 'Start preparing →', 'Open bill'],
    mockPart: '.s-app',
    appPart: 'staff-shell',
    size: DESK,
    arrange: async (page, request) => {
      await placeOrderV2(request, TABLE, ORDER_18);
      await page.goto('/staff');
      await waitLive(page, 'staff-shell');
      await expect(page.getByTestId(`table-card-${TABLE}`).locator('li.l2 .opts')).toHaveText(['Mild', 'Hot · No onions']);
    },
  },
  {
    name: 'table-bill-options',
    file: 'table-bill.html',
    state: 'open',
    words: ['Kitchen board', 'Table Order · Staff', 'Table 5 bill', 'Live', 'Sign out', 'Pending · still open', 'Item', 'Qty', 'Price', 'Amount', 'Chicken Burger', 'Mild', 'Hot · No onions', '$13.50', 'Crispy Calamari', '$8.00', 'Subtotal', '$35.00', 'Table total', 'Close table'],
    mockPart: '.s-app',
    appPart: 'staff-shell',
    size: DESK,
    arrange: async (page, request) => {
      await placeOrderV2(request, TABLE, ORDER_18);
      await page.goto(`/staff/tables/${TABLE}`);
      await waitLive(page, 'staff-shell');
      await expect(page.getByText('Hot · No onions')).toBeVisible();
    },
  },
];

test.describe('U5 mockup match', () => {
  for (const c of cases) {
    test(`${c.name} matches ${c.file}?state=${c.state}`, async ({ page, request, browser }) => {
      test.info().annotations.push({ type: 'left out', description: JSON.stringify(LEFT_OUT) });
      await page.setViewportSize(c.size);
      const mockState = await openMockup(page, c.file, c.state);
      const mockPart = mockState.locator(c.mockPart ?? '.phone').first();
      await expectWords(mockPart, c.words, `mockup ${c.file}?state=${c.state}`);
      const mockupPng = await (c.mockPart && c.mockPart !== '.sheet' ? mockPart : mockState.locator('.phone').first()).screenshot({ animations: 'disabled' });

      let appPage = page;
      let context = null;
      if (c.signedOut) {
        context = await browser.newContext({ storageState: SIGNED_OUT, baseURL: test.info().project.use.baseURL, viewport: c.size });
        appPage = await context.newPage();
      }
      await appPage.setViewportSize(c.size);
      await c.arrange(appPage, request, browser);
      await expectWords(appPage.getByTestId(c.appPart), c.words, `app for ${c.name}`);
      const appPng = await appPage.screenshot({ animations: 'disabled' });
      await context?.close();

      await saveSideBySide(page, c.name, mockupPng, appPng);
    });
  }
});
