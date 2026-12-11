// US6.3 (BR23.1, BR23.2, BR24.3, BR25.5): the diner swaps the dish; the ticket, My orders and the table bill show
// "⇄ Changed" with the dish it replaced, and the total is never higher.
import { expect, test } from '@playwright/test';
import { COFFEE, RISOTTO, cleanRecovery, markFromBoard, openBoard, openPhone, placeOrderV2, tableOrders } from './helpers.ts';

const TABLE = 5;

test.describe('U8 swap', () => {
  test.describe.configure({ timeout: 60_000 });
  test.beforeEach(async ({ request }) => cleanRecovery(request, [TABLE]));
  test.afterEach(async ({ request }) => cleanRecovery(request, [TABLE]));

  test('a swap shows "⇄ Changed" on the ticket, My orders and the bill, and the total is not higher (AC6.3.1 to AC6.3.3)', async ({ page, request, browser }) => {
    const { number } = await placeOrderV2(request, TABLE, [RISOTTO, COFFEE]);
    const [before] = await tableOrders(request, TABLE);
    const phone = await openPhone(browser, TABLE, '/orders');
    await openBoard(page);
    await markFromBoard(page, before.lines[0].lineId, 'unavailable');

    const sheet = phone.getByTestId('recovery-sheet');
    await sheet.getByTestId('recovery-swap-chicken-burger').click();
    await expect(sheet).toHaveCount(0);

    const [after] = await tableOrders(request, TABLE);
    const changed = after.lines.find((line) => line.state === 'changed')!;
    expect(changed.itemId).toBe('chicken-burger');
    expect(after.subtotalCents).toBeLessThanOrEqual(before.subtotalCents);

    // kitchen board: the new line, changed, with the dish it replaced; the table is no longer asked
    await expect(page.getByTestId(`line-changed-${changed.lineId}`)).toHaveText('⇄ Changed');
    await expect(page.getByTestId(`line-was-${changed.lineId}`)).toHaveText('was Mushroom Risotto');
    await expect(page.getByTestId(`ticket-${number}`)).not.toContainText('Asked table');

    // My orders
    await expect(phone.getByTestId(`orders-label-${changed.lineId}`)).toHaveText('⇄ Changed');
    await expect(phone.getByTestId(`orders-inplace-${changed.lineId}`)).toHaveText('in place of Mushroom Risotto, which ran out');
    await expect(phone.getByTestId(`order-${number}`)).not.toContainText('Mushroom Risotto ·');

    // the table bill
    await page.goto(`/staff/tables/${TABLE}`);
    const card = page.getByTestId(`bill-order-${number}`);
    await expect(card).toContainText('Chicken Burger');
    await expect(card).toContainText('⇄ Changed');
    await expect(card).toContainText('was Mushroom Risotto ($14.00)');
    await expect(page.getByTestId(`bill-order-subtotal-${number}`)).toHaveText('$18.00');
    await phone.context().close();
  });
});
