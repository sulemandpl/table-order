// A keyboard-only test of the whole journey (NFR6), added at Build and Test. It lives with U4, the last Unit,
// whose Close table ends the journey.
// A diner adds an item, opens the Cart and places the order; the kitchen moves it to Preparing and Completed;
// staff open the Table bill and close the table; the diner phone resets. Every control is reached with Tab
// (never clicked, never focused by script) and pressed with Enter or Space.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { freeTable } from './helpers.ts';
import { waitLive } from '../u1-walking-skeleton/helpers.ts';

const TABLE = 8;

/** Presses Tab until `target` has the focus; fails when it is not reached within `max` presses. */
async function tabTo(page: Page, target: Locator, max = 60): Promise<void> {
  await expect(target).toBeVisible();
  for (let i = 0; i < max; i += 1) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target, `not reachable with ${max} presses of Tab`).toBeFocused();
}

// Safari moves Tab to links (the category pills, "View cart", the tab bar) only when the user turns on
// "Press Tab to highlight each item"; a test cannot set that preference, and in this WebKit build no key
// reaches a link. The journey therefore runs in Chromium and Google Chrome, where Tab reaches every control.
test.skip(({ browserName }) => browserName === 'webkit', 'WebKit Tab skips links unless the Safari setting is on');

test.beforeEach(async ({ request }) => {
  await freeTable(request, TABLE);
});
test.afterAll(async ({ request }) => {
  await freeTable(request, TABLE);
});

test('keyboard only: order, cook, bill and close the table, with no mouse (NFR6)', async ({ browser, page }) => {
  test.setTimeout(60_000);
  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const phone = await phoneContext.newPage();
  try {
    // --- Diner: Menu -> "+ Add" -> Cart -> "Place order" ---
    await phone.goto(`/table/${TABLE}`);
    await waitLive(phone);
    await expect(phone.getByTestId('screen-menu')).toBeVisible();

    // v2 (U5, BR3.4): Margherita Pizza now has options (its "+ Add" opens the options sheet), so the journey adds
    // Crispy Calamari, a dish without options, and the bill total follows ($8.00 x 2). The options sheet by
    // keyboard is checked in e2e/u5-foundation/keyboard.spec.ts.
    const add = phone.getByTestId('add-crispy-calamari');
    await tabTo(phone, add);
    await phone.keyboard.press('Enter');
    await expect(phone.getByTestId('in-cart-crispy-calamari')).toBeVisible();

    const cartTab = phone.getByTestId('tab-cart');
    await tabTo(phone, cartTab);
    await phone.keyboard.press('Enter');
    await expect(phone.getByTestId('screen-cart')).toBeVisible();
    await expect(phone.getByTestId('line-crispy-calamari')).toBeVisible();

    // the quantity stepper works from the keyboard too
    const plus = phone.getByTestId('plus-crispy-calamari');
    await tabTo(phone, plus);
    await phone.keyboard.press('Space');
    await expect(phone.getByTestId('qty-crispy-calamari')).toHaveText('2');

    const place = phone.getByTestId('place-order');
    await tabTo(phone, place);
    await phone.keyboard.press('Enter');
    const placed = phone.getByTestId('placed-number');
    await expect(placed).toBeVisible();
    const number = Number(((await placed.textContent()) ?? '').match(/\d+/)?.[0]);
    expect(number).toBeGreaterThan(0);

    // --- Kitchen: move the order Pending -> Preparing -> Completed ---
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/staff');
    await waitLive(page, 'staff-shell');
    const ticketStatus = page.getByTestId(`ticket-status-${number}`);
    await expect(ticketStatus).toContainText('Pending');

    const move = page.getByTestId(`move-${number}`);
    await tabTo(page, move, 120);
    await page.keyboard.press('Enter');
    await expect(ticketStatus).toContainText('Preparing');
    await tabTo(page, move, 120);
    await page.keyboard.press('Enter');
    await expect(ticketStatus).toContainText('Completed');

    // the diner sees it on My orders without a refresh
    const ordersTab = phone.getByTestId('tab-orders');
    await tabTo(phone, ordersTab);
    await phone.keyboard.press('Enter');
    await expect(phone.getByTestId(`order-${number}`)).toContainText('Completed');

    // --- Staff: Open bill -> Close table -> confirm ---
    const openBill = page.getByTestId(`open-bill-${TABLE}`);
    await tabTo(page, openBill, 160);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('screen-bill')).toBeVisible();
    await expect(page.getByTestId('bill-total')).toContainText('$16.00');

    const close = page.getByTestId('close-table');
    await expect(close).toBeEnabled();
    await tabTo(page, close);
    await page.keyboard.press('Enter');
    const dialog = page.getByTestId('confirm-dialog');
    await expect(dialog).toBeVisible();

    // Escape cancels and gives the focus back to "Close table"
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(close).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    const confirm = page.getByTestId('confirm-close');
    await tabTo(page, confirm, 10);
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/\/staff$/);
    await expect(page.getByTestId(`table-card-${TABLE}`)).toContainText('Free');
    await expect(phone.getByTestId('table-closed')).toBeVisible({ timeout: 2000 });
  } finally {
    await phoneContext.close();
  }
});
