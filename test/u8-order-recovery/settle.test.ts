// U8 settle check (BR23.3): the failure branches of one pass and the every-second timer, with a stand-in
// transaction runner and service, so each branch is reached on purpose. The happy path against the real
// server is covered in recovery-api.test.ts and offer-state.test.ts.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../server/errors.ts';
import type { ServerContext } from '../../server/context.ts';
import type { RecoveryService } from '../../server/components/recovery/service.ts';
import { settleOverdue, startSettleCheck } from '../../server/components/recovery/settle.ts';

type Behaviour = {
  overdue?: () => string[];
  timeout?: (offerId: string) => unknown;
  closeFinished?: (offerId: string) => unknown;
};

function standIns(behaviour: Behaviour) {
  const tx = {} as never;
  const ctx = {
    withReadTransaction: <T>(fn: (t: never) => T) => fn(tx),
    withWriteTransaction: <T>(fn: (t: never) => T) => fn(tx),
  } as unknown as ServerContext;
  const service = {
    overdueIds: vi.fn(() => (behaviour.overdue ?? (() => []))()),
    timeout: vi.fn((_tx: unknown, id: string) => (behaviour.timeout ?? (() => ({ offerId: id })))(id)),
    closeFinished: vi.fn((_tx: unknown, id: string) => (behaviour.closeFinished ?? (() => ({ offerId: id })))(id)),
  } as unknown as RecoveryService;
  return { ctx, service };
}

describe('Recovery settle check (U8)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('settles every overdue offer and leaves out one that was no longer due', () => {
    const { ctx, service } = standIns({ overdue: () => ['a', 'b'], timeout: (id) => (id === 'a' ? { offerId: id } : null) });
    expect(settleOverdue(ctx, service)).toEqual({ settled: ['a'], closed: [], failed: [] });
  });

  it('closes an offer as order-finished on STATUS_CONFLICT or LINE_NOT_FOUND, without retrying it', () => {
    const { ctx, service } = standIns({
      overdue: () => ['done', 'gone'],
      timeout: (id) => {
        throw new AppError(id === 'done' ? 'STATUS_CONFLICT' : 'LINE_NOT_FOUND', 'finished', 409);
      },
    });
    expect(settleOverdue(ctx, service)).toEqual({ settled: [], closed: ['done', 'gone'], failed: [] });
    expect(service.closeFinished).toHaveBeenCalledTimes(2);
  });

  it('logs any other failure by offerId only and marks it failed, so the next pass tries it again', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ctx, service } = standIns({
      overdue: () => ['x', 'y'],
      timeout: (id) => {
        if (id === 'x') throw new Error('disk busy');
        return { offerId: id };
      },
    });
    expect(settleOverdue(ctx, service)).toEqual({ settled: ['y'], closed: [], failed: ['x'] });
    expect(error).toHaveBeenCalledWith(expect.stringContaining('Recovery offer x could not be settled'));
  });

  it('marks an offer failed when closing it as order-finished fails too', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ctx, service } = standIns({
      overdue: () => ['z'],
      timeout: () => {
        throw new AppError('STATUS_CONFLICT', 'finished', 409);
      },
      closeFinished: () => {
        throw new Error('locked');
      },
    });
    expect(settleOverdue(ctx, service)).toEqual({ settled: [], closed: [], failed: ['z'] });
    expect(error).toHaveBeenCalledWith(expect.stringContaining('Recovery offer z could not be closed'));
  });

  it('answers an empty pass and logs when the overdue offers cannot be read', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ctx, service } = standIns({
      overdue: () => {
        throw new Error('no database');
      },
    });
    expect(settleOverdue(ctx, service)).toEqual({ settled: [], closed: [], failed: [] });
    expect(error).toHaveBeenCalledWith(expect.stringContaining('could not read the overdue offers'));
  });

  it('runs a start-up pass at once, then one pass every interval until stopped', () => {
    vi.useFakeTimers();
    const { ctx, service } = standIns({ overdue: () => [] });
    const stop = startSettleCheck(ctx, service, 1000);
    expect(service.overdueIds).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(3000);
    expect(service.overdueIds).toHaveBeenCalledTimes(4);
    stop();
    vi.advanceTimersByTime(3000);
    expect(service.overdueIds).toHaveBeenCalledTimes(4);
  });
});
