// U7 new-order highlight (US7.2; BR18.1 to BR18.3): only orders heard as placed while the board is open are
// outlined, for 10 seconds, and a burst in the same second plays one chime. The board store is driven with a fake
// clock and timer, so the outline's end and the chime are checked without a browser.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARRIVAL_MS, Arrivals } from '../../client/src/kitchen/arrivals.ts';
import { BoardExtras } from '../../client/src/kitchen/boardExtras.ts';
import type { LiveEnvelope, LiveMessage } from '../../client/src/live/liveClient.ts';

let sequence = 0;
function placed(number: number, tableId = 5): LiveEnvelope {
  sequence += 1;
  return { sequence, streamId: 's1', type: 'order.placed', tableId, at: new Date().toISOString(), data: { order: { number, tableId, status: 'PENDING' } } };
}

/** A store on a fake clock whose timers run only when the test moves the clock. */
function boardOnFakeClock(options: { activated?: boolean } = {}) {
  let now = 1_000_000;
  const timers: Array<{ at: number; run: () => void }> = [];
  const play = vi.fn();
  const store = new BoardExtras();
  const stop = store.start({
    now: () => now,
    activated: options.activated ?? true,
    read: async () => [],
    play,
    schedule: (run, ms) => {
      const timer = { at: now + ms, run };
      timers.push(timer);
      return () => {
        const index = timers.indexOf(timer);
        if (index !== -1) timers.splice(index, 1);
      };
    },
  });
  const advance = (ms: number) => {
    now += ms;
    for (const timer of [...timers].sort((a, b) => a.at - b.at)) {
      if (timer.at <= now && timers.includes(timer)) {
        timers.splice(timers.indexOf(timer), 1);
        timer.run();
      }
    }
  };
  return { store, stop, play, advance, timers };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('U7 arrivals (BR18.1 to BR18.3)', () => {
  it('orders already on the board when it loads are not outlined: no event, no outline, no chime', () => {
    const { store, play, stop } = boardOnFakeClock();
    // the board loaded orders #11 and #12; the store heard nothing about them
    expect(store.isArrived(11)).toBe(false);
    expect(store.isArrived(12)).toBe(false);
    expect(play).not.toHaveBeenCalled();
    stop();
  });

  it('an order heard as placed while the board is open is outlined and chimes once (AC7.2.1)', () => {
    const { store, play, stop } = boardOnFakeClock();
    store.handle(placed(18));
    expect(store.isArrived(18)).toBe(true);
    expect(play).toHaveBeenCalledTimes(1);
    stop();
  });

  it('the same order heard again (a repeat event) adds no second outline and no second chime', () => {
    const arrivals = new Arrivals();
    expect(arrivals.fromMessage(placed(20), 0)).toEqual({ added: true, chime: true });
    expect(arrivals.fromMessage(placed(20), 5000)).toEqual({ added: false, chime: false });
    expect(arrivals.list()).toHaveLength(1);
    // a payload without a readable order number is ignored
    expect(arrivals.fromMessage({ ...placed(0), data: { order: { number: 'x' } } }, 0)).toEqual({ added: false, chime: false });
  });

  it('orders placed while the connection was lost arrive by catch-up and are outlined once each', () => {
    const { store, play, advance, stop } = boardOnFakeClock();
    // catch-up after a reconnect: two events delivered seconds apart, then a repeat of the first
    store.handle(placed(30, 3));
    advance(2000);
    store.handle(placed(31, 4));
    store.handle(placed(30, 3));
    expect(store.isArrived(30)).toBe(true);
    expect(store.isArrived(31)).toBe(true);
    expect(play).toHaveBeenCalledTimes(2);
    stop();
  });

  it('a stream.reload (the server could not catch up) adds no outline and no chime', () => {
    const { store, play, stop } = boardOnFakeClock();
    const reload: LiveMessage = { type: 'stream.reload', reason: 'too-old' };
    store.handle(reload);
    const arrivals = new Arrivals();
    expect(arrivals.fromMessage(reload, 0)).toEqual({ added: false, chime: false });
    expect(arrivals.list()).toEqual([]);
    expect(play).not.toHaveBeenCalled();
    stop();
  });

  it('the outline goes after 10 seconds, and the store tells React when it does (BR18.2)', () => {
    const { store, advance, stop, timers } = boardOnFakeClock();
    const heard = vi.fn();
    const unsubscribe = store.subscribe(heard);
    store.handle(placed(40));
    expect(timers).toHaveLength(1);
    heard.mockClear();
    advance(ARRIVAL_MS - 1);
    expect(store.isArrived(40)).toBe(true);
    advance(1);
    expect(store.isArrived(40)).toBe(false);
    expect(heard).toHaveBeenCalled();
    expect(timers).toHaveLength(0);
    unsubscribe();
    stop();
    expect(store.isArrived(40)).toBe(false);
  });

  it('several orders in the same second are each outlined and play one chime; muted plays none (BR18.3, AC7.2.2)', () => {
    const { store, play, advance, stop } = boardOnFakeClock();
    store.handle(placed(50));
    advance(300);
    store.handle(placed(51));
    advance(300);
    store.handle(placed(52));
    expect([50, 51, 52].map((n) => store.isArrived(n))).toEqual([true, true, true]);
    expect(play).toHaveBeenCalledTimes(1);
    advance(1500);
    store.setMuted(true);
    store.handle(placed(53));
    expect(store.isArrived(53)).toBe(true);
    expect(play).toHaveBeenCalledTimes(1);
    stop();
  });
});
