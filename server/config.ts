// Settings from the environment, with defaults (BR5.1). An invalid value stops start-up
// with a message naming the variable.
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export interface AppConfig {
  port: number;
  e2ePort: number;
  dbFile: string;
  enableTestHooks: boolean;
  /** The built screens (dist/). Overridable so tests can serve from any folder (BR5.3). */
  distDir: string;
  /**
   * v2: STAFF_PIN as given (undefined when unset). StaffAccess checks it before the database opens (BR1.1).
   * Never logged or echoed (BR1.2).
   */
  staffPin: string | undefined;
}

export class ConfigError extends Error {
  constructor(
    readonly variable: string,
    message: string,
  ) {
    super(message);
    this.name = 'ConfigError';
  }
}

export const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

function readPort(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  if (!/^\d+$/.test(raw.trim())) {
    throw new ConfigError(name, `${name} must be a whole number from 1 to 65535, but it is "${raw}".`);
  }
  const value = Number(raw.trim());
  if (value < 1 || value > 65535) {
    throw new ConfigError(name, `${name} must be a whole number from 1 to 65535, but it is "${raw}".`);
  }
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const port = readPort(env, 'PORT', 3000);
  const e2ePort = readPort(env, 'E2E_PORT', 3100);

  const rawDbFile = env.DB_FILE;
  if (rawDbFile !== undefined && rawDbFile.trim() === '') {
    throw new ConfigError('DB_FILE', 'DB_FILE must not be empty. Leave it unset to use data/table-order.db.');
  }
  const dbFile = resolve(projectRoot, rawDbFile ?? 'data/table-order.db');

  const rawHooks = env.ENABLE_TEST_HOOKS;
  if (rawHooks !== undefined && rawHooks !== '' && rawHooks !== '0' && rawHooks !== '1') {
    throw new ConfigError('ENABLE_TEST_HOOKS', `ENABLE_TEST_HOOKS must be 0 or 1, but it is "${rawHooks}".`);
  }

  return {
    port,
    e2ePort,
    dbFile,
    enableTestHooks: rawHooks === '1',
    distDir: resolve(projectRoot, 'dist'),
    staffPin: env.STAFF_PIN,
  };
}
