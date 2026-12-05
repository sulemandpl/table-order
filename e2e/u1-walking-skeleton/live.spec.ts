// Live updates reach the screens within 2 seconds; the reconnecting banner shows and clears (NFR1, NFR2; C4).
import { expect, test } from '@playwright/test';
import { blockStream, dropStreams, placeOrder, waitLive } from './helpers.ts';

test.describe('U1 live updates', () => {
  test('an order placed through the API, then moved to Preparing, reaches the diner page within 2 seconds', async ({ page, request }) => {
    await page.goto('/table/6');
    await waitLive(page);
    const shell = page.getByTestId('diner-shell');

    const placedAt = Date.now();
    const order = await placeOrder(request, 6, [['margherita-pizza', 1]]);
    await expect(shell).toHaveAttribute('data-last-event', 'order.placed', { timeout: 2000 });
    expect(Date.now() - placedAt).toBeLessThan(2000);

    const movedAt = Date.now();
    const moved = await request.post(`/api/orders/${order.number}/status`, { data: { from: 'PENDING', to: 'PREPARING' } });
    expect(moved.status()).toBe(200);
    await expect(shell).toHaveAttribute('data-last-event', 'order.status_changed', { timeout: 2000 });
    expect(Date.now() - movedAt).toBeLessThan(2000);
  });

  test('the diner reconnecting banner shows while the stream is down and clears on catch-up', async ({ page, request }) => {
    await page.goto('/table/6');
    await waitLive(page);
    const unblock = await blockStream(page);
    await dropStreams(request);
    await expect(page.getByTestId('reconnecting-banner')).toHaveText('⟳Reconnecting… live updates will catch up.');
    await expect(page.getByTestId('diner-shell')).toHaveAttribute('data-live', 'reconnecting');

    // a change made while the phone is offline is caught up on reconnect
    await placeOrder(request, 6, [['garden-soup', 1]]);
    await unblock();
    await expect(page.getByTestId('reconnecting-banner')).toHaveCount(0, { timeout: 2000 });
    await expect(page.getByTestId('diner-shell')).toHaveAttribute('data-last-event', 'order.placed', { timeout: 2000 });
  });

  test('the staff header shows the reconnecting state while down and Live again after', async ({ page, request }) => {
    await page.goto('/staff');
    await waitLive(page, 'staff-shell');
    const unblock = await blockStream(page);
    await dropStreams(request);
    await expect(page.getByTestId('reconnecting-banner')).toContainText('Reconnecting… new orders will appear as soon as the board is back online.');
    await expect(page.getByTestId('live-state')).toHaveText('⟳Reconnecting');
    await unblock();
    await expect(page.getByTestId('live-state')).toHaveText('Live', { timeout: 2000 });
    await expect(page.getByTestId('reconnecting-banner')).toHaveCount(0);
  });
});
