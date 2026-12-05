// Close table end to end (U4; US4.2, US4.3; BR2.1, BR2.2, BR3.5, BR3.6, BR4.1): a real close returns to the
// board, where the table is Free; an open diner phone resets within 2 seconds; a placement that lands while the
// dialog is open keeps the table open and is named.
import { expect, test } from '@playwright/test';
import { completeOrder, currentVisitId, freeTable, openBill, placeOrder, seedCart, waitLive } from './helpers.ts';

const TABLES = [2, 5];

test.beforeEach(async ({ request }) => {
  for (const id of TABLES) await freeTable(request, id);
});
test.afterAll(async ({ request }) => {
  for (const id of TABLES) await freeTable(request, id);
});

test.describe('Close table', () => {
  test('a real close returns to the board, where the table shows Free, and resets an open diner phone within 2 seconds', async ({
    page,
    browser,
    request,
  }) => {
    // A diner phone at Table 5 that ordered and still has something in its cart.
    const phoneContext = await browser.newContext({ viewport: { width: 390, height: 800 } });
    const phone = await phoneContext.newPage();
    try {
      await phone.goto('/table/5');
      await waitLive(phone);
      const order = await placeOrder(request, 5, [['garden-soup', 1]]);
      await seedCart(phone, 5, [['iced-coffee', 1]]);
      await waitLive(phone);
      await completeOrder(request, order.number);
      await phone.goto('/table/5/orders');
      await waitLive(phone);
      await expect(phone.getByText(`Order #${order.number}`)).toBeVisible();

      await openBill(page, 5);
      await page.getByTestId('close-table').click();
      await page.getByTestId('confirm-close').click();
      const closedAt = Date.now();

      await expect(page).toHaveURL(/\/staff$/);
      await expect(page.getByTestId('table-card-5')).toContainText('Free');

      await expect(phone.getByTestId('table-closed')).toBeVisible({ timeout: 2000 });
      expect(Date.now() - closedAt).toBeLessThan(2500);
      await expect(phone.getByText('This table was closed')).toBeVisible();
      await expect(phone.getByTestId('cart-count')).toHaveCount(0);

      // a refresh shows it empty: nothing in the cart and no orders
      await phone.reload();
      await waitLive(phone);
      await expect(phone.getByTestId('cart-count')).toHaveCount(0);
      await phone.goto('/table/5/orders');
      await waitLive(phone);
      await expect(phone.getByText(`Order #${order.number}`)).toHaveCount(0);
      expect(await currentVisitId(request, 5)).toBeNull();
    } finally {
      await phoneContext.close();
    }
  });

  test('a placement that lands while the dialog is open keeps the table open and is named', async ({ page, request }) => {
    const first = await placeOrder(request, 2, [['chicken-burger', 1], ['sparkling-water', 1]]);
    await completeOrder(request, first.number);
    await openBill(page, 2);

    await page.getByTestId('close-table').click();
    await expect(page.getByRole('alertdialog', { name: 'Close Table 2?' })).toBeVisible();
    const late = await placeOrder(request, 2, [['vanilla-ice-cream', 2]], first.visitId);
    await page.getByTestId('confirm-close').click();

    const alert = page.getByTestId('close-refused');
    await expect(alert).toBeVisible();
    await expect(alert).toHaveAttribute('role', 'alert');
    await expect(alert).toContainText("Table 2 wasn't closed");
    await expect(alert).toContainText(`New order #${late.number} arrived just now and is still Pending. The table stays open.`);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(page.getByTestId(`bill-order-${late.number}`)).toBeVisible();
    await expect(page.getByTestId('close-table')).toBeDisabled();
    await expect(page).toHaveURL(/\/staff\/tables\/2$/);
    expect(await currentVisitId(request, 2)).toBe(first.visitId);
  });

  test('"Close table" reads "Closing…" and is disabled while the request is out', async ({ page, request }) => {
    const order = await placeOrder(request, 2, [['garden-soup', 1]]);
    await completeOrder(request, order.number);
    await openBill(page, 2);

    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/tables/2/close', async (route) => {
      await held;
      await route.continue();
    });
    await page.getByTestId('close-table').click();
    await page.getByTestId('confirm-close').click();
    await expect(page.getByTestId('confirm-close')).toHaveText('Closing…');
    await expect(page.getByTestId('confirm-close')).toBeDisabled();
    await expect(page.getByTestId('close-table')).toHaveText('Closing…');
    release();
    await expect(page).toHaveURL(/\/staff$/);
  });
});
