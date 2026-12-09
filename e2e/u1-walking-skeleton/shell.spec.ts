// The diner and staff shells load (US1.1, US5.1; AC1.1.3, NFR9).
import { expect, test } from '@playwright/test';
import { seedCart } from './helpers.ts';

test.describe('U1 shells', () => {
  test('regression: the shells render without a React update loop from the header slot refs', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    for (const path of ['/table/5', '/staff']) {
      await page.goto(path);
      await expect(page.getByTestId('screen-title')).toBeVisible({ timeout: 3000 });
      await page.waitForTimeout(300);
    }
    expect(errors).toEqual([]);
  });

  test('a diner table shows the header, the screen and the bottom tab bar with the cart count', async ({ page }) => {
    await page.goto('/table/5');
    await expect(page.getByTestId('screen-title')).toHaveText('Menu');
    // v2 (U5, C1): the restyled diner header shows 🍽 beside the table name
    await expect(page.getByTestId('table-badge')).toHaveText('🍽Table 5');
    await expect(page.getByTestId('screen-menu')).toBeVisible();
    await expect(page.getByTestId('tab-menu')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('cart-count')).toHaveCount(0);
    await seedCart(page, 5, [['garden-soup', 2], ['iced-coffee', 1]]);
    await expect(page.getByTestId('cart-count')).toContainText('3');

    // the bar is fixed at the bottom of the screen
    const bar = await page.getByTestId('tab-bar').boundingBox();
    const viewport = page.viewportSize()!;
    expect(bar!.y + bar!.height).toBeGreaterThan(viewport.height - 2);

    await page.getByTestId('tab-cart').click();
    await expect(page).toHaveURL(/\/table\/5\/cart$/);
    await expect(page.getByTestId('screen-title')).toHaveText('Your cart');
    await expect(page.getByTestId('tab-cart')).toHaveAttribute('aria-current', 'page');
    await page.getByTestId('tab-orders').click();
    await expect(page.getByTestId('screen-title')).toHaveText('My orders');
    await expect(page.getByTestId('live-state')).toHaveText('Live');
  });

  for (const path of ['/table/99', '/table/abc', '/table/0']) {
    test(`${path} shows "Table not found" with no tab bar and no cart`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: 'Table not found' })).toBeVisible();
      await expect(page.getByText("We couldn't find this table. Check the table number on your table card and try again.")).toBeVisible();
      await expect(page.getByTestId('tab-bar')).toHaveCount(0);
      await expect(page.getByTestId('cart-count')).toHaveCount(0);
    });
  }

  test('/staff shows the staff header with Live', async ({ page }) => {
    await page.goto('/staff');
    await expect(page.getByText('Table Order · Staff')).toBeVisible();
    await expect(page.getByTestId('screen-title')).toHaveText('Kitchen board');
    await expect(page.getByTestId('live-state')).toHaveText('Live');
    await expect(page.getByTestId('live-state').locator('.dot')).toBeVisible();
    await expect(page.getByTestId('screen-board')).toBeVisible();
  });

  test('/staff/tables/3 shows the bill header with the way back to the board', async ({ page }) => {
    await page.goto('/staff/tables/3');
    await expect(page.getByTestId('screen-title')).toHaveText('Table 3 bill');
    await page.getByTestId('back-to-board').click();
    await expect(page).toHaveURL(/\/staff$/);
    await page.goto('/staff/tables/12');
    await expect(page.getByTestId('table-not-found')).toBeVisible();
  });

  test('a 360 px wide phone never needs sideways scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    for (const path of ['/table/5', '/table/5/cart', '/table/5/orders', '/table/99']) {
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });

  test('each page shows within 1 second (NFR9)', async ({ page }) => {
    const pages: Array<[string, string]> = [
      ['/table/5', 'tab-bar'],
      ['/table/5/cart', 'tab-bar'],
      ['/table/5/orders', 'tab-bar'],
      ['/staff', 'staff-header'],
      ['/staff/tables/2', 'staff-header'],
    ];
    for (const [path, testId] of pages) {
      const started = Date.now();
      await page.goto(path);
      await expect(page.getByTestId(testId)).toBeVisible({ timeout: 1000 });
      expect(Date.now() - started, path).toBeLessThan(1000);
    }
  });
});
