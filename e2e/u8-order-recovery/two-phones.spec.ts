// US6.5 (BR23.1, BR25.3; AC6.5.3, AC6.5.4): two phones at one table; the first answer wins and the other phone
// says "Someone at your table already chose" and what was chosen.
import { expect, test } from '@playwright/test';
import { blockStream, dropStreams } from '../u1-walking-skeleton/helpers.ts';
import { RISOTTO, cleanRecovery, markViaApi, openPhone, placeOrderV2 } from './helpers.ts';

const TABLE = 5;

test.describe('U8 two phones', () => {
  test.describe.configure({ timeout: 60_000 });
  test.beforeEach(async ({ request }) => cleanRecovery(request, [TABLE]));
  test.afterEach(async ({ request }) => cleanRecovery(request, [TABLE]));

  test('one phone swaps; the other says someone already chose and what (AC6.5.4)', async ({ request, browser }) => {
    await placeOrderV2(request, TABLE, [RISOTTO]);
    const first = await openPhone(browser, TABLE);
    const second = await openPhone(browser, TABLE, '/orders');
    await markViaApi(request, 'mushroom-risotto', 'unavailable');
    await expect(first.getByTestId('recovery-sheet')).toBeVisible();
    await expect(second.getByTestId('recovery-sheet')).toBeVisible();

    await first.getByTestId('recovery-swap-chicken-burger').click();
    await expect(first.getByTestId('recovery-sheet')).toHaveCount(0);
    await expect(first.getByTestId('recovery-chosen')).toHaveCount(0);

    const notice = second.getByTestId('recovery-chosen');
    await expect(notice).toContainText('Someone at your table already chose', { timeout: 2000 });
    await expect(notice).toContainText('Mushroom Risotto was swapped for Chicken Burger · Medium. Your order is up to date.');
    await expect(second.getByTestId('recovery-sheet')).toHaveCount(0);
    await expect(second.locator('.u8-orders-label', { hasText: '⇄ Changed' })).toBeVisible();
    await second.getByTestId('recovery-chosen-dismiss').click();
    await expect(notice).toHaveCount(0);
    await first.context().close();
    await second.context().close();
  });

  test('an answer sent after the other phone chose gets the same notice, and nothing changes twice (AC6.5.3)', async ({ request, browser }) => {
    await placeOrderV2(request, TABLE, [RISOTTO]);
    const late = await openPhone(browser, TABLE);
    const [offer] = await markViaApi(request, 'mushroom-risotto', 'unavailable');
    await expect(late.getByTestId('recovery-sheet')).toBeVisible();
    // this phone hears nothing meanwhile, so its sheet still shows the offer when it answers
    await blockStream(late);
    await dropStreams(request);
    const answer = await request.post(`/api/offers/${offer.offerId}/answer`, {
      data: { tableId: TABLE, visitId: (await (await request.get(`/api/tables/${TABLE}`)).json()).currentVisitId, choice: 'swap', itemId: 'chicken-burger' },
    });
    expect(answer.status()).toBe(200);
    await late.getByTestId('recovery-remove').click();
    await expect(late.getByTestId('recovery-chosen')).toContainText('Someone at your table already chose');
    await expect(late.getByTestId('recovery-chosen')).toContainText('Mushroom Risotto was swapped for Chicken Burger · Medium.');
    await late.context().close();
  });
});
