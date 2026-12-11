// U6 Specials screen's calls (US5.1, US5.3, US5.4; C11; BR15.4, BR15.6, BR15.7), through U5's API client, so a
// 401 SIGN_IN_REQUIRED still sends the staff shell to the PIN screen. Each answers a typed result with the
// server's error code and message instead of throwing, so the screen decides what each failure shows.
import { ApiError, apiGet, apiSend } from '../api/client.ts';
import type { MenuItem } from '../screens/diner/parts/menuView.ts';

/** C11 SpecialRun. */
export interface SpecialRun {
  runId: string;
  itemId: string;
  name: string;
  startedAt: string;
  endsAt: string;
  portions: number;
  left: number;
}

export interface SpecialsList {
  dishes: MenuItem[];
  running: SpecialRun | null;
}

export interface ApiFailure {
  ok: false;
  status: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export type ApiResult<T> = { ok: true; value: T } | ApiFailure;

function failure(error: unknown): ApiFailure {
  if (error instanceof ApiError) return { ok: false, status: error.status, code: error.code, message: error.message, details: error.details };
  console.error('A Specials call failed:', error);
  return { ok: false, status: 0, code: 'UNKNOWN', message: 'Something went wrong. Please try again.' };
}

async function settle<T>(call: Promise<T>): Promise<ApiResult<T>> {
  try {
    return { ok: true, value: await call };
  } catch (error) {
    return failure(error);
  }
}

/** GET /api/specials: the special dishes and the running special, if any. */
export function getSpecials(): Promise<ApiResult<SpecialsList>> {
  return settle(apiGet<SpecialsList>('/api/specials'));
}

/** POST /api/specials/run (BR15.4): 201 with the run, or VALIDATION_FAILED, ITEM_NOT_FOUND, SPECIAL_ALREADY_RUNNING. */
export function launchSpecial(body: { itemId: string; minutes: number; portions: number }): Promise<ApiResult<SpecialRun>> {
  return settle(apiSend<SpecialRun>('POST', '/api/specials/run', body));
}

/** DELETE /api/specials/run (BR15.6): 200 with the ended run, or SPECIAL_NOT_RUNNING. */
export function endSpecial(): Promise<ApiResult<SpecialRun>> {
  return settle(apiSend<SpecialRun>('DELETE', '/api/specials/run'));
}

/** AC5.1.4: the running special a SPECIAL_ALREADY_RUNNING refusal names, when the server sent it. */
export function runningFromRefusal(result: ApiFailure): SpecialRun | null {
  const running = result.details?.running as Partial<SpecialRun> | undefined;
  if (!running || typeof running.runId !== 'string' || typeof running.name !== 'string' || typeof running.endsAt !== 'string') return null;
  return running as SpecialRun;
}
