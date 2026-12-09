// U5 My allergies (US4.1; BR4.1, BR4.2): set from the 🛎 sheet, kept on this phone after a reload, a closed
// table and a new visit, cleared with Clear all, and never sent to the server.
import { expect, test } from '@playwright/test';
import { closeTable, freeTable, placeOrderV2, setAllergies } from './helpers.ts';

const TABLE = 7;

test.beforeEach(async ({ request }) => {
  await freeTable(request, TABLE);
});
test.afterAll(async ({ request }) => {
  await freeTable(request, TABLE);
});

test('allergies chosen in the sheet stay after a reload and a closed table, and Clear all empties them', async ({ page, request }) => {
  const sent: string[] = [];
  page.on('request', (req) => {
    const body = req.postData();
    if (body) sent.push(body);
  });
  await page.goto(`/table/${TABLE}`);
  await setAllergies(page, []);
  await page.getByTestId('service-button').click();
  await expect(page.getByTestId('allergy-summary')).toHaveText('None set');
  await page.getByTestId('open-allergies').click();
  const sheet = page.getByTestId('allergy-sheet');
  await expect(sheet.locator('.allergen-grid input[type=checkbox]')).toHaveCount(14);
  await sheet.getByTestId('allergen-peanuts').check();
  await sheet.getByTestId('allergen-milk').check();
  await expect(sheet.getByTestId('allergies-count')).toHaveText('2 chosen');
  await sheet.getByTestId('allergies-save').click();
  await expect(page.getByTestId('allergy-summary')).toHaveText('Milk, Peanuts');

  await page.reload();
  await page.getByTestId('service-button').click();
  await expect(page.getByTestId('allergy-summary')).toHaveText('Milk, Peanuts');
  await page.keyboard.press('Escape');

  const order = await placeOrderV2(request, TABLE, [{ itemId: 'garden-soup', quantity: 1 }]);
  await page.reload();
  await closeTable(request, TABLE);
  await expect(page.getByTestId('table-closed')).toBeVisible();
  await page.getByTestId('start-new-order').click();
  await page.getByTestId('service-button').click();
  await expect(page.getByTestId('allergy-summary')).toHaveText('Milk, Peanuts');
  expect(order.visitId).toBeTruthy();

  await page.getByTestId('open-allergies').click();
  await page.getByTestId('allergies-clear').click();
  await expect(page.getByTestId('allergies-count')).toHaveText('0 chosen');
  await page.getByTestId('allergies-save').click();
  await expect(page.getByTestId('allergy-summary')).toHaveText('None set');
  expect(await page.evaluate(() => localStorage.getItem('table-order:allergies'))).toBeNull();
  expect(sent.some((body) => /peanuts|"milk"/.test(body))).toBe(false);
});

test('closing the allergy sheet without Save keeps what was saved', async ({ page }) => {
  await page.goto(`/table/${TABLE}`);
  await setAllergies(page, ['gluten']);
  await page.getByTestId('service-button').click();
  await page.getByTestId('open-allergies').click();
  await page.getByTestId('allergen-sesame').check();
  await page.getByTestId('allergy-sheet-close').click();
  await expect(page.getByTestId('allergy-summary')).toHaveText('Gluten');
});
