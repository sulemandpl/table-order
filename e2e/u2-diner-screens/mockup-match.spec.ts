// Mockup match for the screens U2 owns: menu.html, cart.html and my-orders.html. For each state, the app is put
// in the mockup's state at Table 5, the mockup's headings, labels, buttons, messages and status words are checked
// on both, and the two screenshots are saved side by side in test-results/mockup-match/u2-diner-screens/.
// The shell parts (header, tab bar, "Table not found", "This table was closed") are U1's and already matched by
// U1; nothing on these screens belongs to a later Unit.
// The Cart tab badge once counted a sold-out line (5 where cart.html?state=soldout-line shows 4; R-04 of U2's
// review). U4 fixed it in the shell, so the badge now matches the mockup; e2e/u4-bill-and-close/cart-badge.spec.ts
// holds its regression test.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import {
  blockStream,
  cancelOrder,
  dropStreams,
  freeTable,
  mockupsDir,
  moveOrder,
  placeOrder,
  resetMenu,
  seedCart,
  setSoldOut,
  waitLive,
} from './helpers.ts';

const OUT_DIR = resolve('test-results', 'mockup-match', 'u2-diner-screens');
const PHONE = { width: 390, height: 800 };
const TABLE = 5;

/** The parts of these mockups U2 leaves out, and why. */
const LEFT_OUT = {
  'u1-walking-skeleton (already matched)': [
    'menu.html?state=not-found: "Table not found" (the shell)',
    'my-orders.html?state=closed: "This table was closed" (the shell)',
    'the header, table badge, live chip, reconnecting banner and bottom tab bar on every state (the shell)',
  ],
  'later Units': [],
  'not compared': ['exact order numbers and "N min ago": the app numbers orders on the server and they are placed seconds before'],
};

const CART_3_LINES: Array<[string, number]> = [
  ['tomato-bruschetta', 1],
  ['margherita-pizza', 1],
  ['fresh-lemonade', 2],
];

test.beforeAll(() => {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, 'left-out.json'), `${JSON.stringify(LEFT_OUT, null, 2)}\n`);
});

test.beforeEach(async ({ request }) => {
  await resetMenu(request);
  await freeTable(request, TABLE);
});

test.afterAll(async ({ request }) => {
  await resetMenu(request);
  await freeTable(request, TABLE);
});

async function openMockup(page: Page, file: string, state: string): Promise<Locator> {
  await page.goto(`${pathToFileURL(join(mockupsDir(), file)).href}?state=${state}`);
  const section = page.locator(`section.mock-state#${state}`);
  await expect(section).toBeVisible();
  return section;
}

async function expectWords(scope: Locator, words: string[], label: string): Promise<void> {
  // textContent: the words as written, before CSS casing
  const text = ((await scope.textContent()) ?? '').replace(/\s+/g, ' ');
  for (const word of words) expect(text, `${label} should show "${word}"`).toContain(word);
}

/** Saves the two screenshots, and one image with them side by side. */
async function saveSideBySide(page: Page, name: string, mockupPng: Buffer, appPng: Buffer): Promise<void> {
  writeFileSync(join(OUT_DIR, `${name}.mockup.png`), mockupPng);
  writeFileSync(join(OUT_DIR, `${name}.app.png`), appPng);
  const img = (png: Buffer, caption: string) =>
    `<figure><figcaption>${caption}</figcaption><img src="data:image/png;base64,${png.toString('base64')}"></figure>`;
  await page.setViewportSize({ width: 1700, height: 1000 });
  await page.setContent(
    `<html><body style="margin:0;display:flex;gap:24px;align-items:flex-start;padding:16px;background:#eee;font:14px system-ui">
      ${img(mockupPng, `Mockup: ${name}`)}${img(appPng, 'App (U2)')}</body></html>`,
  );
  await page.locator('body').screenshot({ path: join(OUT_DIR, `${name}.side-by-side.png`) });
}

/** Opens a page of Table 5 with this cart on the phone. */
async function withCart(page: Page, path: string, lines: Array<[string, number]>): Promise<void> {
  await page.goto(`/table/${TABLE}`);
  await seedCart(page, TABLE, lines);
  if (path !== `/table/${TABLE}`) await page.goto(path);
}

interface Case {
  name: string;
  file: string;
  state: string;
  words: string[];
  /** Puts the app in the same state. */
  arrange: (page: Page, request: APIRequestContext) => Promise<void>;
}

const cases: Case[] = [
  // ---------- menu.html ----------
  {
    name: 'menu',
    file: 'menu.html',
    state: 'menu',
    words: [
      'Menu', 'Table 5', 'Starters', 'Mains', 'Desserts', 'Drinks', 'Tomato Bruschetta', 'Grilled bread, ripe tomatoes, basil and olive oil.',
      '$6.50', '✓ 1 in cart', '+ Add', 'Crispy Calamari', '$8.00', 'Margherita Pizza', '$12.00', 'Mushroom Risotto', '⊘ Sold out',
      '✓ 2 in cart', 'View cart', '4 items · $26.50', 'Cart', 'My orders',
    ],
    arrange: async (page, request) => {
      await setSoldOut(request, 'mushroom-risotto', true);
      await withCart(page, `/table/${TABLE}`, CART_3_LINES);
      await expect(page.getByTestId('cart-summary-meta')).toHaveText('4 items · $26.50');
      await expect(page.getByTestId('menu-item-mushroom-risotto')).toHaveAttribute('data-sold-out', 'true');
    },
  },
  {
    name: 'menu-loading',
    file: 'menu.html',
    state: 'loading',
    words: ['Menu', 'Table 5', 'Loading the menu…'],
    arrange: async (page) => {
      await page.route('**/api/menu', async (route) => {
        await new Promise((r) => setTimeout(r, 4000));
        await route.continue().catch(() => undefined); // the page may be gone by then
      });
      await page.goto(`/table/${TABLE}`);
      await expect(page.getByTestId('menu-loading')).toBeVisible();
      await expect(page.getByTestId('category-pills-loading')).toBeVisible();
    },
  },
  {
    name: 'menu-reconnecting',
    file: 'menu.html',
    state: 'reconnecting',
    words: ['Reconnecting… live updates will catch up.', 'Starters', 'Tomato Bruschetta', '✓ 1 in cart', 'Crispy Calamari', 'View cart', '4 items · $26.50'],
    arrange: async (page, request) => {
      await withCart(page, `/table/${TABLE}`, CART_3_LINES);
      await waitLive(page);
      await blockStream(page);
      await dropStreams(request);
      await expect(page.getByTestId('reconnecting-banner')).toBeVisible();
    },
  },
  {
    name: 'menu-at-limit',
    file: 'menu.html',
    state: 'at-limit',
    // v2 (U5, BR3.4, BR3.5): Fresh Lemonade now has options, so its "+ Add" stays on at 20 (it opens the options sheet
    // for a new line) and its card says "✓ 20 in cart" instead of v1's "20 in cart, the most per item", which is
    // therefore no longer compared; v2's own cart limits are checked in e2e/u5-foundation.
    words: ['Drinks', 'Fresh Lemonade', '$4.00', 'Iced Coffee', 'Sparkling Water', 'View cart', '22 items · $98.50'],
    arrange: async (page) => {
      await withCart(page, `/table/${TABLE}`, [['tomato-bruschetta', 1], ['margherita-pizza', 1], ['fresh-lemonade', 20]]);
      await page.getByTestId('pill-drinks').click();
      await expect(page.getByTestId('pill-drinks')).toHaveAttribute('aria-current', 'true');
      await expect(page.getByTestId('add-fresh-lemonade')).toBeEnabled();
      // the smooth scroll has finished. v2 (U5): the cards are taller (the options line), so the Drinks section no longer
      // reaches the end of the page; wait until the page stops moving instead of for the page end.
      await expect
        .poll(() => page.evaluate(() => new Promise<boolean>((done) => { const y = window.scrollY; setTimeout(() => done(window.scrollY === y), 200); })))
        .toBe(true);
      await page.waitForTimeout(300); // the pill's colour transition (.2s) has settled
    },
  },
  // ---------- cart.html ----------
  {
    name: 'cart',
    file: 'cart.html',
    state: 'cart',
    words: [
      'Your cart', 'Table 5', 'Tomato Bruschetta', '$6.50 each', 'Margherita Pizza', '$12.00 each', 'Fresh Lemonade', '$4.00 each', '$8.00',
      '+ Add more from the menu', 'Total · 4 items', '$26.50', 'Place order',
    ],
    arrange: async (page) => {
      await withCart(page, `/table/${TABLE}/cart`, CART_3_LINES);
      await expect(page.getByTestId('cart-total')).toHaveText('$26.50');
    },
  },
  {
    name: 'cart-empty',
    file: 'cart.html',
    state: 'empty',
    words: ['Your cart', 'Your cart is empty', 'Add something from the menu to get started.', 'Browse the menu', 'Total', '$0.00', 'Place order', 'Add an item to place an order.'],
    arrange: async (page) => {
      await page.goto(`/table/${TABLE}/cart`);
      await expect(page.getByTestId('cart-empty')).toBeVisible();
    },
  },
  {
    name: 'cart-limit',
    file: 'cart.html',
    state: 'limit',
    words: ['Fresh Lemonade', '20 is the most per item', '$80.00', 'Total · 22 items', '$98.50', 'Place order'],
    arrange: async (page) => {
      await withCart(page, `/table/${TABLE}/cart`, [['tomato-bruschetta', 1], ['margherita-pizza', 1], ['fresh-lemonade', 20]]);
      await expect(page.getByTestId('plus-fresh-lemonade')).toBeDisabled();
    },
  },
  {
    name: 'cart-soldout-line',
    file: 'cart.html',
    state: 'soldout-line',
    words: ['Mushroom Risotto', 'Sold out', 'Not in your total', 'Remove', 'was $14.00', 'Total · 4 items', '$26.50', 'Place order'],
    arrange: async (page, request) => {
      await setSoldOut(request, 'mushroom-risotto', true);
      await withCart(page, `/table/${TABLE}/cart`, [...CART_3_LINES, ['mushroom-risotto', 1]]);
      await expect(page.getByTestId('line-mushroom-risotto')).toHaveAttribute('data-sold-out', 'true');
    },
  },
  {
    name: 'cart-soldout-on-place',
    file: 'cart.html',
    state: 'soldout-on-place',
    words: [
      'Mushroom Risotto just sold out', 'We took it out of your cart. Nothing was placed yet: check your cart and press Place order again.',
      'Tomato Bruschetta', 'Total · 4 items', '$26.50', 'Place order',
    ],
    arrange: async (page, request) => {
      // the item sells out while the order is on its way: the phone has not heard of it yet
      await withCart(page, `/table/${TABLE}/cart`, [...CART_3_LINES, ['mushroom-risotto', 1]]);
      await expect(page.getByTestId('cart-total')).toHaveText('$40.50');
      await page.route(`**/api/tables/${TABLE}/orders`, async (route) => {
        if (route.request().method() === 'POST') await setSoldOut(request, 'mushroom-risotto', true);
        await route.continue();
      });
      await page.getByTestId('place-order').click();
      await expect(page.getByTestId('cart-notice')).toBeVisible();
      await expect(page.getByTestId('line-mushroom-risotto')).toHaveCount(0);
    },
  },
  {
    name: 'cart-failed',
    file: 'cart.html',
    state: 'failed',
    words: ["Your order wasn't placed", "We couldn't reach the kitchen. Your cart is kept: check your connection and try again.", 'Total · 4 items', '$26.50', 'Try again'],
    arrange: async (page) => {
      await withCart(page, `/table/${TABLE}/cart`, CART_3_LINES);
      await page.route(`**/api/tables/${TABLE}/orders`, (route) =>
        route.request().method() === 'POST' ? route.abort('connectionrefused') : route.continue(),
      );
      await page.getByTestId('place-order').click();
      await expect(page.getByTestId('place-order')).toHaveText('Try again');
    },
  },
  {
    name: 'cart-placing',
    file: 'cart.html',
    state: 'placing',
    words: ['Tomato Bruschetta', 'Total · 4 items', '$26.50', 'Placing…'],
    arrange: async (page) => {
      await withCart(page, `/table/${TABLE}/cart`, CART_3_LINES);
      await page.route(`**/api/tables/${TABLE}/orders`, async (route) => {
        if (route.request().method() === 'POST') await new Promise((r) => setTimeout(r, 4000));
        await route.continue().catch(() => undefined);
      });
      await page.getByTestId('place-order').click();
      await expect(page.getByTestId('place-order')).toHaveText(/Placing…/);
    },
  },
  {
    name: 'cart-placed',
    file: 'cart.html',
    state: 'placed',
    words: ['Your cart', 'Order placed', 'Order #', 'The kitchen has your order. Follow its status under My orders.', 'See My orders', 'Back to the menu'],
    arrange: async (page) => {
      await withCart(page, `/table/${TABLE}/cart`, CART_3_LINES);
      await page.getByTestId('place-order').click();
      await expect(page.getByTestId('order-placed')).toBeVisible();
    },
  },
  // ---------- my-orders.html ----------
  {
    name: 'my-orders',
    file: 'my-orders.html',
    state: 'orders',
    words: [
      'My orders', 'Live', 'Everything ordered at Table 5 this visit, newest first.', 'Order #', 'Placed ', '⏳Pending', '2 ×Iced Coffee', '$9.00',
      'Cancel order', '🍳Preparing', '1 ×Tomato Bruschetta', '2 ×Fresh Lemonade', '$26.50', 'The kitchen has started it', '✕Cancelled',
      '1 ×Garden Soup', '$5.50', '✓Completed', '1 ×Crispy Calamari', '2 ×Sparkling Water', '$14.00', 'Served',
    ],
    arrange: async (page, request) => {
      const done = await placeOrder(request, TABLE, [['crispy-calamari', 1], ['sparkling-water', 2]]);
      const visit = done.visitId;
      await moveOrder(request, done.number, 'PENDING', 'PREPARING');
      await moveOrder(request, done.number, 'PREPARING', 'COMPLETED');
      const cancelled = await placeOrder(request, TABLE, [['garden-soup', 1]], visit);
      await cancelOrder(request, TABLE, cancelled.number);
      const preparing = await placeOrder(request, TABLE, CART_3_LINES, visit);
      await moveOrder(request, preparing.number, 'PENDING', 'PREPARING');
      await placeOrder(request, TABLE, [['iced-coffee', 2]], visit);
      await page.goto(`/table/${TABLE}/orders`);
      await waitLive(page);
      await expect(page.getByTestId('order-list').locator('article')).toHaveCount(4);
    },
  },
  {
    name: 'my-orders-empty',
    file: 'my-orders.html',
    state: 'empty',
    words: ['My orders', 'Live', 'No orders yet', 'Orders placed at Table 5 show up here, with their status.', 'Browse the menu'],
    arrange: async (page) => {
      await page.goto(`/table/${TABLE}/orders`);
      await waitLive(page);
      await expect(page.getByTestId('orders-empty')).toBeVisible();
    },
  },
  {
    name: 'my-orders-late-cancel',
    file: 'my-orders.html',
    state: 'late-cancel',
    words: ['My orders', 'Live', "can't be cancelled", 'The kitchen has already started preparing it.', '🍳Preparing', '2 ×Iced Coffee', '$9.00', 'The kitchen has started it', '$26.50'],
    arrange: async (page, request) => {
      const older = await placeOrder(request, TABLE, CART_3_LINES);
      await moveOrder(request, older.number, 'PENDING', 'PREPARING');
      const newer = await placeOrder(request, TABLE, [['iced-coffee', 2]], older.visitId);
      await page.goto(`/table/${TABLE}/orders`);
      await waitLive(page);
      const unblock = await blockStream(page);
      await dropStreams(request);
      await moveOrder(request, newer.number, 'PENDING', 'PREPARING');
      await page.getByTestId(`cancel-${newer.number}`).click();
      await expect(page.getByTestId('orders-notice')).toContainText(`Order #${newer.number} can't be cancelled`);
      await unblock();
      await waitLive(page);
    },
  },
  {
    name: 'my-orders-reconnecting',
    file: 'my-orders.html',
    state: 'reconnecting',
    words: [
      'Reconnecting… live updates will catch up.', 'Reconnecting', "Showing the last status we received. It updates as soon as you're back online.",
      '⏳Pending', 'Cancel order', '🍳Preparing', 'The kitchen has started it', '$9.00', '$26.50',
    ],
    arrange: async (page, request) => {
      const older = await placeOrder(request, TABLE, CART_3_LINES);
      await moveOrder(request, older.number, 'PENDING', 'PREPARING');
      await placeOrder(request, TABLE, [['iced-coffee', 2]], older.visitId);
      await page.goto(`/table/${TABLE}/orders`);
      await waitLive(page);
      await expect(page.getByTestId('order-list').locator('article')).toHaveCount(2);
      await blockStream(page);
      await dropStreams(request);
      await expect(page.getByTestId('orders-intro')).toHaveText("Showing the last status we received. It updates as soon as you're back online.");
    },
  },
];

test.describe('U2 mockup match', () => {
  for (const c of cases) {
    test(`${c.name} matches ${c.file}?state=${c.state}`, async ({ page, request }) => {
      test.info().annotations.push({ type: 'left out', description: JSON.stringify(LEFT_OUT) });

      await page.setViewportSize(PHONE);
      const mockState = await openMockup(page, c.file, c.state);
      const mockPart = mockState.locator('.phone').first();
      await expectWords(mockPart, c.words, `mockup ${c.file}?state=${c.state}`);
      // animations: 'disabled' settles transitions and fades, so a screenshot never catches one half-way
      const mockupPng = await mockPart.screenshot({ animations: 'disabled' });

      await page.setViewportSize(PHONE);
      await c.arrange(page, request);
      const appPart = page.getByTestId('diner-shell');
      await expectWords(appPart, c.words, `app for ${c.name}`);
      const appPng = await page.screenshot({ animations: 'disabled' });

      await saveSideBySide(page, c.name, mockupPng, appPng);
    });
  }
});
