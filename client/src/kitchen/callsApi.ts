// U7 board calls through U5's Calls API (C12; BR19.1, BR19.3), using U5's API client, so a 401
// SIGN_IN_REQUIRED still sends the staff shell to the PIN screen (U5). U7 adds no route.
import { ApiError, apiGet, apiSend } from '../api/client.ts';
import { readCalls, type TableCall } from '../calls/callsState.ts';

/** GET /api/calls: every open call of every table (staff only). Anything unreadable is dropped. Throws on failure. */
export async function listCalls(): Promise<TableCall[]> {
  return readCalls(await apiGet<unknown>('/api/calls'));
}

export type DoneResult =
  /** 200: the call is done now (or was already done: repeating Done answers 200). */
  | { ok: true; gone: false }
  /** 404: the call is gone (another browser finished it, or it never was); the chip goes all the same. */
  | { ok: true; gone: true }
  /** Any other failure: the chip stays and the board says so. */
  | { ok: false; status: number; code: string; message: string };

/** BR19.3: POST /api/calls/{callId}/done, sent once by the caller. A 404 counts as done. */
export async function markCallDone(callId: string): Promise<DoneResult> {
  if (typeof callId !== 'string' || callId.trim() === '') {
    return { ok: false, status: 0, code: 'VALIDATION_FAILED', message: 'The call has no id.' };
  }
  try {
    await apiSend<unknown>('POST', `/api/calls/${encodeURIComponent(callId)}/done`);
    return { ok: true, gone: false };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 404) return { ok: true, gone: true };
      return { ok: false, status: error.status, code: error.code, message: error.message };
    }
    console.error('Marking the call done failed:', error);
    return { ok: false, status: 0, code: 'UNKNOWN', message: 'Something went wrong. Please try again.' };
  }
}
