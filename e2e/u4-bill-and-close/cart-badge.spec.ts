// The carried-over finding R-04 from U2's review: the Cart tab badge must count the same items as the Cart's
// "Total · N items", leaving out a sold-out line, as cart.html draws it (4, not 5).
import { expect, test } from '@playwright/test';
import { freeTable, resetMenu, seedCart, setSoldOut, waitLive } from './helpers.ts';

const TABLE = 6;

test.beforeEach(async ({ request }) => {
  await resetMenu(request);
  await freeTable(request, TABLE);
});

test.afterEach(async ({ request }) => {
  await resetMenu(request);
  await freeTable(request, TABLE);
});

test.describe('Cart tab badge (R-04)', () => {
  test("regression: the Cart badge leaves out a sold-out line, as the Cart's total does", async ({ page, request }) => {
    await setSoldOut(request, 'mushroom-risotto', true);
    await page.goto(`/table/${TABLE}/cart`);
    await seedCart(page, TABLE, [
      ['tomato-bruschetta', 1],
      ['margherita-pizza', 1],
      ['fresh-lemonade', 2],
      ['mushroom-risotto', 1],
    ]);
    await waitLive(page);
    await expect(page.getByTestId('line-mushroom-risotto')).toHaveAttribute('data-sold-out', 'true');
    await expect(page.getByText('Total · 4 items')).toBeVisible();
    await expect(page.getByTestId('cart-count')).toHaveText(/^4/);
  });

  test('the badge follows a live sold-out change both ways', async ({ page, request }) => {
    await page.goto(`/table/${TABLE}`);
    await seedCart(page, TABLE, [
      ['garden-soup', 2],
      ['mushroom-risotto', 1],
    ]);
    await waitLive(page);
    await expect(page.getByTestId('cart-count')).toHaveText(/^3/);

    await setSoldOut(request, 'mushroom-risotto', true);
    await expect(page.getByTestId('cart-count')).toHaveText(/^2/);

    await setSoldOut(request, 'mushroom-risotto', false);
    await expect(page.getByTestId('cart-count')).toHaveText(/^3/);
  });

  test('a cart whose only line is sold out shows no badge', async ({ page, request }) => {
    await setSoldOut(request, 'iced-coffee', true);
    await page.goto(`/table/${TABLE}`);
    await seedCart(page, TABLE, [['iced-coffee', 2]]);
    await waitLive(page);
    await expect(page.getByTestId('menu-item-iced-coffee')).toHaveAttribute('data-sold-out', 'true');
    await expect(page.getByTestId('cart-count')).toHaveCount(0);
  });
});
