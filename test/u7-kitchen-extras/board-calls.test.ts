// U7 board calls (US8.2; BR19.1 to BR19.4): the board's open calls, loaded once, kept in step from call.opened and
// call.done, waiter before bill, events heard during a read applied after it, and a failed read tried again after
// 5 seconds. The reads are a small fake reader and the timer a fake one, so no server or browser is needed.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BoardCalls, RETRY_MS, type Schedule } from '../../client/src/kitchen/boardCalls.ts';
import { BoardExtras, DONE_FAILED } from '../../client/src/kitchen/boardExtras.ts';
import type { TableCall } from '../../client/src/calls/callsState.ts';
import type { LiveEnvelope } from '../../client/src/live/liveClient.ts';

let sequence = 0;
const call = (callId: string, tableId: number, type: 'waiter' | 'bill'): TableCall => ({
  callId,
  tableId,
  visitId: `v${tableId}`,
  type,
  openedAt: '2026-12-10T12:00:00.000Z',
  doneAt: null,
});
const event = (type: string, tableId: number, data: Record<string, unknown>): LiveEnvelope => {
  sequence += 1;
  return { sequence, streamId: 's1', type, tableId, at: new Date().toISOString(), data };
};
const opened = (c: TableCall) => event('call.opened', c.tableId, { call: c });
const done = (c: TableCall, reason: 'staff' | 'closed') => event('call.done', c.tableId, { callId: c.callId, type: c.type, doneAt: '2026-12-10T12:05:00.000Z', reason });

/** A read the test answers by hand. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function fakeTimers() {
  const timers: Array<{ ms: number; run: () => void }> = [];
  const schedule: Schedule = (run, ms) => {
    const timer = { ms, run };
    timers.push(timer);
    return () => {
      const index = timers.indexOf(timer);
      if (index !== -1) timers.splice(index, 1);
    };
  };
  return { timers, schedule };
}

const ids = (calls: Array<{ callId: string }>) => calls.map((c) => c.callId);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('U7 board calls (BR19.1 to BR19.4)', () => {
  it('loads every open call once when the board opens; a call with doneAt set is never shown (BR19.1)', async () => {
    const read = vi.fn(async () => [call('a', 2, 'waiter'), { ...call('b', 3, 'bill'), doneAt: '2026-12-10T12:01:00.000Z' }, call('c', 7, 'bill')]);
    const calls = new BoardCalls({ read });
    await calls.load();
    expect(read).toHaveBeenCalledTimes(1);
    expect(ids(calls.all())).toEqual(['a', 'c']);
    expect(calls.isCalling(2)).toBe(true);
    expect(calls.isCalling(3)).toBe(false);
  });

  it('call.opened adds the call at once, with no polling (BR19.2, BR20.4)', async () => {
    const onChange = vi.fn();
    const calls = new BoardCalls({ read: async () => [], onChange });
    await calls.load();
    onChange.mockClear();
    calls.handle(opened(call('w5', 5, 'waiter')));
    expect(ids(calls.forTable(5))).toEqual(['w5']);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('a repeated call.opened for the same table and type replaces the call, never doubles it', async () => {
    const calls = new BoardCalls({ read: async () => [call('w5', 5, 'waiter')] });
    await calls.load();
    calls.handle(opened(call('w5', 5, 'waiter')));
    calls.handle(opened(call('w5-new', 5, 'waiter')));
    expect(ids(calls.forTable(5))).toEqual(['w5-new']);
    // an unreadable call changes nothing
    calls.handle(event('call.opened', 5, { call: { callId: 7 } }));
    expect(ids(calls.all())).toEqual(['w5-new']);
  });

  it('call.done by staff removes that call only; Done is sent once and 200 removes the chip (BR19.3, AC8.2.2)', async () => {
    const calls = new BoardCalls({ read: async () => [call('w5', 5, 'waiter'), call('b5', 5, 'bill')] });
    await calls.load();
    calls.handle(done(call('w5', 5, 'waiter'), 'staff'));
    expect(ids(calls.forTable(5))).toEqual(['b5']);
    expect(calls.isCalling(5)).toBe(true);

    // through the board store: two presses send one request, a 200 removes the chip, a failure keeps it with a toast
    const sent = deferred<{ ok: true; gone: false }>();
    const send = vi.fn().mockReturnValueOnce(sent.promise).mockResolvedValueOnce({ ok: false, status: 500, code: 'INTERNAL_ERROR', message: 'x' });
    const store = new BoardExtras();
    const stop = store.start({ read: async () => [call('w6', 6, 'waiter'), call('b6', 6, 'bill')], done: send });
    await vi.waitFor(() => expect(store.callsFor(6)).toHaveLength(2));
    expect(store.callsFor(6).map((c) => c.doneLabel)).toEqual(['Done: waiter call at Table 6', 'Done: bill request at Table 6']);
    const first = store.markDone('w6', 6);
    expect(await store.markDone('w6', 6)).toBeNull();
    expect(store.callsFor(6)[0].sending).toBe(true);
    sent.resolve({ ok: true, gone: false });
    await first;
    expect(send).toHaveBeenCalledTimes(1);
    expect(store.callsFor(6).map((c) => c.label)).toEqual(['🧾 Bill']);
    expect(await store.markDone('b6', 6)).toMatchObject({ ok: false, status: 500 });
    expect(store.callsFor(6)).toMatchObject([{ callId: 'b6', sending: false }]);
    expect(store.toast).toMatchObject({ tableId: 6, title: DONE_FAILED });
    store.clearToast(store.toast!.id);
    expect(store.toast).toBeNull();
    stop();
  });

  it('closing the table ends every call (call.done reason closed) and the card stops ringing (BR19.4, AC8.2.3)', async () => {
    const calls = new BoardCalls({ read: async () => [call('w5', 5, 'waiter'), call('b5', 5, 'bill'), call('w2', 2, 'waiter')] });
    await calls.load();
    calls.handle(done(call('w5', 5, 'waiter'), 'closed'));
    calls.handle(done(call('b5', 5, 'bill'), 'closed'));
    expect(calls.isCalling(5)).toBe(false);
    expect(ids(calls.all())).toEqual(['w2']);
    // table.closed also clears a call the board somehow missed
    calls.handle(opened(call('w7', 7, 'waiter')));
    calls.handle(event('table.closed', 7, { visitId: 'v7' }));
    expect(calls.isCalling(7)).toBe(false);
  });

  it('shows waiter before bill on each table, whatever order they came in (BR19.2)', async () => {
    const store = new BoardExtras();
    const stop = store.start({ read: async () => [call('b7', 7, 'bill'), call('w7', 7, 'waiter')] });
    await vi.waitFor(() => expect(store.isCalling(7)).toBe(true));
    expect(store.callsFor(7).map((c) => c.label)).toEqual(['🛎 Waiter', '🧾 Bill']);
    // a call heard live is announced once, politely (BR18.6)
    store.handle(opened(call('w3', 3, 'waiter')));
    expect(store.announcement).toBe('Table 3 is calling the waiter');
    store.handle(opened(call('b3', 3, 'bill')));
    expect(store.announcement).toBe('Table 3 is asking for the bill');
    expect(store.callsFor(3).map((c) => c.type)).toEqual(['waiter', 'bill']);
    stop();
    expect(store.callsFor(7)).toEqual([]);
  });

  it('call events heard while a read is out are applied after it, so a call.done is never undone (BR19.1)', async () => {
    const first = deferred<TableCall[]>();
    const second = deferred<TableCall[]>();
    const read = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const calls = new BoardCalls({ read });
    const loading = calls.load();
    expect(calls.loading).toBe(true);
    calls.handle(done(call('w5', 5, 'waiter'), 'staff'));
    calls.handle(opened(call('b5', 5, 'bill')));
    first.resolve([call('w5', 5, 'waiter')]);
    await loading;
    expect(ids(calls.all())).toEqual(['b5']);
    // a stream.reload reads again
    calls.handle({ type: 'stream.reload', reason: 'too-old' });
    expect(read).toHaveBeenCalledTimes(2);
    second.resolve([call('b5', 5, 'bill'), call('w9', 9, 'waiter')]);
    await vi.waitFor(() => expect(ids(calls.all())).toEqual(['b5', 'w9']));
  });

  it('a failed read keeps what is shown and is tried again after 5 seconds until it succeeds (BR19.1)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { timers, schedule } = fakeTimers();
    const read = vi
      .fn()
      .mockResolvedValueOnce([call('w2', 2, 'waiter')])
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce([call('w2', 2, 'waiter'), call('b4', 4, 'bill')]);
    const calls = new BoardCalls({ read, schedule });
    await calls.load();
    await calls.load();
    expect(ids(calls.all())).toEqual(['w2']);
    expect(timers.map((t) => t.ms)).toEqual([RETRY_MS]);
    expect(warn).toHaveBeenCalledTimes(1);
    timers[0].run();
    await vi.waitFor(() => expect(ids(calls.all())).toEqual(['w2', 'b4']));
    expect(read).toHaveBeenCalledTimes(3);
    // once the board closes, nothing more is read or tried
    calls.stop();
    calls.handle({ type: 'stream.reload', reason: 'too-old' });
    await calls.load();
    expect(read).toHaveBeenCalledTimes(3);
  });
});
