// U7 keyboard access (BR20.3; NFR3): the chime switch and each Done are reached with Tab and pressed with Enter or
// Space, with no mouse; each keeps a 44 px touch area; after Done the focus stays on the table. Table 5.
import { expect, test, type Page } from '@playwright/test';
import { cleanTables, openBoard, openCallViaApi, placeOrderV2 } from './helpers.ts';

const TABLE = 5;

test.beforeEach(async ({ request }) => {
  await cleanTables(request, [TABLE]);
});
test.afterAll(async ({ request }) => {
  await cleanTables(request, [TABLE]);
});

/** Presses Tab until the element with this test id has focus (at most `limit` presses). */
async function tabTo(page: Page, testId: string, limit = 80): Promise<void> {
  for (let i = 0; i < limit; i += 1) {
    if (await page.getByTestId(testId).evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Tab never reached ${testId}`);
}

test('the chime switch is reached by Tab and toggled by Enter and Space, with a 44 px touch area', async ({ page }) => {
  await openBoard(page);
  await tabTo(page, 'chime-switch');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('chime-switch')).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByTestId('chime-label')).toHaveText('🔕 Chime muted');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('chime-switch')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('switch', { name: 'Chime on', exact: true })).toBeFocused();
  const box = await page.getByTestId('chime-switch').boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  // the key press allowed sound, so the hint has gone
  await expect(page.getByTestId('chime-hint')).toHaveCount(0);
});

test('each Done is reached by Tab and pressed by Enter; focus moves to the other Done, then to Open bill', async ({ page, request }) => {
  await placeOrderV2(request, TABLE, [{ itemId: 'garden-soup', quantity: 1 }]);
  await openCallViaApi(request, TABLE, 'waiter');
  await openCallViaApi(request, TABLE, 'bill');
  await openBoard(page);
  await expect(page.getByTestId(`calls-${TABLE}`).locator('.call')).toHaveCount(2);

  // a 44 px touch area around the 36 px button (BR20.3)
  const hit = await page.getByTestId(`call-done-${TABLE}-waiter`).evaluate((el) => {
    const before = getComputedStyle(el, '::before');
    return el.getBoundingClientRect().height - 2 * parseFloat(before.top);
  });
  expect(hit).toBeGreaterThanOrEqual(44);

  await tabTo(page, `call-done-${TABLE}-waiter`);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId(`call-${TABLE}-waiter`)).toHaveCount(0, { timeout: 2000 });
  await expect(page.getByTestId(`call-done-${TABLE}-bill`)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId(`calls-${TABLE}`)).toHaveCount(0, { timeout: 2000 });
  await expect(page.getByTestId(`open-bill-${TABLE}`)).toBeFocused();
});
