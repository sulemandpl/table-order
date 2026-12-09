// My allergies, kept on this phone across visits and tables (US4.1; BR4.1, BR4.2). Allergens never reach the
// server. storageKey "table-order:allergies"; the value is a list of allergen codes. Owned by U5; U6 reads it
// through useAllergies() and unsafeAllergens() for its marks and warnings.
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { StorageLike } from '../cart/cartStore.ts';

export const ALLERGY_STORAGE_KEY = 'table-order:allergies';

/** The 14 allergens in the sheet's order (C9 codes, with the names screens show). */
export const ALLERGENS = [
  { code: 'celery', name: 'Celery' },
  { code: 'gluten', name: 'Gluten' },
  { code: 'crustaceans', name: 'Crustaceans' },
  { code: 'eggs', name: 'Eggs' },
  { code: 'fish', name: 'Fish' },
  { code: 'lupin', name: 'Lupin' },
  { code: 'milk', name: 'Milk' },
  { code: 'molluscs', name: 'Molluscs' },
  { code: 'mustard', name: 'Mustard' },
  { code: 'tree-nuts', name: 'Tree nuts' },
  { code: 'peanuts', name: 'Peanuts' },
  { code: 'sesame', name: 'Sesame' },
  { code: 'soya', name: 'Soya' },
  { code: 'sulphites', name: 'Sulphites' },
] as const;

export type AllergenCode = (typeof ALLERGENS)[number]['code'];

const ORDER = new Map<string, number>(ALLERGENS.map((allergen, index) => [allergen.code, index]));

export function isAllergenCode(value: unknown): value is AllergenCode {
  return typeof value === 'string' && ORDER.has(value);
}

/** BR4.1: known codes only, each once, in the sheet's order. */
export function normaliseAllergens(codes: readonly unknown[]): AllergenCode[] {
  return [...new Set(codes.filter(isAllergenCode))].sort((a, b) => ORDER.get(a)! - ORDER.get(b)!);
}

export function allergenName(code: string): string {
  return ALLERGENS.find((allergen) => allergen.code === code)?.name ?? code;
}

/** The service sheet's line under "My allergies": "Milk, Peanuts" or "None set". */
export function allergySummary(codes: readonly string[]): string {
  return codes.length === 0 ? 'None set' : codes.map(allergenName).join(', ');
}

/** The allergy sheet's count: "2 chosen". */
export function chosenText(count: number): string {
  return `${count} chosen`;
}

/** BR4.2 (C15, used by U6): which of a dish's allergens this phone has set, in the sheet's order. */
export function unsafeAllergens(item: { allergens?: readonly string[] }, allergens: readonly string[]): AllergenCode[] {
  const set = new Set(allergens);
  return normaliseAllergens((item.allergens ?? []).filter((code) => set.has(code)));
}

export class AllergyStore {
  private cached: AllergenCode[] | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly storage: StorageLike) {}

  get(): AllergenCode[] {
    if (this.cached) return this.cached;
    let codes: AllergenCode[] = [];
    try {
      const raw = this.storage.getItem(ALLERGY_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) codes = normaliseAllergens(parsed);
        else console.warn('Ignoring unreadable allergies on this phone.');
      }
    } catch (error) {
      console.warn('Could not read the allergies on this phone:', error);
    }
    this.cached = codes;
    return codes;
  }

  /** BR4.1: saves the choice (unknown codes dropped); an empty list keeps none (BR4.2 "Clear all"). */
  set(codes: readonly unknown[]): AllergenCode[] {
    const next = normaliseAllergens(codes);
    this.cached = next;
    try {
      if (next.length === 0) this.storage.removeItem(ALLERGY_STORAGE_KEY);
      else this.storage.setItem(ALLERGY_STORAGE_KEY, JSON.stringify(next));
    } catch (error) {
      console.warn('Could not save the allergies on this phone:', error);
    }
    this.listeners.forEach((listener) => listener());
    return next;
  }

  clear(): AllergenCode[] {
    return this.set([]);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

function browserStorage(): StorageLike {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // storage blocked: fall back to memory
  }
  const data = new Map<string, string>();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value), removeItem: (key) => void data.delete(key) };
}

let defaultStore: AllergyStore | null = null;

export function getAllergyStore(): AllergyStore {
  defaultStore ??= new AllergyStore(browserStorage());
  return defaultStore;
}

/** C15: useAllergies() -> { allergens, set(allergens) } for this phone. */
export function useAllergies(): { allergens: AllergenCode[]; set: (codes: readonly string[]) => AllergenCode[] } {
  const store = getAllergyStore();
  const subscribe = useCallback((listener: () => void) => store.subscribe(listener), [store]);
  const allergens = useSyncExternalStore(subscribe, () => store.get());
  const set = useCallback((next: readonly string[]) => store.set(next), [store]);
  return useMemo(() => ({ allergens, set }), [allergens, set]);
}
