// U7 new-order outline (US7.2; BR18.1, BR18.2, BR18.6; AC7.2.1, AC7.2.3): an order placed from /table/5 while the
// board is open is outlined, then plain after 10 seconds, with v1's "★ New" and v1's single announcement kept;
// orders on the board when it loads are not outlined; under reduced motion the outline is still. Tables 5 and 6.
import { expect, test } from '@playwright/test';
import { cleanTables, openBoard, outlineAnimation, placeOrderOnPhone, placeOrderV2 } from './helpers.ts';

const TABLE = 5;
const OTHER = 6;

test.beforeEach(async ({ request }) => {
  await cleanTables(request, [TABLE, OTHER]);
});
test.afterAll(async ({ request }) => {
  await cleanTables(request, [TABLE, OTHER]);
});

test('a new order from /table/5 is outlined within 2 s, then plain after 10 s; v1 announces it once (AC7.2.1)', async ({ page }) => {
  test.setTimeout(45_000);
  await openBoard(page);
  const phone = await page.context().newPage();
  const number = await placeOrderOnPhone(phone, TABLE, [{ itemId: 'crispy-calamari', quantity: 1 }]);
  const placedAt = Date.now();

  const ticket = page.getByTestId(`ticket-${number}`);
  await expect(ticket).toHaveAttribute('data-arrived', 'true', { timeout: 2000 });
  await expect(ticket).toHaveClass(/\barrived\b/);
  expect(await outlineAnimation(page, `ticket-${number}`)).toEqual({ animation: 'u7-arrived', border: 'solid' });
  // v1's look stays underneath: "★ New", and v1's own glow on the ticket itself
  await expect(page.getByTestId(`ticket-new-${number}`)).toBeVisible();
  expect(await ticket.evaluate((el) => getComputedStyle(el).animationName)).toBe('glow');
  // BR18.6: the order is announced once, by v1's announcer; U7's region says nothing about orders
  await expect(page.getByTestId('board-announcer')).toHaveText(`New order #${number} at Table ${TABLE}`);
  await expect(page.getByTestId('call-announcer')).toHaveText('');

  await expect(ticket).toHaveAttribute('data-arrived', 'false', { timeout: 12_000 });
  expect(Date.now() - placedAt).toBeGreaterThanOrEqual(9_000);
  await expect(ticket).not.toHaveClass(/\barrived\b/);
  await expect(page.getByTestId(`ticket-new-${number}`)).toBeVisible();
  await phone.close();
});

test('orders already on the board when it loads are not outlined, nor after a reload', async ({ page, request }) => {
  const order = await placeOrderV2(request, OTHER, [{ itemId: 'garden-soup', quantity: 1 }]);
  await openBoard(page);
  const ticket = page.getByTestId(`ticket-${order.number}`);
  await expect(ticket).toBeVisible();
  await expect(ticket).toHaveAttribute('data-arrived', 'false');
  await page.reload();
  await expect(page.getByTestId('staff-shell')).toHaveAttribute('data-live', 'live');
  await expect(ticket).toBeVisible();
  await expect(ticket).toHaveAttribute('data-arrived', 'false');
  await expect(page.locator('.tick.arrived')).toHaveCount(0);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the outline shows without animation (AC7.2.3)', async ({ page, request }) => {
    await openBoard(page);
    const order = await placeOrderV2(request, TABLE, [{ itemId: 'iced-coffee', quantity: 1, choiceIds: ['size:regular'] }]);
    const ticket = page.getByTestId(`ticket-${order.number}`);
    await expect(ticket).toHaveAttribute('data-arrived', 'true', { timeout: 2000 });
    expect(await outlineAnimation(page, `ticket-${order.number}`)).toEqual({ animation: 'none', border: 'solid' });
    expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
  });
});
