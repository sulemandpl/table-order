// U9 rating smileys on the diner's phone (US10.1; AC10.1.1 to AC10.1.5, BR27, BR31.2): after staff close the table
// from its bill, "This table was closed" shows "How was your meal?" with a row per billed dish. A tap shows at once
// and is saved; a later tap changes it; a reload keeps it; a failed save puts the earlier choice back with the
// message; once the next guests open a new visit, the smileys go.
import { expect, test } from '@playwright/test';
import { BURGER, CALAMARI, COFFEE, closeFromBill, closedPhone, freeTable, placeOrderV2, ratingsToday, resetMenu } from './helpers.ts';

const TABLE = 4;

test.beforeEach(async ({ request }) => {
  await resetMenu(request);
  await freeTable(request, TABLE);
});
test.afterAll(async ({ request }) => freeTable(request, TABLE));

test('staff close the table from its bill; the phone rates its dishes, changes its mind and keeps it on reload', async ({ page, request, browser }) => {
  const { phone } = await closedPhone(browser, request, TABLE, [CALAMARI, BURGER, COFFEE], (id) => closeFromBill(page, request, id));
  try {
    const card = phone.getByTestId('rating-card');
    await expect(card.getByRole('heading', { name: 'How was your meal?' })).toBeVisible();
    await expect(card).toContainText('One tap per dish. You can change your mind.');
    for (const name of ['Crispy Calamari', 'Chicken Burger', 'Iced Coffee']) await expect(card.getByRole('group', { name: `Rate ${name}` })).toBeVisible();

    const before = (await ratingsToday(request)).dishes.find((d) => d.itemId === 'crispy-calamari')?.happy ?? 0;
    await phone.getByTestId('rate-crispy-calamari-happy').click();
    await expect(phone.getByTestId('rate-crispy-calamari-happy')).toHaveAttribute('aria-pressed', 'true');
    await expect(phone.getByTestId('rating-thanks')).toHaveText('Thanks! 1 of 3 dishes rated.');
    await expect.poll(async () => (await ratingsToday(request)).dishes.find((d) => d.itemId === 'crispy-calamari')?.happy).toBe(before + 1);

    // a later tap replaces it
    await phone.getByTestId('rate-crispy-calamari-neutral').click();
    await expect(phone.getByTestId('rate-crispy-calamari-neutral')).toHaveAttribute('aria-pressed', 'true');
    await expect(phone.getByTestId('rate-crispy-calamari-happy')).toHaveAttribute('aria-pressed', 'false');
    await phone.getByTestId('rate-chicken-burger-unhappy').click();
    await expect(phone.getByTestId('rating-thanks')).toHaveText('Thanks! 2 of 3 dishes rated.');
    await expect.poll(async () => (await ratingsToday(request)).dishes.find((d) => d.itemId === 'crispy-calamari')?.happy).toBe(before);

    // a reload on the same phone shows its choices
    await phone.reload();
    await expect(phone.getByTestId('rate-crispy-calamari-neutral')).toHaveAttribute('aria-pressed', 'true');
    await expect(phone.getByTestId('rate-chicken-burger-unhappy')).toHaveAttribute('aria-pressed', 'true');
    await expect(phone.getByTestId('rate-iced-coffee-happy')).toHaveAttribute('aria-pressed', 'false');
  } finally {
    await phone.context().close();
  }
});

test('a failed save puts the earlier choice back and says so (BR27.5)', async ({ request, browser }) => {
  const { phone } = await closedPhone(browser, request, TABLE, [CALAMARI]);
  try {
    await phone.getByTestId('rate-crispy-calamari-happy').click();
    await expect(phone.getByTestId('rating-thanks')).toHaveText('Thanks! 1 of 1 dish rated.');
    await phone.route('**/ratings/crispy-calamari', (route) =>
      route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' } }) }),
    );
    await phone.getByTestId('rate-crispy-calamari-unhappy').click();
    await expect(phone.getByTestId('rating-error')).toHaveText('Something went wrong. Please try again.');
    await expect(phone.getByTestId('rate-crispy-calamari-happy')).toHaveAttribute('aria-pressed', 'true');
    await expect(phone.getByTestId('rate-crispy-calamari-unhappy')).toHaveAttribute('aria-pressed', 'false');
  } finally {
    await phone.context().close();
  }
});

test('only billed dishes are offered, and the smileys go once the next guests open a new visit (AC10.1.3, AC10.1.4)', async ({ request, browser }) => {
  const { phone, visitId } = await closedPhone(browser, request, TABLE, [CALAMARI, { ...CALAMARI, quantity: 2 }]);
  try {
    await expect(phone.locator('[data-testid^="rate-row-"]')).toHaveCount(1);
    await placeOrderV2(request, TABLE, [COFFEE]); // the next guests' first order opens a new visit
    const res = await request.put(`/api/tables/${TABLE}/visits/${visitId}/ratings/crispy-calamari`, { data: { phoneId: 'another-phone-id-1', rating: 'happy' } });
    expect(res.status()).toBe(409);
    await phone.reload();
    await expect(phone.getByTestId('rating-card')).toHaveCount(0);
  } finally {
    await phone.context().close();
  }
});
