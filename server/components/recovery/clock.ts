// Recovery's own clock (U8; BR21.2, BR23.3): every markedAt, expiresAt and settle check reads it, so tests move it
// forward instead of waiting 5 real minutes. Only a server started with ENABLE_TEST_HOOKS=1 lets it be moved.

export const OFFER_MS = 5 * 60_000;

export class RecoveryClock {
  private offsetMs = 0;

  constructor(private readonly testHooksOn: boolean) {}

  /** Milliseconds since the epoch, moved by the test offset (0 outside tests). */
  nowMs(): number {
    return Date.now() + this.offsetMs;
  }

  now(): Date {
    return new Date(this.nowMs());
  }

  nowIso(): string {
    return this.now().toISOString();
  }

  /** markedAt + 5 minutes (BR21.2). */
  expiryFor(markedAtMs: number): string {
    return new Date(markedAtMs + OFFER_MS).toISOString();
  }

  /** Test hooks only: moves the clock `offsetMs` ahead of real time (0 puts it back). */
  setClockForTests(offsetMs: number): void {
    if (!this.testHooksOn) throw new Error('The recovery clock can only be moved with ENABLE_TEST_HOOKS=1.');
    if (!Number.isFinite(offsetMs)) throw new Error('offsetMs must be a finite number of milliseconds.');
    this.offsetMs = offsetMs;
  }
}
