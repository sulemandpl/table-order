// U5 options (US3.1, US3.2; BR3.1 to BR3.5, BR3.8): two burgers two ways, the live price on "Add <n> to cart",
// a dish without options added at once, the 13th line refused, and the options shown on My orders.
import { expect, test } from '@playwright/test';
import { freeTable, resetMenu, seedCartV2 } from './helpers.ts';

const TABLE = 6;

test.beforeEach(async ({ request }) => {
  await resetMenu(request);
  await freeTable(request, TABLE);
});
test.afterAll(async ({ request }) => {
  await freeTable(request, TABLE);
});

test('two burgers two ways, placed, show their options on My orders and the kitchen ticket', async ({ page }) => {
  await page.goto(`/table/${TABLE}`);
  await page.getByTestId('add-chicken-burger').click();
  const sheet = page.getByTestId('options-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByTestId('choice-spice:mild')).toBeChecked();
  await expect(sheet.getByTestId('options-price')).toHaveText('$13.50');
  await sheet.getByTestId('options-add').click();
  await expect(sheet).toBeHidden();

  await page.getByTestId('add-chicken-burger').click();
  await sheet.getByTestId('choice-spice:hot').check();
  await sheet.getByTestId('choice-extras:no-onions').check();
  await expect(sheet.getByTestId('options-add')).toContainText('Add 1 to cart');
  await sheet.getByTestId('options-add').click();
  await expect(page.getByTestId('cart-count')).toContainText('2');

  await page.getByTestId('tab-cart').click();
  const lines = page.getByTestId('cart-lines').locator('li.line');
  await expect(lines).toHaveCount(2);
  await expect(lines.nth(0)).toContainText('Mild');
  await expect(lines.nth(1)).toContainText('Hot · No onions');
  await expect(page.getByTestId('cart-total')).toHaveText('$27.00');
  await page.getByTestId('place-order').click();
  await expect(page.getByTestId('order-placed')).toBeVisible();

  await page.getByTestId('see-my-orders').click();
  const card = page.locator('article.order').first();
  await expect(card).toContainText('Mild');
  await expect(card).toContainText('Hot · No onions');

  await page.goto('/staff');
  const ticket = page.getByTestId(`table-card-${TABLE}`).locator('.tick').first();
  await expect(ticket.locator('li.l2 .opts')).toHaveText(['Mild', 'Hot · No onions']);
});

test('the price updates with the choices and the quantity; Escape closes the sheet without adding', async ({ page }) => {
  await page.goto(`/table/${TABLE}`);
  await page.getByTestId('add-margherita-pizza').click();
  const sheet = page.getByTestId('options-sheet');
  await expect(sheet.getByTestId('options-price')).toHaveText('$12.00');
  await sheet.getByTestId('choice-extras:extra-cheese').check();
  await expect(sheet.getByTestId('options-price')).toHaveText('$13.50');
  await sheet.getByTestId('options-plus').click();
  await expect(sheet.getByTestId('options-qty')).toHaveText('2');
  await expect(sheet.getByTestId('options-add')).toContainText('Add 2 to cart');
  await expect(sheet.getByTestId('options-price')).toHaveText('$27.00');
  await sheet.getByTestId('options-minus').click();
  await expect(sheet.getByTestId('options-price')).toHaveText('$13.50');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(page.getByTestId('cart-count')).toHaveCount(0);
  await expect(page.getByTestId('add-margherita-pizza')).toBeFocused();
});

test('a dish without options adds at once, and a second press raises its line', async ({ page }) => {
  await page.goto(`/table/${TABLE}`);
  await expect(page.getByTestId('opts-hint-crispy-calamari')).toHaveCount(0);
  await expect(page.getByTestId('opts-hint-fresh-lemonade')).toHaveText('Choose a size');
  await page.getByTestId('add-crispy-calamari').click();
  await expect(page.getByTestId('options-sheet')).toHaveCount(0);
  await page.getByTestId('add-crispy-calamari').click();
  await page.getByTestId('tab-cart').click();
  await expect(page.getByTestId('qty-crispy-calamari')).toHaveText('2');
});

test('AC3.2.4: with 12 lines, a 13th is refused with "An order holds at most 12 lines"', async ({ page }) => {
  await page.goto(`/table/${TABLE}`);
  const twelve = Array.from({ length: 12 }, () => ({ itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:medium', 'extras:add-bacon'] }));
  await seedCartV2(page, TABLE, twelve);
  await page.getByTestId('add-chicken-burger').click();
  await page.getByTestId('options-add').click();
  await expect(page.getByTestId('line-limit-notice')).toContainText('An order holds at most 12 lines');
  await expect(page.getByTestId('line-limit-notice')).toContainText('Place this order first, then start another one for the rest.');
  await page.getByTestId('tab-cart').click();
  await expect(page.getByTestId('cart-lines').locator('li.line')).toHaveCount(12);
  await expect(page.getByTestId('line-limit-notice')).toBeVisible();
});
