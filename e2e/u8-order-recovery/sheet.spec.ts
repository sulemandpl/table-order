// US6.2 (BR22.2, BR25.1, BR25.2): the recovery sheet on the diner's phone: the alternatives safe for this phone's
// allergies, the words when nothing fits, several offers one at a time, and folding it into the bar and back.
import { expect, test } from '@playwright/test';
import { PIZZA_MILD, RISOTTO, cleanRecovery, markViaApi, openPhone, placeOrderV2 } from './helpers.ts';

const TABLE = 5;

test.describe('U8 recovery sheet', () => {
  test.describe.configure({ timeout: 60_000 });
  test.beforeEach(async ({ request }) => cleanRecovery(request, [TABLE]));
  test.afterEach(async ({ request }) => cleanRecovery(request, [TABLE]));

  test('shows only the alternatives safe for this phone, and says which were left out (AC6.2.2, AC6.2.3)', async ({ request, browser }) => {
    const { number } = await placeOrderV2(request, TABLE, [RISOTTO]);
    const safe = await openPhone(browser, TABLE, '', ['milk', 'peanuts']);
    const plain = await openPhone(browser, TABLE);
    await markViaApi(request, 'mushroom-risotto', 'unavailable');

    const sheet = safe.getByTestId('recovery-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('role', 'alertdialog');
    await expect(sheet.getByTestId('recovery-title')).toHaveText(`A dish in order #${number} is off`);
    await expect(sheet.getByTestId('recovery-dish')).toContainText('Mushroom Risotto · Medium');
    await expect(sheet.getByTestId('recovery-dish')).toContainText('Unavailable: the kitchen has run out');
    await expect(sheet.getByTestId('recovery-timer')).toHaveText(/^[45]:\d\d$/);
    await expect(sheet.locator('.alt')).toHaveCount(1);
    await expect(sheet.getByTestId('recovery-swap-chicken-burger')).toContainText('Chicken Burger · Medium');
    await expect(sheet.getByTestId('recovery-swap-chicken-burger')).toContainText('Ready in about 15 min · $13.50, $0.50 less');
    await expect(sheet.getByTestId('recovery-filtered')).toHaveText('Dishes with milk or peanuts are left out, as you asked.');
    await expect(sheet.getByTestId('recovery-wait')).toHaveCount(0);
    await expect(sheet.getByTestId('recovery-ifnobody')).toHaveText("If nobody chooses in time, the dish is removed and you won't pay for it.");

    // the other phone at the table has no allergies set: both mains, quickest first
    const other = plain.getByTestId('recovery-sheet');
    await expect(other.locator('.alt .info strong')).toHaveText(['Margherita Pizza · Medium', 'Chicken Burger · Medium']);
    await expect(other.getByTestId('recovery-filtered')).toHaveCount(0);
    await safe.context().close();
    await plain.context().close();
  });

  test('says no other dish fits and offers Keep waiting for a delayed dish (AC6.2.4)', async ({ request, browser }) => {
    const { number } = await placeOrderV2(request, TABLE, [PIZZA_MILD]);
    const phone = await openPhone(browser, TABLE);
    await markViaApi(request, 'margherita-pizza', 'delayed');
    const sheet = phone.getByTestId('recovery-sheet');
    await expect(sheet.getByTestId('recovery-title')).toHaveText(`A dish in order #${number} is running late`);
    await expect(sheet).toContainText('Choose what we do.');
    await expect(sheet.getByTestId('recovery-dish')).toContainText('Margherita Pizza · Mild');
    await expect(sheet.getByTestId('recovery-dish')).toContainText('Delayed: it will take longer than usual');
    await expect(sheet.getByTestId('recovery-none')).toHaveText('No other main is as quick and costs the same or less.');
    await expect(sheet.getByTestId('recovery-wait')).toHaveText('Keep waiting');
    await expect(sheet.getByTestId('recovery-remove')).toHaveText('Remove this dish');
    await expect(sheet.getByTestId('recovery-ifnobody')).toHaveText('If nobody chooses in time, the dish stays on your order.');
    await phone.context().close();
  });

  test('several offers come one at a time, soonest first; ⌄ and Escape fold them into the bar, which opens them again (BR25.1, BR25.2)', async ({ request, browser }) => {
    await placeOrderV2(request, TABLE, [RISOTTO, PIZZA_MILD]);
    const phone = await openPhone(browser, TABLE);
    await markViaApi(request, 'mushroom-risotto', 'unavailable');
    await markViaApi(request, 'margherita-pizza', 'delayed');
    const sheet = phone.getByTestId('recovery-sheet');
    await expect(sheet.getByTestId('recovery-position')).toHaveText('1 of 2');
    await expect(sheet.getByTestId('recovery-dish')).toContainText('Mushroom Risotto');

    await phone.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    const bar = phone.getByTestId('recovery-fold-bar');
    await expect(bar).toContainText('2 dishes to choose');
    await expect(bar.locator('.t')).toHaveText(/^[45]:\d\d$/);
    // the Menu stays usable while folded
    await expect(phone.getByTestId('add-garden-soup')).toBeEnabled();

    await bar.click();
    await expect(sheet).toBeVisible();
    await sheet.getByTestId('recovery-fold').click();
    await expect(sheet).toHaveCount(0);
    await expect(bar).toBeFocused();

    // answering the first shows the second, now alone
    await bar.click();
    await sheet.getByTestId('recovery-remove').click();
    await expect(sheet.getByTestId('recovery-dish')).toContainText('Margherita Pizza · Mild');
    await expect(sheet.getByTestId('recovery-position')).toHaveCount(0);
    await sheet.getByTestId('recovery-fold').click();
    await expect(bar).toContainText('Margherita Pizza is running late: choose what to do');
    await phone.context().close();
  });

  test('My orders shows "Choose by m:ss", which opens the sheet on that dish (BR25.4)', async ({ request, browser }) => {
    await placeOrderV2(request, TABLE, [RISOTTO]);
    const phone = await openPhone(browser, TABLE, '/orders');
    const [offer] = await markViaApi(request, 'mushroom-risotto', 'unavailable');
    await phone.keyboard.press('Escape');
    const choose = phone.getByTestId(`orders-choose-${offer.lineId}`);
    await expect(choose).toHaveText(/^Choose by [45]:\d\d$/);
    await choose.click();
    await expect(phone.getByTestId('recovery-sheet')).toBeVisible();
    await phone.context().close();
  });
});
