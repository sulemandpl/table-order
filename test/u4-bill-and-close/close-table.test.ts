// Close table on the bill screen (U4; BR3.5, BR3.6): every answer of the close, and a second press ignored.
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../client/src/api/client.ts';
import type { Bill } from '../../client/src/screens/staff/bill/billView.ts';
import {
  FALLBACK_MESSAGE,
  closeOutcome,
  createCloseAction,
  refusalNotice,
  type CloseOutcome,
  type CloseResult,
} from '../../client/src/screens/staff/bill/closeTable.ts';
import { billOrder } from './fixtures.ts';

const refused = (outcome: CloseOutcome | null) => {
  if (!outcome || outcome.kind !== 'refused') throw new Error(`Expected a refusal, got ${JSON.stringify(outcome)}`);
  return outcome;
};

const reloaded: Bill = {
  tableId: 2,
  visitId: 'v-2',
  orders: [billOrder(11, 'COMPLETED', [['Chicken Burger', 1350, 1]]), billOrder(19, 'PENDING', [['Vanilla Ice Cream', 450, 2]])],
  totalCents: 2250,
  openOrders: [19],
  orderCount: 2,
  canClose: false,
};

describe('close table', () => {
  it('a 200 goes back to the kitchen board', async () => {
    const result: CloseResult = { tableId: 2, visitId: 'v-2', closedAt: '2026-12-05T13:00:00.000Z' };
    const action = createCloseAction(async () => result);
    expect(await action.close('v-2')).toEqual({ kind: 'closed', navigateTo: '/staff' });
  });

  it('ORDERS_STILL_OPEN names the new order with its status from the reloaded bill', () => {
    const error = new ApiError(409, 'ORDERS_STILL_OPEN', 'Still open.', { openOrders: [19] });
    const outcome = refused(closeOutcome({ ok: false, error }));
    expect(outcome).toMatchObject({ reload: true, code: 'ORDERS_STILL_OPEN', openOrders: [19] });
    expect(refusalNotice(2, outcome, reloaded)).toEqual({
      title: "Table 2 wasn't closed",
      body: 'New order #19 arrived just now and is still Pending. The table stays open.',
    });
    // the reload failed: the order is still named
    expect(refusalNotice(2, outcome, null).body).toBe('New order #19 arrived just now and is still open. The table stays open.');
    // the kitchen already finished it by the time the bill reloaded
    const finished = { ...reloaded, orders: [billOrder(19, 'COMPLETED', [['Vanilla Ice Cream', 450, 2]])] };
    expect(refusalNotice(2, outcome, finished).body).toBe('New order #19 arrived just now and is now Completed. The table stays open.');
  });

  it("TABLE_CLOSED shows the server's sentence and reloads", () => {
    const error = new ApiError(409, 'TABLE_CLOSED', 'This table visit is already closed.', { currentVisitId: null });
    const outcome = refused(closeOutcome({ ok: false, error }));
    expect(outcome.reload).toBe(true);
    expect(refusalNotice(4, outcome, null)).toEqual({ title: "Table 4 wasn't closed", body: 'This table visit is already closed.' });
  });

  it("NO_ORDERS shows the server's sentence", () => {
    const error = new ApiError(409, 'NO_ORDERS', 'There is nothing to close: the table has no orders.');
    const outcome = refused(closeOutcome({ ok: false, error }));
    expect(refusalNotice(4, outcome, null).body).toBe('There is nothing to close: the table has no orders.');
  });

  it('no answer from the server keeps the table open and says so', async () => {
    const action = createCloseAction(async () => {
      throw new ApiError(0, 'NETWORK_ERROR', "We couldn't reach the server. Check your connection and try again.");
    });
    const outcome = refused(await action.close('v-2'));
    expect(outcome).toMatchObject({ code: 'NETWORK_ERROR', reload: true });
    expect(refusalNotice(2, outcome, null).body).toBe("We couldn't reach the server. Check your connection and try again.");
    // a failure that is not an ApiError still answers a sentence
    const odd = refused(closeOutcome({ ok: false, error: new TypeError('boom') }));
    expect(odd.message).toBe(FALLBACK_MESSAGE);
  });

  it('a second press while "Closing…" is out is ignored and sends nothing', async () => {
    let calls = 0;
    let finish!: (result: CloseResult) => void;
    const action = createCloseAction(
      () =>
        new Promise<CloseResult>((resolve) => {
          calls += 1;
          finish = resolve;
        }),
    );
    const first = action.close('v-2');
    expect(action.busy).toBe(true);
    expect(await action.close('v-2')).toBeNull();
    expect(calls).toBe(1);
    finish({ tableId: 2, visitId: 'v-2', closedAt: '2026-12-05T13:00:00.000Z' });
    expect(await first).toEqual({ kind: 'closed', navigateTo: '/staff' });
    expect(action.busy).toBe(false);
  });
});
