// U6 launching a chef's special (US5.1, US5.2; BR13.1, BR13.5, BR13.6, BR15.2 to BR15.4): staff launch it on
// /staff/specials, the card appears on an open Menu within 2 seconds, the "★ Special" pill scrolls to it; times and
// portions out of range are refused with their messages; a second special while one runs is refused.
import { expect, test } from '@playwright/test';
import { STAFF_STATE_FILE } from '../staff-state.ts';
import { PAVLOVA, TRUFFLE, blockStream, dropStreams, endAnySpecial, freeTable, launchOnScreen, launchViaApi, openSpecials, resetMenu, waitLive } from './helpers.ts';

const TABLE = 5;

test.beforeEach(async ({ request }) => {
  await endAnySpecial(request);
  await resetMenu(request);
  await freeTable(request, TABLE);
});
test.afterEach(async ({ request }) => {
  await endAnySpecial(request);
});

test('a special launched on /staff/specials shows on an open Menu within 2 seconds, and "★ Special" scrolls to it (AC5.1.1, AC5.2.1 to AC5.2.3)', async ({ page, context }) => {
  const diner = await context.newPage();
  await diner.setViewportSize({ width: 390, height: 800 });
  await diner.goto(`/table/${TABLE}`);
  await waitLive(diner);
  await expect(diner.getByTestId('special-card')).toHaveCount(0);
  await expect(diner.getByTestId('pill-special')).toHaveCount(0);

  await openSpecials(page);
  await expect(page.getByRole('heading', { name: "Launch a chef's special" })).toBeVisible();
  await expect(page.getByTestId('special-dishes').getByRole('radio')).toHaveCount(3);
  await page.getByTestId(`special-dish-${TRUFFLE}`).click();
  await expect(page.getByTestId(`special-dish-${TRUFFLE}`)).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('special-launch')).toHaveText('★ Launch Truffle Tagliatelle');
  await page.getByTestId('special-minutes').fill('25');
  await page.getByTestId('special-portions').fill('8');
  await page.getByTestId('special-launch').click();

  const card = diner.getByTestId('special-card');
  await expect(card).toBeVisible({ timeout: 2_000 });
  await expect(page.getByTestId('special-running')).toBeVisible();
  await expect(page.getByTestId('special-running-name')).toHaveText('Truffle Tagliatelle');
  await expect(page.getByTestId('special-portions-left')).toHaveText('8');
  await expect(page.getByTestId('special-ordered')).toHaveText('0');
  await expect(page.getByTestId('special-time-left')).toHaveText(/^2[45]:\d\d$/);

  await expect(card.getByTestId('special-name')).toHaveText('Truffle Tagliatelle');
  await expect(card).toContainText("Chef's special · today only");
  await expect(card).toContainText('$16.00');
  await expect(card.getByTestId('special-left')).toHaveText('🍽8 left');
  await expect(card.getByTestId('special-countdown')).toHaveText(/^⏱2[45]:\d\d left$/);
  await expect(card.getByTestId('special-countdown')).toHaveAttribute('aria-label', /^2[45] minutes left$/);
  // it also stays in its own category (BR13.1)
  await expect(diner.getByTestId('category-mains').getByTestId(`menu-item-${TRUFFLE}`)).toBeVisible();

  const pill = diner.getByTestId('pill-special');
  await expect(diner.getByTestId('category-pills').locator('.pill').first()).toHaveText('★ Special');
  await diner.getByTestId('pill-drinks').click();
  await expect(card).not.toBeInViewport();
  await pill.click();
  await expect(card).toBeInViewport();
  await expect(pill).toHaveAttribute('aria-current', 'true');

  // "+ Add" goes through the Menu's own add path (an options sheet for a dish with options)
  await card.getByTestId('special-add').click();
  await expect(diner.getByTestId('options-sheet')).toBeVisible();
});

test('the highlighted category pill stays on its category when "★ Special" comes and goes (BR13.6)', async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(`/table/${TABLE}`);
  await waitLive(page);
  await page.getByTestId('pill-desserts').click();
  await expect(page.getByTestId('pill-desserts')).toHaveAttribute('aria-current', 'true');
  await page.waitForTimeout(800); // the smooth scroll has settled
  await launchViaApi(request, PAVLOVA, 30, 10);
  await expect(page.getByTestId('pill-special')).toBeVisible();
  await expect(page.getByTestId('pill-desserts')).toHaveAttribute('aria-current', 'true');
  await expect(page.getByTestId('pill-special')).not.toHaveAttribute('aria-current', 'true');
  await endAnySpecial(request);
  await expect(page.getByTestId('pill-special')).toHaveCount(0);
  await expect(page.getByTestId('pill-desserts')).toHaveAttribute('aria-current', 'true');
});

test('a phone offline while the special was launched shows it once it reconnects, without a reload (AC5.2.4)', async ({ page, request }) => {
  await page.goto(`/table/${TABLE}`);
  await waitLive(page);
  const unblock = await blockStream(page);
  await dropStreams(request);
  await expect(page.getByTestId('reconnecting-banner')).toBeVisible();
  await launchViaApi(request, PAVLOVA, 30, 10);
  await page.waitForTimeout(500);
  await expect(page.getByTestId('special-card')).toHaveCount(0);
  await unblock();
  await expect(page.getByTestId('special-card')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('special-name')).toHaveText('Mango Passion Pavlova');
});

test('times and portions out of range are refused with their messages, and nothing is launched (AC5.1.2, AC5.1.3)', async ({ page, request }) => {
  await openSpecials(page);
  await page.getByTestId(`special-dish-${PAVLOVA}`).click();
  await expect(page.getByTestId('special-minutes-hint')).toHaveText('5 to 120 minutes');
  await expect(page.getByTestId('special-portions-hint')).toHaveText('1 to 99');

  await page.getByTestId('special-minutes').fill('3');
  await page.getByTestId('special-portions').fill('100');
  await page.getByTestId('special-launch').click();
  await expect(page.getByTestId('special-minutes-hint')).toHaveText('The time must be 5 to 120 minutes.');
  await expect(page.getByTestId('special-portions-hint')).toHaveText('The portions must be 1 to 99.');
  await expect(page.getByTestId('special-minutes')).toBeFocused();
  await expect(page.getByTestId('special-minutes')).toHaveAttribute('aria-invalid', 'true');

  // fixing one field clears its message as it is typed
  await page.getByTestId('special-minutes').fill('121');
  await expect(page.getByTestId('special-minutes-hint')).toHaveText('The time must be 5 to 120 minutes.');
  await page.getByTestId('special-minutes').fill('120');
  await expect(page.getByTestId('special-minutes-hint')).toHaveText('5 to 120 minutes');
  await page.getByTestId('special-launch').click();
  await expect(page.getByTestId('special-portions')).toBeFocused();

  const res = await request.get('/api/specials');
  expect(((await res.json()) as { running: unknown }).running).toBeNull();
  await expect(page.getByTestId('special-running')).toHaveCount(0);
});

test('a second special while one runs is refused with the running one named, from a second browser (AC5.1.4)', async ({ page, browser, request }) => {
  await openSpecials(page);
  await waitLive(page, 'staff-shell');
  // this screen hears nothing more, as if its connection had dropped (an open stream is ended too)
  await blockStream(page);
  await dropStreams(request);
  await expect(page.getByTestId('staff-shell')).not.toHaveAttribute('data-live', 'live');

  const other = await browser.newContext({ storageState: STAFF_STATE_FILE, baseURL: test.info().project.use.baseURL });
  try {
    await launchOnScreen(await other.newPage(), TRUFFLE, 30, 10);
  } finally {
    await other.close();
  }
  const list = await request.get('/api/specials');
  expect(((await list.json()) as { running: { name: string } | null }).running?.name).toBe('Truffle Tagliatelle');

  await page.getByTestId(`special-dish-${PAVLOVA}`).click();
  await page.getByTestId('special-launch').click();
  const busy = page.getByTestId('specials-busy');
  await expect(busy).toBeVisible();
  await expect(busy).toContainText('Truffle Tagliatelle is already running');
  await expect(busy).toContainText('Only one special runs at a time. Mango Passion Pavlova was not launched.');
  await expect(page.getByTestId('special-running-name')).toHaveText('Truffle Tagliatelle');
});
