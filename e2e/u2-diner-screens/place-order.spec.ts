// Placing an order in the real app (US1.5, US1.6; BR2.6 to BR2.9). Tables 3 and 4, freed again afterwards.
import { expect, test, type Request } from '@playwright/test';
import { freeTable, orderCount, resetMenu, seedCart, setSoldOut } from './helpers.ts';

test.afterEach(async ({ request }) => {
  await resetMenu(request);
});

test.afterAll(async ({ request }) => {
  await freeTable(request, 3);
  await freeTable(request, 4);
});

const isPlace = (tableId: number) => (req: Request) => req.method() === 'POST' && req.url().endsWith(`/api/tables/${tableId}/orders`);

test.describe('U2 Place order', () => {
  test('a double press on "Place order" shows "Placing…", places one order and shows its number', async ({ page, request }) => {
    await freeTable(request, 3);
    await page.goto('/table/3');
    await seedCart(page, 3, [['margherita-pizza', 1], ['fresh-lemonade', 2]]);
    await page.goto('/table/3/cart');
    await expect(page.getByTestId('cart-total')).toHaveText('$20.00');

    const sent: Request[] = [];
    page.on('request', (req) => {
      if (isPlace(3)(req)) sent.push(req);
    });
    // hold the answer a moment, so "Placing…" can be seen and a second press lands while it is out
    await page.route('**/api/tables/3/orders', async (route) => {
      if (route.request().method() === 'POST') await new Promise((resolve) => setTimeout(resolve, 600));
      await route.continue();
    });

    const button = page.getByTestId('place-order');
    await button.dblclick();
    await expect(button).toHaveText(/Placing…/);
    await expect(button).toBeDisabled();
    await expect(page.getByTestId('order-placed')).toBeVisible();
    await expect(page.getByTestId('placed-number')).toHaveText(/^Order #\d+$/);
    await expect(page.getByTestId('placed-number')).toBeFocused();
    await expect(page.getByTestId('cart-announcer')).toHaveText(/^Order placed\. Order #\d+\.$/);
    await expect(page.getByTestId('order-placed')).toContainText('The kitchen has your order. Follow its status under My orders.');
    expect(sent).toHaveLength(1);
    expect(await orderCount(request, 3)).toBe(1);
    await expect(page.getByTestId('cart-count')).toHaveCount(0);
    await expect(page.getByTestId('place-bar')).toHaveCount(0);

    await page.getByTestId('see-my-orders').click();
    await expect(page).toHaveURL(/\/table\/3\/orders$/);
    const number = (await page.getByTestId('order-list').locator('h3').first().textContent())?.trim();
    expect(number).toMatch(/^Order #\d+$/);
  });

  test('regression: the Order placed panel draws its icon on the green circle of the mockup', async ({ page, request }) => {
    await freeTable(request, 3);
    await page.goto('/table/3');
    await seedCart(page, 3, [['garden-soup', 1]]);
    await page.goto('/table/3/cart');
    await page.getByTestId('place-order').click();
    await expect(page.getByTestId('order-placed')).toBeVisible();
    const circle = page.getByTestId('order-placed').locator('.art');
    await expect(circle).toHaveCSS('background-color', 'rgb(226, 243, 232)'); // --completed-bg
  });

  test('an item sold out after it was added gives "<Item> just sold out", takes it out and places nothing', async ({ page, request }) => {
    await freeTable(request, 4);
    await page.goto('/table/4');
    await seedCart(page, 4, [['tomato-bruschetta', 1], ['mushroom-risotto', 1], ['fresh-lemonade', 2]]);
    await page.goto('/table/4/cart');
    await expect(page.getByTestId('cart-total')).toHaveText('$28.50');
    await setSoldOut(request, 'mushroom-risotto', true);

    await page.getByTestId('place-order').click();
    const notice = page.getByTestId('cart-notice');
    await expect(notice).toContainText('Mushroom Risotto just sold out');
    await expect(notice).toContainText('We took it out of your cart. Nothing was placed yet: check your cart and press Place order again.');
    await expect(page.getByTestId('line-mushroom-risotto')).toHaveCount(0);
    await expect(page.getByTestId('cart-lines').locator('li')).toHaveCount(2);
    await expect(page.getByTestId('cart-total')).toHaveText('$14.50');
    await expect(page.getByTestId('place-order')).toHaveText('Place order');
    expect(await orderCount(request, 4)).toBe(0);

    await page.getByTestId('place-order').click();
    await expect(page.getByTestId('order-placed')).toBeVisible();
    expect(await orderCount(request, 4)).toBe(1);
  });

  test('no answer at placing gives "Your order wasn\'t placed"; "Try again" resends the same key and places it once', async ({ page, request }) => {
    await freeTable(request, 4);
    await page.goto('/table/4');
    await seedCart(page, 4, [['iced-coffee', 2]]);
    await page.goto('/table/4/cart');
    await expect(page.getByTestId('cart-total')).toHaveText('$9.00');

    const keys: string[] = [];
    page.on('request', (req) => {
      if (isPlace(4)(req)) keys.push((req.postDataJSON() as { idempotencyKey: string }).idempotencyKey);
    });
    await page.route('**/api/tables/4/orders', (route) =>
      route.request().method() === 'POST' ? route.abort('connectionrefused') : route.continue(),
    );
    await page.getByTestId('place-order').click();
    const notice = page.getByTestId('cart-notice');
    await expect(notice).toContainText("Your order wasn't placed");
    await expect(notice).toContainText("We couldn't reach the kitchen. Your cart is kept: check your connection and try again.");
    await expect(page.getByTestId('place-order')).toHaveText('Try again');
    await expect(page.getByTestId('qty-iced-coffee')).toHaveText('2');
    expect(await orderCount(request, 4)).toBe(0);

    await page.unroute('**/api/tables/4/orders');
    await page.getByTestId('place-order').click();
    await expect(page.getByTestId('order-placed')).toBeVisible();
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
    expect(await orderCount(request, 4)).toBe(1);
  });

  test('an order being sent can\'t be changed: while "Placing…" and after no answer the cart and "+ Add" are locked, and "Try again" sends it as it was', async ({ page, request }) => {
    await freeTable(request, 3);
    await page.goto('/table/3');
    await seedCart(page, 3, [['iced-coffee', 2], ['garden-soup', 1]]);
    await page.goto('/table/3/cart');
    await expect(page.getByTestId('cart-total')).toHaveText('$14.50');

    const sent: Array<{ idempotencyKey: string; lines: unknown }> = [];
    page.on('request', (req) => {
      if (isPlace(3)(req)) sent.push(req.postDataJSON() as { idempotencyKey: string; lines: unknown });
    });
    // the first send hangs until released, then gets no answer
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/tables/3/orders', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      await held;
      return route.abort('connectionrefused');
    });

    const locked = async () => {
      await expect(page.getByTestId('minus-iced-coffee')).toBeDisabled();
      await expect(page.getByTestId('plus-iced-coffee')).toBeDisabled();
      await expect(page.getByTestId('minus-garden-soup')).toBeDisabled();
      await expect(page.getByTestId('add-more')).toHaveAttribute('aria-disabled', 'true');
      await expect(page.getByRole('link', { name: '+ Add more from the menu' })).toHaveCount(0);
      await expect(page.getByTestId('qty-iced-coffee')).toHaveText('2');
      await expect(page.getByTestId('qty-garden-soup')).toHaveText('1');
    };

    // while "Placing…" is out
    await page.getByTestId('place-order').click();
    await expect(page.getByTestId('place-order')).toHaveText(/Placing…/);
    await locked();
    await expect(page.getByTestId('cart-locked-hint')).toHaveCount(0);

    // after no answer: still locked, with the hint above the lines and the mockup's notice unchanged
    release();
    await expect(page.getByTestId('cart-notice')).toContainText("We couldn't reach the kitchen. Your cart is kept: check your connection and try again.");
    await expect(page.getByTestId('place-order')).toHaveText('Try again');
    await expect(page.getByTestId('cart-locked-hint')).toHaveText('⏳ Your order is being sent. You can change it once it goes through or is refused.');
    await locked();

    // the menu's "+ Add" does nothing for this table either
    await page.getByTestId('tab-menu').click();
    const add = page.getByTestId('add-garden-soup');
    await expect(add).toBeDisabled();
    await add.click({ force: true });
    await expect(page.getByTestId('in-cart-garden-soup')).toHaveText('✓ 1 in cart');
    await expect(page.getByTestId('cart-count')).toContainText('3');

    // a reload keeps the lock and still offers "Try again"
    await page.goto('/table/3/cart');
    await expect(page.getByTestId('place-order')).toHaveText('Try again');
    await locked();

    // "Try again" sends the same lines with the same key; once placed, the cart is open again
    await page.unroute('**/api/tables/3/orders');
    await page.getByTestId('place-order').click();
    await expect(page.getByTestId('order-placed')).toBeVisible();
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
    expect(await orderCount(request, 3)).toBe(1);
    await page.getByTestId('back-to-menu').click();
    await expect(page.getByTestId('add-garden-soup')).toBeEnabled();
  });
});
