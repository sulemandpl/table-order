// U8 BoardOfferView (BR24.1 to BR24.3): the board's open offers by line, the lit marks, the toast's table names,
// and a mark sent once. The fetch is a fake one.
import { afterEach, describe, expect, it } from 'vitest';
import { setFetch } from '../../client/src/api/client.ts';
import type { LiveEnvelope } from '../../client/src/live/liveClient.ts';
import { BoardOffersStore, applyBoardEvent, markToast, markedKinds, offerForLine, tablesText } from '../../client/src/recovery/boardOffers.ts';
import type { RecoveryOffer } from '../../client/src/recovery/tableOffers.ts';

let sequence = 0;
const event = (type: string, tableId: number, data: Record<string, unknown>): LiveEnvelope => {
  sequence += 1;
  return { sequence, streamId: 's1', type, tableId, at: new Date().toISOString(), data };
};
const offer = (offerId: string, tableId: number, extra: Partial<RecoveryOffer> = {}): RecoveryOffer => ({
  offerId,
  tableId,
  number: 10 + tableId,
  lineId: `line-${offerId}`,
  itemId: 'mushroom-risotto',
  itemName: 'Mushroom Risotto',
  kind: 'unavailable',
  markedAt: '2026-12-10T12:00:00.000Z',
  expiresAt: '2026-12-10T12:05:00.000Z',
  alternatives: [],
  status: 'open',
  ...extra,
});

let restore: (() => void) | null = null;
afterEach(() => {
  restore?.();
  restore = null;
});

describe('BoardOfferView (U8)', () => {
  it('keeps offered offers and drops settled ones', () => {
    const a = offer('a', 3);
    const added = applyBoardEvent([], event('recovery.offered', 3, { offer: a })).offers;
    expect(added).toEqual([a]);
    expect(applyBoardEvent(added, event('recovery.settled', 3, { offerId: 'a', outcome: 'kept', by: 'diner' })).offers).toEqual([]);
    expect(applyBoardEvent(added, event('order.placed', 3, {})).offers).toBe(added);
  });

  it('finds the open offer of a ticket line', () => {
    const offers = [offer('a', 3), offer('b', 9, { status: 'kept' })];
    expect(offerForLine(offers, 'line-a')?.offerId).toBe('a');
    expect(offerForLine(offers, 'line-b')).toBeNull();
    expect(offerForLine(offers, undefined)).toBeNull();
  });

  it('lights the kinds with an open offer for the dish', () => {
    const offers = [offer('a', 3), offer('b', 9, { kind: 'delayed', itemId: 'chicken-burger' })];
    expect([...markedKinds(offers, 'mushroom-risotto')]).toEqual(['unavailable']);
    expect([...markedKinds(offers, 'chicken-burger')]).toEqual(['delayed']);
    expect(markedKinds(offers, 'lemonade').size).toBe(0);
  });

  it('names the tables in the toast, or says no open order holds the dish', () => {
    expect(tablesText([9, 3, 9])).toBe('Tables 3 and 9');
    expect(tablesText([5, 3, 9])).toBe('Tables 3, 5 and 9');
    expect(markToast('Mushroom Risotto', 'unavailable', [{ tableId: 9 }, { tableId: 3 }])).toEqual({
      kind: 'unavailable',
      title: 'Mushroom Risotto marked unavailable',
      body: 'Tables 3 and 9 are choosing what to do. It now shows Sold out on the Menu.',
    });
    expect(markToast('Lemonade', 'delayed', [{ tableId: 4 }]).body).toBe('Table 4 is choosing what to do.');
    expect(markToast('Lemonade', 'delayed', []).body).toBe('No open order holds Lemonade.');
  });

  it('sends a mark once: a second press while it is sent, or once it is lit, sends nothing', async () => {
    const sent: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const previous = setFetch(async (input, init) => {
      sent.push(`${init?.method} ${String(input)} ${String(init?.body)}`);
      await gate;
      return new Response(JSON.stringify({ offers: [offer('a', 3), offer('b', 9)] }), { status: 201 });
    });
    restore = () => setFetch(previous);
    const store = new BoardOffersStore();
    const first = store.mark('mushroom-risotto', 'Mushroom Risotto', 'unavailable');
    expect(store.isSending('mushroom-risotto', 'unavailable')).toBe(true);
    expect(await store.mark('mushroom-risotto', 'Mushroom Risotto', 'unavailable')).toBe(false);
    release();
    expect(await first).toBe(true);
    expect(await store.mark('mushroom-risotto', 'Mushroom Risotto', 'unavailable')).toBe(false);
    expect(sent).toEqual(['POST /api/recovery/marks {"itemId":"mushroom-risotto","kind":"unavailable"}']);
    expect(store.get().toast).toMatchObject({ title: 'Mushroom Risotto marked unavailable', tone: 'info' });
    expect(store.get().offers.map((o) => o.offerId)).toEqual(['a', 'b']);
  });
});
