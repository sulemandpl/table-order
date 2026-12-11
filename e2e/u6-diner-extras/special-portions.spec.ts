// U6 portions of a special (US5.3; BR13.3, BR13.7, BR13.8): an order lowers "N left" on every open Menu; an order
// for more than are left is refused with the server's words and places nothing; the last portions end it.
import { expect, test } from '@playwright/test';
import { PAVLOVA, currentVisit, endAnySpecial, freeTable, launchViaApi, openSpecials, placeOrderV2, resetMenu, seedCartV2, setAllergies, waitLive } from './helpers.ts';

const TABLES = [5, 6];

test.beforeEach(async ({ request }) => {
  await endAnySpecial(request);
  await resetMenu(request);
  for (const id of TABLES) await freeTable(request, id);
});
test.afterEach(async ({ request }) => {
  await endAnySpecial(request);
  for (const id of TABLES) await freeTable(request, id);
});

test('portions drop on two tables, too many are refused with the server message, and the last portions end it (AC5.3.1 to AC5.3.4)', async ({ page, context, request }) => {
  await launchViaApi(request, PAVLOVA, 30, 3);
  await page.goto('/table/5');
  await setAllergies(page, []);
  const other = await context.newPage();
  await other.goto('/table/6');
  await waitLive(page);
  await waitLive(other);
  for (const p of [page, other]) await expect(p.getByTestId('special-left')).toHaveText('🍽3 left');

  // table 5 orders one through the card and the Cart
  await page.getByTestId('special-add').click();
  await expect(page.getByTestId('cart-count')).toContainText('1');
  await page.getByTestId('tab-cart').click();
  await page.getByTestId('place-order').click();
  await expect(page.getByTestId('order-placed')).toBeVisible();
  await page.getByTestId('tab-menu').click();
  for (const p of [page, other]) await expect(p.getByTestId('special-left')).toHaveText('🍽2 left', { timeout: 2_000 });

  // table 6 asks for 3 of the 2 left: refused, nothing placed, the cart kept
  await seedCartV2(other, 6, [{ itemId: PAVLOVA, quantity: 3 }]);
  await other.getByTestId('tab-cart').click();
  await other.getByTestId('place-order').click();
  const notice = other.getByTestId('cart-notice');
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('Only 2 Mango Passion Pavlova are left');
  await expect(notice).toContainText('Nothing was placed. Lower the quantity to 2 or fewer and press Place order again.');
  await expect(other.getByTestId('cart-lines').locator('li.line')).toHaveCount(1);
  await expect(other.getByTestId('order-placed')).toHaveCount(0);

  // the staff screen counts what was ordered
  const staff = await context.newPage();
  await openSpecials(staff);
  await expect(staff.getByTestId('special-portions-left')).toHaveText('2');
  await expect(staff.getByTestId('special-ordered')).toHaveText('1');

  // the last 2 go through another table's order: the special ends everywhere
  await placeOrderV2(request, 5, [{ itemId: PAVLOVA, quantity: 2 }], await currentVisit(request, 5));
  await expect(page.getByTestId('special-card')).toHaveCount(0, { timeout: 2_000 });
  await expect(page.getByTestId('pill-special')).toHaveCount(0);
  await expect(staff.getByTestId('special-launch')).toBeVisible();
  await expect(staff.getByTestId('specials-status')).toHaveText('Mango Passion Pavlova has ended.');
});
