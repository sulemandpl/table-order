// U8 TableOffersView (BR22.2, BR25.1 to BR25.3): one phone's offers, loaded for its visit, followed through
// recovery.*, soonest first, filtered by the phone's own allergies, first 3, "1 of 2". The fetch is a fake one.
import { afterEach, describe, expect, it } from 'vitest';
import { setFetch } from '../../client/src/api/client.ts';
import type { LiveEnvelope } from '../../client/src/live/liveClient.ts';
import {
  TableOffersStore,
  applyOfferEvent,
  foldBarText,
  noneFitText,
  openQueue,
  positionText,
  shownAlternatives,
  type Alternative,
  type RecoveryOffer,
} from '../../client/src/recovery/tableOffers.ts';

let sequence = 0;
const event = (type: string, tableId: number, data: Record<string, unknown>): LiveEnvelope => {
  sequence += 1;
  return { sequence, streamId: 's1', type, tableId, at: new Date().toISOString(), data };
};

const alt = (itemId: string, allergens: string[] = [], prepMinutes = 12): Alternative => ({
  itemId,
  name: itemId,
  prepMinutes,
  unitPriceCents: 1000,
  allergens,
  carriedChoiceIds: [],
});

const offer = (offerId: string, expiresAt: string, extra: Partial<RecoveryOffer> = {}): RecoveryOffer => ({
  offerId,
  tableId: 3,
  visitId: 'v3',
  number: 16,
  lineId: `line-${offerId}`,
  itemId: 'mushroom-risotto',
  itemName: 'Mushroom Risotto',
  kind: 'unavailable',
  markedAt: '2026-12-10T12:00:00.000Z',
  expiresAt,
  alternatives: [],
  status: 'open',
  ...extra,
});

let restore: (() => void) | null = null;
function fakeFetch(answers: Array<{ status: number; body: unknown }>) {
  const seen: string[] = [];
  const previous = setFetch(async (input, init) => {
    seen.push(`${init?.method ?? 'GET'} ${String(input)}`);
    const next = answers.shift() ?? { status: 500, body: {} };
    return new Response(JSON.stringify(next.body), { status: next.status });
  });
  restore = () => setFetch(previous);
  return seen;
}

/** Lets the store's own read (started by setVisit) finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 10));

afterEach(() => {
  restore?.();
  restore = null;
});

describe('TableOffersView (U8)', () => {
  it('loads the visit\'s offers on open, asking for this table and visit only', async () => {
    const seen = fakeFetch([{ status: 200, body: { offers: [offer('a', '2026-12-10T12:05:00.000Z')] } }]);
    const store = new TableOffersStore(3);
    store.setVisit('v3');
    await settle();
    expect(seen).toHaveLength(1);
    expect(seen[0]).toBe('GET /api/tables/3/offers?visitId=v3');
    expect(store.get().offers.map((o) => o.offerId)).toEqual(['a']);
    expect(store.get().announce).toBe('A dish in order #16 is off');
  });

  it('adds an offer from recovery.offered of its own table, and ignores another table\'s', () => {
    const a = offer('a', '2026-12-10T12:05:00.000Z');
    const own = applyOfferEvent([], event('recovery.offered', 3, { offer: a }), 3);
    expect(own.offers).toEqual([a]);
    const other = applyOfferEvent([], event('recovery.offered', 9, { offer: { ...a, tableId: 9 } }), 3);
    expect(other.offers).toEqual([]);
    // An upgrade (delayed to unavailable) keeps the offer id and replaces it.
    const upgraded = applyOfferEvent([{ ...a, kind: 'delayed' }], event('recovery.offered', 3, { offer: a }), 3);
    expect(upgraded.offers).toEqual([a]);
  });

  it('settles an offer from recovery.settled, and reads again for one it does not hold', () => {
    const a = offer('a', '2026-12-10T12:05:00.000Z', { alternatives: [alt('chicken-burger')] });
    const settled = applyOfferEvent([a], event('recovery.settled', 3, { offerId: 'a', outcome: 'swapped', by: 'diner', chosenItemId: 'chicken-burger' }), 3);
    expect(settled.settled).toMatchObject({ offerId: 'a', status: 'swapped', settledBy: 'diner', chosenItemId: 'chicken-burger' });
    expect(openQueue(settled.offers)).toEqual([]);
    expect(applyOfferEvent([a], event('recovery.settled', 3, { offerId: 'zz', outcome: 'kept', by: 'timeout' }), 3).reload).toBe(true);
  });

  it('queues the open offers, the one ending soonest first', () => {
    const later = offer('later', '2026-12-10T12:09:00.000Z');
    const sooner = offer('sooner', '2026-12-10T12:04:00.000Z');
    const done = offer('done', '2026-12-10T12:01:00.000Z', { status: 'kept' });
    expect(openQueue([later, done, sooner]).map((o) => o.offerId)).toEqual(['sooner', 'later']);
    expect(foldBarText(openQueue([later]))).toBe('Mushroom Risotto is unavailable: choose what to do');
    expect(foldBarText(openQueue([later, sooner]))).toBe('2 dishes to choose');
  });

  it('leaves out an alternative holding one of this phone\'s allergens', () => {
    const a = offer('a', 'x', { alternatives: [alt('pizza', ['gluten', 'milk']), alt('burger', ['gluten']), alt('salad', ['celery'])] });
    expect(shownAlternatives(a, ['milk']).map((x) => x.itemId)).toEqual(['burger', 'salad']);
    expect(shownAlternatives(a, ['gluten', 'celery'])).toEqual([]);
    expect(noneFitText('mains')).toBe('No other main is as quick and costs the same or less.');
  });

  it('shows the first 3 safe ones, and drops one refused on this sheet', () => {
    const a = offer('a', 'x', { alternatives: ['one', 'two', 'three', 'four', 'five'].map((id) => alt(id)) });
    expect(shownAlternatives(a, []).map((x) => x.itemId)).toEqual(['one', 'two', 'three']);
    expect(shownAlternatives(a, [], ['two']).map((x) => x.itemId)).toEqual(['one', 'three', 'four']);
  });

  it('says "1 of 2" only when more than one offer is open', () => {
    expect(positionText(0, 1)).toBeNull();
    expect(positionText(0, 2)).toBe('1 of 2');
    expect(positionText(2, 3)).toBe('3 of 3');
  });

  it('an answer met by OFFER_SETTLED shows "Someone at your table already chose" with what was chosen', async () => {
    const a = offer('a', '2026-12-10T12:05:00.000Z', { alternatives: [alt('chicken-burger')], options: ['Medium'] });
    const chosen = { ...a, status: 'swapped', settledBy: 'diner', chosenItemId: 'chicken-burger' };
    fakeFetch([
      { status: 200, body: { offers: [a] } },
      { status: 409, body: { error: { code: 'OFFER_SETTLED', message: 'Someone at your table already chose.', details: { offer: chosen } } } },
    ]);
    const store = new TableOffersStore(3);
    store.setVisit('v3');
    await settle();
    await store.answer(a, 'remove');
    expect(store.get().notice).toMatchObject({ title: 'Someone at your table already chose', text: 'Mushroom Risotto was swapped for chicken-burger. Your order is up to date.' });
    expect(store.get().sending).toBeNull();
    expect(openQueue(store.get().offers)).toEqual([]);
  });
});
