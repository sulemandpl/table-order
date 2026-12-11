// U6 a special ending (US5.4; BR13.4, BR13.9, BR15.6): "End special now" takes the card off every Menu and a Cart
// line holding it reads "No longer available", left out of the total; the countdown reaching 0:00 hides the card
// on its own (the browser clock is moved on with Playwright's page.clock).
import { expect, test } from '@playwright/test';
import { TRUFFLE, endAnySpecial, endOnScreen, freeTable, launchViaApi, openSpecials, resetMenu, seedCartV2, setAllergies, waitLive } from './helpers.ts';

const TABLE = 5;

test.beforeEach(async ({ request }) => {
  await endAnySpecial(request);
  await resetMenu(request);
  await freeTable(request, TABLE);
});
test.afterEach(async ({ request }) => {
  await endAnySpecial(request);
  await freeTable(request, TABLE);
});

test('"End special now" takes the card away, and a Cart line holding it reads "No longer available", not in the total (AC5.4.1 to AC5.4.3)', async ({ page, context, request }) => {
  await launchViaApi(request, TRUFFLE, 30, 10);
  await page.goto(`/table/${TABLE}`);
  await setAllergies(page, []);
  await expect(page.getByTestId('special-card')).toBeVisible();
  await seedCartV2(page, TABLE, [
    { itemId: TRUFFLE, quantity: 1, choiceIds: ['spice:mild'] },
    { itemId: 'crispy-calamari', quantity: 1 },
  ]);
  await page.getByTestId('tab-cart').click();
  await waitLive(page);
  await expect(page.getByTestId('cart-total')).toHaveText('$24.00');

  const staff = await context.newPage();
  await openSpecials(staff);
  await staff.getByTestId('special-end').click();
  const dialog = staff.getByTestId('end-dialog');
  await expect(dialog.getByRole('heading')).toHaveText('End Truffle Tagliatelle now? It leaves every Menu at once.');
  await expect(staff.getByTestId('end-keep')).toBeFocused();
  await staff.keyboard.press('Escape'); // "Keep running"
  await expect(dialog).toHaveCount(0);
  await expect(staff.getByTestId('special-running')).toBeVisible();
  await endOnScreen(staff);
  await expect(staff.getByTestId('specials-status')).toHaveText('Truffle Tagliatelle has ended.');

  const line = page.getByTestId('cart-lines').locator(`li[data-item="${TRUFFLE}"]`);
  await expect(line).toHaveAttribute('data-gone', 'true', { timeout: 2_000 });
  await expect(line).toContainText('Truffle Tagliatelle');
  await expect(line).toContainText('No longer available');
  await expect(line).toContainText('Not in your total');
  await expect(line.getByRole('button', { name: 'Remove Truffle Tagliatelle' })).toBeVisible();
  await expect(page.getByTestId('cart-total')).toHaveText('$8.00');
  // an ordinary dish never reads "No longer available"
  await expect(page.getByTestId('cart-lines').locator('li[data-item="crispy-calamari"]')).toHaveAttribute('data-gone', 'false');

  await page.getByTestId('tab-menu').click();
  await expect(page.getByTestId('category-pills')).toBeVisible();
  await expect(page.getByTestId('special-card')).toHaveCount(0);
  await expect(page.getByTestId('pill-special')).toHaveCount(0);
  await expect(page.getByTestId(`menu-item-${TRUFFLE}`)).toHaveCount(0);
});

test('the countdown reaching 0:00 hides the card and its pill (AC5.4.4)', async ({ page, request }) => {
  await page.clock.install();
  await launchViaApi(request, TRUFFLE, 5, 10);
  await page.goto(`/table/${TABLE}`);
  const card = page.getByTestId('special-card');
  await expect(card).toBeVisible();
  await expect(card.getByTestId('special-countdown')).toHaveText(/^⏱[45]:\d\d left$/);
  await expect(page.getByTestId('pill-special')).toBeVisible();

  await page.clock.fastForward('04:00');
  await expect(card.getByTestId('special-countdown')).toHaveText(/^⏱[01]:\d\d left$/);
  await page.clock.fastForward('01:05');
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId('pill-special')).toHaveCount(0);
  await expect(page.getByTestId('category-pills').locator('.pill').first()).toHaveText('Starters');
});
