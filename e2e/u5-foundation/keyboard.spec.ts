// U5 keyboard access (AC1.2.6, BR5.4; NFR6): order a burger with options and follow it with the keyboard only;
// the sheets keep focus inside and close on Escape; the PIN screen and Sign out work by keyboard. Every new
// control has a 44 px touch target.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { SIGNED_OUT } from '../staff-state.ts';
import { freeTable, resetMenu } from './helpers.ts';

const TABLE = 9;

async function tabTo(page: Page, target: Locator, max = 200): Promise<void> {
  for (let i = 0; i < max; i += 1) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('The control was never reached with Tab.');
}

async function expectTouchTarget(target: Locator, label: string): Promise<void> {
  const box = await target.boundingBox();
  expect(box, label).not.toBeNull();
  expect(Math.round(box!.height), `${label} height`).toBeGreaterThanOrEqual(44);
}

test.describe('diner', () => {
  test.beforeEach(async ({ request }) => {
    await resetMenu(request);
    await freeTable(request, TABLE);
  });
  test.afterAll(async ({ request }) => {
    await freeTable(request, TABLE);
  });

  test('order a burger with options and follow it on My orders, keyboard only', async ({ page, browserName }) => {
    // Build and Test: as in the whole-journey tests, WebKit moves Tab to links (the tab bar) only when Safari's
    // "Press Tab to highlight each item" is on, which a test cannot set. Checked in Chromium and Google Chrome.
    test.skip(browserName === 'webkit', 'WebKit Tab skips links unless the Safari setting is on');
    await page.goto(`/table/${TABLE}`);
    await tabTo(page, page.getByTestId('add-chicken-burger'));
    await page.keyboard.press('Enter');
    const sheet = page.getByTestId('options-sheet');
    await expect(sheet).toBeVisible();
    // focus is inside the sheet, and Tab never leaves it
    for (let i = 0; i < 15; i += 1) {
      await page.keyboard.press('Tab');
      expect(await sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    // a radio group is one Tab stop (the chosen one); the arrow keys move the choice
    await tabTo(page, sheet.getByTestId('choice-spice:mild'));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(sheet.getByTestId('choice-spice:hot')).toBeChecked();
    await tabTo(page, sheet.getByTestId('choice-extras:no-onions'));
    await page.keyboard.press('Space');
    await expect(sheet.getByTestId('choice-extras:no-onions')).toBeChecked();
    await tabTo(page, sheet.getByTestId('options-add'));
    await page.keyboard.press('Enter');
    await expect(sheet).toBeHidden();

    await tabTo(page, page.getByTestId('tab-cart'));
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('screen-title')).toHaveText('Your cart');
    await expect(page.getByTestId('cart-lines')).toContainText('Hot · No onions');
    await tabTo(page, page.getByTestId('place-order'));
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('order-placed')).toBeVisible();
    await tabTo(page, page.getByTestId('see-my-orders'));
    await page.keyboard.press('Enter');
    await expect(page.locator('article.order').first()).toContainText('Hot · No onions');
  });

  test('the 🛎 sheet and the allergy sheet open, trap focus and close by keyboard; new controls are 44 px', async ({ page }) => {
    await page.goto(`/table/${TABLE}`);
    const fab = page.getByTestId('service-button');
    await expectTouchTarget(fab, 'the 🛎 button');
    await tabTo(page, fab);
    await page.keyboard.press('Enter');
    const sheet = page.getByTestId('service-sheet');
    await expect(sheet).toBeVisible();
    await expectTouchTarget(sheet.getByTestId('service-sheet-close'), 'Close');
    await expectTouchTarget(sheet.getByTestId('call-waiter'), 'Call the waiter');
    await expectTouchTarget(sheet.getByTestId('open-allergies'), 'My allergies');
    await tabTo(page, sheet.getByTestId('open-allergies'));
    await page.keyboard.press('Enter');
    const allergies = page.getByTestId('allergy-sheet');
    await expect(allergies).toBeVisible();
    await expectTouchTarget(allergies.locator('label.choice').first(), 'an allergen');
    await expectTouchTarget(allergies.getByTestId('allergies-save'), 'Save');
    await page.keyboard.press('Escape');
    await expect(allergies).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(fab).toBeFocused();
  });
});

test.describe('staff', () => {
  test.use({ storageState: SIGNED_OUT });

  test('the PIN screen and Sign out work by keyboard only', async ({ page }) => {
    await page.goto('/staff');
    await expect(page.getByTestId('pin-input')).toBeFocused();
    await page.keyboard.type(process.env.STAFF_PIN ?? '');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('staff-shell')).toBeVisible();
    const signOut = page.getByTestId('sign-out');
    await expectTouchTarget(signOut, 'Sign out');
    await expectTouchTarget(page.getByTestId('staff-tab-kitchen'), 'the Kitchen tab');
    await tabTo(page, signOut);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('pin-screen')).toBeVisible();
    await expectTouchTarget(page.getByTestId('pin-key-1'), 'a keypad key');
    await tabTo(page, page.getByTestId('pin-key-1'));
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('pin-dots').locator('span.on')).toHaveCount(1);
  });
});
