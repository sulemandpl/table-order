// Moving orders (U3; BR2.1 to BR2.4): the forward move per status and every answer of the status API.
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../client/src/api/client.ts';
import { NO_ANSWER_MESSAGE, moveOutcome, nextMove } from '../../client/src/screens/staff/board/moves.ts';

describe('moves', () => {
  it('offers only the next forward move per status (BR2.1)', () => {
    expect(nextMove({ number: 16, status: 'PENDING' })).toEqual({
      from: 'PENDING',
      to: 'PREPARING',
      label: 'Start preparing →',
      ariaLabel: 'Start preparing order #16',
      kind: 'to-prep',
    });
    expect(nextMove({ number: 15, status: 'PREPARING' })).toEqual({
      from: 'PREPARING',
      to: 'COMPLETED',
      label: 'Mark completed ✓',
      ariaLabel: 'Mark order #15 completed',
      kind: 'to-done',
    });
    expect(nextMove({ number: 12, status: 'COMPLETED' })).toBeNull();
    expect(nextMove({ number: 13, status: 'CANCELLED' })).toBeNull();
  });

  it('a 200 shows the new status (BR2.2)', () => {
    expect(moveOutcome(16, { ok: true, order: { status: 'PREPARING', statusChangedAt: '2026-12-05T12:05:00.000Z' } })).toEqual({
      kind: 'moved',
      status: 'PREPARING',
      statusChangedAt: '2026-12-05T12:05:00.000Z',
    });
  });

  it('STATUS_CONFLICT shows "already moved" and the current status (BR2.3)', () => {
    const error = new ApiError(409, 'STATUS_CONFLICT', 'This order was already moved.', { currentStatus: 'PREPARING' });
    const outcome = moveOutcome(16, { ok: false, error });
    expect(outcome).toEqual({
      kind: 'conflict',
      status: 'PREPARING',
      toast: {
        tone: 'info',
        title: 'Order #16 was already moved',
        body: 'Another staff screen moved it to Preparing first. This board now shows its current status.',
      },
    });
  });

  it('STATUS_CONFLICT on a cancelled order says the diner cancelled it (BR2.3)', () => {
    const error = new ApiError(409, 'STATUS_CONFLICT', 'This order was already moved.', { currentStatus: 'CANCELLED' });
    const outcome = moveOutcome(21, { ok: false, error });
    expect(outcome).toMatchObject({ kind: 'conflict', status: 'CANCELLED', toast: { title: 'Order #21 was cancelled by the diner' } });
  });

  it('another refusal shows the server sentence and reloads the board (BR2.4)', () => {
    const error = new ApiError(400, 'VALIDATION_FAILED', 'An order can only move one step forward.');
    expect(moveOutcome(16, { ok: false, error })).toEqual({
      kind: 'failed',
      reload: true,
      toast: { tone: 'error', title: 'An order can only move one step forward.' },
    });
    const conflictWithoutStatus = new ApiError(409, 'STATUS_CONFLICT', 'Conflict.', {});
    expect(moveOutcome(16, { ok: false, error: conflictWithoutStatus })).toMatchObject({ kind: 'failed', reload: true });
  });

  it('no answer shows "We couldn\'t reach the server. Try again." and reloads (BR2.4)', () => {
    const error = new ApiError(0, 'NETWORK_ERROR', "We couldn't reach the server. Check your connection and try again.");
    expect(moveOutcome(16, { ok: false, error })).toEqual({ kind: 'failed', reload: true, toast: { tone: 'error', title: NO_ANSWER_MESSAGE } });
    expect(moveOutcome(16, { ok: false, error: new Error('boom') })).toMatchObject({ kind: 'failed', reload: true });
    expect(moveOutcome(16, { ok: true, order: { status: 'WEIRD' as never, statusChangedAt: '' } })).toMatchObject({ kind: 'failed' });
  });

  it('a server sentence holding markup stays the same plain text (BR4.1)', () => {
    const message = '<img src=x onerror=alert(1)> was <b>refused</b>';
    const outcome = moveOutcome(16, { ok: false, error: new ApiError(404, 'ORDER_NOT_FOUND', message) });
    expect(outcome.kind === 'failed' && outcome.toast.title).toBe(message);
  });
});
