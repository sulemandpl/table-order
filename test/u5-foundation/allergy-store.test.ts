// U5 allergy store (US4.1; BR4.1, BR4.2; C15): kept on this phone under "table-order:allergies", known codes
// only, in the sheet's order; the words the sheets show; unsafeAllergens for U6.
import { describe, expect, it, vi } from 'vitest';
import {
  ALLERGENS,
  ALLERGY_STORAGE_KEY,
  AllergyStore,
  allergySummary,
  chosenText,
  normaliseAllergens,
  unsafeAllergens,
} from '../../client/src/allergies/allergyStore.ts';
import { createMemoryStorage, type StorageLike } from '../../client/src/cart/cartStore.ts';

describe('Allergy store', () => {
  it('lists the 14 allergens in the sheet order', () => {
    expect(ALLERGENS).toHaveLength(14);
    expect(ALLERGENS[0]).toEqual({ code: 'celery', name: 'Celery' });
    expect(ALLERGENS[13].name).toBe('Sulphites');
    expect(ALLERGENS.map((a) => a.name)).toContain('Tree nuts');
  });

  it('BR4.1: saves known codes once each in the sheet order, and they stay for a new page (a new store)', () => {
    const storage = createMemoryStorage();
    const store = new AllergyStore(storage);
    const listener = vi.fn();
    store.subscribe(listener);
    expect(store.set(['peanuts', 'milk', 'milk', 'unicorn', 3])).toEqual(['milk', 'peanuts']);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(JSON.parse(storage.getItem(ALLERGY_STORAGE_KEY)!)).toEqual(['milk', 'peanuts']);
    expect(new AllergyStore(storage).get()).toEqual(['milk', 'peanuts']);
  });

  it('Clear all keeps none and removes the key', () => {
    const storage = createMemoryStorage();
    const store = new AllergyStore(storage);
    store.set(['gluten']);
    expect(store.clear()).toEqual([]);
    expect(storage.getItem(ALLERGY_STORAGE_KEY)).toBeNull();
    expect(new AllergyStore(storage).get()).toEqual([]);
  });

  it('ignores unreadable or blocked storage instead of failing', () => {
    const storage = createMemoryStorage();
    storage.setItem(ALLERGY_STORAGE_KEY, '{"not":"a list"}');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(new AllergyStore(storage).get()).toEqual([]);
    storage.setItem(ALLERGY_STORAGE_KEY, '[not json');
    expect(new AllergyStore(storage).get()).toEqual([]);
    const blocked: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    const store = new AllergyStore(blocked);
    expect(store.get()).toEqual([]);
    expect(store.set(['eggs'])).toEqual(['eggs']);
    expect(store.get()).toEqual(['eggs']);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('the words the sheets show and unsafeAllergens for U6 (BR4.2)', () => {
    expect(allergySummary([])).toBe('None set');
    expect(allergySummary(['milk', 'peanuts'])).toBe('Milk, Peanuts');
    expect(allergySummary(['tree-nuts'])).toBe('Tree nuts');
    expect(chosenText(2)).toBe('2 chosen');
    expect(normaliseAllergens(['sesame', 'celery'])).toEqual(['celery', 'sesame']);
    expect(unsafeAllergens({ allergens: ['milk', 'gluten', 'eggs'] }, ['eggs', 'milk', 'peanuts'])).toEqual(['eggs', 'milk']);
    expect(unsafeAllergens({}, ['milk'])).toEqual([]);
  });
});
