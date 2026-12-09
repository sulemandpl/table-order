// The Table bill screen in the browser (U4; US4.1, US4.2; BR3.1 to BR3.5, BR4.2): the bill with a cancelled
// order left off, "Close table" disabled while an order is open, a free table, and the dialog's Cancel and Escape.
import { expect, test } from '@playwright/test';
import { cancelOrder, completeOrder, currentVisitId, freeTable, moveOrder, openBill, placeOrder } from './helpers.ts';

const TABLES = [2, 3, 4];

test.beforeEach(async ({ request }) => {
  for (const id of TABLES) await freeTable(request, id);
});
test.afterAll(async ({ request }) => {
  for (const id of TABLES) await freeTable(request, id);
});

test.describe('Table bill', () => {
  test('lists two orders with their lines and subtotals, leaves the cancelled one off, and totals them', async ({ page, request }) => {
    const first = await placeOrder(request, 2, [['chicken-burger', 1], ['sparkling-water', 1]]);
    const second = await placeOrder(request, 2, [['garden-soup', 2]], first.visitId);
    const dropped = await placeOrder(request, 2, [['margherita-pizza', 3]], first.visitId);
    await cancelOrder(request, 2, dropped.number);
    await completeOrder(request, first.number);
    await completeOrder(request, second.number);

    await openBill(page, 2);
    await expect(page.getByTestId('screen-title')).toHaveText('Table 2 bill');
    await expect(page.getByTestId('back-to-board')).toBeVisible();
    await expect(page.getByTestId('screen-bill')).toHaveAttribute('data-state', 'ready-to-close');

    const firstCard = page.getByTestId(`bill-order-${first.number}`);
    await expect(firstCard.getByRole('heading')).toHaveText(`Order #${first.number}`);
    // v2 (U5, BR3.2, F4): lines placed without choices get each dish's default options, shown under the name
    await expect(firstCard.getByRole('row')).toHaveText([/Item\s*Qty\s*Price\s*Amount/, /Chicken Burger\s*Mild\s*1\s*\$13\.50\s*\$13\.50/, /Sparkling Water\s*Small\s*1\s*\$3\.00\s*\$3\.00/, /Subtotal\s*\$16\.50/]);
    await expect(page.getByTestId(`bill-order-subtotal-${second.number}`)).toHaveText('$11.00');
    await expect(page.getByTestId(`bill-order-${dropped.number}`)).toHaveCount(0);
    await expect(page.getByTestId('bill-total')).toHaveText('$27.50');
    await expect(page.getByTestId('bill-summary-rows')).toContainText(`Order #${first.number}$16.50`);
    await expect(page.getByTestId('bill-cancelled-note')).toHaveText('Cancelled orders are left off the bill.');
    await expect(page.getByTestId('bill-finished')).toHaveText(/Every order is finished\./);
    await expect(page.getByTestId('close-table')).toBeEnabled();
  });

  test('"Close table" is disabled with the "Still open" box while an order is open, and the bill keeps up live', async ({ page, request }) => {
    const pending = await placeOrder(request, 3, [['lemon-cheesecake', 2], ['iced-coffee', 1]]);
    const preparing = await placeOrder(request, 3, [['chicken-burger', 2]], pending.visitId);
    await moveOrder(request, preparing.number, 'PENDING', 'PREPARING');

    await openBill(page, 3);
    await expect(page.getByTestId('screen-bill')).toHaveAttribute('data-state', 'open-orders');
    await expect(page.getByTestId(`bill-order-status-${pending.number}`)).toHaveText(/Pending · still open/);
    await expect(page.getByTestId(`bill-order-status-${preparing.number}`)).toHaveText(/Preparing · still open/);
    await expect(page.getByTestId('still-open').getByRole('listitem')).toHaveText([
      `Order #${pending.number} is Pending`,
      `Order #${preparing.number} is Preparing`,
    ]);
    await expect(page.getByTestId('close-table')).toBeDisabled();
    await expect(page.getByTestId('close-reason')).toHaveText('You can close the table once every order is Completed or Cancelled.');

    // live: the kitchen finishes both, and the bill becomes ready without a refresh
    await completeOrder(request, pending.number);
    await moveOrder(request, preparing.number, 'PREPARING', 'COMPLETED');
    await expect(page.getByTestId('screen-bill')).toHaveAttribute('data-state', 'ready-to-close');
    await expect(page.getByTestId('still-open')).toHaveCount(0);
    await expect(page.getByTestId('close-table')).toBeEnabled();
  });

  test('a free table says there is nothing to close', async ({ page }) => {
    await openBill(page, 4);
    await expect(page.getByTestId('screen-bill')).toHaveAttribute('data-state', 'nothing-to-close');
    await expect(page.getByTestId('bill-empty')).toContainText('No orders this visit');
    await expect(page.getByTestId('bill-empty')).toContainText('Table 4 is free. Its bill fills in as soon as a diner orders.');
    await expect(page.getByTestId('bill-total')).toHaveText('$0.00');
    await expect(page.getByTestId('close-table')).toBeDisabled();
    await expect(page.getByTestId('close-reason')).toHaveText('There is nothing to close: the table has no orders.');
    await page.getByTestId('bill-back-to-board').click();
    await expect(page).toHaveURL(/\/staff$/);
  });

  test("the dialog's Cancel and Escape leave the table open, and focus returns to Close table", async ({ page, request }) => {
    const order = await placeOrder(request, 2, [['chicken-burger', 1], ['sparkling-water', 1]]);
    await completeOrder(request, order.number);
    await openBill(page, 2);

    await page.getByTestId('close-table').click();
    const dialog = page.getByRole('alertdialog', { name: 'Close Table 2?' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('The bill of $16.50 is archived and Table 2 is reset for the next diner. Phones open at the table are cleared.');
    await expect(page.getByTestId('confirm-cancel')).toBeFocused();
    // focus is trapped inside the dialog
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('confirm-close')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('confirm-cancel')).toBeFocused();

    await page.getByTestId('confirm-cancel').click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId('close-table')).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId('close-table')).toBeFocused();
    expect(await currentVisitId(request, 2)).toBe(order.visitId);
  });

  test('an all-cancelled table shows $0.00 and can be closed', async ({ page, request }) => {
    const order = await placeOrder(request, 3, [['iced-coffee', 2]]);
    await cancelOrder(request, 3, order.number);
    await openBill(page, 3);
    await expect(page.getByTestId('screen-bill')).toHaveAttribute('data-state', 'all-cancelled');
    await expect(page.locator('[data-testid^="bill-order-"]')).toHaveCount(0);
    await expect(page.getByTestId('bill-total')).toHaveText('$0.00');
    await expect(page.getByTestId('bill-finished')).toContainText('Every order is finished.');
    await expect(page.getByTestId('close-table')).toBeEnabled();
  });

  test('stops every animation and transition under reduced motion', async ({ page, request }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const order = await placeOrder(request, 2, [['garden-soup', 1]]);
    await completeOrder(request, order.number);
    await openBill(page, 2);
    const motion = await page.getByTestId(`bill-order-${order.number}`).evaluate((card) => {
      const style = getComputedStyle(card);
      return { animation: style.animationName, transition: style.transitionDuration };
    });
    expect(motion.animation).toBe('none');
    expect(motion.transition).toBe('0s');
  });
});
