// U7 ticket timers (US9.1; BR17.1 to BR17.3; AC9.1.1 to AC9.1.4): tickets 9, 11 and 21 minutes old show v1's time,
// amber "Waiting long" and red "Late"; a Completed ticket shows no timer; the board's 30-second clock moves a ticket
// from v1's look to amber and on to red. Tables 5 and 6, freed afterwards.
import { expect, test } from '@playwright/test';
import { ageOrders, cleanTables, installBoardClock, moveOrder, openBoard, placeOrderV2 } from './helpers.ts';

const TABLE = 5;
const OTHER = 6;

test.beforeEach(async ({ request }) => {
  await cleanTables(request, [TABLE, OTHER]);
});
test.afterAll(async ({ request }) => {
  await cleanTables(request, [TABLE, OTHER]);
});

test('tickets 9, 11 and 21 minutes old show v1\'s time, amber "Waiting long" and red "Late"; Completed shows none', async ({ page, request }) => {
  const nine = await placeOrderV2(request, TABLE, [{ itemId: 'garden-soup', quantity: 1 }]);
  const eleven = await placeOrderV2(request, TABLE, [{ itemId: 'crispy-calamari', quantity: 1 }], nine.visitId);
  const late = await placeOrderV2(request, OTHER, [{ itemId: 'margherita-pizza', quantity: 1 }]);
  const done = await placeOrderV2(request, OTHER, [{ itemId: 'fresh-lemonade', quantity: 1 }], late.visitId);
  await moveOrder(request, eleven.number, 'PENDING', 'PREPARING');
  await moveOrder(request, done.number, 'PENDING', 'PREPARING');
  await moveOrder(request, done.number, 'PREPARING', 'COMPLETED');
  await ageOrders(page, { [nine.number]: 9, [eleven.number]: 11, [late.number]: 21, [done.number]: 25 });
  await openBoard(page);
  // v1's "★ New" glow animates a Pending ticket's shadow twice; the edge colour is read once it has ended
  await expect(page.getByTestId(`ticket-${late.number}`)).toBeVisible();
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect && (a as CSSAnimation).animationName === 'glow').map((a) => a.finished)));

  // 9 minutes: exactly v1's ticket (AC9.1.4)
  const t9 = page.getByTestId(`ticket-${nine.number}`);
  await expect(t9).toHaveAttribute('data-wait', 'none');
  await expect(t9.locator('.ago')).toHaveText('9 min ago');
  await expect(page.getByTestId(`ticket-wait-${nine.number}`)).toHaveCount(0);
  expect(await t9.evaluate((el) => getComputedStyle(el).boxShadow)).not.toContain('inset');

  // 11 minutes: amber, "Waiting long" in place of the time (AC9.1.2)
  const t11 = page.getByTestId(`ticket-${eleven.number}`);
  await expect(t11).toHaveClass(/\blong\b/);
  await expect(page.getByTestId(`ticket-wait-${eleven.number}`)).toHaveText('⏳Waiting long · 11 min');
  await expect(t11.locator('.ago')).toHaveCount(0);
  expect(await t11.evaluate((el) => getComputedStyle(el).boxShadow)).toContain('rgb(138, 83, 0)');

  // 21 minutes: red, "Late" (AC9.1.3)
  const t21 = page.getByTestId(`ticket-${late.number}`);
  await expect(t21).toHaveClass(/\blate\b/);
  await expect(page.getByTestId(`ticket-wait-${late.number}`)).toHaveText('⏰Late · 21 min');
  expect(await t21.evaluate((el) => getComputedStyle(el).boxShadow)).toContain('rgb(163, 48, 42)');
  // the icon is hidden from screen readers; the words say it (BR17.3: plain text, not a live region)
  await expect(page.getByTestId(`ticket-wait-${late.number}`).locator('[aria-hidden="true"]')).toHaveText('⏰');
  await expect(page.locator('[aria-live]').filter({ hasText: 'Late' })).toHaveCount(0);

  // Completed at 25 minutes: no timer, no colour (AC9.1.4)
  const t25 = page.getByTestId(`ticket-${done.number}`);
  await expect(t25).toHaveAttribute('data-wait', 'none');
  await expect(t25).not.toHaveClass(/\blate\b/);
  await expect(page.getByTestId(`ticket-wait-${done.number}`)).toHaveCount(0);
});

test('the board\'s 30-second clock turns a ticket amber at 10 minutes and red at 20 (AC9.1.1)', async ({ page, request }) => {
  const order = await placeOrderV2(request, TABLE, [{ itemId: 'garden-soup', quantity: 1 }]);
  await installBoardClock(page, 9 * 60_000 + 20_000);
  await openBoard(page);
  const ticket = page.getByTestId(`ticket-${order.number}`);
  await expect(ticket.locator('.ago')).toHaveText('9 min ago');

  await page.clock.runFor(60_000);
  await expect(page.getByTestId(`ticket-wait-${order.number}`)).toHaveText('⏳Waiting long · 10 min');
  await expect(ticket).toHaveClass(/\blong\b/);

  await page.clock.runFor(10 * 60_000);
  await expect(page.getByTestId(`ticket-wait-${order.number}`)).toHaveText('⏰Late · 20 min');
  await expect(ticket).toHaveClass(/\blate\b/);

  // completing it takes the timer and the colour away
  await moveOrder(request, order.number, 'PENDING', 'PREPARING');
  await moveOrder(request, order.number, 'PREPARING', 'COMPLETED');
  await expect(ticket).toHaveAttribute('data-status', 'COMPLETED');
  await expect(ticket).toHaveAttribute('data-wait', 'none');
  await expect(page.getByTestId(`ticket-wait-${order.number}`)).toHaveCount(0);
});
