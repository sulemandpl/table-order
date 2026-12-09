// The screens' HTTP client (contract C6): JSON in and out, ErrorBody turned into ApiError,
// a 10-second timeout on every call. v2 (U5, C15): a 401 SIGN_IN_REQUIRED is also told to onSignInRequired
// listeners, so the staff shell shows the PIN screen. The staff_session cookie goes with every same-origin call.

export const TIMEOUT_MS = 10_000;

/** status 0 means the server could not be reached (NETWORK_ERROR) or did not answer in time (TIMEOUT). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** True when nothing reached the server or no answer came back, so the request may be retried. */
  get unreachable(): boolean {
    return this.status === 0;
  }
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** v2 (C15, BR1.8): who hears a 401 SIGN_IN_REQUIRED; the staff shell then shows the PIN screen. */
const signInListeners = new Set<(error: ApiError) => void>();

export function onSignInRequired(listener: (error: ApiError) => void): () => void {
  signInListeners.add(listener);
  return () => {
    signInListeners.delete(listener);
  };
}

function tellSignInRequired(error: ApiError): void {
  signInListeners.forEach((listener) => {
    try {
      listener(error);
    } catch (failure) {
      console.error('A sign-in listener failed:', failure);
    }
  });
}

let fetchImpl: FetchLike = (input, init) => fetch(input, init);

/** For tests: swap the fetch the client uses. Answers the previous one. */
export function setFetch(next: FetchLike): FetchLike {
  const previous = fetchImpl;
  fetchImpl = next;
  return previous;
}

async function call<T>(method: string, path: string, body?: unknown, timeoutMs = TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetchImpl(path, {
      method,
      headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiError(0, 'TIMEOUT', 'The server took too long to answer. Please try again.');
    }
    throw new ApiError(0, 'NETWORK_ERROR', 'We couldn\'t reach the server. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }

  let payload: unknown = null;
  const text = await res.text();
  if (text !== '') {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }
  if (!res.ok) {
    const error = (payload as { error?: { code?: unknown; message?: unknown; details?: unknown } } | null)?.error;
    const failure = new ApiError(
      res.status,
      typeof error?.code === 'string' ? error.code : 'INTERNAL_ERROR',
      typeof error?.message === 'string' ? error.message : 'Something went wrong. Please try again.',
      error?.details && typeof error.details === 'object' ? (error.details as Record<string, unknown>) : undefined,
    );
    if (failure.status === 401 && failure.code === 'SIGN_IN_REQUIRED') tellSignInRequired(failure);
    throw failure;
  }
  return payload as T;
}

export function apiGet<T>(path: string): Promise<T> {
  return call<T>('GET', path);
}

export function apiSend<T>(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  return call<T>(method, path, body);
}

/** Shows cents as USD, for example 1200 -> "$12.00". */
export function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
