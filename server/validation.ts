// Boundary checks shared by every component (NFR5).
import { tableNotFound, validationFailed } from './errors.ts';

export const TABLE_COUNT = 10;

/** A table id must be a whole number from 1 to 10; anything else is TABLE_NOT_FOUND (BR2.1). */
export function parseTableId(raw: unknown): number {
  const text = typeof raw === 'number' ? String(raw) : raw;
  if (typeof text !== 'string' || !/^\d+$/.test(text)) throw tableNotFound();
  const id = Number(text);
  if (!Number.isSafeInteger(id) || id < 1 || id > TABLE_COUNT) throw tableNotFound();
  return id;
}

/** An order number must be a whole number of 1 or more; anything else is VALIDATION_FAILED. */
export function parseOrderNumber(raw: unknown): number {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw)) {
    throw validationFailed('The order number must be a whole number.');
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1) {
    throw validationFailed('The order number must be a whole number.');
  }
  return value;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
