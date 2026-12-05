// The screens' HTTP client (contract C6): ErrorBody into ApiError, unreachable server, 10-second timeout.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, TIMEOUT_MS, apiGet, apiSend, formatUsd, setFetch } from '../../client/src/api/client.ts';

let restore: ReturnType<typeof setFetch> | null = null;
afterEach(() => {
  if (restore) setFetch(restore);
  restore = null;
  vi.useRealTimers();
});

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('API client', () => {
  it('sends JSON and answers the parsed body', async () => {
    const calls: Array<[string, RequestInit | undefined]> = [];
    restore = setFetch(async (input, init) => {
      calls.push([input, init]);
      return json(201, { number: 4 });
    });
    expect(await apiSend('POST', '/api/tables/5/orders', { a: 1 })).toEqual({ number: 4 });
    expect(calls[0][1]).toMatchObject({ method: 'POST', body: '{"a":1}' });
    expect((calls[0][1]!.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('turns an ErrorBody into an ApiError with status, code, message and details', async () => {
    restore = setFetch(async () => json(409, { error: { code: 'ITEM_SOLD_OUT', message: 'Sold out: Garden Soup.', details: { soldOutItems: [] } } }));
    const error = await apiGet('/api/x').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: 'ITEM_SOLD_OUT', message: 'Sold out: Garden Soup.', details: { soldOutItems: [] }, unreachable: false });
  });

  it('answers INTERNAL_ERROR for a failure without an ErrorBody', async () => {
    restore = setFetch(async () => new Response('<html>bad gateway</html>', { status: 502 }));
    await expect(apiGet('/api/x')).rejects.toMatchObject({ status: 502, code: 'INTERNAL_ERROR' });
  });

  it('marks an unreachable server so the caller may retry', async () => {
    restore = setFetch(async () => {
      throw new TypeError('Failed to fetch');
    });
    const error = (await apiGet('/api/x').catch((e: unknown) => e)) as ApiError;
    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR', unreachable: true });
  });

  it('gives up after 10 seconds with TIMEOUT', async () => {
    vi.useFakeTimers();
    restore = setFetch(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
        }),
    );
    const pending = apiGet('/api/slow').catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    expect(await pending).toMatchObject({ status: 0, code: 'TIMEOUT' });
    expect(TIMEOUT_MS).toBe(10_000);
  });

  it('shows cents as USD and accepts an empty success body', async () => {
    expect(formatUsd(1200)).toBe('$12.00');
    expect(formatUsd(650)).toBe('$6.50');
    restore = setFetch(async () => new Response('', { status: 200 }));
    expect(await apiSend('PUT', '/api/x')).toBeNull();
  });
});
