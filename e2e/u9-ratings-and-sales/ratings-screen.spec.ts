// U9 Ratings screen (US10.2; AC10.2.1 to AC10.2.4, BR28, BR30.1, BR30.4; NFR1): the "Ratings" tab shows today's
// counts per dish and, once at least 2 dishes have 2 or more ratings, "👍 Best today" and "👎 Worst today" with
// each score. A rating saved on any phone shows within 2 seconds without a reload. Signed out, the PIN screen shows.
// The database is shared by the whole run, so counts are checked against what was there before.
import { expect, test } from '@playwright/test';
import { SIGNED_OUT } from '../staff-state.ts';
import { COFFEE, LEMONADE, SOUP, closedVisitViaApi, freeTable, openStaff, rateViaApi, ratingsToday } from './helpers.ts';

const TABLE = 6;

test.afterAll(async ({ request }) => freeTable(request, TABLE));

test('the Ratings tab is in the staff navigation and opens "Today\'s ratings"', async ({ page }) => {
  await page.goto('/staff');
  await page.getByTestId('staff-nav').getByRole('link', { name: 'Ratings' }).click();
  await expect(page).toHaveURL(/\/staff\/ratings$/);
  await expect(page.getByTestId('ratings-screen')).toHaveAttribute('data-state', 'ready');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(/^Today's ratings · \w{3} \d{1,2} \w{3}$/);
  await expect(page.getByTestId('ratings-all')).toBeVisible();
  await expect(page.getByTestId('staff-nav').getByRole('link', { name: 'Ratings' })).toHaveAttribute('aria-current', 'page');
});

test('a rating saved on a phone shows on the open screen within 2 seconds, with its counts (NFR1, BR30.4)', async ({ page, request }) => {
  const visitId = await closedVisitViaApi(request, TABLE, [SOUP, LEMONADE]);
  await openStaff(page, '/staff/ratings', 'ratings-screen');
  const before = (await ratingsToday(request)).dishes.find((d) => d.itemId === 'garden-soup');
  const happy = before?.happy ?? 0;
  const saved = Date.now();
  await rateViaApi(request, TABLE, visitId, 'garden-soup', 'happy', 'screen-phone-001');
  const row = page.getByTestId('ratings-row-garden-soup');
  await expect(row).toBeVisible({ timeout: 2000 });
  await expect(row.locator('td').first()).toHaveText(String(happy + 1), { timeout: 2000 });
  expect(Date.now() - saved).toBeLessThan(2500);
  await expect(row.locator('th')).toHaveText('Garden Soup');
});

test('best and worst appear once 2 dishes have 2 ratings, with scores as percentages (AC10.2.1, AC10.2.2)', async ({ page, request }) => {
  const visitId = await closedVisitViaApi(request, TABLE, [SOUP, COFFEE]);
  for (const phone of ['screen-phone-101', 'screen-phone-102']) {
    await rateViaApi(request, TABLE, visitId, 'garden-soup', 'happy', phone);
    await rateViaApi(request, TABLE, visitId, 'iced-coffee', 'unhappy', phone);
  }
  await openStaff(page, '/staff/ratings', 'ratings-screen');
  await expect(page.getByTestId('ratings-screen')).toHaveAttribute('data-enough', 'yes');
  await expect(page.getByRole('heading', { name: '👍 Best today' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '👎 Worst today' })).toBeVisible();
  const best = page.getByTestId('ratings-best').locator('li');
  const worst = page.getByTestId('ratings-worst').locator('li');
  await expect(best.first()).toContainText(/ratings/);
  await expect(best.first().locator('.score')).toHaveText(/^(\+\d+%|0%|−\d+%)$/);
  await expect(worst.first().locator('.score')).toHaveText(/^(\+\d+%|0%|−\d+%)$/);
  await expect(page.getByTestId('ratings-not-enough')).toHaveCount(0);
  // the words of the table head, not colour, say what each count is
  for (const head of ['Dish', '😊 Happy', '😐 Neutral', '☹️ Unhappy', 'Ratings']) await expect(page.getByRole('columnheader', { name: head, exact: true })).toBeVisible();
});

test.describe('signed out', () => {
  test.use({ storageState: SIGNED_OUT });
  test('/staff/ratings shows the PIN screen, not the figures (BR30.1)', async ({ page }) => {
    await page.goto('/staff/ratings');
    await expect(page.getByTestId('pin-screen')).toBeVisible();
    await expect(page.getByTestId('ratings-screen')).toHaveCount(0);
  });
});
