// US6.4 (BR23.1, BR25.5): the diner removes the dish (the last dish cancels the order) or keeps waiting for a
// delayed one; the line's words follow on My orders, the bill and the board.
import { expect, test } from '@playwright/test';
import { COFFEE, PIZZA_MILD, RISOTTO, cleanRecovery, markViaApi, openBoard, openPhone, placeOrderV2, tableOrders } from './helpers.ts';

const TABLE = 5;

test.describe('U8 remove or keep waiting', () => {
  test.describe.configure({ timeout: 60_000 });
  test.beforeEach(async ({ request }) => cleanRecovery(request, [TABLE]));
  test.afterEach(async ({ request }) => cleanRecovery(request, [TABLE]));

  test('Remove this dish takes it off at $0.00: "✕ Removed: unavailable" on My orders and "not charged" on the bill (AC6.4.1)', async ({ page, request, browser }) => {
    const { number } = await placeOrderV2(request, TABLE, [RISOTTO, COFFEE]);
    const phone = await openPhone(browser, TABLE, '/orders');
    const [offer] = await markViaApi(request, 'mushroom-risotto', 'unavailable');
    await phone.getByTestId('recovery-sheet').getByTestId('recovery-remove').click();
    await expect(phone.getByTestId('recovery-sheet')).toHaveCount(0);
    await expect(phone.getByTestId(`orders-label-${offer.lineId}`)).toHaveText('✕ Removed: unavailable');
    await expect(phone.getByTestId(`order-line-${number}-${offer.lineId}`)).toContainText('$0.00');
    await page.goto(`/staff/tables/${TABLE}`);
    await expect(page.getByTestId(`bill-order-${number}`)).toContainText('✕ Removed: unavailable · not charged');
    await expect(page.getByTestId(`bill-order-subtotal-${number}`)).toHaveText('$4.50');
    await phone.context().close();
  });

  test('removing the last dish cancels the order (AC6.4.2)', async ({ request, browser }) => {
    const { number } = await placeOrderV2(request, TABLE, [RISOTTO]);
    const phone = await openPhone(browser, TABLE, '/orders');
    await markViaApi(request, 'mushroom-risotto', 'unavailable');
    await phone.getByTestId('recovery-remove').click();
    await expect(phone.getByTestId(`status-${number}`)).toContainText('Cancelled');
    const [order] = await tableOrders(request, TABLE);
    expect(order.status).toBe('CANCELLED');
    await phone.context().close();
  });

  test('Keep waiting keeps a delayed dish; the board stops asking the table (AC6.4.3)', async ({ page, request, browser }) => {
    const { number } = await placeOrderV2(request, TABLE, [PIZZA_MILD]);
    const phone = await openPhone(browser, TABLE);
    await openBoard(page);
    const [offer] = await markViaApi(request, 'margherita-pizza', 'delayed');
    await expect(page.getByTestId(`asked-${offer.lineId}`)).toBeVisible();
    await phone.getByTestId('recovery-wait').click();
    await expect(phone.getByTestId('recovery-sheet')).toHaveCount(0);
    await expect(page.getByTestId(`asked-${offer.lineId}`)).toHaveCount(0);
    await expect(page.getByTestId(`mark-delayed-${offer.lineId}`)).toHaveAttribute('aria-pressed', 'false');
    const [order] = await tableOrders(request, TABLE);
    expect(order.number).toBe(number);
    expect(order.lines.map((line) => line.state)).toEqual(['active']);
    await phone.context().close();
  });
});
