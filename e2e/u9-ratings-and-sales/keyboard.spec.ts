// U9 keyboard access (BR31.2; NFR6): the rating smileys are reached with Tab, the arrow keys move between a dish's
// smileys and Space picks one; each smiley has a touch area of at least 44 px and says its word. The Sales and
// Ratings tabs, a day's link and "← All days" work with the keyboard only. This spec rates one dish once, so the
// "Not enough ratings yet" state still holds for mockup-match.spec.ts, which runs next.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { CALAMARI, SOUP, closedPhone, freeTable, resetMenu } from './helpers.ts';

const TABLE = 9;

async function tabTo(page: Page, target: Locator, max = 200): Promise<void> {
  for (let i = 0; i < max; i += 1) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('The control was never reached with Tab.');
}

async function isFocused(target: Locator): Promise<boolean> {
  return target.evaluate((el) => el === document.activeElement);
}

test.beforeEach(async ({ request }) => {
  await resetMenu(request);
  await freeTable(request, TABLE);
});
test.afterAll(async ({ request }) => freeTable(request, TABLE));

test('rate a dish with the keyboard only: Tab in, arrows between smileys, Space to pick', async ({ request, browser }) => {
  const { phone } = await closedPhone(browser, request, TABLE, [SOUP, CALAMARI]);
  try {
    const happy = phone.getByTestId('rate-garden-soup-happy');
    const neutral = phone.getByTestId('rate-garden-soup-neutral');
    const unhappy = phone.getByTestId('rate-garden-soup-unhappy');
    await tabTo(phone, happy);
    await phone.keyboard.press('ArrowRight');
    expect(await isFocused(neutral)).toBe(true);
    await phone.keyboard.press('ArrowLeft');
    await phone.keyboard.press('ArrowLeft');
    expect(await isFocused(unhappy)).toBe(true); // wraps round
    await phone.keyboard.press('ArrowRight');
    await phone.keyboard.press('ArrowRight');
    expect(await isFocused(neutral)).toBe(true);
    await phone.keyboard.press('Space');
    await expect(neutral).toHaveAttribute('aria-pressed', 'true');
    await expect(phone.getByTestId('rating-thanks')).toHaveText('Thanks! 1 of 2 dishes rated.');

    // each smiley: a 44 px touch area and its word, so the choice never rests on colour
    for (const button of [happy, neutral, unhappy]) {
      const box = await button.boundingBox();
      expect(box).not.toBeNull();
      expect(Math.round(box!.height)).toBeGreaterThanOrEqual(44);
      expect(Math.round(box!.width)).toBeGreaterThanOrEqual(44);
    }
    await expect(neutral).toHaveAccessibleName('Garden Soup, Neutral');
    await expect(neutral).toContainText('Neutral');
  } finally {
    await phone.context().close();
  }
});

test('Sales and Ratings with the keyboard only: the tabs, a day and "← All days"', async ({ page, browserName }) => {
  // Build and Test: the staff tabs and the day links are links, and WebKit moves Tab to links only when Safari's
  // "Press Tab to highlight each item" is on, which a test cannot set (as in the whole-journey tests). Checked in
  // Chromium and Google Chrome.
  test.skip(browserName === 'webkit', 'WebKit Tab skips links unless the Safari setting is on');
  await page.goto('/staff');
  await expect(page.getByTestId('staff-shell')).toHaveAttribute('data-live', 'live');
  const sales = page.getByTestId('staff-tab-sales');
  await tabTo(page, sales);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/staff\/sales$/);
  await expect(page.getByTestId('sales-screen')).toHaveAttribute('data-state', 'days');

  const firstDay = page.getByTestId('sales-days').locator('tbody tr').first().getByRole('link');
  await tabTo(page, firstDay);
  const box = await firstDay.boundingBox();
  expect(Math.round(box!.height)).toBeGreaterThanOrEqual(44);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/staff\/sales\/\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByTestId('sales-screen')).toHaveAttribute('data-state', /^(day|failed)$/);

  const back = page.getByTestId('sales-all-days');
  await tabTo(page, back);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/staff\/sales$/);

  await tabTo(page, page.getByTestId('staff-tab-ratings'));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/staff\/ratings$/);
  await expect(page.getByTestId('ratings-screen')).toHaveAttribute('data-state', 'ready');
});
