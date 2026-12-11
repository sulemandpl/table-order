// US6.5 (BR23.3; AC6.5.1, AC6.5.2): when nobody chooses within 5 minutes the server settles the offer: an
// unavailable dish is removed (not charged), a delayed one stays. The 5 minutes pass through Recovery's test clock.
import { expect, test } from '@playwright/test';
import { COFFEE, PIZZA_MILD, RISOTTO, cleanRecovery, markViaApi, openBoard, openPhone, passFiveMinutes, placeOrderV2, tableOrders } from './helpers.ts';

const TABLE = 5;

test.describe('U8 nobody chooses', () => {
  test.describe.configure({ timeout: 60_000 });
  test.beforeEach(async ({ request }) => cleanRecovery(request, [TABLE]));
  test.afterEach(async ({ request }) => cleanRecovery(request, [TABLE]));

  test('after 5 minutes an unavailable dish is removed and the sheet goes, on the phone and the board (AC6.5.1)', async ({ page, request, browser }) => {
    const { number } = await placeOrderV2(request, TABLE, [RISOTTO, COFFEE]);
    const phone = await openPhone(browser, TABLE, '/orders');
    await openBoard(page);
    const [offer] = await markViaApi(request, 'mushroom-risotto', 'unavailable');
    await expect(phone.getByTestId('recovery-sheet')).toBeVisible();
    await expect(page.getByTestId(`asked-${offer.lineId}`)).toBeVisible();

    const pass = await passFiveMinutes(request);
    expect(pass.settled).toEqual([offer.offerId]);
    await expect(phone.getByTestId('recovery-sheet')).toHaveCount(0);
    await expect(phone.getByTestId(`orders-label-${offer.lineId}`)).toHaveText('✕ Removed: unavailable');
    await expect(page.getByTestId(`asked-${offer.lineId}`)).toHaveCount(0);
    const [order] = await tableOrders(request, TABLE);
    expect(order.number).toBe(number);
    expect(order.lines.map((line) => [line.itemId, line.state, line.removedReason])).toEqual([
      ['mushroom-risotto', 'removed', 'unavailable'],
      ['iced-coffee', 'active', null],
    ]);
    await phone.context().close();
  });

  test('after 5 minutes a delayed dish stays on the order (AC6.5.2)', async ({ request, browser }) => {
    await placeOrderV2(request, TABLE, [PIZZA_MILD]);
    const phone = await openPhone(browser, TABLE);
    const [offer] = await markViaApi(request, 'margherita-pizza', 'delayed');
    await expect(phone.getByTestId('recovery-sheet')).toBeVisible();
    expect((await passFiveMinutes(request)).settled).toEqual([offer.offerId]);
    await expect(phone.getByTestId('recovery-sheet')).toHaveCount(0);
    await expect(phone.getByTestId('recovery-fold-bar')).toHaveCount(0);
    const [order] = await tableOrders(request, TABLE);
    expect(order.lines.map((line) => line.state)).toEqual(['active']);
    await phone.context().close();
  });
});
