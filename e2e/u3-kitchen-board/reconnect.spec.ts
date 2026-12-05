// Reconnecting (U3; US3.1; BR1.6): while the stream is down the board keeps what it shows; on reconnect it
// catches up a placement and a move made in between.
import { expect, test } from '@playwright/test';
import { blockStream, clearBoard, dropStreams, moveOrder, openBoard, placeOrder } from './helpers.ts';

test.describe('U3 reconnect', () => {
  test.beforeEach(async ({ request }) => {
    await clearBoard(request);
  });

  test('the stream dropped and restored catches up a move and a new order made in between', async ({ page, request }) => {
    const order = await placeOrder(request, 1, [['margherita-pizza', 1]]);
    await openBoard(page);
    await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('⏳Pending');

    const unblock = await blockStream(page);
    await dropStreams(request);
    await expect(page.getByTestId('reconnecting-banner')).toBeVisible();
    // the board keeps what it showed
    await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('⏳Pending');

    await moveOrder(request, order.number, 'PENDING', 'PREPARING');
    const missed = await placeOrder(request, 10, [['fresh-lemonade', 1]]);
    // The server holds both changes, while the board, still offline, keeps what it showed.
    const saved = await (await request.get('/api/board')).json();
    expect(saved.tables.find((t: { tableId: number }) => t.tableId === 1).orders[0].status).toBe('PREPARING');
    await expect(page.getByTestId('reconnecting-banner')).toBeVisible();
    await expect(page.getByTestId('staff-shell')).toHaveAttribute('data-live', 'reconnecting');
    await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('⏳Pending');
    await expect(page.getByTestId(`ticket-${missed.number}`)).toHaveCount(0);
    await expect(page.getByTestId('table-card-10')).toHaveAttribute('data-free', 'true');

    await unblock();
    await expect(page.getByTestId('live-state')).toHaveText('Live', { timeout: 4000 });
    await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('🍳Preparing', { timeout: 2000 });
    await expect(page.getByTestId(`ticket-${missed.number}`)).toBeVisible();
    await expect(page.getByTestId('table-card-10')).toHaveAttribute('data-has-new', 'true');
    await expect(page.getByTestId('count-pending')).toHaveText('⏳1 Pending');
    await expect(page.getByTestId('count-preparing')).toHaveText('🍳1 Preparing');
  });
});
