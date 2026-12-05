// Mockup match for the parts U1 owns: the bottom tab bar, the diner and staff headers, "Table not found",
// "This table was closed" and the reconnecting banner. For each, the app is put in the mockup's state, the
// mockup's words are checked on both, and the two screenshots are saved side by side in
// test-results/mockup-match/u1-walking-skeleton/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { blockStream, closeTable, dropStreams, mockupsDir, placeOrder, seedCart, waitLive } from './helpers.ts';

const OUT_DIR = resolve('test-results', 'mockup-match', 'u1-walking-skeleton');
const PHONE = { width: 390, height: 800 };
const DESK = { width: 1280, height: 800 };

/** The screen bodies later Units own: left out of U1's comparison. */
const LEFT_OUT = {
  'u2-diner-screens': [
    'menu.html: category pills, item cards, "+ Add", sold-out marks, the "View cart" summary',
    'cart.html: cart lines, stepper, Remove, totals, Place order and its messages',
    'my-orders.html: order cards, statuses, Cancel order, "No orders yet"',
  ],
  'u3-kitchen-board': ['kitchen-board.html: order counts, table cards, move buttons, "Menu availability" button and panel'],
  'u4-bill-and-close': ['table-bill.html: bill orders, summary card, Close table and its dialog and messages'],
};

test.beforeAll(() => {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, 'left-out.json'), `${JSON.stringify(LEFT_OUT, null, 2)}\n`);
});

async function openMockup(page: Page, file: string, state: string): Promise<Locator> {
  await page.goto(`${pathToFileURL(join(mockupsDir(), file)).href}?state=${state}`);
  const section = page.locator(`section.mock-state#${state}`);
  await expect(section).toBeVisible();
  return section;
}

async function expectWords(scope: Locator, words: string[], label: string): Promise<void> {
  // textContent: the words as written, before CSS casing (the brand line is shown in capitals)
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
      ${img(mockupPng, `Mockup: ${name}`)}${img(appPng, 'App (U1)')}</body></html>`,
  );
  await page.locator('body').screenshot({ path: join(OUT_DIR, `${name}.side-by-side.png`) });
}

interface Case {
  name: string;
  file: string;
  state: string;
  /** Inside the mockup state section: the part U1 owns. */
  mockupPart: string;
  viewport: { width: number; height: number };
  words: string[];
  /** Puts the app in the same state and answers the part to compare. */
  arrange: (page: Page, request: import('@playwright/test').APIRequestContext) => Promise<Locator>;
}

const cases: Case[] = [
  {
    name: 'menu-header-and-tab-bar',
    file: 'menu.html',
    state: 'menu',
    mockupPart: '.phone',
    viewport: PHONE,
    words: ['Table Order', 'Menu', 'Table 5', 'Cart', '4', 'My orders'],
    arrange: async (page) => {
      await page.goto('/table/5');
      await seedCart(page, 5, [['tomato-bruschetta', 1], ['margherita-pizza', 1], ['fresh-lemonade', 2]]);
      await expect(page.getByTestId('cart-count')).toContainText('4');
      await expect(page.getByTestId('tab-menu')).toHaveAttribute('aria-current', 'page');
      return page.getByTestId('diner-shell');
    },
  },
  {
    name: 'cart-header',
    file: 'cart.html',
    state: 'cart',
    mockupPart: '.phone',
    viewport: PHONE,
    words: ['Table Order', 'Your cart', 'Table 5', 'Menu', 'Cart', 'My orders'],
    arrange: async (page) => {
      await page.goto('/table/5/cart');
      await expect(page.getByTestId('tab-cart')).toHaveAttribute('aria-current', 'page');
      return page.getByTestId('diner-shell');
    },
  },
  {
    name: 'my-orders-header',
    file: 'my-orders.html',
    state: 'orders',
    mockupPart: '.phone',
    viewport: PHONE,
    words: ['Table Order', 'My orders', 'Live', 'Menu', 'Cart'],
    arrange: async (page) => {
      await page.goto('/table/5/orders');
      await waitLive(page);
      await expect(page.getByTestId('tab-orders')).toHaveAttribute('aria-current', 'page');
      return page.getByTestId('diner-shell');
    },
  },
  {
    name: 'table-not-found',
    file: 'menu.html',
    state: 'not-found',
    mockupPart: '.phone',
    viewport: PHONE,
    words: ['Table Order', 'Table not found', "We couldn't find this table. Check the table number on your table card and try again."],
    arrange: async (page) => {
      await page.goto('/table/99');
      await expect(page.getByTestId('table-not-found')).toBeVisible();
      return page.getByTestId('table-not-found');
    },
  },
  {
    name: 'table-closed',
    file: 'my-orders.html',
    state: 'closed',
    mockupPart: '.phone',
    viewport: PHONE,
    words: ['My orders', 'This table was closed', 'Thanks for visiting! Your cart and orders have been cleared for the next guests.', 'Start a new order'],
    arrange: async (page, request) => {
      await placeOrder(request, 9, [['garden-soup', 1]]);
      await page.goto('/table/9/orders');
      await seedCart(page, 9, [['iced-coffee', 1]]);
      await waitLive(page);
      await closeTable(request, 9);
      await expect(page.getByTestId('table-closed')).toBeVisible({ timeout: 2000 });
      await expect(page.getByTestId('cart-count')).toHaveCount(0);
      return page.getByTestId('diner-shell');
    },
  },
  {
    name: 'menu-reconnecting',
    file: 'menu.html',
    state: 'reconnecting',
    mockupPart: '.phone',
    viewport: PHONE,
    words: ['Reconnecting… live updates will catch up.', 'Menu', 'Table 5'],
    arrange: async (page, request) => {
      await page.goto('/table/5');
      await waitLive(page);
      await blockStream(page);
      await dropStreams(request);
      await expect(page.getByTestId('reconnecting-banner')).toBeVisible();
      return page.getByTestId('diner-shell');
    },
  },
  {
    name: 'my-orders-reconnecting',
    file: 'my-orders.html',
    state: 'reconnecting',
    mockupPart: '.phone',
    viewport: PHONE,
    words: ['Reconnecting… live updates will catch up.', 'My orders', 'Reconnecting'],
    arrange: async (page, request) => {
      await page.goto('/table/5/orders');
      await waitLive(page);
      await blockStream(page);
      await dropStreams(request);
      await expect(page.getByTestId('live-state')).toHaveText('⟳Reconnecting');
      return page.getByTestId('diner-shell');
    },
  },
  {
    name: 'kitchen-board-header',
    file: 'kitchen-board.html',
    state: 'board',
    mockupPart: '.s-header',
    viewport: DESK,
    words: ['Table Order · Staff', 'Kitchen board', 'Live'],
    arrange: async (page) => {
      await page.goto('/staff');
      await waitLive(page, 'staff-shell');
      return page.getByTestId('staff-header');
    },
  },
  {
    name: 'kitchen-board-reconnecting',
    file: 'kitchen-board.html',
    state: 'reconnecting',
    mockupPart: '.s-app',
    viewport: DESK,
    words: ['Reconnecting… new orders will appear as soon as the board is back online.', 'Table Order · Staff', 'Kitchen board', 'Reconnecting'],
    arrange: async (page, request) => {
      await page.goto('/staff');
      await waitLive(page, 'staff-shell');
      await blockStream(page);
      await dropStreams(request);
      await expect(page.getByTestId('reconnecting-banner')).toBeVisible();
      return page.getByTestId('staff-shell');
    },
  },
  {
    name: 'table-bill-header',
    file: 'table-bill.html',
    state: 'open',
    mockupPart: '.s-header',
    viewport: DESK,
    words: ['Kitchen board', 'Table Order · Staff', 'Table 3 bill', 'Live'],
    arrange: async (page) => {
      await page.goto('/staff/tables/3');
      await waitLive(page, 'staff-shell');
      await expect(page.getByTestId('screen-title')).toHaveText('Table 3 bill');
      return page.getByTestId('staff-header');
    },
  },
];

test.describe('U1 mockup match', () => {
  for (const c of cases) {
    test(`${c.name} matches ${c.file}?state=${c.state}`, async ({ page, request }) => {
      test.info().annotations.push({ type: 'left out (later Units)', description: JSON.stringify(LEFT_OUT) });

      await page.setViewportSize(c.viewport);
      const mockState = await openMockup(page, c.file, c.state);
      const mockPart = mockState.locator(c.mockupPart).first();
      await expectWords(mockPart, c.words, `mockup ${c.file}?state=${c.state}`);
      const mockupPng = await (c.mockupPart === '.s-app'
        ? page.screenshot({ clip: { ...(await mockPart.boundingBox())!, height: 160 } })
        : mockPart.screenshot());

      await page.setViewportSize(c.viewport);
      const appPart = await c.arrange(page, request);
      await expectWords(appPart, c.words, `app for ${c.name}`);
      const appPng = await (c.mockupPart === '.s-app' ? page.screenshot({ clip: { x: 0, y: 0, width: c.viewport.width, height: 160 } }) : page.screenshot());

      await saveSideBySide(page, c.name, mockupPng, appPng);
    });
  }
});
