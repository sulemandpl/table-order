// Playwright global setup (v2, U5): signs in once with the test PIN and saves the browser state, so every
// test starts as a signed-in staff browser, as v1's staff tests did before staff routes needed a sign-in (C8).
// Runs after the web server is up. The state file lives under test-results/ and is never committed.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { request, type FullConfig } from '@playwright/test';
import { STAFF_STATE_FILE } from './staff-state.ts';
import { signIn } from '../test/helpers/staff.ts';

export default async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) throw new Error('The browser tests need a baseURL.');
  const api = await request.newContext({ baseURL });
  try {
    await signIn(api);
    mkdirSync(dirname(STAFF_STATE_FILE), { recursive: true });
    await api.storageState({ path: STAFF_STATE_FILE });
  } finally {
    await api.dispose();
  }
}
