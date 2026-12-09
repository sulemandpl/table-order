// StaffAccess repository (U5): sign-ins by token hash, wrong-PIN counts by address, cleanup (C8; BR1.3, BR1.5, BR1.10).
import { describe, expect, it } from 'vitest';
import {
  SESSION_MS,
  cleanUp,
  clearAttempts,
  endSession,
  getAttempts,
  getSession,
  insertSession,
  isValid,
  saveAttempts,
} from '../../server/components/staff-access/repository.ts';
import { hashToken } from '../../server/components/staff-access/service.ts';
import { useFreshApp } from './fixtures.ts';

const NOW = Date.parse('2026-12-09T10:00:00.000Z');

describe('StaffAccess repository (U5)', () => {
  const app = useFreshApp('u5-staff-repo');

  it('stores only the hash of a sign-in token, valid for 12 hours', () => {
    const { ctx } = app();
    const hash = hashToken('token-a');
    const row = ctx.withWriteTransaction((tx) => insertSession(tx, hash, NOW));
    expect(Date.parse(row.expires_at) - Date.parse(row.created_at)).toBe(SESSION_MS);
    const stored = ctx.withReadTransaction((tx) => tx.all<Record<string, unknown>>('SELECT * FROM staff_sessions'));
    expect(JSON.stringify(stored)).not.toContain('token-a');
    expect(stored[0].token_hash).toMatch(/^[0-9a-f]{64}$/);
    const read = ctx.withReadTransaction((tx) => getSession(tx, hash));
    expect(isValid(read, NOW + SESSION_MS - 1)).toBe(true);
    expect(isValid(read, NOW + SESSION_MS)).toBe(false);
    expect(isValid(undefined, NOW)).toBe(false);
  });

  it('ends a sign-in once', () => {
    const { ctx } = app();
    const hash = hashToken('token-b');
    ctx.withWriteTransaction((tx) => insertSession(tx, hash, NOW));
    expect(ctx.withWriteTransaction((tx) => endSession(tx, hash, NOW + 1000))).toBe(true);
    expect(ctx.withWriteTransaction((tx) => endSession(tx, hash, NOW + 2000))).toBe(false);
    expect(isValid(ctx.withReadTransaction((tx) => getSession(tx, hash)), NOW + 3000)).toBe(false);
    expect(ctx.withWriteTransaction((tx) => endSession(tx, hashToken('unknown'), NOW))).toBe(false);
  });

  it('keeps one wrong-PIN count per address and updates it in place', () => {
    const { ctx } = app();
    ctx.withWriteTransaction((tx) => saveAttempts(tx, '10.0.0.1', 1, null, NOW));
    ctx.withWriteTransaction((tx) => saveAttempts(tx, '10.0.0.1', 2, null, NOW + 10));
    ctx.withWriteTransaction((tx) => saveAttempts(tx, '10.0.0.2', 5, '2026-12-09T10:00:30.000Z', NOW));
    const one = ctx.withReadTransaction((tx) => getAttempts(tx, '10.0.0.1'));
    expect(one).toMatchObject({ failed_in_a_row: 2, wait_until: null });
    expect(ctx.withReadTransaction((tx) => getAttempts(tx, '10.0.0.2'))!.wait_until).toBe('2026-12-09T10:00:30.000Z');
    expect(() => ctx.withWriteTransaction((tx) => saveAttempts(tx, '10.0.0.3', 6, null, NOW))).toThrow(/CHECK constraint failed/);
  });

  it('clears one address or every address (the test hook)', () => {
    const { ctx } = app();
    ctx.withWriteTransaction((tx) => {
      saveAttempts(tx, 'a', 1, null, NOW);
      saveAttempts(tx, 'b', 1, null, NOW);
      saveAttempts(tx, 'c', 1, null, NOW);
    });
    expect(ctx.withWriteTransaction((tx) => clearAttempts(tx, 'a'))).toBe(1);
    expect(ctx.withReadTransaction((tx) => getAttempts(tx, 'a'))).toBeUndefined();
    expect(ctx.withWriteTransaction((tx) => clearAttempts(tx))).toBe(2);
  });

  it('cleans up old sign-ins and settled counts, keeping live ones and waiting addresses (BR1.10)', () => {
    const { ctx } = app();
    const later = NOW + SESSION_MS + 2 * 60 * 60 * 1000;
    ctx.withWriteTransaction((tx) => {
      insertSession(tx, hashToken('expired'), NOW);
      insertSession(tx, hashToken('ended-long-ago'), later - 3 * 60 * 60 * 1000);
      endSession(tx, hashToken('ended-long-ago'), later - 2 * 60 * 60 * 1000);
      insertSession(tx, hashToken('fresh'), later - 1000);
      saveAttempts(tx, 'old', 2, null, later - 11 * 60 * 1000);
      saveAttempts(tx, 'waiting', 5, new Date(later + 20_000).toISOString(), later - 11 * 60 * 1000);
      saveAttempts(tx, 'recent', 1, null, later - 60 * 1000);
    });
    expect(ctx.withWriteTransaction((tx) => cleanUp(tx, later))).toBe(3);
    const left = ctx.withReadTransaction((tx) => ({
      sessions: tx.all<{ token_hash: string }>('SELECT token_hash FROM staff_sessions').map((row) => row.token_hash),
      attempts: tx.all<{ address: string }>('SELECT address FROM sign_in_attempts ORDER BY address').map((row) => row.address),
    }));
    expect(left.sessions).toEqual([hashToken('fresh')]);
    expect(left.attempts).toEqual(['recent', 'waiting']);
  });
});
