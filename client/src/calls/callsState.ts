// The diner's calls (US8.1; BR7.1, BR7.2; C12, C13): which calls of this table are open, kept in step from
// GET /api/tables/{id}/calls and the call events, and what the 🛎 sheet shows for each. Plain functions, so they
// are tested without a browser.
import type { LiveMessage } from '../live/liveClient.ts';

export type CallType = 'waiter' | 'bill';

export interface TableCall {
  callId: string;
  tableId: number;
  visitId: string;
  type: CallType;
  openedAt: string;
  doneAt: string | null;
}

export const CALL_TEXT: Record<CallType, { icon: string; title: string; sub: string; notice: string }> = {
  waiter: { icon: '🛎', title: 'Call the waiter', sub: 'Someone comes to your table', notice: "We've let the team know you called the waiter." },
  bill: { icon: '🧾', title: 'Ask for the bill', sub: "Staff bring your table's bill", notice: "We've let the team know you asked for the bill." },
};

export const ON_THE_WAY = 'Staff are on the way';
export const WAITING = '✓ Waiting';

function isCall(value: unknown): value is TableCall {
  if (!value || typeof value !== 'object') return false;
  const call = value as Partial<TableCall>;
  return typeof call.callId === 'string' && (call.type === 'waiter' || call.type === 'bill') && typeof call.tableId === 'number';
}

/** The open calls from GET /api/tables/{id}/calls; anything unreadable is dropped. */
export function readCalls(body: unknown): TableCall[] {
  const calls = (body as { calls?: unknown } | null)?.calls;
  return Array.isArray(calls) ? calls.filter(isCall).filter((call) => call.doneAt === null) : [];
}

/** Adds or replaces one open call (one per type, BR7.1). */
export function withCall(calls: TableCall[], call: TableCall): TableCall[] {
  return [...calls.filter((c) => c.type !== call.type && c.callId !== call.callId), call];
}

/** BR7.2 to BR7.4: call.opened adds, call.done and table.closed take away; other events change nothing. */
export function applyCallEvent(calls: TableCall[], message: LiveMessage, tableId: number): TableCall[] {
  if (!('sequence' in message) || message.tableId !== tableId) return calls;
  if (message.type === 'call.opened') {
    const call = message.data.call;
    return isCall(call) && call.doneAt === null ? withCall(calls, call) : calls;
  }
  if (message.type === 'call.done') {
    const callId = message.data.callId;
    return typeof callId === 'string' ? calls.filter((call) => call.callId !== callId) : calls;
  }
  if (message.type === 'table.closed') return [];
  return calls;
}

/** Whether a call of this type is open, so its button shows "✓ Waiting" and does nothing (BR7.2). */
export function isWaiting(calls: TableCall[], type: CallType): boolean {
  return calls.some((call) => call.type === type);
}

/** The words under a waiting button: "Called just now", "Called 3 min ago". */
export function calledText(openedAt: string, now: number): string {
  const opened = Date.parse(openedAt);
  if (Number.isNaN(opened)) return 'Called';
  const minutes = Math.floor(Math.max(0, now - opened) / 60_000);
  return minutes < 1 ? 'Called just now' : `Called ${minutes} min ago`;
}
