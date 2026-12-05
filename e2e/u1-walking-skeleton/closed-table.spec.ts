// The closed-table reset (US4.3: AC4.3.1, AC4.3.2, AC4.3.3), with the test-hook close standing in for Billing.
import { expect, test } from '@playwright/test';
import { blockStream, closeTable, dropStreams, placeOrder, seedCart, waitLive } from './helpers.ts';

test.describe('U1 closed-table reset', () => {
  test('an open table page shows "This table was closed" with an empty cart within 2 seconds', async ({ page, request }) => {
    await placeOrder(request, 7, [['chicken-burger', 1]]);
    await page.goto('/table/7');
    await seedCart(page, 7, [['garden-soup', 1], ['iced-coffee', 1]]);
    await waitLive(page);
    await expect(page.getByTestId('cart-count')).toContainText('2');

    const closedAt = Date.now();
    await closeTable(request, 7);
    await expect(page.getByRole('heading', { name: 'This table was closed' })).toBeVisible({ timeout: 2000 });
    expect(Date.now() - closedAt).toBeLessThan(2000);
    await expect(page.getByTestId('cart-count')).toHaveCount(0);
    await expect(page.getByTestId('screen-menu')).toHaveCount(0);

    // still empty after a refresh, and "Start a new order" goes back to the menu
    await page.reload();
    await expect(page.getByTestId('table-closed')).toBeVisible();
    await expect(page.getByTestId('cart-count')).toHaveCount(0);
    await page.getByTestId('start-new-order').click();
    await expect(page.getByTestId('table-closed')).toHaveCount(0);
    await expect(page.getByTestId('screen-menu')).toBeVisible();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('table-order:cart:7') ?? 'null'));
    expect(stored).toMatchObject({ lines: [], visitId: null, submissionKey: null, closedNotice: false });
  });

  test('a page opened after the close starts with an empty cart and no closed message', async ({ browser, request }) => {
    await placeOrder(request, 7, [['garden-soup', 1]]);
    await closeTable(request, 7);
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto('/table/7/orders');
    await expect(page.getByTestId('screen-orders')).toBeVisible();
    await expect(page.getByTestId('table-closed')).toHaveCount(0);
    await expect(page.getByTestId('cart-count')).toHaveCount(0);
    await context.close();
  });

  test('a phone that was offline when the table closed shows the closed state when it reconnects', async ({ page, request }) => {
    await placeOrder(request, 8, [['garden-soup', 1]]);
    await page.goto('/table/8');
    await seedCart(page, 8, [['iced-coffee', 3]]);
    await waitLive(page);
    const unblock = await blockStream(page);
    await dropStreams(request);
    await expect(page.getByTestId('reconnecting-banner')).toBeVisible();
    await closeTable(request, 8);
    await expect(page.getByTestId('table-closed')).toHaveCount(0);
    await unblock();
    await expect(page.getByTestId('table-closed')).toBeVisible({ timeout: 2000 });
    await expect(page.getByTestId('cart-count')).toHaveCount(0);
  });
});
