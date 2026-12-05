// Moving orders on the Kitchen board (U3; BR2.1 to BR2.4): the one forward move each status offers, and
// what every answer of POST /api/orders/:number/status (C3) turns into.
import { ApiError } from '../../../api/client.ts';
import { STATUS_WORDS, isStatus, type Order, type OrderStatus } from './boardState.ts';

export interface MoveAction {
  from: OrderStatus;
  to: OrderStatus;
  label: string;
  ariaLabel: string;
  /** The mockup's button class: blue to Preparing, green to Completed. */
  kind: 'to-prep' | 'to-done';
}

export interface ToastMessage {
  title: string;
  body?: string;
  tone: 'info' | 'error';
}

export type MoveOutcome =
  | { kind: 'moved'; status: OrderStatus; statusChangedAt?: string }
  | { kind: 'conflict'; status: OrderStatus; toast: ToastMessage }
  | { kind: 'failed'; toast: ToastMessage; reload: true };

export const MOVING_LABEL = 'Moving…';
export const NO_ANSWER_MESSAGE = "We couldn't reach the server. Try again.";

/** BR2.1: only the next forward step; Completed and Cancelled offer nothing. */
export function nextMove(order: Pick<Order, 'number' | 'status'>): MoveAction | null {
  if (order.status === 'PENDING') {
    return {
      from: 'PENDING',
      to: 'PREPARING',
      label: 'Start preparing →',
      ariaLabel: `Start preparing order #${order.number}`,
      kind: 'to-prep',
    };
  }
  if (order.status === 'PREPARING') {
    return {
      from: 'PREPARING',
      to: 'COMPLETED',
      label: 'Mark completed ✓',
      ariaLabel: `Mark order #${order.number} completed`,
      kind: 'to-done',
    };
  }
  return null;
}

/** BR2.2 to BR2.4: the answer of a move, as the board's next state and toast. */
export function moveOutcome(
  number: number,
  answer: { ok: true; order: Pick<Order, 'status' | 'statusChangedAt'> } | { ok: false; error: unknown },
): MoveOutcome {
  if (answer.ok) {
    if (!isStatus(answer.order.status)) {
      return { kind: 'failed', reload: true, toast: { tone: 'error', title: 'Something went wrong. Please try again.' } };
    }
    return { kind: 'moved', status: answer.order.status, statusChangedAt: answer.order.statusChangedAt };
  }

  const error = answer.error;
  if (error instanceof ApiError) {
    const current = error.details?.currentStatus;
    if (error.code === 'STATUS_CONFLICT' && isStatus(current)) {
      // BR2.3: another screen (or the diner) came first; show the real status.
      if (current === 'CANCELLED') {
        return {
          kind: 'conflict',
          status: current,
          toast: { tone: 'info', title: `Order #${number} was cancelled by the diner`, body: 'This board now shows its current status.' },
        };
      }
      return {
        kind: 'conflict',
        status: current,
        toast: {
          tone: 'info',
          title: `Order #${number} was already moved`,
          body: `Another staff screen moved it to ${STATUS_WORDS[current]} first. This board now shows its current status.`,
        },
      };
    }
    // BR2.4: any other refusal, or no answer: the server's sentence, then the board loads again.
    const title = error.unreachable ? NO_ANSWER_MESSAGE : error.message;
    return { kind: 'failed', reload: true, toast: { tone: 'error', title } };
  }
  return { kind: 'failed', reload: true, toast: { tone: 'error', title: 'Something went wrong. Please try again.' } };
}
