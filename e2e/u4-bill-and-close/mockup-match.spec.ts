// Mockup match for U4: every state of table-bill.html (open orders, all finished, the confirmation, the refused
// close, no orders). For each, the app is put in the mockup's state through U1's APIs and the screen itself, the
// mockup's headings, labels, buttons, messages and status words are checked on both, and the two screenshots are
// saved side by side in test-results/mockup-match/u4-bill-and-close/. Nothing on this screen belongs to a later Unit.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { completeOrder, freeTable, mockupsDir, moveOrder, openBill, placeOrder } from './helpers.ts';

const OUT_DIR = resolve('test-results', 'mockup-match', 'u4-bill-and-close');
const DESK = { width: 1280, height: 900 };
const TABLES = [2, 3, 4];

/** Parts of table-bill.html U4 leaves out, and why. */
const LEFT_OUT = {
  'u1-walking-skeleton (already matched)': ['the staff header frame, brand line, "← Kitchen board" and "● Live" (compared by U1; checked here as words only)'],
  'later Units': [],
  'not compared': [
    'exact order numbers (#9, #14, #17, #11, #19): the server numbers orders when the test places them',
    'the order of the cards: the mockup draws newest first, while BR1.1 lists the bill oldest first',
  ],
};

test.beforeAll(() => {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, 'left-out.json'), `${JSON.stringify(LEFT_OUT, null, 2)}\n`);
});

test.beforeEach(async ({ request }) => {
  for (const id of TABLES) await freeTable(request, id);
});
test.afterAll(async ({ request }) => {
  for (const id of TABLES) await freeTable(request, id);
});

async function openMockup(page: Page, state: string): Promise<Locator> {
  await page.goto(`${pathToFileURL(join(mockupsDir(), 'table-bill.html')).href}?state=${state}`);
  const section = page.locator(`section.mock-state#${state}`);
  await expect(section).toBeVisible();
  return section.locator('.s-app').first();
}

async function expectWords(scope: Locator, words: string[], label: string): Promise<void> {
  // textContent: the words as written, before CSS casing
  const text = ((await scope.textContent()) ?? '').replace(/\s+/g, ' ');
  for (const word of words) expect(text, `${label} should show "${word}"`).toContain(word);
}

async function saveSideBySide(page: Page, name: string, mockupPng: Buffer, appPng: Buffer): Promise<void> {
  writeFileSync(join(OUT_DIR, `${name}.mockup.png`), mockupPng);
  writeFileSync(join(OUT_DIR, `${name}.app.png`), appPng);
  const img = (png: Buffer, caption: string) =>
    `<figure style="margin:0;flex:1"><figcaption>${caption}</figcaption><img style="width:100%" src="data:image/png;base64,${png.toString('base64')}"></figure>`;
  await page.setViewportSize({ width: 2400, height: 1200 });
  await page.setContent(
    `<html><body style="margin:0;display:flex;gap:24px;align-items:flex-start;padding:16px;background:#eee;font:14px system-ui">
      ${img(mockupPng, `Mockup: ${name}`)}${img(appPng, 'App (U4)')}</body></html>`,
  );
  await page.locator('body').screenshot({ path: join(OUT_DIR, `${name}.side-by-side.png`) });
}

const HEADER_WORDS = ['Table Order · Staff', '←Kitchen board', 'Live'];
const TABLE_WORDS = ['Item', 'Qty', 'Price', 'Amount', 'Subtotal', 'Order #'];

/** Table 2: one Completed order of a Chicken Burger and a Sparkling Water ($16.50). */
async function arrangeFinishedTable2(request: APIRequestContext): Promise<{ number: number; visitId: string }> {
  const order = await placeOrder(request, 2, [['chicken-burger', 1], ['sparkling-water', 1]]);
  await completeOrder(request, order.number);
  return order;
}

interface Case {
  name: string;
  state: string;
  words: string[];
  arrange: (page: Page, request: APIRequestContext) => Promise<Locator>;
}

const cases: Case[] = [
  {
    name: 'open-orders',
    state: 'open',
    words: [
      ...HEADER_WORDS,
      ...TABLE_WORDS,
      'Table 3 bill',
      'Lemon Cheesecake',
      'Iced Coffee',
      'Chicken Burger',
      'Garden Soup',
      '$6.50',
      '$13.00',
      '$4.50',
      '$17.50',
      '$13.50',
      '$27.00',
      '$5.50',
      'Pending · still open',
      'Preparing · still open',
      'Completed',
      'Cancelled orders are left off the bill.',
      'Table total',
      '$50.00',
      'Still open',
      ' is Pending',
      ' is Preparing',
      'Close table',
      'You can close the table once every order is Completed or Cancelled.',
    ],
    arrange: async (page, request) => {
      const soup = await placeOrder(request, 3, [['garden-soup', 1]]);
      const burgers = await placeOrder(request, 3, [['chicken-burger', 2]], soup.visitId);
      await placeOrder(request, 3, [['lemon-cheesecake', 2], ['iced-coffee', 1]], soup.visitId);
      await completeOrder(request, soup.number);
      await moveOrder(request, burgers.number, 'PENDING', 'PREPARING');
      await openBill(page, 3);
      await expect(page.getByTestId('screen-bill')).toHaveAttribute('data-state', 'open-orders');
      await expect(page.getByTestId('close-table')).toBeDisabled();
      return page.getByTestId('staff-shell');
    },
  },
  {
    name: 'all-finished',
    state: 'finished',
    words: [
      ...HEADER_WORDS,
      ...TABLE_WORDS,
      'Table 2 bill',
      'Chicken Burger',
      'Sparkling Water',
      '$13.50',
      '$3.00',
      '$16.50',
      'Completed',
      'Table total',
      'Every order is finished.',
      'Close table',
      'Archives this visit and frees the table for the next diner.',
    ],
    arrange: async (page, request) => {
      await arrangeFinishedTable2(request);
      await openBill(page, 2);
      await expect(page.getByTestId('close-table')).toBeEnabled();
      return page.getByTestId('staff-shell');
    },
  },
  {
    name: 'confirm-close',
    state: 'confirm',
    words: [
      ...HEADER_WORDS,
      'Table 2 bill',
      'Close Table 2?',
      'The bill of $16.50 is archived and Table 2 is reset for the next diner. Phones open at the table are cleared.',
      'Cancel',
      'Close table',
      'Table total',
      '$16.50',
    ],
    arrange: async (page, request) => {
      await arrangeFinishedTable2(request);
      await openBill(page, 2);
      await page.getByTestId('close-table').click();
      await expect(page.getByRole('alertdialog', { name: 'Close Table 2?' })).toBeVisible();
      return page.getByTestId('staff-shell');
    },
  },
  {
    name: 'close-refused',
    state: 'refused',
    words: [
      ...HEADER_WORDS,
      ...TABLE_WORDS,
      'Table 2 bill',
      "Table 2 wasn't closed",
      'New order #',
      'arrived just now and is still Pending. The table stays open.',
      'Vanilla Ice Cream',
      '$4.50',
      '$9.00',
      'Chicken Burger',
      'Sparkling Water',
      '$16.50',
      'Pending · still open',
      'Completed',
      'Table total',
      '$25.50',
      'Still open',
      ' is Pending',
      'Close table',
      'You can close the table once every order is Completed or Cancelled.',
    ],
    arrange: async (page, request) => {
      const first = await arrangeFinishedTable2(request);
      await openBill(page, 2);
      await page.getByTestId('close-table').click();
      await expect(page.getByRole('alertdialog')).toBeVisible();
      await placeOrder(request, 2, [['vanilla-ice-cream', 2]], first.visitId);
      await page.getByTestId('confirm-close').click();
      await expect(page.getByTestId('close-refused')).toBeVisible();
      await expect(page.getByTestId('bill-total')).toHaveText('$25.50');
      return page.getByTestId('staff-shell');
    },
  },
  {
    name: 'no-orders',
    state: 'no-orders',
    words: [
      ...HEADER_WORDS,
      'Table 4 bill',
      'No orders this visit',
      'Table 4 is free. Its bill fills in as soon as a diner orders.',
      'Back to the kitchen board',
      'Table total',
      '$0.00',
      'Close table',
      'There is nothing to close: the table has no orders.',
    ],
    arrange: async (page) => {
      await openBill(page, 4);
      await expect(page.getByTestId('screen-bill')).toHaveAttribute('data-state', 'nothing-to-close');
      return page.getByTestId('staff-shell');
    },
  },
];

test.describe('Mockup match: table-bill.html', () => {
  for (const c of cases) {
    test(`${c.name} matches table-bill.html?state=${c.state}`, async ({ page, request }) => {
      test.info().annotations.push({ type: 'left out', description: JSON.stringify(LEFT_OUT) });

      await page.setViewportSize(DESK);
      const mockPart = await openMockup(page, c.state);
      await expectWords(mockPart, c.words, `mockup table-bill.html?state=${c.state}`);
      await page.addStyleTag({ content: '.mock-bar { display: none !important; }' });
      const mockupPng = await page.screenshot({ fullPage: true });

      await page.setViewportSize(DESK);
      const appPart = await c.arrange(page, request);
      await expectWords(appPart, c.words, `app for ${c.name}`);
      const appPng = await page.screenshot({ fullPage: true, animations: 'disabled' });

      await saveSideBySide(page, c.name, mockupPng, appPng);
    });
  }
});
