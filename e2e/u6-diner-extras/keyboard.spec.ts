// U6 by keyboard only (BR16.2): the unsafe-dish warning, the chef's special card and its pill, and the staff
// Specials screen (pick, launch, end with its confirmation) are all reached and used with Tab, Enter, Space and
// Escape, and their controls keep a 44 px touch area.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { PAVLOVA, endAnySpecial, freeTable, launchViaApi, openSpecials, resetMenu, seedCartV2, setAllergies, waitLive } from './helpers.ts';

const TABLE = 5;

async function tabTo(page: Page, target: Locator, max = 80): Promise<void> {
  for (let i = 0; i < max; i += 1) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

async function expectTouchTarget(target: Locator, label: string): Promise<void> {
  const box = await target.boundingBox();
  expect(box, label).not.toBeNull();
  expect(Math.round(box!.height), `${label} height`).toBeGreaterThanOrEqual(44);
}

test.beforeEach(async ({ request }) => {
  await endAnySpecial(request);
  await resetMenu(request);
  await freeTable(request, TABLE);
});
test.afterEach(async ({ request }) => {
  await endAnySpecial(request);
  await freeTable(request, TABLE);
});

test('the unsafe-dish warning by keyboard: focus on "Go back", Enter keeps the cart and focus returns to Place order', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(`/table/${TABLE}`);
  await setAllergies(page, ['milk']);
  await seedCartV2(page, TABLE, [{ itemId: 'iced-coffee', quantity: 1, choiceIds: ['size:regular'] }]);
  await page.goto(`/table/${TABLE}/cart`);
  const place = page.getByTestId('place-order');
  await expect(place).toBeEnabled();
  await tabTo(page, place);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expect(page.getByTestId('cart-add-cancel')).toBeFocused();
  await expectTouchTarget(page.getByTestId('cart-add-cancel'), 'Go back');
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('cart-add-confirm')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByTestId('cart-add-cancel')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(place).toBeFocused();
  await expect(page.getByTestId('cart-lines').locator('li.line')).toHaveCount(1);
});

test('the special card by keyboard: the "★ Special" pill moves focus to it, and "+ Add" adds the dish', async ({ page, request, browserName }) => {
  // Build and Test: the "★ Special" pill is a link, and WebKit moves Tab to links only when Safari's "Press Tab to
  // highlight each item" is on, which a test cannot set (as in the whole-journey tests). Checked in Chromium and Chrome.
  test.skip(browserName === 'webkit', 'WebKit Tab skips links unless the Safari setting is on');
  await page.setViewportSize({ width: 390, height: 800 });
  await launchViaApi(request, PAVLOVA, 30, 10);
  await page.goto(`/table/${TABLE}`);
  await setAllergies(page, []);
  await waitLive(page);
  const pill = page.getByTestId('pill-special');
  await tabTo(page, pill);
  await page.keyboard.press('Enter');
  await expect(page.locator('#cat-special')).toBeFocused();
  await expect(page.getByTestId('special-card')).toBeInViewport();
  const add = page.getByTestId('special-add');
  await tabTo(page, add, 5);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('cart-count')).toContainText('1');
});

test('the Specials screen by keyboard: pick, set, launch, and end with its confirmation', async ({ page }) => {
  await openSpecials(page);
  const dish = page.getByTestId(`special-dish-${PAVLOVA}`);
  await tabTo(page, dish);
  await page.keyboard.press('Space');
  await expect(dish).toHaveAttribute('aria-checked', 'true');
  await tabTo(page, page.getByTestId('special-minutes'), 10);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('15');
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('special-portions')).toBeFocused();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('6');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('special-running')).toBeVisible();
  await expect(page.getByTestId('special-portions-left')).toHaveText('6');

  const end = page.getByTestId('special-end');
  await expectTouchTarget(end, 'End special now');
  await tabTo(page, end);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('end-keep')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('end-dialog')).toHaveCount(0);
  await expect(end).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('end-confirm')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('end-keep')).toBeFocused(); // focus stays inside the dialog
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('special-launch')).toBeVisible();
});
