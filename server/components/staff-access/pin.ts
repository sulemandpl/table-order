// StaffAccess: the staff PIN, resolved once before the database opens (C8; BR1.1, BR1.2).
// The PIN is never logged, stored or echoed; the one exception is BR1.1's single line for a PIN made up here.
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { ConfigError } from '../../config.ts';

export const PIN_PATTERN = /^\d{4,6}$/;

export interface ResolvedPin {
  pin: string;
  /** true when STAFF_PIN was unset and the PIN was made up (and printed once). */
  generated: boolean;
}

/** A random 6-digit PIN, leading zeros allowed. */
export function makePin(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

/**
 * BR1.1: a 4-to-6-digit STAFF_PIN is used silently; unset or empty makes a random 6-digit PIN printed once;
 * anything else stops start-up naming STAFF_PIN and "4 to 6 digits" (the value itself is never echoed).
 */
export function resolveStaffPin(raw: string | undefined, print: (line: string) => void = console.log): ResolvedPin {
  if (raw === undefined || raw === '') {
    const pin = makePin();
    print(`No STAFF_PIN was set, so this run's staff PIN is ${pin}. Set STAFF_PIN (4 to 6 digits) to choose your own.`);
    return { pin, generated: true };
  }
  if (!PIN_PATTERN.test(raw)) {
    throw new ConfigError('STAFF_PIN', 'STAFF_PIN must be 4 to 6 digits (0 to 9 only). Fix it, or leave it unset to get a random PIN.');
  }
  return { pin: raw, generated: false };
}

const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest();

/** A constant-time comparer: both sides are hashed to the same length before timingSafeEqual (C8). */
export function pinMatcher(pin: string): (candidate: string) => boolean {
  const expected = digest(pin);
  return (candidate) => timingSafeEqual(digest(candidate), expected);
}
