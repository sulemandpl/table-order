// U9 Sales screen, the days (US11.1; AC11.1.1 to AC11.1.4, BR29, BR30.1 to BR30.3): the "Sales" tab shows "Past
// visits and sales": the "Takings by day" chart (an image whose figures are all in the table) above the "Day by
// day" table of the last 30 local days, newest first, today marked in words. A table closed while the page is open
// is counted on today's row without a reload; an open table is never counted. Signed out, the PIN screen shows.
// The database is shared by the whole run, so figures are checked against what was there before.
import { expect, test } from '@playwright/test';
import { SIGNED_OUT } from '../staff-state.ts';
import { BURGER, COFFEE, closeVisit, freeTable, openStaff, placeOrderV2, salesDays } from './helpers.ts';

const TABLE = 7;

test.beforeEach(async ({ request }) => freeTable(request, TABLE));
test.afterAll(async ({ request }) => freeTable(request, TABLE));

test('the Sales tab shows the chart and 30 days, newest first, today marked in words (AC11.1.1)', async ({ page, request }) => {
  await page.goto('/staff');
  await page.getByTestId('staff-nav').getByRole('link', { name: 'Sales' }).click();
  await expect(page).toHaveURL(/\/staff\/sales$/);
  await expect(page.getByTestId('sales-screen')).toHaveAttribute('data-state', 'days');
  await expect(page.getByRole('heading', { name: 'Past visits and sales' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Takings by day' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Bar chart of takings for the last 30 days; the same figures are in the table below.' })).toBeVisible();
  await expect(page.getByTestId('sales-bar-today')).toHaveCount(1);

  const days = await salesDays(request);
  const rows = page.getByTestId('sales-days').locator('tbody tr');
  await expect(rows).toHaveCount(30);
  await expect(rows.first()).toHaveAttribute('data-testid', `sales-row-${days[0].date}`);
  await expect(rows.first().locator('th')).toHaveText(/· today$/);
  await expect(rows.nth(1).locator('th')).not.toHaveText(/today/);
  for (const head of ['Day', 'Visits', 'Takings', 'Best sellers', 'Avg. order to Completed']) await expect(page.getByRole('columnheader', { name: head, exact: true })).toBeVisible();
  // a day with no visits says so in words
  const empty = days.find((d) => d.visits === 0);
  if (empty) {
    const row = page.getByTestId(`sales-row-${empty.date}`);
    await expect(row.getByTestId('sales-takings')).toHaveText('$0.00');
    await expect(row.getByTestId('sales-sellers')).toHaveText('—');
    await expect(row.getByTestId('sales-average')).toHaveText('n/a');
  }
});

test('a table closed while the page is open is counted on today without a reload; an open table is not (AC11.1.2, AC11.1.4)', async ({ page, request }) => {
  await openStaff(page, '/staff/sales', 'sales-screen');
  const [today] = await salesDays(request);
  const row = page.getByTestId(`sales-row-${today.date}`);
  await expect(row.getByTestId('sales-visits')).toHaveText(String(today.visits));

  await placeOrderV2(request, TABLE, [BURGER, COFFEE]); // open: not counted
  await page.waitForTimeout(500);
  await expect(row.getByTestId('sales-visits')).toHaveText(String(today.visits));

  await closeVisit(request, TABLE);
  await expect(row.getByTestId('sales-visits')).toHaveText(String(today.visits + 1), { timeout: 2000 });
  const cents = today.takingsCents + 1350 + 450;
  await expect(row.getByTestId('sales-takings')).toHaveText(`$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
});

test.describe('signed out', () => {
  test.use({ storageState: SIGNED_OUT });
  test('/staff/sales and a day page show the PIN screen, not the figures (BR30.1)', async ({ page }) => {
    for (const path of ['/staff/sales', '/staff/sales/2026-12-01']) {
      await page.goto(path);
      await expect(page.getByTestId('pin-screen')).toBeVisible();
      await expect(page.getByTestId('sales-screen')).toHaveCount(0);
    }
  });
});
