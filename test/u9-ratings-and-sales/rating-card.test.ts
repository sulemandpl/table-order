// U9 rating card logic (BR27.4, BR27.5): the card's states, a failed save, the thanks line, the score words, and
// the phone id with the browser's crypto and storage stubbed (including a browser that refuses to keep it).
import { afterEach, describe, expect, it } from 'vitest';
import { PHONE_ID_KEY, forgetPageOnlyId, getPhoneId, makePhoneId, type PhoneIdStorage } from '../../client/src/ratings/phoneId.ts';
import { GONE, failed, offered, saved, scorePercent, tap, thanksText, type DishToRate } from '../../client/src/ratings/ratingCard.ts';

const DISHES: DishToRate[] = [
  { itemId: 'crispy-calamari', name: 'Crispy Calamari', rating: null },
  { itemId: 'chicken-burger', name: 'Chicken Burger', rating: null },
  { itemId: 'fresh-lemonade', name: 'Fresh Lemonade', rating: 'neutral' },
  { itemId: 'garden-soup', name: 'Garden Soup', rating: null },
];

function memoryStorage(): PhoneIdStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
}

/** A crypto stub giving the same bytes each time, so the id is known. */
const fixedRandom = {
  getRandomValues(array: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
    for (let i = 0; i < array.length; i += 1) array[i] = (i * 37 + 251) % 256;
    return array;
  },
};

afterEach(() => forgetPageOnlyId());

describe('Rating card (U9, BR27.4)', () => {
  it('shows a tap at once, and keeps it once saved; a later tap on the same dish replaces it', () => {
    let state = tap(offered(DISHES), 'crispy-calamari', 'happy');
    expect(state.dishes[0].rating).toBe('happy');
    expect(state.saving).toEqual({ 'crispy-calamari': null });
    state = saved(state, 'crispy-calamari', 'happy');
    expect(state.saving).toEqual({});
    state = saved(tap(state, 'crispy-calamari', 'unhappy'), 'crispy-calamari', 'unhappy');
    expect(state.dishes[0].rating).toBe('unhappy');
  });

  it('puts the earlier choice back and shows the message when a save fails', () => {
    let state = tap(offered(DISHES), 'fresh-lemonade', 'happy');
    state = failed(state, 'fresh-lemonade', 'happy', "We couldn't reach the server.");
    expect(state.dishes[2].rating).toBe('neutral');
    expect(state.message).toBe("We couldn't reach the server.");
    expect(state.saving).toEqual({});
    // two quick taps, then the first save fails: the newer choice stays, the message shows
    let quick = tap(tap(offered(DISHES), 'garden-soup', 'happy'), 'garden-soup', 'unhappy');
    quick = failed(quick, 'garden-soup', 'happy', 'Try again.');
    expect(quick.dishes[3].rating).toBe('unhappy');
    expect(quick.saving).toEqual({ 'garden-soup': null });
  });

  it('says "Thanks! <n> of <m> dishes rated." once a dish has a smiley; nothing before', () => {
    expect(thanksText(DISHES.map((d) => ({ ...d, rating: null })))).toBeNull();
    expect(thanksText(DISHES)).toBe('Thanks! 1 of 4 dishes rated.');
    const rated = ['crispy-calamari', 'chicken-burger'].reduce((state, id) => tap(state, id, 'happy'), offered(DISHES));
    expect(thanksText(rated.dishes)).toBe('Thanks! 3 of 4 dishes rated.');
    expect(thanksText([{ itemId: 'x', name: 'X', rating: 'happy' }])).toBe('Thanks! 1 of 1 dish rated.');
    expect(GONE).toEqual({ kind: 'gone' });
  });

  it('shows a score as a whole percentage with a sign: +100%, +33%, 0%, −50%', () => {
    expect([1, 1 / 3, 0, -0.5, 0.6].map(scorePercent)).toEqual(['+100%', '+33%', '0%', '−50%', '+60%']);
  });

  it('makes a 22-character URL-safe phone id once and keeps it; a browser that refuses keeps it for this page only (BR27.5)', () => {
    const id = makePhoneId(fixedRandom);
    expect(id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    const storage = memoryStorage();
    expect(getPhoneId(storage, fixedRandom)).toEqual({ id, kept: true });
    expect(storage.data.get(PHONE_ID_KEY)).toBe(id);
    expect(getPhoneId(storage, { getRandomValues: () => { throw new Error('should not make a new id'); } })).toEqual({ id, kept: true });

    const refusing: PhoneIdStorage = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
    const first = getPhoneId(refusing, globalThis.crypto);
    expect(first.kept).toBe(false);
    expect(first.id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(getPhoneId(refusing, globalThis.crypto)).toEqual(first);
  });

  it('replaces a kept id that is not valid, makes a new one when storage cannot be read, and uses the page only without storage', () => {
    const storage = memoryStorage();
    storage.data.set(PHONE_ID_KEY, 'bad id!');
    const replaced = getPhoneId(storage, fixedRandom);
    expect(replaced).toEqual({ id: makePhoneId(fixedRandom), kept: true });

    const unreadable: PhoneIdStorage & { saved?: string } = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem(_key, value) {
        this.saved = value;
      },
    };
    const fresh = getPhoneId(unreadable, fixedRandom);
    expect(fresh.kept).toBe(true);
    expect(unreadable.saved).toBe(fresh.id);

    expect(getPhoneId(null, fixedRandom)).toEqual({ id: makePhoneId(fixedRandom), kept: false });
  });

  it("uses the browser's own storage and crypto by default, and the page only when reading localStorage throws", () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    try {
      const store = memoryStorage();
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => store });
      const kept = getPhoneId();
      expect(kept.kept).toBe(true);
      expect(store.data.get(PHONE_ID_KEY)).toBe(kept.id);

      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        get: () => {
          throw new Error('SecurityError: storage is disabled');
        },
      });
      const pageOnly = getPhoneId();
      expect(pageOnly.kept).toBe(false);
      expect(pageOnly.id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    } finally {
      if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
      else delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });
});
