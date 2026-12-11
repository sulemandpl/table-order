// Browser-test helpers for U6. U5's helpers are reused as they are; these add launching and ending a special through
// the staff Specials screen (and through C11 for set-up and clean-up), completing an order on the kitchen board,
// and the diner's allergies. Every spec ends the special it started, so no other Unit's spec sees one running.
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { mockupsDir as v2MockupsDir } from '../u5-foundation/helpers.ts';

export { blockStream, dropStreams, freeTable, placeOrderV2, resetMenu, seedCartV2, setAllergies, waitLive, type V2Line } from '../u5-foundation/helpers.ts';
export { moveOrder } from '../u2-diner-screens/helpers.ts';

export const mockupsDir = v2MockupsDir;

export const TRUFFLE = 'truffle-tagliatelle';
export const PAVLOVA = 'mango-passion-pavlova';

/** Ends the running special through C11, if one runs (clean-up between specs). */
export async function endAnySpecial(request: APIRequestContext): Promise<void> {
  const res = await request.delete('/api/specials/run');
  expect([200, 409], await res.text()).toContain(res.status());
}

/** Launches a special through C11 (set-up for diner specs). Answers the run. */
export async function launchViaApi(
  request: APIRequestContext,
  itemId: string,
  minutes = 30,
  portions = 10,
): Promise<{ runId: string; endsAt: string; name: string; left: number }> {
  const res = await request.post('/api/specials/run', { data: { itemId, minutes, portions } });
  expect(res.status(), await res.text()).toBe(201);
  return res.json();
}

/** Opens /staff/specials on a signed-in page and waits until it shows its choosing or running view. */
export async function openSpecials(page: Page): Promise<void> {
  await page.goto('/staff/specials');
  await expect(page.getByTestId('staff-shell')).toHaveAttribute('data-live', 'live');
  await expect(page.getByTestId('special-launch').or(page.getByTestId('special-running'))).toBeVisible();
}

/** US5.1: launches a special through the staff Specials screen and waits for the running view. */
export async function launchOnScreen(page: Page, itemId: string, minutes = 30, portions = 10): Promise<void> {
  await openSpecials(page);
  await page.getByTestId(`special-dish-${itemId}`).click();
  await page.getByTestId('special-minutes').fill(String(minutes));
  await page.getByTestId('special-portions').fill(String(portions));
  await page.getByTestId('special-launch').click();
  await expect(page.getByTestId('special-running')).toBeVisible();
}

/** BR15.6: ends the running special through "End special now" and "End it". */
export async function endOnScreen(page: Page): Promise<void> {
  await page.getByTestId('special-end').click();
  await expect(page.getByTestId('end-dialog')).toBeVisible();
  await page.getByTestId('end-confirm').click();
  await expect(page.getByTestId('special-launch')).toBeVisible();
}

/** Staff mark an order Completed on the kitchen board, through its two moves (Pending, Preparing, Completed). */
export async function completeOnBoard(page: Page, number: number): Promise<void> {
  await page.goto('/staff');
  await expect(page.getByTestId('staff-shell')).toHaveAttribute('data-live', 'live');
  const status = page.getByTestId(`ticket-status-${number}`);
  await expect(status).toBeVisible();
  await page.getByTestId(`move-${number}`).click();
  await expect(page.getByTestId(`ticket-${number}`)).toHaveAttribute('data-status', 'PREPARING');
  await page.getByTestId(`move-${number}`).click();
  await expect(page.getByTestId(`ticket-${number}`)).toHaveAttribute('data-status', 'COMPLETED');
}

/** The current visit of a table, so a second order joins it. */
export async function currentVisit(request: APIRequestContext, tableId: number): Promise<string | null> {
  const res = await request.get(`/api/tables/${tableId}`);
  expect(res.status()).toBe(200);
  return ((await res.json()) as { currentVisitId: string | null }).currentVisitId;
}
