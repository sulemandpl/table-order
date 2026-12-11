// U6 Specials screen's client calls against U5's real Specials routes (C11; BR15.1, BR15.4, BR15.6): a real server
// on a temporary database (test/helpers/server.ts), signed in with the test PIN from STAFF_PIN. No mock of U5.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { onSignInRequired, setFetch } from '../../client/src/api/client.ts';
import { endSpecial, getSpecials, launchSpecial, runningFromRefusal } from '../../client/src/specials/specialsApi.ts';
import { resetDb, startTestServer, testDbFile } from '../helpers/server.ts';

const dbFile = testDbFile('u6-specials-api');
let server: Awaited<ReturnType<typeof startTestServer>>;
let cookie: string | null = null;
let previous: ReturnType<typeof setFetch> | null = null;

/** Sends the screen's relative calls to the test server, with the staff cookie when signed in. */
function useServer(): void {
  previous = setFetch((path, init) => {
    const headers = new Headers(init?.headers);
    if (cookie) headers.set('Cookie', cookie);
    return fetch(`${server.baseUrl}${path}`, { ...init, headers });
  });
}

async function signIn(): Promise<void> {
  const res = await fetch(`${server.baseUrl}/api/staff/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin: process.env.STAFF_PIN }),
  });
  expect(res.status).toBe(200);
  const set = res.headers.getSetCookie().find((value) => value.startsWith('staff_session='));
  expect(set).toBeTruthy();
  cookie = set!.split(';')[0];
}

beforeAll(async () => {
  resetDb(dbFile);
  server = await startTestServer({ dbFile });
});

afterAll(async () => {
  await server.stop();
  resetDb(dbFile);
});

afterEach(async () => {
  // every test starts with no special running
  if (cookie) await endSpecial();
  if (previous) setFetch(previous);
  previous = null;
  cookie = null;
});

describe('Specials API from the Specials screen (C11)', () => {
  it('lists the three special dishes, and launches one: 201 with the run (BR15.2, BR15.4)', async () => {
    useServer();
    await signIn();
    const list = await getSpecials();
    expect(list.ok && list.value.dishes.map((dish) => dish.id)).toEqual(['truffle-tagliatelle', 'spiced-lamb-flatbread', 'mango-passion-pavlova']);
    expect(list.ok && list.value.running).toBeNull();
    const launched = await launchSpecial({ itemId: 'truffle-tagliatelle', minutes: 30, portions: 10 });
    expect(launched).toMatchObject({ ok: true, value: { itemId: 'truffle-tagliatelle', name: 'Truffle Tagliatelle', portions: 10, left: 10 } });
    const after = await getSpecials();
    expect(after.ok && after.value.running?.name).toBe('Truffle Tagliatelle');
  });

  it('out of range is answered 400 VALIDATION_FAILED by the server, naming the field (BR15.3)', async () => {
    useServer();
    await signIn();
    const minutes = await launchSpecial({ itemId: 'truffle-tagliatelle', minutes: 121, portions: 10 });
    expect(minutes).toMatchObject({ ok: false, status: 400, code: 'VALIDATION_FAILED', message: 'The time must be 5 to 120 minutes.', details: { field: 'minutes' } });
    const portions = await launchSpecial({ itemId: 'truffle-tagliatelle', minutes: 30, portions: 0 });
    expect(portions).toMatchObject({ ok: false, status: 400, message: 'The portions must be 1 to 99.', details: { field: 'portions' } });
    const list = await getSpecials();
    expect(list.ok && list.value.running).toBeNull();
  });

  it('a second launch is refused with SPECIAL_ALREADY_RUNNING, naming the running one (AC5.1.4)', async () => {
    useServer();
    await signIn();
    await launchSpecial({ itemId: 'truffle-tagliatelle', minutes: 30, portions: 10 });
    const second = await launchSpecial({ itemId: 'mango-passion-pavlova', minutes: 30, portions: 10 });
    expect(second).toMatchObject({ ok: false, status: 409, code: 'SPECIAL_ALREADY_RUNNING', message: 'Truffle Tagliatelle is already running.' });
    expect(second.ok ? null : runningFromRefusal(second)).toMatchObject({ name: 'Truffle Tagliatelle', portions: 10, left: 10 });
  });

  it('ends the running special: 200 with the ended run (BR15.6)', async () => {
    useServer();
    await signIn();
    const launched = await launchSpecial({ itemId: 'mango-passion-pavlova', minutes: 10, portions: 3 });
    const ended = await endSpecial();
    expect(ended).toMatchObject({ ok: true, value: { runId: launched.ok ? launched.value.runId : 'x', name: 'Mango Passion Pavlova' } });
    const list = await getSpecials();
    expect(list.ok && list.value.running).toBeNull();
  });

  it('ending with nothing running answers 409 SPECIAL_NOT_RUNNING, which the screen treats as ended (BR15.6)', async () => {
    useServer();
    await signIn();
    const ended = await endSpecial();
    expect(ended).toMatchObject({ ok: false, status: 409, code: 'SPECIAL_NOT_RUNNING' });
  });

  it('without a sign-in every call answers SIGN_IN_REQUIRED and tells the staff shell (BR15.1)', async () => {
    useServer();
    const heard: string[] = [];
    const stop = onSignInRequired((error) => heard.push(error.code));
    try {
      expect(await getSpecials()).toMatchObject({ ok: false, status: 401, code: 'SIGN_IN_REQUIRED' });
      expect(await launchSpecial({ itemId: 'truffle-tagliatelle', minutes: 30, portions: 10 })).toMatchObject({ ok: false, code: 'SIGN_IN_REQUIRED' });
      expect(await endSpecial()).toMatchObject({ ok: false, code: 'SIGN_IN_REQUIRED' });
      expect(heard).toEqual(['SIGN_IN_REQUIRED', 'SIGN_IN_REQUIRED', 'SIGN_IN_REQUIRED']);
    } finally {
      stop();
    }
  });
});
