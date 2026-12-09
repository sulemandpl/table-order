// U5 calls (US8.1; BR7.1 to BR7.6): "Call the waiter" and "Ask for the bill" from the 🛎 sheet, "Staff are on the
// way" and "✓ Waiting"; a second tap changes nothing; both calls listed for staff; every phone at the table sees it.
import { expect, test } from '@playwright/test';
import { endCalls, freeTable, placeOrderV2 } from './helpers.ts';

const TABLE = 8;

test.beforeEach(async ({ request }) => {
  await endCalls(request);
  await freeTable(request, TABLE);
});
test.afterAll(async ({ request }) => {
  await endCalls(request);
  await freeTable(request, TABLE);
});

test('Call the waiter shows "Staff are on the way" and "✓ Waiting"; a second tap opens no second call', async ({ page, request }) => {
  await placeOrderV2(request, TABLE, [{ itemId: 'garden-soup', quantity: 1 }]);
  await page.goto(`/table/${TABLE}`);
  await page.getByTestId('service-button').click();
  const sheet = page.getByTestId('service-sheet');
  await expect(sheet).toContainText('How can we help?');
  await sheet.getByTestId('call-waiter').click();
  await expect(sheet.getByTestId('call-notice')).toContainText('Staff are on the way');
  await expect(sheet.getByTestId('call-notice')).toContainText("We've let the team know you called the waiter.");
  await expect(sheet.getByTestId('call-waiter-waiting')).toHaveText('✓ Waiting');
  await expect(sheet.getByTestId('call-waiter')).toHaveAttribute('aria-disabled', 'true');
  // aria-disabled keeps the button in the Tab order, so Playwright's own enabled check is skipped to press it again
  await sheet.getByTestId('call-waiter').click({ force: true });
  await expect(sheet.getByTestId('call-waiter-waiting')).toHaveText('✓ Waiting');
  const open = await (await request.get('/api/calls')).json();
  expect(open.calls.filter((c: { tableId: number; type: string }) => c.tableId === TABLE && c.type === 'waiter')).toHaveLength(1);
});

test('both calls are open at once and listed for staff; another phone at the table shows them; Done clears them', async ({ page, browser, request }) => {
  await placeOrderV2(request, TABLE, [{ itemId: 'garden-soup', quantity: 1 }]);
  await page.goto(`/table/${TABLE}`);
  await page.getByTestId('service-button').click();
  await page.getByTestId('call-waiter').click();
  await expect(page.getByTestId('call-waiter-waiting')).toBeVisible();
  await page.getByTestId('call-bill').click();
  await expect(page.getByTestId('call-bill-waiting')).toBeVisible();
  const staff = await (await request.get('/api/calls')).json();
  expect(staff.calls.filter((c: { tableId: number }) => c.tableId === TABLE).map((c: { type: string }) => c.type).sort()).toEqual(['bill', 'waiter']);

  const other = await browser.newPage();
  await other.goto(`/table/${TABLE}`);
  await other.getByTestId('service-button').click();
  await expect(other.getByTestId('call-waiter-waiting')).toBeVisible();
  await expect(other.getByTestId('call-bill-waiting')).toBeVisible();

  await endCalls(request);
  await expect(page.getByTestId('call-waiter-waiting')).toHaveCount(0);
  await expect(other.getByTestId('call-bill-waiting')).toHaveCount(0);
  await other.close();
});

// Bug the tests caught: from a free table the sheet sent an empty visit id and showed the server's
// "visitId is required." instead of saying what to do.
test('regression: a call from a free table changes nothing and says to place an order first', async ({ page }) => {
  await page.goto(`/table/${TABLE}`);
  await page.getByTestId('service-button').click();
  await page.getByTestId('call-waiter').click();
  await expect(page.getByTestId('call-error')).toContainText('Place an order first');
  await expect(page.getByTestId('call-waiter-waiting')).toHaveCount(0);
});
