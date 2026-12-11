// U6 allergy marks and the unsafe-dish warning (US4.2, US4.3; BR12.1 to BR12.6): Milk set on "My allergies" marks
// every dish with milk; "Place order" with an unsafe dish warns first; "Go back" sends nothing and keeps the cart;
// "Order anyway" places it; a safe cart, or adding a dish, never warns.
import { expect, test, type Page } from '@playwright/test';
import { freeTable, resetMenu, seedCartV2, setAllergies } from './helpers.ts';

const TABLE = 5;
const MILK_DISHES = ['margherita-pizza', 'mushroom-risotto', 'chocolate-lava-cake', 'lemon-cheesecake', 'vanilla-ice-cream', 'iced-coffee'];
const NO_MILK = ['tomato-bruschetta', 'crispy-calamari', 'garden-soup', 'chicken-burger', 'fresh-lemonade', 'sparkling-water'];

test.beforeEach(async ({ request }) => {
  await resetMenu(request);
  await freeTable(request, TABLE);
});
test.afterAll(async ({ request }) => {
  await freeTable(request, TABLE);
});

/** Every POST /api/tables/<id>/orders the page sends. */
function orderPosts(page: Page): string[] {
  const posts: string[] = [];
  page.on('request', (req) => {
    if (req.method() === 'POST' && /\/api\/tables\/\d+\/orders$/.test(new URL(req.url()).pathname)) posts.push(req.url());
  });
  return posts;
}

test('Milk set on "My allergies" marks every dish with milk, and only those; marks follow a change at once (AC4.2.1 to AC4.2.4)', async ({ page }) => {
  await page.goto(`/table/${TABLE}`);
  await setAllergies(page, []);
  await expect(page.getByTestId('menu-item-iced-coffee')).toBeVisible();
  await expect(page.locator('[data-testid^="allergy-mark-"]')).toHaveCount(0); // AC4.2.3: exactly as v1

  await page.getByTestId('service-button').click();
  await page.getByTestId('open-allergies').click();
  await page.getByTestId('allergy-sheet').getByTestId('allergen-milk').check();
  await page.getByTestId('allergy-sheet').getByTestId('allergies-save').click();

  // BR12.6: no reload needed
  for (const id of MILK_DISHES) {
    await expect(page.getByTestId(`menu-item-${id}`).getByTestId(`allergy-mark-${id}`)).toHaveText('🛡Contains milk');
  }
  for (const id of NO_MILK) await expect(page.getByTestId(`allergy-mark-${id}`)).toHaveCount(0);
  // AC4.2.4: the words carry it; the shield is hidden from screen readers
  await expect(page.getByTestId('allergy-mark-iced-coffee').locator('[aria-hidden="true"]')).toHaveText('🛡');

  // AC4.2.2: several allergens are each named, alphabetically
  await setAllergies(page, ['milk', 'eggs']);
  await expect(page.getByTestId('allergy-mark-chocolate-lava-cake')).toContainText('Contains eggs, milk');
  await expect(page.getByTestId('allergy-mark-crispy-calamari')).toContainText('Contains eggs');
});

test('Place order with an unsafe dish warns first; "Go back" sends nothing and keeps the cart, focus back on Place order (AC4.3.1, AC4.3.2)', async ({ page }) => {
  const posts = orderPosts(page);
  await page.goto(`/table/${TABLE}`);
  await setAllergies(page, ['milk']);
  await seedCartV2(page, TABLE, [
    { itemId: 'crispy-calamari', quantity: 1 },
    { itemId: 'iced-coffee', quantity: 1, choiceIds: ['size:regular'] },
    { itemId: 'iced-coffee', quantity: 2, choiceIds: ['size:regular'] },
  ]);
  await page.getByTestId('tab-cart').click();
  await expect(page.getByTestId('cart-lines').locator('li.line')).toHaveCount(3);

  await page.getByTestId('place-order').click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading')).toHaveText("This order has something you're allergic to");
  await expect(dialog.locator('li')).toHaveText(['Iced Coffee contains milk']); // named once for two lines
  await expect(page.getByTestId('cart-add-cancel')).toHaveText('Go back');
  await expect(page.getByTestId('cart-add-cancel')).toBeFocused();
  await expect(page.getByTestId('cart-add-confirm')).toHaveText('Order anyway');

  await page.getByTestId('cart-add-cancel').click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('place-order')).toBeFocused();
  await expect(page.getByTestId('cart-lines').locator('li.line')).toHaveCount(3);
  await page.waitForTimeout(300);
  expect(posts).toEqual([]);

  // Escape is "Go back" too
  await page.getByTestId('place-order').click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(posts).toEqual([]);
});

test('the Cart opened directly, before any Menu loaded on the page, still warns at the first press of Place order (BR12.4)', async ({ page }) => {
  await page.goto(`/table/${TABLE}`);
  await setAllergies(page, ['milk']);
  await seedCartV2(page, TABLE, [{ itemId: 'iced-coffee', quantity: 1, choiceIds: ['size:regular'] }]);
  // a fresh page on the Cart: this page never showed the Menu
  await page.goto(`/table/${TABLE}/cart`);
  await page.getByTestId('place-order').click(); // pressed as soon as it is enabled
  await expect(page.getByRole('alertdialog').locator('li')).toHaveText(['Iced Coffee contains milk']);
  // the Cart line carries the mark too
  await page.getByTestId('cart-add-cancel').click();
  await expect(page.getByTestId('cart-lines').locator('.u6-allergy')).toHaveText(['🛡Contains milk']);
});

test('"Order anyway" places the order as usual (AC4.3.3)', async ({ page }) => {
  const posts = orderPosts(page);
  await page.goto(`/table/${TABLE}`);
  await setAllergies(page, ['milk']);
  await seedCartV2(page, TABLE, [{ itemId: 'vanilla-ice-cream', quantity: 2 }]);
  await page.getByTestId('tab-cart').click();
  await page.getByTestId('place-order').click();
  await expect(page.getByRole('alertdialog').locator('li')).toHaveText(['Vanilla Ice Cream contains milk']);
  await page.getByTestId('cart-add-confirm').click();
  await expect(page.getByTestId('order-placed')).toBeVisible();
  expect(posts).toHaveLength(1);
});

test('a safe cart places at once, and adding an unsafe dish from the Menu never warns (AC4.3.4) [Q4]', async ({ page }) => {
  await page.goto(`/table/${TABLE}`);
  await setAllergies(page, ['peanuts']);
  await page.getByTestId('add-crispy-calamari').click();
  await setAllergies(page, ['milk']);
  await page.getByTestId('add-chocolate-lava-cake').click(); // unsafe, but adding never warns
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByTestId('cart-count')).toContainText('2');
  await setAllergies(page, ['peanuts']);
  await page.getByTestId('tab-cart').click();
  await page.getByTestId('place-order').click();
  await expect(page.getByTestId('order-placed')).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
});
