// Close table on the bill screen (BR3.5, BR3.6): every answer of the close turned into the next state, and a
// guard so a second press while "Closing…" is out is ignored. Plain TypeScript, tested without a browser.
import { ApiError } from '../../../api/client.ts';
import { statusName, tableName, type Bill } from './billView.ts';

export interface CloseResult {
  tableId: number;
  visitId: string;
  closedAt: string;
}

export type CloseAnswer = { ok: true; result: CloseResult } | { ok: false; error: unknown };

export type CloseOutcome =
  /** 200: go back to the kitchen board. */
  | { kind: 'closed'; navigateTo: '/staff' }
  /** Any refusal or failure: the table stays open, the bill loads again, and the alert says why. */
  | { kind: 'refused'; reload: true; code: string; openOrders: number[]; message: string };

export const FALLBACK_MESSAGE = 'Something went wrong. Please try again.';

/** BR3.5, BR3.6: the next state after the close's answer. */
export function closeOutcome(answer: CloseAnswer): CloseOutcome {
  if (answer.ok) return { kind: 'closed', navigateTo: '/staff' };
  const { error } = answer;
  if (error instanceof ApiError) {
    const raw = error.details?.openOrders;
    const openOrders = Array.isArray(raw) ? raw.filter((n): n is number => typeof n === 'number' && Number.isInteger(n)) : [];
    return { kind: 'refused', reload: true, code: error.code, openOrders, message: error.message || FALLBACK_MESSAGE };
  }
  return { kind: 'refused', reload: true, code: 'INTERNAL_ERROR', openOrders: [], message: FALLBACK_MESSAGE };
}

export interface RefusalNotice {
  title: string;
  body: string;
}

/**
 * BR3.6: the alert after a refused close. ORDERS_STILL_OPEN names each order with its status from the reloaded
 * bill ("New order #19 arrived just now and is still Pending. The table stays open."); any other refusal shows
 * the server's sentence.
 */
export function refusalNotice(tableId: number, outcome: Extract<CloseOutcome, { kind: 'refused' }>, reloaded: Bill | null): RefusalNotice {
  const title = `${tableName(tableId)} wasn't closed`;
  if (outcome.code !== 'ORDERS_STILL_OPEN' || outcome.openOrders.length === 0) {
    return { title, body: outcome.message };
  }
  const byNumber = new Map((reloaded?.orders ?? []).map((order) => [order.number, order]));
  const sentences = outcome.openOrders.map((number) => {
    const order = byNumber.get(number);
    if (!order) return `New order #${number} arrived just now and is still open.`;
    if (order.status === 'PENDING' || order.status === 'PREPARING') {
      return `New order #${number} arrived just now and is still ${statusName(order.status)}.`;
    }
    return `New order #${number} arrived just now and is now ${statusName(order.status)}.`;
  });
  return { title, body: `${sentences.join(' ')} The table stays open.` };
}

/**
 * One close at a time: while a request is out, another press answers null and sends nothing. The caller
 * shows "Closing…" while `busy` is true.
 */
export function createCloseAction(send: (visitId: string) => Promise<CloseResult>) {
  let busy = false;
  return {
    get busy() {
      return busy;
    },
    async close(visitId: string): Promise<CloseOutcome | null> {
      if (busy) return null;
      busy = true;
      try {
        const result = await send(visitId);
        return closeOutcome({ ok: true, result });
      } catch (error) {
        if (!(error instanceof ApiError)) console.error('Closing the table failed:', error);
        return closeOutcome({ ok: false, error });
      } finally {
        busy = false;
      }
    },
  };
}
