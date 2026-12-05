// U1 test fixtures: a fresh app per test file, placement bodies, SSE parsing.
import { afterAll, afterEach, beforeEach } from 'vitest';
import type { CreatedApp } from '../../server/app.ts';
import { AppError } from '../../server/errors.ts';
import { createTestApp, resetDb, testDbFile } from '../helpers/server.ts';

let keyCounter = 0;

/** A fresh idempotency key of 16 to 64 characters. */
export function newKey(): string {
  keyCounter += 1;
  return `test-key-${process.pid}-${Date.now()}-${keyCounter}`.padEnd(20, 'x');
}

export function placement(lines: Array<[string, number]>, overrides: Record<string, unknown> = {}) {
  return {
    visitId: null,
    idempotencyKey: newKey(),
    lines: lines.map(([itemId, quantity]) => ({ itemId, quantity })),
    ...overrides,
  };
}

/** Gives each test a fresh app on its own database file. */
export function useFreshApp(name: string, options: { enableTestHooks?: boolean } = {}): () => CreatedApp {
  const dbFile = testDbFile(name);
  let created: CreatedApp | null = null;
  beforeEach(async () => {
    resetDb(dbFile);
    created = await createTestApp({ dbFile, enableTestHooks: options.enableTestHooks ?? true });
  });
  afterEach(() => {
    created?.close();
    created = null;
    resetDb(dbFile);
  });
  afterAll(() => resetDb(dbFile));
  return () => {
    if (!created) throw new Error('The app is not open yet.');
    return created;
  };
}

/** Runs fn and answers the AppError it throws (fails when it does not throw one). */
export function appErrorOf(fn: () => unknown): AppError {
  try {
    fn();
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error('Expected an AppError, but nothing was thrown.');
}

export interface SseMessage {
  id?: string;
  event: string;
  data: unknown;
}

/** Parses a text/event-stream body (comments dropped). */
export function parseSse(text: string): SseMessage[] {
  return text
    .split('\n\n')
    .map((block) => block.trim())
    .filter((block) => block !== '' && !block.startsWith(':'))
    .map((block) => {
      const message: SseMessage = { event: 'message', data: null };
      for (const line of block.split('\n')) {
        const index = line.indexOf(':');
        const field = line.slice(0, index);
        const value = line.slice(index + 1).replace(/^ /, '');
        if (field === 'id') message.id = value;
        if (field === 'event') message.event = value;
        if (field === 'data') message.data = JSON.parse(value);
      }
      return message;
    });
}
