// Mockup match for U3: every state of kitchen-board.html that U3 builds (the board with New, Preparing, Completed
// and Cancelled tickets; the Menu availability panel; the "already moved" toast). For each, the app is put in
// the mockup's state through U1's APIs, the mockup's headings, labels, buttons, messages and status words are
// checked on both, and the two screenshots are saved side by side in test-results/mockup-match/u3-kitchen-board/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { arrangeMockupBoard, mockupsDir, moveOrder, openBoard, resetMenu, setSoldOut } from './helpers.ts';

const OUT_DIR = resolve('test-results', 'mockup-match', 'u3-kitchen-board');
const DESK = { width: 1280, height: 900 };

/** Parts of kitchen-board.html other Units own: left out of U3's comparison. */
const LEFT_OUT = {
  'u1-walking-skeleton': [
    'kitchen-board.html?state=reconnecting: the banner and the "⟳ Reconnecting" chip (compared by U1)',
    'the staff header frame, brand line and "● Live" (compared by U1)',
  ],
  'u4-bill-and-close': ['table-bill.html behind every "Open bill" link (U3 checks only the link and its address)'],
  'not compared': ['"N min ago" times and order numbers, which depend on when the test runs'],
};

test.beforeAll(() => {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, 'left-out.json'), `${JSON.stringify(LEFT_OUT, null, 2)}\n`);
});

test.afterEach(async ({ request }) => {
  await resetMenu(request);
});

async function openMockup(page: Page, state: string): Promise<Locator> {
  await page.goto(`${pathToFileURL(join(mockupsDir(), 'kitchen-board.html')).href}?state=${state}`);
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
      ${img(mockupPng, `Mockup: ${name}`)}${img(appPng, 'App (U3)')}</body></html>`,
  );
  await page.locator('body').screenshot({ path: join(OUT_DIR, `${name}.side-by-side.png`) });
}

const BOARD_WORDS = [
  'Kitchen board',
  'Pending',
  'Preparing',
  'Menu availability',
  ...Array.from({ length: 10 }, (_, i) => `Table ${i + 1}`),
  'Free',
  'No orders this visit.',
  'New',
  'Completed',
  'Start preparing →',
  'Mark completed ✓',
  'Open bill',
];

interface Case {
  name: string;
  state: string;
  words: string[];
  arrange: (page: Page, request: APIRequestContext) => Promise<Locator>;
}

const cases: Case[] = [
  {
    name: 'board-with-new-orders',
    state: 'board',
    words: [
      ...BOARD_WORDS,
      '3 Pending',
      '2 Preparing',
      'Cancelled',
      '$16.50',
      '$50.00',
      '$49.50',
      '$15.50',
      '$11.00',
      '1×Chicken Burger',
      '1×Sparkling Water',
      '2×Lemon Cheesecake',
      '1×Iced Coffee',
      '2×Chicken Burger',
      '2×Iced Coffee',
      '1×Tomato Bruschetta',
      '1×Margherita Pizza',
      '2×Fresh Lemonade',
      '2×Garden Soup',
      '1×Vanilla Ice Cream',
      '1×Chocolate Lava Cake',
      '1×Fresh Lemonade',
    ],
    arrange: async (page, request) => {
      const placed = await arrangeMockupBoard(request);
      await openBoard(page);
      for (const name of ['#16', '#17', '#18']) {
        await expect(page.getByTestId(`ticket-new-${placed[name].number}`)).toBeVisible();
      }
      await expect(page.getByTestId(`ticket-status-${placed['#13'].number}`)).toHaveText('✕Cancelled');
      for (const id of [3, 5, 7]) await expect(page.getByTestId(`table-card-${id}`)).toHaveAttribute('data-has-new', 'true');
      for (const id of [2, 9]) await expect(page.getByTestId(`table-card-${id}`)).toHaveAttribute('data-has-new', 'false');
      for (const id of [1, 4, 6, 8, 10]) await expect(page.getByTestId(`table-card-${id}`)).toHaveAttribute('data-free', 'true');
      await expect(page.getByTestId(`move-${placed['#16'].number}`)).toHaveAttribute('aria-label', `Start preparing order #${placed['#16'].number}`);
      await expect(page.getByTestId(`move-${placed['#15'].number}`)).toHaveAttribute('aria-label', `Mark order #${placed['#15'].number} completed`);
      return page.getByTestId('staff-shell');
    },
  },
  {
    name: 'menu-availability-open',
    state: 'availability',
    words: [
      'Kitchen board',
      '3 Pending',
      '2 Preparing',
      'Menu availability',
      'Switch an item to Sold out and diners see it within 2 seconds. The board stays live beside this panel.',
      'Starters',
      'Mains',
      'Desserts',
      'Drinks',
      'Tomato Bruschetta',
      'Crispy Calamari',
      'Garden Soup',
      'Margherita Pizza',
      'Chicken Burger',
      'Mushroom Risotto',
      'Chocolate Lava Cake',
      'Lemon Cheesecake',
      'Vanilla Ice Cream',
      'Fresh Lemonade',
      'Iced Coffee',
      'Sparkling Water',
      'Available',
      '⊘ Sold out',
      'Table 1',
      'Table 5',
      'Start preparing →',
    ],
    arrange: async (page, request) => {
      await arrangeMockupBoard(request);
      await setSoldOut(request, 'mushroom-risotto', true);
      await openBoard(page);
      await page.getByTestId('menu-availability-button').click();
      await expect(page.getByTestId('avail-state-mushroom-risotto')).toHaveText('⊘ Sold out');
      await expect(page.getByTestId('avail-switch-mushroom-risotto')).toBeChecked();
      await expect(page.getByTestId('avail-switch-chicken-burger')).toHaveAttribute('aria-label', 'Chicken Burger sold out');
      await expect(page.getByRole('button', { name: 'Close menu availability' })).toBeVisible();
      await expect(page.getByTestId('menu-availability-button')).toHaveAttribute('aria-expanded', 'true');
      return page.getByTestId('staff-shell');
    },
  },
  {
    name: 'moved-on-another-screen',
    state: 'conflict',
    words: [
      'Kitchen board',
      '2 Pending',
      '3 Preparing',
      'Menu availability',
      'was already moved',
      'Another staff screen moved it to Preparing first. This board now shows its current status.',
      'Table 1',
      'Table 2',
      'Table 3',
      'Table 4',
      'Table 5',
      'Free',
      'New',
      'Pending',
      'Preparing',
      'Completed',
      'Start preparing →',
      'Mark completed ✓',
      'Open bill',
    ],
    arrange: async (page, request) => {
      const placed = await arrangeMockupBoard(request);
      const number = placed['#16'].number;
      await openBoard(page);
      // another staff screen moves #16 just before this board's press reaches the server
      await page.route('**/api/orders/*/status', async (route) => {
        await moveOrder(request, number, 'PENDING', 'PREPARING');
        await route.continue();
      });
      await page.getByTestId(`move-${number}`).click();
      await expect(page.getByTestId('board-toast-title')).toHaveText(`Order #${number} was already moved`);
      await expect(page.getByTestId(`ticket-status-${number}`)).toHaveText('🍳Preparing');
      return page.getByTestId('staff-shell');
    },
  },
];

test.describe('U3 mockup match', () => {
  for (const c of cases) {
    test(`${c.name} matches kitchen-board.html?state=${c.state}`, async ({ page, request }) => {
      test.info().annotations.push({ type: 'left out (other Units)', description: JSON.stringify(LEFT_OUT) });

      await page.setViewportSize(DESK);
      const mockPart = await openMockup(page, c.state);
      await expectWords(mockPart, c.words, `mockup kitchen-board.html?state=${c.state}`);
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
