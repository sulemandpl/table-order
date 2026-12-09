// Where e2e/global-setup.ts saves the signed-in staff browser state (under test-results/, never committed).
export const STAFF_STATE_FILE = 'test-results/e2e-staff-state.json';

/** For specs that must start signed out (PIN screen, Sign out, expiry): an empty browser state. */
export const SIGNED_OUT = { cookies: [], origins: [] };
