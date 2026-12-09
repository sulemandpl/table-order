// The staff sign-in on the screens (C8, C15; US1.2 to US1.5; BR1.3, BR1.5, BR1.8): asking whether this browser
// is signed in, signing in with the PIN, Sign out, and the PIN screen's states and wording. The PIN is only ever
// sent to the server; nothing here stores it.
import { ApiError, apiGet, apiSend } from '../api/client.ts';

export const PIN_MIN = 4;
export const PIN_MAX = 6;

export interface SessionStatus {
  signedIn: boolean;
  expiresAt: string | null;
}

export type SignInResult =
  | { kind: 'signed-in'; expiresAt: string | null }
  | { kind: 'wrong'; triesLeft: number }
  | { kind: 'wait'; waitSeconds: number }
  | { kind: 'invalid'; message: string }
  | { kind: 'failed'; message: string };

export function getSession(): Promise<SessionStatus> {
  return apiGet<SessionStatus>('/api/staff/session');
}

/** Turns the server's answer to POST /api/staff/session into what the PIN screen shows. */
export function signInResult(answer: { ok: true; body: SessionStatus } | { ok: false; error: ApiError }): SignInResult {
  if (answer.ok) return { kind: 'signed-in', expiresAt: answer.body.expiresAt };
  const { error } = answer;
  const details = error.details ?? {};
  if (error.code === 'WRONG_PIN') {
    return { kind: 'wrong', triesLeft: typeof details.triesLeft === 'number' ? details.triesLeft : 0 };
  }
  if (error.code === 'TOO_MANY_TRIES') {
    return { kind: 'wait', waitSeconds: typeof details.waitSeconds === 'number' ? Math.max(1, Math.ceil(details.waitSeconds)) : 30 };
  }
  if (error.code === 'VALIDATION_FAILED') return { kind: 'invalid', message: 'The PIN is 4 to 6 digits.' };
  return { kind: 'failed', message: error.message };
}

export async function signIn(pin: string): Promise<SignInResult> {
  try {
    const body = await apiSend<SessionStatus>('POST', '/api/staff/session', { pin });
    return signInResult({ ok: true, body });
  } catch (error) {
    if (error instanceof ApiError) return signInResult({ ok: false, error });
    console.error('Signing in failed:', error);
    return { kind: 'failed', message: 'Something went wrong. Please try again.' };
  }
}

/** Sign out (C8 DELETE, 204 also when already signed out). A failure is logged; the screen shows the PIN anyway. */
export async function signOut(): Promise<void> {
  try {
    await apiSend('DELETE', '/api/staff/session');
  } catch (error) {
    console.error('Signing out failed:', error);
  }
}

/** The PIN screen's states (mockup staff-pin: pin, typing, wrong, locked, expired). */
export type PinStage = 'pin' | 'typing' | 'wrong' | 'locked';

export interface PinView {
  icon: string;
  title: string;
  lead: string;
  message: string;
  messageKind: 'none' | 'err' | 'wait';
  keysDisabled: boolean;
  canSubmit: boolean;
}

/** BR1.5, BR1.8: what the PIN screen shows. `expired` is a sign-in that ended while the page was open. */
export function pinView(state: { stage: PinStage; digits: number; expired: boolean; triesLeft?: number; waitSeconds?: number; busy?: boolean }): PinView {
  const title = state.expired ? 'Please sign in again' : 'Staff sign-in';
  const lead = state.expired
    ? 'Your sign-in on this device has ended. Enter the staff PIN to carry on.'
    : 'Enter the staff PIN to open the kitchen board.';
  if (state.stage === 'locked') {
    const seconds = Math.max(0, state.waitSeconds ?? 0);
    return {
      icon: '⏳',
      title,
      lead,
      message: `Too many wrong PINs. Try again in ${seconds} ${seconds === 1 ? 'second' : 'seconds'}.`,
      messageKind: 'wait',
      keysDisabled: true,
      canSubmit: false,
    };
  }
  const canSubmit = !state.busy && state.digits >= PIN_MIN && state.digits <= PIN_MAX;
  if (state.stage === 'wrong') {
    const left = state.triesLeft ?? 0;
    return {
      icon: '🔒',
      title,
      lead,
      message: `That PIN isn't right. ${left} ${left === 1 ? 'try' : 'tries'} left before a short wait.`,
      messageKind: 'err',
      keysDisabled: false,
      canSubmit,
    };
  }
  return { icon: '🔒', title, lead, message: '', messageKind: 'none', keysDisabled: false, canSubmit };
}

/** The digits typed, for screen readers ("3 digits entered"). */
export function digitsText(count: number): string {
  return count === 0 ? '' : `${count} ${count === 1 ? 'digit' : 'digits'} entered`;
}

/** Keyboard and keypad input: digits only, at most 6. */
export function typed(current: string, key: string): string {
  if (key === 'Backspace') return current.slice(0, -1);
  if (key === 'Clear') return '';
  if (/^\d$/.test(key) && current.length < PIN_MAX) return current + key;
  return current;
}
