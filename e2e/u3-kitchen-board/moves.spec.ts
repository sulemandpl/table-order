// Moving orders (U3; US3.2; BR2.1 to BR2.4): Pending to Preparing to Completed, two boards racing on one order,
// a diner's cancel reaching the board live, and a refused move.
import { expect, test } from '@playwright/test';
import { cancelOrder, clearBoard, moveOrder, openBoard, placeOrder } from './helpers.ts';

test.describe('U3 moving orders', () => {
  test.beforeEach(async ({ request }) => {
    await clearBoard(request);
  });

  test('Pending to Preparing to Completed, with only the forward move offered', async ({ page, request }) => {
    const order = await placeOrder(request, 3, [['chicken-burger', 2]]);
    await openBoard(page);
    const ticket = page.getByTestId(`ticket-${order.number}`);
    const move = page.getByTestId(`move-${order.number}`);

    await expect(move).toHaveText('Start preparing →');
    await expect(move).toHaveAttribute('aria-label', `Start preparing order #${order.number}`);
    await move.click();
    await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('🍳Preparing');
    await expect(page.getByTestId(`ticket-new-${order.number}`)).toHaveCount(0);
    await expect(page.getByTestId('table-card-3')).toHaveAttribute('data-has-new', 'false');
    await expect(move).toHaveText('Mark completed ✓');
    await expect(move).toBeFocused();

    await move.click();
    await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('✓Completed');
    await expect(move).toHaveCount(0);
    await expect(ticket.locator('button')).toHaveCount(0);
    await expect(page.getByTestId(`ticket-heading-${order.number}`)).toBeFocused();
    await expect(page.getByTestId('count-pending')).toHaveText('⏳0 Pending');
    await expect(page.getByTestId('count-preparing')).toHaveText('🍳0 Preparing');

    const board = await (await request.get('/api/board')).json();
    const saved = board.tables.find((t: { tableId: number }) => t.tableId === 3).orders[0];
    expect(saved.status).toBe('COMPLETED');
  });

  test('"Moving…" shows while the request is out, and a second press sends nothing', async ({ page, request }) => {
    const order = await placeOrder(request, 3, [['garden-soup', 1]]);
    await openBoard(page);
    let posts = 0;
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/orders/*/status', async (route) => {
      posts += 1;
      await held;
      await route.continue();
    });
    const move = page.getByTestId(`move-${order.number}`);
    await move.click();
    await expect(move).toHaveText('Moving…');
    await expect(move).toBeDisabled();
    await move.click({ force: true });
    release();
    await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('🍳Preparing');
    expect(posts).toBe(1);
  });

  test('two boards racing on one order: the loser sees "Order #n was already moved" and the real status', async ({ browser, request }) => {
    const order = await placeOrder(request, 5, [['iced-coffee', 2]]);
    const winnerContext = await browser.newContext();
    const loserContext = await browser.newContext();
    const winner = await winnerContext.newPage();
    const loser = await loserContext.newPage();
    try {
      await openBoard(winner);
      await openBoard(loser);
      // The loser's press reaches the server just after the winner's: hold it until the winner has moved.
      await loser.route('**/api/orders/*/status', async (route) => {
        await winner.getByTestId(`move-${order.number}`).click();
        await expect(winner.getByTestId(`ticket-status-${order.number}`)).toHaveText('🍳Preparing');
        await route.continue();
      });
      await loser.getByTestId(`move-${order.number}`).click();

      const toast = loser.getByTestId('board-toast');
      await expect(toast).toBeVisible();
      await expect(toast).toHaveAttribute('role', 'alert');
      await expect(loser.getByTestId('board-toast-title')).toHaveText(`Order #${order.number} was already moved`);
      await expect(toast).toContainText('Another staff screen moved it to Preparing first. This board now shows its current status.');
      await expect(loser.getByTestId(`ticket-status-${order.number}`)).toHaveText('🍳Preparing');
      await expect(loser.getByTestId(`move-${order.number}`)).toHaveText('Mark completed ✓');
      // gone after 6 seconds
      await expect(toast).toHaveCount(0, { timeout: 8000 });
    } finally {
      await winnerContext.close();
      await loserContext.close();
    }
  });

  test("a diner's cancel greys the ticket out live; moving it then says the diner cancelled it", async ({ page, request }) => {
    const order = await placeOrder(request, 7, [['vanilla-ice-cream', 1]]);
    await openBoard(page);
    await cancelOrder(request, 7, order.number);
    const ticket = page.getByTestId(`ticket-${order.number}`);
    await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('✕Cancelled', { timeout: 2000 });
    await expect(ticket).toHaveClass(/cxl/);
    await expect(ticket.locator('button')).toHaveCount(0);
    await expect(page.getByTestId('table-card-7')).toHaveAttribute('data-has-new', 'false');

    // a cancel the board has not heard of yet: the move is refused with the current status
    const second = await placeOrder(request, 7, [['iced-coffee', 1]], order.visitId);
    await expect(page.getByTestId(`ticket-${second.number}`)).toBeVisible({ timeout: 2000 });
    await page.route('**/api/orders/*/status', async (route) => {
      await cancelOrder(request, 7, second.number);
      await route.continue();
    });
    await page.getByTestId(`move-${second.number}`).click();
    await expect(page.getByTestId('board-toast-title')).toHaveText(`Order #${second.number} was cancelled by the diner`);
    await expect(page.getByTestId(`ticket-status-${second.number}`)).toHaveText('✕Cancelled');
  });

  test('another refusal shows the server sentence and reloads the board', async ({ page, request }) => {
    const order = await placeOrder(request, 2, [['sparkling-water', 1]]);
    await openBoard(page);
    // The server refuses this board's move with ORDER_NOT_FOUND; the board shows the sentence and loads again.
    await page.route('**/api/orders/*/status', (route) =>
      route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: { code: 'ORDER_NOT_FOUND', message: 'This order does not exist.' } }) }),
    );
    await moveOrder(request, order.number, 'PENDING', 'PREPARING');
    await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('🍳Preparing', { timeout: 2000 });
    await page.getByTestId(`move-${order.number}`).click();
    await expect(page.getByTestId('board-toast-title')).toHaveText('This order does not exist.');
    await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('🍳Preparing');
  });

  test("regression: a move's late answer never moves the order back behind a later change", async ({ page, request }) => {
    const order = await placeOrder(request, 8, [['garden-soup', 1]]);
    await openBoard(page);
    // This board's move reaches the server and succeeds (Preparing), but its answer is held back until
    // another screen has completed the order and this board has heard that live.
    await page.route('**/api/orders/*/status', async (route) => {
      const response = await route.fetch();
      await moveOrder(request, order.number, 'PREPARING', 'COMPLETED');
      await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('✓Completed', { timeout: 2000 });
      await route.fulfill({ response });
    });
    await page.getByTestId(`move-${order.number}`).click();
    await expect(page.getByTestId(`move-${order.number}`)).toHaveCount(0);
    // the late 200 (Preparing) has been handled: the ticket keeps Completed
    await expect(page.getByTestId(`ticket-heading-${order.number}`)).toBeFocused();
    await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('✓Completed');
    expect((await (await request.get('/api/board')).json()).tables[7].orders[0].status).toBe('COMPLETED');
  });

  test('keyboard: after a lost race (STATUS_CONFLICT) focus lands on the ticket, not the page', async ({ page, request }) => {
    const order = await placeOrder(request, 6, [['iced-coffee', 1]]);
    await openBoard(page);
    await page.route('**/api/orders/*/status', async (route) => {
      await moveOrder(request, order.number, 'PENDING', 'PREPARING');
      await route.continue();
    });
    await page.getByTestId(`move-${order.number}`).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('board-toast-title')).toHaveText(`Order #${order.number} was already moved`);
    const next = page.getByTestId(`move-${order.number}`);
    await expect(next).toHaveText('Mark completed ✓');
    await expect(next).toBeFocused();
  });

  test('regression: keyboard: after a refused move focus lands on the ticket, not the page', async ({ page, request }) => {
    const order = await placeOrder(request, 7, [['crispy-calamari', 1]]);
    await openBoard(page);
    await page.route('**/api/orders/*/status', (route) =>
      route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: { code: 'ORDER_NOT_FOUND', message: 'This order does not exist.' } }) }),
    );
    await page.getByTestId(`move-${order.number}`).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('board-toast-title')).toHaveText('This order does not exist.');
    await expect(page.getByTestId(`move-${order.number}`)).toBeFocused();
  });
});
