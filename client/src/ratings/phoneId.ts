// The phone id (U9; BR27.5, C17): a random id made once from the browser's crypto random values and kept on the
// phone under "table-order:phone-id", so a reload shows this phone's earlier ratings. When the browser refuses to
// keep it, the id works for this page only. It never identifies a person and is never shown.

export const PHONE_ID_KEY = 'table-order:phone-id';
const VALID = /^[A-Za-z0-9_-]{8,64}$/;

export interface PhoneIdStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface RandomSource {
  getRandomValues(array: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer>;
}

/** 22 URL-safe characters (16 random bytes, base64url without padding). */
export function makePhoneId(random: RandomSource): string {
  const bytes = random.getRandomValues(new Uint8Array(16));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

let pageOnlyId: string | null = null;

/** For tests: forgets the id kept for this page only. */
export function forgetPageOnlyId(): void {
  pageOnlyId = null;
}

function browserStorage(): PhoneIdStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * The phone's id: the kept one when there is a valid one; otherwise a new one, kept on the phone. `kept` is false
 * when the browser refused to keep it, so it lasts for this page only.
 */
export function getPhoneId(
  storage: PhoneIdStorage | null = browserStorage(),
  random: RandomSource = globalThis.crypto,
): { id: string; kept: boolean } {
  if (pageOnlyId) return { id: pageOnlyId, kept: false };
  try {
    const stored = storage?.getItem(PHONE_ID_KEY) ?? null;
    if (stored && VALID.test(stored)) return { id: stored, kept: true };
  } catch (error) {
    console.warn('Could not read the phone id:', error);
  }
  const id = makePhoneId(random);
  try {
    if (!storage) throw new Error('This browser keeps no storage.');
    storage.setItem(PHONE_ID_KEY, id);
    return { id, kept: true };
  } catch (error) {
    console.warn('Could not keep the phone id; it lasts for this page only:', error);
    pageOnlyId = id;
    return { id, kept: false };
  }
}
