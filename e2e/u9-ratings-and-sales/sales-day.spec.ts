// U9 Sales screen, one day (US11.2; AC11.2.1, AC11.2.2, BR30.2): the Day link opens /staff/sales/<date> with that
// day's closed visits (Table, Opened, Closed, Total), latest closed first, and "← All days" back. A day with no
// visits says "There were no visits that day"; a date outside the 30 days says it can't be opened.
import { expect, test } from '@playwright/test';
import { BURGER, closedVisitViaApi, freeTable, openStaff, salesDays } from './helpers.ts';

const TABLE = 7;

test.afterAll(async ({ request }) => freeTable(request, TABLE));

test("the Day link opens that day's visits, and \"← All days\" goes back (AC11.2.1)", async ({ page, request }) => {
  await closedVisitViaApi(request, TABLE, [BURGER]);
  const [today] = await salesDays(request);
  await openStaff(page, '/staff/sales', 'sales-screen');
  await page.getByTestId(`sales-day-link-${today.date}`).click();
  await expect(page).toHaveURL(new RegExp(`/staff/sales/${today.date}$`));
  await expect(page.getByTestId('sales-screen')).toHaveAttribute('data-state', 'day');
  await expect(page.getByTestId('staff-nav').getByRole('link', { name: 'Sales' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('sales-day-title')).toContainText(`${today.visits} visit`);
  const rows = page.getByTestId('sales-day-visits').locator('tbody tr');
  await expect(rows).toHaveCount(today.visits);
  // the latest closed visit is first: the one just closed on table 7, with its total
  await expect(rows.first().locator('th')).toHaveText(`Table ${TABLE}`);
  await expect(rows.first().locator('td').nth(2)).toHaveText('$13.50');
  for (const head of ['Table', 'Opened', 'Closed', 'Total']) await expect(page.getByRole('columnheader', { name: head, exact: true })).toBeVisible();

  await page.getByTestId('sales-all-days').click();
  await expect(page).toHaveURL(/\/staff\/sales$/);
  await expect(page.getByTestId('sales-screen')).toHaveAttribute('data-state', 'days');
});

test('a day with no visits says so, with "Back to all days" (AC11.2.2)', async ({ page, request }) => {
  const empty = (await salesDays(request)).find((d) => d.visits === 0);
  test.skip(!empty, 'every one of the last 30 days has a visit in this database');
  await openStaff(page, `/staff/sales/${empty!.date}`, 'sales-screen');
  await expect(page.getByTestId('sales-no-visits')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'There were no visits that day' })).toBeVisible();
  await expect(page.getByTestId('sales-no-visits')).toContainText(/No table was closed on \w{3} \d{1,2} \w{3}\./);
  await page.getByTestId('sales-back-to-days').click();
  await expect(page).toHaveURL(/\/staff\/sales$/);
});

test("a date outside the 30 days, or not a date, can't be opened and leads back to all days (BR29.4)", async ({ page }) => {
  for (const date of ['2020-01-01', 'not-a-date']) {
    await openStaff(page, `/staff/sales/${date}`, 'sales-screen');
    await expect(page.getByTestId('sales-screen')).toHaveAttribute('data-state', 'failed');
    await expect(page.getByTestId('sales-error')).toContainText("That day can't be opened");
    await expect(page.getByTestId('sales-error').getByTestId('sales-all-days')).toBeVisible();
  }
});
