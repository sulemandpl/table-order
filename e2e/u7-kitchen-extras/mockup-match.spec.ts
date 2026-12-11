// Mockup match for the kitchen board states U7 owns (v2 refined mockup kitchen-board.html): `board` (ticket timers,
// call chips with Done and the calling ring, a new order, the chime switch) and `muted` (the chime muted, a new order
// still outlined). For each state the board is put in the mockup's state through the real APIs, the mockup's
// headings, labels, buttons, messages and status words are checked on both, and the two screenshots are saved side by
// side in test-results/mockup-match/u7-kitchen-extras/. The parts U7 leaves out are listed in left-out.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { MUTE_KEY, ageOrders, cleanTables, mockupsDir, moveOrder, openBoard, openCallViaApi, placeOrderV2, waitLive, type V2Line } from './helpers.ts';

const OUT_DIR = resolve('test-results', 'mockup-match', 'u7-kitchen-extras');
const DESK = { width: 1280, height: 800 };
const ALL_TABLES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** The parts of this mockup U7 leaves out, and why. */
const LEFT_OUT = {
  'other Units': [
    'kitchen-board.html?state=marked: a dish marked unavailable or delayed and "Asked table" (U8)',
    'the Unavailable and Delayed buttons on every ticket line (U8)',
    'the Sales and Ratings tabs in the staff navigation (U9)',
    '"⇄ Changed" and "was Mushroom Risotto" on #17: a swapped line (U5 swaps it, U8 asks the table)',
  ],
  'not in the mockup': [
    'the chime itself: a sound, not on screen',
    'the hint "Click anywhere to turn the chime on" under the switch (BR18.4): shown only until the first click, and clicked away here',
  ],
  'not compared': [
    'exact order numbers, table totals and "N min ago": the app numbers orders on the server and they are placed seconds before',
    'the option lines of the Completed tickets (the app shows each line\'s chosen options; the mockup leaves them out there)',
    'the age "0 min" / "4 min" of a fresh ticket: v1\'s own words "just now" / "4 min ago" stay (BR20.2)',
  ],
};

test.beforeAll(() => {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, 'left-out.json'), `${JSON.stringify(LEFT_OUT, null, 2)}\n`);
});

test.beforeEach(async ({ request }) => {
  await cleanTables(request, ALL_TABLES);
});

test.afterAll(async ({ request }) => {
  await cleanTables(request, ALL_TABLES);
});

async function openMockup(page: Page, state: string): Promise<Locator> {
  await page.goto(`${pathToFileURL(join(mockupsDir(), 'kitchen-board.html')).href}?state=${state}`);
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
    `<html><body style="margin:0;display:flex;gap:24px;align-items:flex-start;padding:16px;background:#eee;font:14px system-ui">${img(mockupPng, `Mockup: ${name}`)}${img(appPng, 'App (U7)')}</body></html>`,
  );
  await page.locator('body').screenshot({ path: join(OUT_DIR, `${name}.side-by-side.png`) });
}

/** Places an order on a table, joining its open visit. */
async function place(request: APIRequestContext, tableId: number, lines: V2Line[], visits: Map<number, string>): Promise<number> {
  const order = await placeOrderV2(request, tableId, lines, visits.get(tableId) ?? null);
  visits.set(tableId, order.visitId);
  return order.number;
}

async function complete(request: APIRequestContext, number: number): Promise<void> {
  await moveOrder(request, number, 'PENDING', 'PREPARING');
  await moveOrder(request, number, 'PREPARING', 'COMPLETED');
}

/** Waits until every running animation on the page has reached a still frame, for a steady screenshot. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect && Number.isFinite(a.effect.getComputedTiming().endTime as number)).map((a) => a.finished)));
}

const HEAD = ['Table Order · Staff', 'Kitchen board', 'Live', 'Menu availability', 'Kitchen board', '★ Specials', 'Sign out'];

interface Case {
  name: string;
  state: string;
  words: string[];
  arrange: (page: Page, request: APIRequestContext) => Promise<void>;
}

const cases: Case[] = [
  {
    name: 'kitchen-board-board',
    state: 'board',
    words: [
      ...HEAD, '🔔 Chime on', 'Pending', 'Preparing',
      'Table 1', 'Free', 'No orders this visit.',
      'Table 2', '🛎 Waiter', 'Done', '#', 'Completed', 'Chicken Burger', 'Sparkling Water',
      'Table 3', '⏰', 'Late · 21 min', 'Mushroom Risotto', 'Medium', 'Iced Coffee', 'Regular', 'Mark completed ✓',
      'Table 5', '★', 'New', 'Mild', 'Hot · No onions', 'Crispy Calamari', 'Start preparing →', '⏳', 'Waiting long · 11 min', 'Fresh Lemonade', 'Large',
      'Table 7', '🧾 Bill', 'Garden Soup', 'Vanilla Ice Cream',
      'Table 9', 'Margherita Pizza', 'Hot · Extra cheese', 'Lemon Cheesecake',
      'Open bill',
    ],
    arrange: async (page, request) => {
      const visits = new Map<number, string>();
      // in the mockup's order: #11, #12, #14, #15, #16, #17, #18
      await complete(request, await place(request, 2, [{ itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:mild'] }, { itemId: 'sparkling-water', quantity: 1, choiceIds: ['size:small'] }], visits));
      const n12 = await place(request, 9, [{ itemId: 'margherita-pizza', quantity: 1, choiceIds: ['spice:hot', 'extras:extra-cheese'] }, { itemId: 'lemon-cheesecake', quantity: 1 }], visits);
      await complete(request, await place(request, 7, [{ itemId: 'garden-soup', quantity: 2 }, { itemId: 'vanilla-ice-cream', quantity: 1 }], visits));
      await complete(request, await place(request, 5, [{ itemId: 'tomato-bruschetta', quantity: 1 }], visits));
      const n16 = await place(request, 3, [{ itemId: 'mushroom-risotto', quantity: 1, choiceIds: ['spice:medium'] }, { itemId: 'iced-coffee', quantity: 1, choiceIds: ['size:regular'] }], visits);
      await moveOrder(request, n16, 'PENDING', 'PREPARING');
      const n17 = await place(request, 5, [{ itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:medium'] }, { itemId: 'fresh-lemonade', quantity: 1, choiceIds: ['size:large'] }], visits);
      await moveOrder(request, n17, 'PENDING', 'PREPARING');
      const n18 = await place(request, 5, [
        { itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:mild'] },
        { itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:hot', 'extras:no-onions'] },
        { itemId: 'crispy-calamari', quantity: 1 },
      ], visits);
      await openCallViaApi(request, 2, 'waiter');
      await openCallViaApi(request, 7, 'waiter');
      await openCallViaApi(request, 7, 'bill');
      await ageOrders(page, { [n12]: 4, [n16]: 21, [n17]: 11, [n18]: 0 });
      await openBoard(page);
      await waitLive(page, 'staff-shell');
      // the sound hint is clicked away, as the mockup does not draw it
      await page.locator('h1').first().click();
      await expect(page.getByTestId('chime-hint')).toHaveCount(0);
      await expect(page.getByTestId(`ticket-wait-${n16}`)).toHaveText('⏰Late · 21 min');
      await expect(page.getByTestId(`ticket-wait-${n17}`)).toHaveText('⏳Waiting long · 11 min');
      await expect(page.getByTestId('calls-7').locator('.call > span')).toHaveText(['🛎 Waiter', '🧾 Bill']);
      await expect(page.getByTestId('table-card-2')).toHaveAttribute('data-calling', 'true');
      await settle(page);
    },
  },
  {
    name: 'kitchen-board-muted',
    state: 'muted',
    words: [...HEAD, '🔕 Chime muted', '1 Pending', 'Table 5', '★', 'New', 'Pending', 'Crispy Calamari', 'Start preparing →'],
    arrange: async (page, request) => {
      await page.goto('/staff');
      await page.evaluate((key) => localStorage.setItem(key, '1'), MUTE_KEY);
      await openBoard(page);
      await expect(page.getByTestId('chime-label')).toHaveText('🔕 Chime muted');
      const order = await placeOrderV2(request, 5, [{ itemId: 'crispy-calamari', quantity: 1 }]);
      // AC7.2.2: muted, the new order is still outlined
      await expect(page.getByTestId(`ticket-${order.number}`)).toHaveAttribute('data-arrived', 'true', { timeout: 2000 });
      await expect(page.getByRole('switch', { name: 'Chime muted', exact: true })).toHaveAttribute('aria-checked', 'false');
    },
  },
];

test.describe('U7 mockup match', () => {
  for (const c of cases) {
    test(`${c.name} matches kitchen-board.html?state=${c.state}`, async ({ page, request }) => {
      test.info().annotations.push({ type: 'left out', description: JSON.stringify(LEFT_OUT) });
      await page.setViewportSize(DESK);
      const mockState = await openMockup(page, c.state);
      const mockPart = mockState.locator('.s-app').first();
      await expectWords(mockPart, c.words, `mockup kitchen-board.html?state=${c.state}`);
      const mockupPng = await mockPart.screenshot({ animations: 'disabled' });

      await c.arrange(page, request);
      await expectWords(page.getByTestId('staff-shell'), c.words, `app for ${c.name}`);
      const appPng = await page.screenshot({ animations: 'disabled', fullPage: true });

      await saveSideBySide(page, c.name, mockupPng, appPng);
    });
  }
});
