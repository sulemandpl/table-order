// The Kitchen board (U3; US3.1; BR1.1 to BR1.5): 10 cards, live arrival highlighted within 2 seconds, the
// counts, table.closed, and the 1024 px layout.
import { expect, test } from '@playwright/test';
import { arrangeMockupBoard, clearBoard, moveOrder, openBoard, placeOrder } from './helpers.ts';
import { closeTable } from '../u1-walking-skeleton/helpers.ts';

test.describe('U3 kitchen board', () => {
  test.beforeEach(async ({ request }) => {
    await clearBoard(request);
  });

  test('shows 10 table cards in order, every one Free with "No orders this visit."', async ({ page }) => {
    await openBoard(page);
    const cards = page.locator('[data-testid^="table-card-"]');
    await expect(cards).toHaveCount(10);
    for (let id = 1; id <= 10; id += 1) {
      const card = cards.nth(id - 1);
      await expect(card).toHaveAttribute('data-testid', `table-card-${id}`);
      await expect(card.getByRole('heading', { level: 2 })).toHaveText(`Table ${id}`);
      await expect(card).toContainText('Free');
      await expect(card).toContainText('No orders this visit.');
    }
    await expect(page.getByTestId('count-pending')).toHaveText('⏳0 Pending');
    await expect(page.getByTestId('count-preparing')).toHaveText('🍳0 Preparing');
  });

  test('an order placed from a diner table appears highlighted as New within 2 seconds, and is announced', async ({ page, request }) => {
    await openBoard(page);
    const placedAt = Date.now();
    const order = await placeOrder(request, 4, [['margherita-pizza', 1], ['fresh-lemonade', 2]]);
    const ticket = page.getByTestId(`ticket-${order.number}`);
    await expect(ticket).toBeVisible({ timeout: 2000 });
    expect(Date.now() - placedAt).toBeLessThan(2000);

    const card = page.getByTestId('table-card-4');
    await expect(card).toHaveAttribute('data-has-new', 'true');
    await expect(card).toHaveClass(/has-new/);
    await expect(ticket).toHaveClass(/new/);
    await expect(page.getByTestId(`ticket-new-${order.number}`)).toHaveText('★New');
    await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('⏳Pending');
    await expect(ticket).toContainText('1×Margherita Pizza');
    await expect(ticket).toContainText('2×Fresh Lemonade');
    await expect(page.getByTestId('table-total-4')).toHaveText('$20.00');
    await expect(page.getByTestId('open-bill-4')).toHaveAttribute('href', '/staff/tables/4');
    await expect(page.getByTestId('board-announcer')).toHaveText(`New order #${order.number} at Table 4`);
  });

  test('every Pending order stays New after a refresh; tickets are newest first and the counts follow', async ({ page, request }) => {
    const first = await placeOrder(request, 6, [['garden-soup', 1]]);
    const visit = (await (await request.get('/api/tables/6')).json()).currentVisitId as string;
    const second = await placeOrder(request, 6, [['iced-coffee', 1]], visit);
    const third = await placeOrder(request, 8, [['crispy-calamari', 1]]);
    await moveOrder(request, third.number, 'PENDING', 'PREPARING');

    await openBoard(page);
    await page.reload();
    await expect(page.getByTestId('table-card-6')).toBeVisible();
    const numbers = await page.getByTestId('table-card-6').locator('.tick h3').allTextContents();
    expect(numbers).toEqual([`#${second.number}`, `#${first.number}`]);
    await expect(page.getByTestId(`ticket-new-${first.number}`)).toBeVisible();
    await expect(page.getByTestId(`ticket-new-${second.number}`)).toBeVisible();
    await expect(page.getByTestId(`ticket-new-${third.number}`)).toHaveCount(0);
    await expect(page.getByTestId('table-card-8')).toHaveAttribute('data-has-new', 'false');
    await expect(page.getByTestId('count-pending')).toHaveText('⏳2 Pending');
    await expect(page.getByTestId('count-preparing')).toHaveText('🍳1 Preparing');

    // a live move updates the counts with no refresh
    await moveOrder(request, first.number, 'PENDING', 'PREPARING');
    await expect(page.getByTestId('count-pending')).toHaveText('⏳1 Pending', { timeout: 2000 });
    await expect(page.getByTestId('count-preparing')).toHaveText('🍳2 Preparing');
  });

  test('a closed table empties to Free live', async ({ page, request }) => {
    await placeOrder(request, 9, [['garden-soup', 1]]);
    await openBoard(page);
    await expect(page.getByTestId('table-card-9')).toHaveAttribute('data-free', 'false');
    await closeTable(request, 9);
    await expect(page.getByTestId('table-card-9')).toHaveAttribute('data-free', 'true', { timeout: 2000 });
    await expect(page.getByTestId('table-card-9')).toContainText('No orders this visit.');
  });

  test('at 1024 px the board shows four cards per row with no sideways scrolling', async ({ page, request }) => {
    await arrangeMockupBoard(request);
    await page.setViewportSize({ width: 1024, height: 768 });
    await openBoard(page);
    const tops = await Promise.all(
      [1, 2, 3, 4, 5].map(async (id) => (await page.getByTestId(`table-card-${id}`).boundingBox())!.y),
    );
    expect(tops[1]).toBe(tops[0]);
    expect(tops[2]).toBe(tops[0]);
    expect(tops[3]).toBe(tops[0]);
    expect(tops[4]).toBeGreaterThan(tops[0]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('a board that cannot load says so, and "Try again" loads it', async ({ page }) => {
    let fail = true;
    await page.route('**/api/board', (route) => (fail ? route.fulfill({ status: 500, body: '{"error":{"code":"INTERNAL_ERROR","message":"Boom."}}' }) : route.continue()));
    await page.goto('/staff');
    await expect(page.getByTestId('board-error')).toContainText("We couldn't load the board");
    fail = false;
    await page.getByTestId('board-retry').click();
    await expect(page.getByTestId('table-card-10')).toBeVisible();
    await expect(page.getByTestId('board-error')).toHaveCount(0);
  });
});
