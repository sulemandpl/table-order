// Mockup match for the states U8 owns (v2 refined mockups): kitchen-board.html `marked`, menu.html `recovery` and
// `recovery-delayed`, my-orders.html `orders` and `chosen-elsewhere`, and table-bill.html `open`. For each state the
// app is put in the mockup's state through the real APIs, the mockup's headings, labels, buttons, messages and
// status words U8 draws are checked on both, and the two screenshots are saved side by side in
// test-results/mockup-match/u8-order-recovery/. The parts U8 leaves out are listed in left-out.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type APIRequestContext, type Browser, type Locator, type Page } from '@playwright/test';
import {
  COFFEE,
  PIZZA_MILD,
  RISOTTO,
  cleanRecovery,
  markFromBoard,
  markViaApi,
  mockupsDir,
  moveOrder,
  openBoard,
  openPhone,
  passFiveMinutes,
  placeOrderV2,
  tableOrders,
  waitLive,
  type V2Line,
} from './helpers.ts';

const OUT_DIR = resolve('test-results', 'mockup-match', 'u8-order-recovery');
const PHONE = { width: 390, height: 844 };
const DESK = { width: 1280, height: 800 };
const TABLES = [3, 5, 9];

/** The parts of these mockups U8 leaves out, and why. */
const LEFT_OUT = {
  'other Units': [
    'kitchen-board.html marked: the ticket timers ("Late · 21 min"), call chips and the chime switch (U7)',
    'menu.html: the special card and the ready banner (U6); the 🛎 service button and the cart summary (U2, U5)',
    'kitchen-board.html, table-bill.html: the Sales and Ratings tabs in the staff navigation (U9)',
  ],
  'not compared': [
    'exact order numbers, the countdown seconds and "N min ago": the app runs on real time and numbers orders on the server',
    'table-bill.html open: "Cancelled orders and removed dishes are left off the bill." v1\'s own sentence "Cancelled orders are left off the bill." stays, as v1\'s tests pin it (Protecting v1)',
    'the mockup illustrations (art/*.svg): the app shows each dish emoji on the same tinted tile',
    'my-orders.html and table-bill.html: the options and "in place of" / "was" note show on two lines in the app ("Medium" from U5, then U8\'s note), on one line in the mockup',
    'menu.html recovery-folded: checked word for word by sheet.spec.ts ("… is unavailable: choose what to do", "2 dishes to choose"), not screenshot here',
  ],
};

test.beforeAll(() => {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, 'left-out.json'), `${JSON.stringify(LEFT_OUT, null, 2)}\n`);
});

test.beforeEach(async ({ request }) => cleanRecovery(request, TABLES));
test.afterEach(async ({ request }) => cleanRecovery(request, TABLES));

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
    `<html><body style="margin:0;display:flex;gap:24px;align-items:flex-start;padding:16px;background:#eee;font:14px system-ui">${img(mockupPng, `Mockup: ${name}`)}${img(appPng, 'App (U8)')}</body></html>`,
  );
  await page.locator('body').screenshot({ path: join(OUT_DIR, `${name}.side-by-side.png`) });
}

async function visitOf(request: APIRequestContext, tableId: number): Promise<string> {
  const res = await request.get(`/api/tables/${tableId}`);
  return ((await res.json()) as { currentVisitId: string }).currentVisitId;
}

async function answer(request: APIRequestContext, tableId: number, offerId: string, choice: string, itemId?: string): Promise<void> {
  const res = await request.post(`/api/offers/${offerId}/answer`, { data: { tableId, visitId: await visitOf(request, tableId), choice, ...(itemId ? { itemId } : {}) } });
  expect(res.status(), await res.text()).toBe(200);
}

/** Table 5 as my-orders.html `orders` and table-bill.html `open` draw it: #15 Completed with a removed pizza, #17
 * Preparing with the risotto swapped for a burger, #18 Pending. */
async function arrangeTableFive(request: APIRequestContext): Promise<void> {
  const soup = await placeOrderV2(request, 5, [{ itemId: 'garden-soup', quantity: 1 }, PIZZA_MILD]);
  const [pizza] = await markViaApi(request, 'margherita-pizza', 'unavailable');
  await answer(request, 5, pizza.offerId, 'remove');
  await moveOrder(request, soup.number, 'PENDING', 'PREPARING');
  await moveOrder(request, soup.number, 'PREPARING', 'COMPLETED');
  const lemonade: V2Line = { itemId: 'fresh-lemonade', quantity: 1, choiceIds: ['size:large'] };
  const risotto = await placeOrderV2(request, 5, [RISOTTO, lemonade], soup.visitId);
  const [offer] = await markViaApi(request, 'mushroom-risotto', 'unavailable');
  await answer(request, 5, offer.offerId, 'swap', 'chicken-burger');
  await moveOrder(request, risotto.number, 'PENDING', 'PREPARING');
  await placeOrderV2(
    request,
    5,
    [
      { itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:mild'] },
      { itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:hot', 'extras:no-onions'] },
      { itemId: 'crispy-calamari', quantity: 1 },
    ],
    soup.visitId,
  );
}

interface Case {
  name: string;
  file: string;
  state: string;
  words: string[];
  mockPart: string;
  size: { width: number; height: number };
  /** Puts the app in the state and answers the page and the part to compare. */
  arrange: (page: Page, request: APIRequestContext, browser: Browser) => Promise<{ app: Page; part: Locator }>;
}

const STAFF_HEAD = ['Table Order · Staff', 'Live', 'Kitchen board', '★ Specials', 'Sign out'];

const cases: Case[] = [
  {
    name: 'kitchen-board-marked',
    file: 'kitchen-board.html',
    state: 'marked',
    words: [
      ...STAFF_HEAD, 'Table 3', 'Table 9', 'Mushroom Risotto', '⏳ Asked table ·', '⊘ Unavailable', 'Medium', 'Iced Coffee', 'Unavailable', 'Delayed', 'Regular',
      'Mild', 'Margherita Pizza', '⏳ Delayed', 'Hot · Extra cheese',
      'Mushroom Risotto marked unavailable', 'Tables 3 and 9 are choosing what to do. It now shows Sold out on the Menu.',
    ],
    mockPart: '.s-app',
    size: DESK,
    arrange: async (page, request) => {
      await placeOrderV2(request, 3, [RISOTTO, COFFEE]);
      const pizzaHot: V2Line = { itemId: 'margherita-pizza', quantity: 1, choiceIds: ['spice:hot', 'extras:extra-cheese'] };
      await placeOrderV2(request, 9, [{ itemId: 'mushroom-risotto', quantity: 1, choiceIds: ['spice:mild'] }, pizzaHot]);
      await markViaApi(request, 'margherita-pizza', 'delayed');
      await openBoard(page);
      const [order] = await tableOrders(request, 3);
      await markFromBoard(page, order.lines[0].lineId, 'unavailable');
      await expect(page.getByTestId('recovery-toast-title')).toHaveText('Mushroom Risotto marked unavailable');
      return { app: page, part: page.getByTestId('staff-shell') };
    },
  },
  {
    name: 'menu-recovery',
    file: 'menu.html',
    state: 'recovery',
    words: [
      'A dish in order #', 'is off', 'Choose what we do instead.', 'Mushroom Risotto · Medium', 'Unavailable: the kitchen has run out', 'Swap it for',
      'Chicken Burger · Medium', 'Ready in about 15 min · $13.50, $0.50 less', 'Swap →', 'Dishes with milk or peanuts are left out, as you asked.',
      'Remove this dish', "If nobody chooses in time, the dish is removed and you won't pay for it.",
    ],
    mockPart: '.phone',
    size: PHONE,
    arrange: async (_page, request, browser) => {
      await placeOrderV2(request, 5, [RISOTTO]);
      const phone = await openPhone(browser, 5, '', ['milk', 'peanuts']);
      await markViaApi(request, 'mushroom-risotto', 'unavailable');
      await expect(phone.getByTestId('recovery-sheet')).toBeVisible();
      await expect(phone.getByRole('button', { name: 'Fold this away for now' })).toBeVisible();
      await phone.waitForTimeout(500); // the sheet's rise has finished
      return { app: phone, part: phone.getByTestId('diner-shell') };
    },
  },
  {
    name: 'menu-recovery-delayed',
    file: 'menu.html',
    state: 'recovery-delayed',
    words: [
      'A dish in order #', 'is running late', 'Choose what we do.', 'Margherita Pizza · Mild', 'Delayed: it will take longer than usual',
      'No other main is as quick and costs the same or less.', 'Keep waiting', 'Remove this dish', 'If nobody chooses in time, the dish stays on your order.',
    ],
    mockPart: '.phone',
    size: PHONE,
    arrange: async (_page, request, browser) => {
      await placeOrderV2(request, 5, [PIZZA_MILD]);
      const phone = await openPhone(browser, 5);
      await markViaApi(request, 'margherita-pizza', 'delayed');
      await expect(phone.getByTestId('recovery-wait')).toBeVisible();
      await phone.waitForTimeout(500);
      return { app: phone, part: phone.getByTestId('diner-shell') };
    },
  },
  {
    name: 'my-orders-orders',
    file: 'my-orders.html',
    state: 'orders',
    words: [
      'My orders', 'Live', 'Order #', 'Pending', 'Chicken Burger', 'Mild', 'Hot · No onions', 'Crispy Calamari', 'Cancel order', 'Preparing',
      '⇄ Changed', 'in place of Mushroom Risotto, which ran out', 'Fresh Lemonade', 'Large', 'Completed', 'Garden Soup', 'Margherita Pizza', '✕ Removed: unavailable',
    ],
    mockPart: '.phone',
    size: PHONE,
    arrange: async (_page, request, browser) => {
      await arrangeTableFive(request);
      const phone = await openPhone(browser, 5, '/orders');
      await expect(phone.locator('.u8-orders-label', { hasText: '⇄ Changed' })).toBeVisible();
      return { app: phone, part: phone.getByTestId('diner-shell') };
    },
  },
  {
    name: 'my-orders-chosen-elsewhere',
    file: 'my-orders.html',
    state: 'chosen-elsewhere',
    words: [
      'My orders', 'Live', '👥', 'Someone at your table already chose', 'Mushroom Risotto was swapped for Chicken Burger · Medium. Your order is up to date.',
      'Order #', 'Chicken Burger', '⇄ Changed', 'in place of Mushroom Risotto, which ran out',
    ],
    mockPart: '.phone',
    size: PHONE,
    arrange: async (_page, request, browser) => {
      const { number } = await placeOrderV2(request, 5, [RISOTTO, { itemId: 'fresh-lemonade', quantity: 1, choiceIds: ['size:large'] }]);
      await moveOrder(request, number, 'PENDING', 'PREPARING');
      const phone = await openPhone(browser, 5, '/orders');
      const [offer] = await markViaApi(request, 'mushroom-risotto', 'unavailable');
      await expect(phone.getByTestId('recovery-sheet')).toBeVisible();
      // another phone at the table swaps it
      await answer(request, 5, offer.offerId, 'swap', 'chicken-burger');
      await expect(phone.getByTestId('recovery-chosen')).toBeVisible();
      await expect(phone.locator('.u8-orders-label', { hasText: '⇄ Changed' })).toBeVisible();
      return { app: phone, part: phone.getByTestId('diner-shell') };
    },
  },
  {
    name: 'table-bill-open',
    file: 'table-bill.html',
    state: 'open',
    words: [
      ...STAFF_HEAD, 'Table 5 bill', 'Order #', 'Pending · still open', 'Chicken Burger', 'Mild', 'Hot · No onions', 'Crispy Calamari', 'Preparing · still open',
      '⇄ Changed', 'was Mushroom Risotto ($14.00)', 'Fresh Lemonade', 'Large', 'Completed', 'Garden Soup', 'Margherita Pizza',
      '✕ Removed: unavailable · not charged', '—', '$0.00', 'Subtotal', '$35.00', '$18.50', '$5.50', 'Table total', '$59.00',
    ],
    mockPart: '.s-app',
    size: DESK,
    arrange: async (page, request) => {
      await arrangeTableFive(request);
      await page.goto('/staff/tables/5');
      await waitLive(page, 'staff-shell');
      await expect(page.getByTestId('staff-shell')).toContainText('✕ Removed: unavailable · not charged');
      return { app: page, part: page.getByTestId('staff-shell') };
    },
  },
];

test.describe('U8 mockup match', () => {
  test.describe.configure({ timeout: 90_000 });
  for (const c of cases) {
    test(`${c.name} matches ${c.file}?state=${c.state}`, async ({ page, request, browser }) => {
      test.info().annotations.push({ type: 'left out', description: JSON.stringify(LEFT_OUT) });
      await page.setViewportSize(c.size);
      const mockState = await openMockup(page, c.file, c.state);
      const mockPart = mockState.locator(c.mockPart).first();
      await expectWords(mockPart, c.words, `mockup ${c.file}?state=${c.state}`);
      const mockupPng = await mockPart.screenshot({ animations: 'disabled' });

      const { app, part } = await c.arrange(page, request, browser);
      await expectWords(part, c.words, `app for ${c.name}`);
      const appPng = await app.screenshot({ animations: 'disabled', fullPage: app === page });

      await saveSideBySide(page, c.name, mockupPng, appPng);
      if (app !== page) await app.context().close();
      await passFiveMinutes(request);
    });
  }
});
