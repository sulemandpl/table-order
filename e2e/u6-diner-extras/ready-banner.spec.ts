// U6 order-ready banner (US7.1; BR14.1 to BR14.5): when the kitchen board marks an order Completed, the diner sees
// "Order #<n> is ready" under the header on the Menu and on My orders, never over the bottom tab bar; Dismiss
// takes it away; it goes by itself after 8 seconds; a reload shows no old banner.
import { expect, test, type Page } from '@playwright/test';
import { completeOnBoard, freeTable, moveOrder, placeOrderV2, resetMenu, waitLive } from './helpers.ts';

const TABLE = 5;

test.beforeEach(async ({ request }) => {
  await resetMenu(request);
  await freeTable(request, TABLE);
});
test.afterAll(async ({ request }) => {
  await freeTable(request, TABLE);
});

async function expectUnderHeaderAboveTabs(page: Page, number: number): Promise<void> {
  const banner = page.getByTestId(`ready-banner-${number}`);
  // measured once its drop-in has finished (it slides down from just above its place)
  await banner.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
  const header = (await page.getByTestId('diner-header').boundingBox())!;
  const box = (await banner.boundingBox())!;
  const tabs = (await page.getByTestId('tab-bar').boundingBox())!;
  expect(box.y, 'the banner sits under the header').toBeGreaterThanOrEqual(header.y + header.height - 1);
  expect(box.y + box.height, 'the banner never covers the tab bar').toBeLessThanOrEqual(tabs.y);
  await expect(page.getByTestId('tab-bar')).toBeVisible();
}

test('the board completing an order shows "Order #n is ready" on the Menu and on My orders; Dismiss and a reload clear it (AC7.1.1 to AC7.1.3)', async ({ page, context, request }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.addInitScript(() => {
    (window as unknown as { __buzz: number[] }).__buzz = [];
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: (pattern: unknown) => {
        (window as unknown as { __buzz: unknown[] }).__buzz.push(pattern);
        return true;
      },
    });
  });
  const first = await placeOrderV2(request, TABLE, [{ itemId: 'crispy-calamari', quantity: 1 }]);
  const second = await placeOrderV2(request, TABLE, [{ itemId: 'garden-soup', quantity: 1 }], first.visitId);
  await page.goto(`/table/${TABLE}`);
  await waitLive(page);

  const board = await context.newPage();
  await completeOnBoard(board, first.number);
  const banner = page.getByTestId(`ready-banner-${first.number}`);
  await expect(banner).toBeVisible({ timeout: 2_000 });
  await expect(banner).toHaveAttribute('role', 'status');
  await expect(banner).toContainText(`Order #${first.number} is ready`);
  await expect(banner).toContainText("It's on its way to your table.");
  await expectUnderHeaderAboveTabs(page, first.number);
  expect(await page.evaluate(() => (window as unknown as { __buzz: number[] }).__buzz)).toEqual([200]);

  await banner.getByRole('button', { name: 'Dismiss' }).click();
  await expect(banner).toHaveCount(0);

  // on My orders too
  await page.getByTestId('tab-orders').click();
  await moveOrder(request, second.number, 'PENDING', 'PREPARING');
  await moveOrder(request, second.number, 'PREPARING', 'COMPLETED');
  const next = page.getByTestId(`ready-banner-${second.number}`);
  await expect(next).toBeVisible({ timeout: 2_000 });
  await expectUnderHeaderAboveTabs(page, second.number);

  // a reload starts with no banner
  await page.reload();
  await waitLive(page);
  await page.waitForTimeout(500);
  await expect(page.getByTestId('ready-banners')).toHaveCount(0);
});

test('a banner goes by itself after 8 seconds, and an order of another table shows none (BR14.2, BR14.1)', async ({ page, request }) => {
  await page.clock.install();
  await freeTable(request, 6);
  const mine = await placeOrderV2(request, TABLE, [{ itemId: 'crispy-calamari', quantity: 1 }]);
  const theirs = await placeOrderV2(request, 6, [{ itemId: 'garden-soup', quantity: 1 }]);
  await page.goto(`/table/${TABLE}`);
  await waitLive(page);

  await moveOrder(request, theirs.number, 'PENDING', 'PREPARING');
  await moveOrder(request, theirs.number, 'PREPARING', 'COMPLETED');
  await moveOrder(request, mine.number, 'PENDING', 'PREPARING');
  await moveOrder(request, mine.number, 'PREPARING', 'COMPLETED');
  await expect(page.getByTestId(`ready-banner-${mine.number}`)).toBeVisible();
  await expect(page.getByTestId(`ready-banner-${theirs.number}`)).toHaveCount(0);

  await page.clock.fastForward('00:07');
  await expect(page.getByTestId(`ready-banner-${mine.number}`)).toBeVisible();
  await page.clock.fastForward('00:02');
  await expect(page.getByTestId(`ready-banner-${mine.number}`)).toHaveCount(0);
  await freeTable(request, 6);
});
