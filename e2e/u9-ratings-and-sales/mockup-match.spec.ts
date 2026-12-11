// Mockup match for the states U9 owns (v2 refined mockups): ratings.html `not-enough` and `ratings`, my-orders.html
// `closed-rate` and `rated`, and sales.html `days`, `day` and `no-visits`. For each state the app is put in the
// mockup's state through the real APIs and screens, the mockup's headings, labels, buttons, messages and status
// words U9 draws are checked on both, and the two screenshots are saved side by side in
// test-results/mockup-match/u9-ratings-and-sales/. The parts U9 leaves out are listed in left-out.json.
//
// The browser tests share one database for the whole run, and nothing clears today's ratings, so the cases run in
// this order: `not-enough` first (only keyboard.spec's single rating is there before it), then `ratings` adds the
// ratings that rank two dishes.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type APIRequestContext, type Browser, type Locator, type Page } from '@playwright/test';
import {
  BURGER,
  CALAMARI,
  COFFEE,
  LEMONADE,
  SOUP,
  closedPhone,
  closedVisitViaApi,
  freeTable,
  mockupsDir,
  openStaff,
  rateViaApi,
  ratingsToday,
  resetMenu,
  salesDays,
} from './helpers.ts';

const OUT_DIR = resolve('test-results', 'mockup-match', 'u9-ratings-and-sales');
const PHONE = { width: 390, height: 844 };
const DESK = { width: 1280, height: 800 };
const TABLES = [3, 5, 8];

/** The parts of these mockups U9 leaves out, and why. */
const LEFT_OUT = {
  'other Units': [
    'every staff page: the header, the "Live" pill and the ★ Specials tab (U5, U6); U9 adds only the Sales and Ratings tabs',
    'my-orders.html closed-rate, rated: the 👋 art, "This table was closed", the thanks sentence and "Start a new order" are U4/U5\'s closed card; U5 places "Start a new order" above the after-close slot, the mockup below the rating rows',
    'my-orders.html: the 🛎 service button (U5) and the diner tab bar (U2); the "🍽 Table 5" badge, which U5\'s header does not show on the closed card',
  ],
  'not compared': [
    'dates, figures and names of the days: the app shows the real last 30 days ("<date> to <date>", "· today", counts and takings) and the mockup a fixed 10 Nov to 9 Dec 2026',
    'the chart\'s exact bar heights and day labels: they follow the real takings; the same figures are in the "Day by day" table, which is compared word for word',
    'sales.html day, no-visits: the mockup puts the day ("Tue 8 Dec") in the staff header h1 with "← All days" beside it; the app keeps U5\'s header title "Sales" (the tab) and shows "← All days" and "<day> · <n> visits · <total>" at the top of the page (Q1 route, interaction spec)',
    'ratings.html: which dishes are ranked, their counts and scores follow the ratings saved in this run; the score format (+100%, 0%, −50%) and the words are compared',
  ],
};

test.beforeAll(() => {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, 'left-out.json'), `${JSON.stringify(LEFT_OUT, null, 2)}\n`);
});

test.beforeEach(async ({ request }) => {
  await resetMenu(request);
  for (const table of TABLES) await freeTable(request, table);
});
test.afterAll(async ({ request }) => {
  for (const table of TABLES) await freeTable(request, table);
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
  await page.setViewportSize({ width: 2700, height: 1400 });
  await page.setContent(
    `<html><body style="margin:0;display:flex;gap:24px;align-items:flex-start;padding:16px;background:#eee;font:14px system-ui">${img(mockupPng, `Mockup: ${name}`)}${img(appPng, 'App (U9)')}</body></html>`,
  );
  await page.locator('body').screenshot({ path: join(OUT_DIR, `${name}.side-by-side.png`) });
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

const STAFF_HEAD = ['Table Order · Staff', 'Kitchen board', 'Sales', 'Ratings', 'Sign out'];
const RATINGS_HEAD = ["Today's ratings ·", 'Score = share of 😊 happy − share of ☹️ unhappy. Only dishes with at least 2 ratings today are ranked.'];
const EVERY_DISH = ['Every rated dish today', 'Counts of each smiley', 'Dish', '😊 Happy', '😐 Neutral', '☹️ Unhappy', 'Ratings'];
const CLOSED = ['My orders', 'This table was closed', 'Thanks for visiting! Your cart and orders have been cleared for the next guests.', 'How was your meal?'];
const FOUR_DISHES = ['Crispy Calamari', 'Chicken Burger', 'Fresh Lemonade', 'Garden Soup', 'Happy', 'Neutral', 'Unhappy', 'Start a new order'];

const cases: Case[] = [
  {
    name: 'ratings-not-enough',
    file: 'ratings.html',
    state: 'not-enough',
    words: [...STAFF_HEAD, ...RATINGS_HEAD, 'Not enough ratings yet', 'Best and worst appear once at least 2 dishes have 2 or more ratings today.', ...EVERY_DISH],
    mockPart: '.s-app',
    size: DESK,
    arrange: async (page, request) => {
      const visitId = await closedVisitViaApi(request, 3, [CALAMARI, COFFEE]);
      await rateViaApi(request, 3, visitId, 'crispy-calamari', 'happy', 'match-phone-01');
      await rateViaApi(request, 3, visitId, 'crispy-calamari', 'happy', 'match-phone-02');
      await rateViaApi(request, 3, visitId, 'iced-coffee', 'happy', 'match-phone-01');
      expect((await ratingsToday(request)).enoughRatings, 'not enough ratings yet in this run').toBe(false);
      await openStaff(page, '/staff/ratings', 'ratings-screen');
      await expect(page.getByTestId('ratings-not-enough')).toBeVisible();
      return { app: page, part: page.getByTestId('staff-shell') };
    },
  },
  {
    name: 'ratings-ratings',
    file: 'ratings.html',
    state: 'ratings',
    words: [...STAFF_HEAD, ...RATINGS_HEAD, '👍 Best today', 'Keep these going', '👎 Worst today', 'Worth a look in the kitchen', 'Crispy Calamari', 'ratings', '+100%', ...EVERY_DISH, '(not ranked)'],
    mockPart: '.s-app',
    size: DESK,
    arrange: async (page, request) => {
      // Crispy Calamari (all happy, +100%) and Iced Coffee get 2 more ratings each, so at least two dishes are
      // ranked whatever ran before; Fresh Lemonade has one (not ranked)
      const visitId = await closedVisitViaApi(request, 3, [CALAMARI, COFFEE, LEMONADE]);
      for (const phone of ['match-phone-03', 'match-phone-04']) await rateViaApi(request, 3, visitId, 'crispy-calamari', 'happy', phone);
      await rateViaApi(request, 3, visitId, 'iced-coffee', 'happy', 'match-phone-03');
      await rateViaApi(request, 3, visitId, 'iced-coffee', 'unhappy', 'match-phone-04');
      await rateViaApi(request, 3, visitId, 'fresh-lemonade', 'neutral', 'match-phone-03');
      await openStaff(page, '/staff/ratings', 'ratings-screen');
      await expect(page.getByTestId('ratings-screen')).toHaveAttribute('data-enough', 'yes');
      return { app: page, part: page.getByTestId('staff-shell') };
    },
  },
  {
    name: 'my-orders-closed-rate',
    file: 'my-orders.html',
    state: 'closed-rate',
    words: [...CLOSED, 'One tap per dish. You can change your mind.', ...FOUR_DISHES],
    mockPart: '.phone',
    size: PHONE,
    arrange: async (_page, request, browser) => {
      const { phone } = await closedPhone(browser, request, 5, [CALAMARI, BURGER, LEMONADE, SOUP]);
      await expect(phone.locator('[data-testid^="rate-row-"]')).toHaveCount(4);
      return { app: phone, part: phone.getByTestId('diner-shell') };
    },
  },
  {
    name: 'my-orders-rated',
    file: 'my-orders.html',
    state: 'rated',
    words: [...CLOSED, 'Thanks! 3 of 4 dishes rated.', ...FOUR_DISHES],
    mockPart: '.phone',
    size: PHONE,
    arrange: async (_page, request, browser) => {
      const { phone } = await closedPhone(browser, request, 5, [CALAMARI, BURGER, LEMONADE, SOUP]);
      await phone.getByTestId('rate-crispy-calamari-happy').click();
      await phone.getByTestId('rate-chicken-burger-unhappy').click();
      await phone.getByTestId('rate-fresh-lemonade-neutral').click();
      await expect(phone.getByTestId('rating-thanks')).toHaveText('Thanks! 3 of 4 dishes rated.');
      return { app: phone, part: phone.getByTestId('diner-shell') };
    },
  },
  {
    name: 'sales-days',
    file: 'sales.html',
    state: 'days',
    words: [
      ...STAFF_HEAD, 'Past visits and sales', "The last 30 days, by the restaurant's local day. A visit counts on the day its table was closed.", 'Takings by day',
      'today is highlighted · the table below has every figure', 'Day by day', 'Newest first. Open a day to see its visits.', 'Day', 'Visits', 'Takings', 'Best sellers',
      'Avg. order to Completed', '· today', 'n/a', '—', '$',
    ],
    mockPart: '.s-app',
    size: DESK,
    arrange: async (page, request) => {
      await closedVisitViaApi(request, 8, [BURGER, COFFEE]);
      await openStaff(page, '/staff/sales', 'sales-screen');
      return { app: page, part: page.getByTestId('staff-shell') };
    },
  },
  {
    name: 'sales-day',
    file: 'sales.html',
    state: 'day',
    words: [...STAFF_HEAD, 'All days', 'visits · $', 'Each table closed on', 'with its bill total.', 'Table', 'Opened', 'Closed', 'Total', '$'],
    mockPart: '.s-app',
    size: DESK,
    arrange: async (page, request) => {
      await closedVisitViaApi(request, 8, [BURGER]);
      await closedVisitViaApi(request, 3, [LEMONADE]);
      const [today] = await salesDays(request);
      await openStaff(page, `/staff/sales/${today.date}`, 'sales-screen');
      await expect(page.getByTestId('sales-day-visits')).toBeVisible();
      return { app: page, part: page.getByTestId('staff-shell') };
    },
  },
  {
    name: 'sales-no-visits',
    file: 'sales.html',
    state: 'no-visits',
    words: [...STAFF_HEAD, 'All days', 'There were no visits that day', 'No table was closed on', 'Back to all days'],
    mockPart: '.s-app',
    size: DESK,
    arrange: async (page, request) => {
      const empty = (await salesDays(request)).find((d) => d.visits === 0);
      expect(empty, 'a day without visits in the last 30 days').toBeTruthy();
      await openStaff(page, `/staff/sales/${empty!.date}`, 'sales-screen');
      await expect(page.getByTestId('sales-no-visits')).toBeVisible();
      return { app: page, part: page.getByTestId('staff-shell') };
    },
  },
];

test.describe('U9 mockup match', () => {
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
      const appPng = await app.screenshot({ animations: 'disabled', fullPage: true });

      await saveSideBySide(page, c.name, mockupPng, appPng);
      if (app !== page) await app.context().close();
    });
  }
});
