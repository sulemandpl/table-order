// US6.1 (BR21.1 to BR21.3, BR24.1 to BR24.3): staff mark a dish from the kitchen board; every open order holding it
// is asked within 2 seconds; unavailable shows Sold out on the Menu, delayed leaves it orderable.
import { expect, test } from '@playwright/test';
import { COFFEE, RISOTTO, cleanRecovery, markFromBoard, openBoard, openPhone, placeOrderV2, tableOrders } from './helpers.ts';

const TABLES = [3, 9, 5];

test.describe('U8 marking a dish', () => {
  test.describe.configure({ timeout: 60_000 });
  test.beforeEach(async ({ request }) => cleanRecovery(request, TABLES));
  test.afterEach(async ({ request }) => cleanRecovery(request, TABLES));

  test('a mark from the board reaches two tables within 2 seconds and names them (AC6.1.1)', async ({ page, request, browser }) => {
    await placeOrderV2(request, 3, [RISOTTO, COFFEE]);
    await placeOrderV2(request, 9, [RISOTTO]);
    const three = await openPhone(browser, 3);
    const nine = await openPhone(browser, 9);
    await openBoard(page);
    const [order] = await tableOrders(request, 3);
    const line = order.lines[0].lineId;
    await expect(page.getByTestId(`mark-unavailable-${line}`)).toHaveText('Unavailable');

    const started = Date.now();
    await markFromBoard(page, line, 'unavailable');
    await expect(three.getByTestId('recovery-sheet')).toBeVisible({ timeout: 2000 });
    await expect(nine.getByTestId('recovery-sheet')).toBeVisible({ timeout: Math.max(1, 2000 - (Date.now() - started)) });

    await expect(page.getByTestId('recovery-toast-title')).toHaveText('Mushroom Risotto marked unavailable');
    await expect(page.getByTestId('recovery-toast-body')).toHaveText('Tables 3 and 9 are choosing what to do. It now shows Sold out on the Menu.');
    await expect(page.getByTestId(`mark-unavailable-${line}`)).toHaveText('⊘ Unavailable');
    await expect(page.getByTestId(`mark-unavailable-${line}`)).toHaveAccessibleName('Mushroom Risotto marked unavailable');
    await expect(page.getByTestId(`asked-${line}`)).toHaveText(/^⏳ Asked table · [45]:\d\d$/);
    // the other line of the ticket is not asked
    await expect(page.getByTestId(`asked-${order.lines[1].lineId}`)).toHaveCount(0);
    await three.context().close();
    await nine.context().close();
  });

  test('unavailable shows Sold out on the Menu (AC6.1.2)', async ({ page, request, browser }) => {
    await placeOrderV2(request, 3, [RISOTTO]);
    const phone = await openPhone(browser, 5);
    await expect(phone.getByTestId('menu-item-mushroom-risotto')).toHaveAttribute('data-sold-out', 'false');
    await openBoard(page);
    const [order] = await tableOrders(request, 3);
    await markFromBoard(page, order.lines[0].lineId, 'unavailable');
    await expect(phone.getByTestId('menu-item-mushroom-risotto')).toHaveAttribute('data-sold-out', 'true', { timeout: 2000 });
    await expect(phone.getByTestId('add-mushroom-risotto')).toBeDisabled();
    await phone.context().close();
  });

  test('delayed leaves the dish orderable and lights Delayed only; pressing a lit mark sends nothing (AC6.1.3, BR24.1)', async ({ page, request, browser }) => {
    await placeOrderV2(request, 3, [RISOTTO]);
    const phone = await openPhone(browser, 5);
    await openBoard(page);
    const [order] = await tableOrders(request, 3);
    const line = order.lines[0].lineId;
    const posts: string[] = [];
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().endsWith('/api/recovery/marks')) posts.push(req.url());
    });
    await markFromBoard(page, line, 'delayed');
    await expect(page.getByTestId('recovery-toast-title')).toHaveText('Mushroom Risotto marked delayed');
    await expect(page.getByTestId('recovery-toast-body')).toHaveText('Table 3 is choosing what to do.');
    await expect(page.getByTestId(`mark-delayed-${line}`)).toHaveText('⏳ Delayed');
    // Unavailable stays offered, for the upgrade (BR21.1)
    await expect(page.getByTestId(`mark-unavailable-${line}`)).toHaveAttribute('aria-pressed', 'false');
    await page.getByTestId(`mark-delayed-${line}`).click();
    await page.waitForTimeout(300);
    expect(posts).toHaveLength(1);
    await expect(phone.getByTestId('menu-item-mushroom-risotto')).toHaveAttribute('data-sold-out', 'false');
    await expect(phone.getByTestId('add-mushroom-risotto')).toBeEnabled();
    await phone.context().close();
  });
});
