// The Menu and the Cart in the real app (US1.1 to US1.4; BR1.1 to BR1.6, BR2.1 to BR2.5, BR1.3).
// Tables 1 and 2; nothing is placed here.
import { expect, test } from '@playwright/test';
import { resetMenu, scrollsSideways, seedCart, setSoldOut, waitLive } from './helpers.ts';

test.afterEach(async ({ request }) => {
  await resetMenu(request);
});

test.describe('U2 Menu and Cart', () => {
  test('the menu shows the 4 categories in order, and a pill scrolls to its category and fills', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/table/1');
    const headings = page.locator('[data-testid^="category-"] h2');
    await expect(headings).toHaveText(['Starters', 'Mains', 'Desserts', 'Drinks']);
    await expect(page.getByTestId('category-starters').locator('article')).toHaveCount(3);
    await expect(page.getByTestId('menu-item-tomato-bruschetta')).toContainText('Grilled bread, ripe tomatoes, basil and olive oil.');
    await expect(page.getByTestId('menu-item-tomato-bruschetta')).toContainText('$6.50');

    const pills = page.getByTestId('category-pills').getByRole('link');
    await expect(pills).toHaveText(['Starters', 'Mains', 'Desserts', 'Drinks']);
    await expect(page.getByTestId('pill-starters')).toHaveAttribute('aria-current', 'true');

    await page.getByTestId('pill-mains').click();
    await expect(page.getByTestId('pill-mains')).toHaveAttribute('aria-current', 'true');
    await expect(page.getByTestId('pill-starters')).toHaveAttribute('aria-current', 'false');
    await expect(page.getByRole('heading', { name: 'Mains' })).toBeFocused();
    // the heading ends just under the sticky pill bar, which stays on screen
    await expect
      .poll(async () => {
        const header = await page.getByTestId('diner-header').boundingBox();
        const section = await page.getByTestId('category-mains').boundingBox();
        return header && section ? Math.abs(section.y - (header.y + header.height)) : 999;
      })
      .toBeLessThan(6);
    await expect(page.getByTestId('category-pills')).toBeInViewport();

    // scrolling by hand moves the filled pill; the end of the list fills the last one
    await page.mouse.wheel(0, 5000);
    await expect(page.getByTestId('pill-drinks')).toHaveAttribute('aria-current', 'true');
    await page.mouse.wheel(0, -10000);
    await expect(page.getByTestId('pill-starters')).toHaveAttribute('aria-current', 'true');
  });

  test('"+ Add" updates the card, the Cart badge and the "View cart" bar, and is announced', async ({ page }) => {
    await page.goto('/table/1');
    await expect(page.getByTestId('cart-summary')).toHaveCount(0);
    // The first add is a key press, so the focus check below means the same in every browser:
    // WebKit (Safari) never focuses a button on a mouse click, while Chromium does.
    await page.getByTestId('add-crispy-calamari').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('in-cart-crispy-calamari')).toHaveText('✓ 1 in cart');
    await expect(page.getByTestId('cart-count')).toContainText('1');
    await expect(page.getByTestId('cart-summary-meta')).toHaveText('1 item · $8.00');
    await expect(page.getByTestId('menu-announcer')).toHaveText('Crispy Calamari added. 1 item in cart.');
    await expect(page.getByTestId('add-crispy-calamari')).toBeFocused();

    await page.getByTestId('add-crispy-calamari').click();
    // v2 (U5, BR3.4): Fresh Lemonade now has options and opens the options sheet, so a dish without options is used
    await page.getByTestId('add-vanilla-ice-cream').click();
    await expect(page.getByTestId('in-cart-crispy-calamari')).toHaveText('✓ 2 in cart');
    await expect(page.getByTestId('cart-summary-meta')).toHaveText('3 items · $20.50');
    await expect(page.getByTestId('cart-count')).toContainText('3');

    await page.getByTestId('view-cart').click();
    await expect(page).toHaveURL(/\/table\/1\/cart$/);
    await expect(page.getByTestId('qty-crispy-calamari')).toHaveText('2');
    await expect(page.getByTestId('cart-total')).toHaveText('$20.50');
  });

  test('an item marked sold out by staff shows "Sold out" on an open menu within 2 seconds, and comes back', async ({ page, request }) => {
    await page.goto('/table/1');
    await waitLive(page);
    const card = page.getByTestId('menu-item-garden-soup');
    await expect(card).toHaveAttribute('data-sold-out', 'false');

    const markedAt = Date.now();
    await setSoldOut(request, 'garden-soup', true);
    await expect(card).toHaveAttribute('data-sold-out', 'true', { timeout: 2000 });
    expect(Date.now() - markedAt).toBeLessThan(2000);
    await expect(page.getByTestId('add-garden-soup')).toBeDisabled();
    await expect(page.getByTestId('add-garden-soup')).toHaveText('⊘ Sold out');
    await expect(page.getByTestId('add-garden-soup')).toHaveAttribute('aria-label', 'Garden Soup is sold out');

    await setSoldOut(request, 'garden-soup', false);
    await expect(page.getByTestId('add-garden-soup')).toHaveText('+ Add', { timeout: 2000 });
    await expect(page.getByTestId('add-garden-soup')).toBeEnabled();
  });

  // v2 (U5, BR3.4, BR3.5): a dish with options (Fresh Lemonade) keeps "+ Add" on at 20, because it opens the options
  // sheet for a new line; the "off at 20" check now uses dishes without options (Vanilla Ice Cream, Garden Soup).
  test('the stepper changes the line and the total at once, stops at 20 and removes the line at 1', async ({ page }) => {
    await page.goto('/table/2');
    await seedCart(page, 2, [['vanilla-ice-cream', 19], ['garden-soup', 1]]);
    await page.goto('/table/2/cart');
    await expect(page.getByTestId('cart-total')).toHaveText('$91.00');
    await expect(page.getByTestId('cart-items')).toHaveText('· 20 items');

    await page.getByTestId('plus-vanilla-ice-cream').click();
    await expect(page.getByTestId('qty-vanilla-ice-cream')).toHaveText('20');
    await expect(page.getByTestId('line-total-vanilla-ice-cream')).toHaveText('$90.00');
    await expect(page.getByTestId('cart-total')).toHaveText('$95.50');
    await expect(page.getByTestId('plus-vanilla-ice-cream')).toBeDisabled();
    await expect(page.getByTestId('line-vanilla-ice-cream')).toContainText('20 is the most per item');

    // the menu agrees: "+ Add" is off at 20
    await page.getByTestId('tab-menu').click();
    await expect(page.getByTestId('add-vanilla-ice-cream')).toBeDisabled();
    await expect(page.getByTestId('in-cart-vanilla-ice-cream')).toHaveText('20 in cart, the most per item');
    await page.getByTestId('view-cart').click();

    await page.getByTestId('minus-garden-soup').click();
    await expect(page.getByTestId('line-garden-soup')).toHaveCount(0);
    await expect(page.getByTestId('minus-vanilla-ice-cream')).toBeFocused();
    await page.getByTestId('minus-vanilla-ice-cream').click();
    await expect(page.getByTestId('qty-vanilla-ice-cream')).toHaveText('19');
    await expect(page.getByTestId('plus-vanilla-ice-cream')).toBeEnabled();
    await expect(page.getByTestId('cart-total')).toHaveText('$85.50');
  });

  test('the cart is kept across a reload and belongs to its own table only', async ({ page }) => {
    await page.goto('/table/2');
    // v2 (U5, BR3.4): Margherita Pizza now has options, so a dish without options (Crispy Calamari) is used
    await page.getByTestId('add-crispy-calamari').click();
    await page.getByTestId('add-vanilla-ice-cream').click();
    await page.reload();
    await expect(page.getByTestId('in-cart-crispy-calamari')).toHaveText('✓ 1 in cart');
    await page.goto('/table/2/cart');
    await expect(page.getByTestId('cart-lines').locator('li')).toHaveCount(2);
    await expect(page.getByTestId('cart-total')).toHaveText('$12.50');

    await page.goto('/table/1/cart');
    await expect(page.getByTestId('cart-empty')).toContainText('Your cart is empty');
    await expect(page.getByTestId('place-order')).toBeDisabled();
    await expect(page.getByTestId('place-hint')).toHaveText('Add an item to place an order.');
    await page.getByTestId('browse-menu').click();
    await expect(page.getByTestId('screen-menu')).toBeVisible();
  });

  test('a restored line whose item has sold out shows "Sold out", stays out of the total and can be removed', async ({ page, request }) => {
    await page.goto('/table/2');
    await seedCart(page, 2, [['tomato-bruschetta', 1], ['mushroom-risotto', 2]]);
    await setSoldOut(request, 'mushroom-risotto', true);
    await page.goto('/table/2/cart');
    const line = page.getByTestId('line-mushroom-risotto');
    await expect(line).toHaveAttribute('data-sold-out', 'true');
    await expect(line).toContainText('Sold out');
    await expect(line).toContainText('Not in your total');
    await expect(page.getByTestId('stepper-mushroom-risotto')).toHaveCount(0);
    await expect(page.getByTestId('cart-total')).toHaveText('$6.50');
    await expect(page.getByTestId('cart-items')).toHaveText('· 1 item');
    await expect(page.getByTestId('place-order')).toBeEnabled();

    await page.getByTestId('minus-tomato-bruschetta').click();
    await expect(page.getByTestId('remove-mushroom-risotto')).toBeFocused();
    await expect(page.getByTestId('place-order')).toBeDisabled();
    await expect(page.getByTestId('place-hint')).toHaveText('Remove the sold-out items to place your order.');
    await page.getByTestId('remove-mushroom-risotto').click();
    await expect(page.getByTestId('cart-empty')).toBeVisible();
    await expect(page.getByTestId('browse-menu')).toBeFocused();
  });

  test('regression: the "View cart" bar and the tab bar stay fixed at the bottom of the screen on a long menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/table/1');
    await page.getByTestId('add-garden-soup').click();
    for (const scrollTo of [0, 600]) {
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), scrollTo);
      const tabBar = await page.getByTestId('tab-bar').boundingBox();
      expect(tabBar, 'the tab bar is drawn').not.toBeNull();
      expect(Math.round(tabBar!.y + tabBar!.height), `the tab bar ends at the bottom of the screen (scrolled to ${scrollTo})`).toBe(800);
      await expect(page.getByTestId('view-cart')).toBeInViewport();
    }
  });

  test('regression: while the menu loads, the skeleton pills are round like the pills they stand for', async ({ page }) => {
    await page.route('**/api/menu', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      await route.continue().catch(() => undefined);
    });
    await page.goto('/table/1');
    const skeletonPill = page.getByTestId('category-pills-loading').locator('.skel').first();
    await expect(skeletonPill).toHaveCSS('border-radius', '999px');
    await expect(skeletonPill).toHaveCSS('height', '44px');
  });

  test('the diner screens fit a 360 px phone with no sideways scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/table/1');
    await page.getByTestId('add-chocolate-lava-cake').click();
    await expect(page.getByTestId('cart-summary')).toBeVisible();
    expect(await scrollsSideways(page)).toBe(false);
    // BR1.3: the pill looks about 32 px tall, and its touch area is 44 px tall: a press just inside the touch
    // area's edges, above, below and to either side of the visible pill, lands on the button
    const touch = await page.getByTestId('add-chocolate-lava-cake').evaluate((button) => {
      button.scrollIntoView({ block: 'center', behavior: 'instant' }); // clear of the sticky pills and the dock
      const box = button.getBoundingClientRect();
      const before = getComputedStyle(button, '::before');
      const touchHeight = box.height - parseFloat(before.top) - parseFloat(before.bottom);
      const midX = box.left + box.width / 2;
      const midY = box.top + box.height / 2;
      const half = touchHeight / 2;
      const points: Array<[string, number, number]> = [
        ['above', midX, midY - half + 1],
        ['below', midX, midY + half - 1],
        ['left', box.left + parseFloat(before.left) + 1, midY],
        ['right', box.right - parseFloat(before.right) - 1, midY],
      ];
      return {
        visible: box.height,
        touchHeight,
        hits: points.map(([where, x, y]) => [where, document.elementFromPoint(x, y) === button] as const),
      };
    });
    expect(touch.visible).toBeGreaterThanOrEqual(30);
    expect(touch.visible).toBeLessThan(44);
    expect(touch.touchHeight).toBeGreaterThanOrEqual(44);
    for (const [where, hit] of touch.hits) expect(hit, `a press ${where} the pill, inside its touch area, lands on "+ Add"`).toBe(true);
    await page.goto('/table/1/cart');
    await expect(page.getByTestId('cart-lines')).toBeVisible();
    expect(await scrollsSideways(page)).toBe(false);
    const minus = await page.getByTestId('minus-chocolate-lava-cake').boundingBox();
    expect(minus?.height).toBeGreaterThanOrEqual(44);
    await page.goto('/table/1/orders');
    await expect(page.getByTestId('orders-empty').or(page.getByTestId('order-list').locator('article').first())).toBeVisible();
    expect(await scrollsSideways(page)).toBe(false);
  });
});
