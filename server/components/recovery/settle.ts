// The settle check (U8; BR23.3; AC6.5.1, AC6.5.2): every second, and once at start-up before the server serves,
// every open offer whose 5 minutes have passed settles, whether or not a phone is open. Each offer settles in its
// own write transaction. An order that already finished, or a line already gone, closes the offer as
// order-finished and is never retried; any other failure is logged by offerId only and tried again next second.
import type { ServerContext } from '../../context.ts';
import { isOrderFinishedError, type RecoveryService } from './service.ts';

export const SETTLE_EVERY_MS = 1000;

export interface SettlePassResult {
  settled: string[];
  closed: string[];
  failed: string[];
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** One pass over the overdue offers; answers which settled, which closed as order-finished and which failed. */
export function settleOverdue(ctx: ServerContext, service: RecoveryService): SettlePassResult {
  const result: SettlePassResult = { settled: [], closed: [], failed: [] };
  let due: string[];
  try {
    due = ctx.withReadTransaction((tx) => service.overdueIds(tx));
  } catch (error) {
    console.error(`The recovery settle check could not read the overdue offers: ${reasonOf(error)}`);
    return result;
  }
  for (const offerId of due) {
    try {
      const settled = ctx.withWriteTransaction((tx) => service.timeout(tx, offerId));
      if (settled) result.settled.push(offerId);
    } catch (error) {
      if (isOrderFinishedError(error)) {
        try {
          const closed = ctx.withWriteTransaction((tx) => service.closeFinished(tx, offerId));
          if (closed) result.closed.push(offerId);
        } catch (closeError) {
          console.error(`Recovery offer ${offerId} could not be closed; it is tried again next second: ${reasonOf(closeError)}`);
          result.failed.push(offerId);
        }
        continue;
      }
      console.error(`Recovery offer ${offerId} could not be settled; it is tried again next second: ${reasonOf(error)}`);
      result.failed.push(offerId);
    }
  }
  return result;
}

/** Runs the start-up pass at once, then every second until the server closes. */
export function startSettleCheck(ctx: ServerContext, service: RecoveryService, everyMs = SETTLE_EVERY_MS): () => void {
  settleOverdue(ctx, service);
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    try {
      settleOverdue(ctx, service);
    } finally {
      running = false;
    }
  }, everyMs);
  timer.unref?.();
  return () => clearInterval(timer);
}
