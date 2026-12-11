// BR26.2 (NFR6): the recovery flow by keyboard only. On the board the marks are reached with Tab and pressed with
// Enter; on the phone the sheet takes focus, keeps it inside while open, folds on Escape giving focus to the bar,
// and an answer is sent with Enter.
import { expect, test } from '@playwright/test';
import { RISOTTO, cleanRecovery, markViaApi, openBoard, openPhone, placeOrderV2, tableOrders } from './helpers.ts';

const TABLE = 5;

test.describe('U8 keyboard', () => {
  test.describe.configure({ timeout: 60_000 });
  test.beforeEach(async ({ request }) => cleanRecovery(request, [TABLE]));
  test.afterEach(async ({ request }) => cleanRecovery(request, [TABLE]));

  test('the board\'s mark is reached with Tab and pressed with Enter', async ({ page, request }) => {
    await placeOrderV2(request, TABLE, [RISOTTO]);
    const [order] = await tableOrders(request, TABLE);
    const line = order.lines[0].lineId;
    await openBoard(page);
    const mark = page.getByTestId(`mark-unavailable-${line}`);
    let reached = false;
    for (let i = 0; i < 120 && !reached; i += 1) {
      await page.keyboard.press('Tab');
      reached = await mark.evaluate((el) => el === document.activeElement);
    }
    expect(reached, 'Tab reaches the Unavailable mark').toBe(true);
    await page.keyboard.press('Enter');
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('recovery-toast-title')).toHaveText('Mushroom Risotto marked unavailable');
  });

  test('the sheet takes focus, keeps it inside, folds on Escape and answers with Enter', async ({ request, browser }) => {
    await placeOrderV2(request, TABLE, [RISOTTO]);
    const phone = await openPhone(browser, TABLE);
    await markViaApi(request, 'mushroom-risotto', 'unavailable');
    const sheet = phone.getByTestId('recovery-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('.alt').first()).toBeFocused();

    const inside = () => sheet.evaluate((el) => el.contains(document.activeElement));
    for (let i = 0; i < 8; i += 1) {
      await phone.keyboard.press('Tab');
      expect(await inside(), `Tab ${i + 1} stays in the sheet`).toBe(true);
    }
    for (let i = 0; i < 8; i += 1) {
      await phone.keyboard.press('Shift+Tab');
      expect(await inside(), `Shift+Tab ${i + 1} stays in the sheet`).toBe(true);
    }

    await phone.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    const bar = phone.getByTestId('recovery-fold-bar');
    await expect(bar).toBeFocused();
    await phone.keyboard.press('Enter');
    await expect(sheet).toBeVisible();
    await sheet.getByTestId('recovery-remove').focus();
    await phone.keyboard.press('Enter');
    await expect(sheet).toHaveCount(0);
    const [order] = await tableOrders(request, TABLE);
    expect(order.status).toBe('CANCELLED');
    await phone.context().close();
  });
});
