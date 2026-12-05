// My orders in the real app (US2.1, US2.2; BR3.1 to BR3.6). Table 10, freed before each test and at the end.
import { expect, test } from '@playwright/test';
import { blockStream, dropStreams, freeTable, moveOrder, placeOrder, waitLive } from './helpers.ts';

const TABLE = 10;

test.beforeEach(async ({ request }) => {
  await freeTable(request, TABLE);
});

test.afterAll(async ({ request }) => {
  await freeTable(request, TABLE);
});

test.describe('U2 My orders', () => {
  test('with no orders it says "No orders yet" and offers the menu', async ({ page }) => {
    await page.goto(`/table/${TABLE}/orders`);
    const empty = page.getByTestId('orders-empty');
    await expect(empty).toContainText('No orders yet');
    await expect(empty).toContainText(`Orders placed at Table ${TABLE} show up here, with their status.`);
    await page.getByTestId('browse-menu').click();
    await expect(page.getByTestId('screen-menu')).toBeVisible();
  });

  test('a placed order shows Pending, then Preparing and Completed live within 2 seconds, newest first', async ({ page, request }) => {
    const first = await placeOrder(request, TABLE, [['garden-soup', 1]]);
    await page.goto(`/table/${TABLE}/orders`);
    await waitLive(page);
    await expect(page.getByTestId('orders-intro')).toHaveText(`Everything ordered at Table ${TABLE} this visit, newest first.`);
    const card = page.getByTestId(`order-${first.number}`);
    await expect(card).toHaveAttribute('data-status', 'PENDING');
    await expect(page.getByTestId(`status-${first.number}`)).toHaveText('⏳Pending');
    await expect(card).toContainText('1 ×Garden Soup');
    await expect(card).toContainText('$5.50');
    await expect(card).toContainText('Placed just now');

    // an order placed from another phone at the table appears at the top, with no refresh
    const second = await placeOrder(request, TABLE, [['iced-coffee', 2]], first.visitId);
    await expect(page.getByTestId(`order-${second.number}`)).toBeVisible({ timeout: 2000 });
    await expect(page.getByTestId('order-list').locator('article').first()).toHaveAttribute('data-testid', `order-${second.number}`);

    const movedAt = Date.now();
    await moveOrder(request, first.number, 'PENDING', 'PREPARING');
    await expect(card).toHaveAttribute('data-status', 'PREPARING', { timeout: 2000 });
    expect(Date.now() - movedAt).toBeLessThan(2000);
    await expect(page.getByTestId(`status-${first.number}`)).toHaveText('🍳Preparing');
    await expect(card).toContainText('The kitchen has started it');
    await expect(page.getByTestId(`cancel-${first.number}`)).toHaveCount(0);
    await expect(page.getByTestId(`progress-${first.number}`).locator('span.on')).toHaveCount(2);

    await moveOrder(request, first.number, 'PREPARING', 'COMPLETED');
    await expect(card).toHaveAttribute('data-status', 'COMPLETED', { timeout: 2000 });
    await expect(card).toContainText('Served');
    await expect(page.getByTestId('orders-announcer')).toHaveText(`Order #${first.number} is now Completed.`);
  });

  test('"Cancel order" cancels a Pending order: "Cancelling…", then Cancelled with no bar and no button', async ({ page, request }) => {
    const placed = await placeOrder(request, TABLE, [['lemon-cheesecake', 1]]);
    await page.goto(`/table/${TABLE}/orders`);
    await waitLive(page);
    await page.route(`**/api/tables/${TABLE}/orders/${placed.number}/cancel`, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      await route.continue();
    });
    const button = page.getByTestId(`cancel-${placed.number}`);
    await expect(button).toHaveAttribute('aria-label', `Cancel order #${placed.number}`);
    await button.click();
    await expect(button).toHaveText('Cancelling…');
    await expect(button).toBeDisabled();
    const card = page.getByTestId(`order-${placed.number}`);
    await expect(card).toHaveAttribute('data-status', 'CANCELLED');
    await expect(page.getByTestId(`status-${placed.number}`)).toHaveText('✕Cancelled');
    await expect(page.getByTestId(`progress-${placed.number}`)).toHaveCount(0);
    await expect(page.getByTestId(`cancel-${placed.number}`)).toHaveCount(0);
    await expect(page.getByRole('heading', { name: `Order #${placed.number}` })).toBeFocused();
  });

  test('a cancel after the kitchen started gives "Order #<n> can\'t be cancelled" and shows Preparing', async ({ page, request }) => {
    const placed = await placeOrder(request, TABLE, [['chicken-burger', 1]]);
    await page.goto(`/table/${TABLE}/orders`);
    await waitLive(page);
    // the phone does not hear the move, so it still offers "Cancel order"
    const unblock = await blockStream(page);
    await dropStreams(request);
    await expect(page.getByTestId('orders-intro')).toHaveText("Showing the last status we received. It updates as soon as you're back online.");
    await moveOrder(request, placed.number, 'PENDING', 'PREPARING');
    await expect(page.getByTestId(`order-${placed.number}`)).toHaveAttribute('data-status', 'PENDING');

    await page.getByTestId(`cancel-${placed.number}`).click();
    const notice = page.getByTestId('orders-notice');
    await expect(notice).toContainText(`Order #${placed.number} can't be cancelled`);
    await expect(notice).toContainText('The kitchen has already started preparing it.');
    await expect(page.getByTestId(`order-${placed.number}`)).toHaveAttribute('data-status', 'PREPARING');
    await expect(page.getByTestId(`cancel-${placed.number}`)).toHaveCount(0);

    await unblock();
    await waitLive(page);
    // back online: the reconnecting note goes, and the notice keeps the intro's place (my-orders.html?state=late-cancel)
    await expect(page.getByTestId('orders-intro')).toHaveCount(0);
    await expect(notice).toBeVisible();
    await expect(page.getByTestId(`order-${placed.number}`)).toHaveAttribute('data-status', 'PREPARING');
  });
});
