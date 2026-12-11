// The keyboard-only test of the whole v2 journey (NFR3, project rules "Browsers checked at Build and Test"),
// added at Build and Test. It lives with U9, the last Unit, whose rating and Sales pages end the journey.
// A diner orders and calls the waiter; the kitchen answers the call and cooks the order; the diner dismisses the
// "ready" banner; staff close the table from its bill; the diner rates a dish; staff see the rating and the visit
// on Ratings and Sales. Every control is reached with Tab (never clicked, never focused by script) and pressed
// with Enter or Space. Set-up and the before/after figures use the API only to read.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { freeTable, openPhone, ratingsToday, resetMenu, salesDays, waitLive } from './helpers.ts';

const TABLE = 9;

/** Presses Tab until `target` has the focus; fails when it is not reached within `max` presses. */
async function tabTo(page: Page, target: Locator, max = 200): Promise<void> {
  await expect(target).toBeVisible();
  for (let i = 0; i < max; i += 1) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target, `not reachable with ${max} presses of Tab`).toBeFocused();
}

// As in v1's journey: Safari moves Tab to links (the tab bar, "View cart") only when the user turns on "Press Tab
// to highlight each item", which a test cannot set. The journey runs in Chromium and Google Chrome.
test.skip(({ browserName }) => browserName === 'webkit', 'WebKit Tab skips links unless the Safari setting is on');

test.beforeEach(async ({ request }) => {
  await resetMenu(request);
  await freeTable(request, TABLE);
});
test.afterAll(async ({ request }) => {
  await freeTable(request, TABLE);
});

test('keyboard only: order, call, cook, ready, close, rate, then Ratings and Sales, with no mouse (v2 journey)', async ({ browser, page, request }) => {
  test.setTimeout(90_000);
  const ratingsBefore = await ratingsToday(request);
  const calamariBefore = ratingsBefore.dishes.find((dish) => dish.itemId === 'crispy-calamari')?.happy ?? 0;
  const visitsBefore = (await salesDays(request))[0]!.visits;

  const phone = await openPhone(browser, TABLE);
  try {
    // --- Diner: "+ Add" -> Cart -> "Place order" ---
    await expect(phone.getByTestId('screen-menu')).toBeVisible();
    await tabTo(phone, phone.getByTestId('add-crispy-calamari'));
    await phone.keyboard.press('Enter');
    await expect(phone.getByTestId('in-cart-crispy-calamari')).toBeVisible();
    await tabTo(phone, phone.getByTestId('tab-cart'));
    await phone.keyboard.press('Enter');
    await tabTo(phone, phone.getByTestId('place-order'));
    await phone.keyboard.press('Enter');
    const placed = phone.getByTestId('placed-number');
    await expect(placed).toBeVisible();
    const number = Number(((await placed.textContent()) ?? '').match(/\d+/)?.[0]);
    expect(number).toBeGreaterThan(0);

    // --- Diner: 🛎 -> "Call the waiter" ---
    await tabTo(phone, phone.getByTestId('service-button'));
    await phone.keyboard.press('Enter');
    const sheet = phone.getByTestId('service-sheet');
    await expect(sheet).toBeVisible();
    await tabTo(phone, sheet.getByTestId('call-waiter'), 20);
    await phone.keyboard.press('Enter');
    await phone.keyboard.press('Escape');
    await expect(sheet).toBeHidden();

    // the diner waits on My orders
    await tabTo(phone, phone.getByTestId('tab-orders'));
    await phone.keyboard.press('Enter');
    await expect(phone.getByTestId(`order-${number}`)).toBeVisible();

    // --- Kitchen: answer the call, then Pending -> Preparing -> Completed ---
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/staff');
    await waitLive(page, 'staff-shell');
    const done = page.getByTestId(`call-done-${TABLE}-waiter`);
    await expect(done).toBeVisible({ timeout: 2_000 });
    await tabTo(page, done, 300);
    await page.keyboard.press('Enter');
    await expect(done).toHaveCount(0);

    const ticketStatus = page.getByTestId(`ticket-status-${number}`);
    const move = page.getByTestId(`move-${number}`);
    await tabTo(page, move, 300);
    await page.keyboard.press('Enter');
    await expect(ticketStatus).toContainText('Preparing');
    await tabTo(page, move, 300);
    await page.keyboard.press('Enter');
    await expect(ticketStatus).toContainText('Completed');

    // --- Diner: the "ready" banner, dismissed by keyboard before it goes by itself ---
    const dismiss = phone.getByTestId(`ready-dismiss-${number}`);
    await expect(dismiss).toBeVisible({ timeout: 2_000 });
    await tabTo(phone, dismiss, 60);
    await phone.keyboard.press('Enter');
    await expect(phone.getByTestId(`ready-banner-${number}`)).toHaveCount(0);

    // --- Staff: Open bill -> Close table -> confirm ---
    await tabTo(page, page.getByTestId(`open-bill-${TABLE}`), 300);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('screen-bill')).toBeVisible();
    const close = page.getByTestId('close-table');
    await expect(close).toBeEnabled();
    await tabTo(page, close);
    await page.keyboard.press('Enter');
    await tabTo(page, page.getByTestId('confirm-close'), 10);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/staff$/);
    await expect(phone.getByTestId('table-closed')).toBeVisible({ timeout: 2_000 });

    // --- Diner: rate the dish with Tab and Space ---
    const happy = phone.getByTestId('rate-crispy-calamari-happy');
    await tabTo(phone, happy);
    await phone.keyboard.press('Space');
    await expect(happy).toHaveAttribute('aria-pressed', 'true');
    await expect(phone.getByTestId('rating-thanks')).toHaveText('Thanks! 1 of 1 dish rated.');

    // --- Staff: Ratings, then Sales and today's visits ---
    await tabTo(page, page.getByTestId('staff-tab-ratings'));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/staff\/ratings$/);
    await expect(page.getByTestId('ratings-screen')).toHaveAttribute('data-state', 'ready');
    await expect(page.getByTestId('ratings-screen')).toContainText('Crispy Calamari');
    const ratingsAfter = await ratingsToday(request);
    expect(ratingsAfter.dishes.find((dish) => dish.itemId === 'crispy-calamari')?.happy).toBe(calamariBefore + 1);

    await tabTo(page, page.getByTestId('staff-tab-sales'));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/staff\/sales$/);
    const today = page.getByTestId('sales-days').locator('tbody tr').first();
    await expect(today).toContainText('today');
    await expect(today).toContainText(String(visitsBefore + 1));
    await tabTo(page, today.getByRole('link'));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/staff\/sales\/\d{4}-\d{2}-\d{2}$/);
    await expect(page.getByTestId('sales-screen')).toHaveAttribute('data-state', 'day');
    await expect(page.getByTestId('sales-screen')).toContainText(`Table ${TABLE}`);
  } finally {
    await phone.context().close();
  }
});
