// Platform: opens the database, mounts every server component, serves the screens (W1; BR5.3 to BR5.8).
// v2 (U5): resolves the staff PIN first, runs the one-time data steps in a fixed order (C14 dataSteps; BR2.1),
// and mounts each staffRouter behind the staff check (C14; BR1.4).
import { randomUUID } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express, { Router, type ErrorRequestHandler, type Express } from 'express';
import type { AppConfig } from './config.ts';
import { Database } from './db.ts';
import type { DataStep, ServerComponentModule, ServerContext, Services } from './context.ts';
import { AppError } from './errors.ts';
import { createTestHooksRouter } from './testHooks.ts';
import { mountStaffRouters } from './staff.ts';
import { resolveStaffPin } from './components/staff-access/pin.ts';

export const COMPONENTS_DIR = fileURLToPath(new URL('./components', import.meta.url));
export const SCHEMA_VERSION = '1';

export interface CreatedApp {
  app: Express;
  ctx: ServerContext;
  close(): void;
}

const camel = (name: string) => name.replace(/-([a-z])/g, (_m, letter: string) => letter.toUpperCase());
const pascal = (name: string) => {
  const value = camel(name);
  return value.charAt(0).toUpperCase() + value.slice(1);
};

/** BR5.6: every folder under server/components with an index.ts (or .js), in name order. */
export async function loadComponents(dir: string = COMPONENTS_DIR): Promise<ServerComponentModule[]> {
  const names = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const modules: ServerComponentModule[] = [];
  for (const name of names) {
    const entry = ['index.ts', 'index.js'].map((file) => join(dir, name, file)).find((file) => existsSync(file));
    if (!entry) continue;
    let loaded: { default?: ServerComponentModule };
    try {
      loaded = (await import(pathToFileURL(entry).href)) as { default?: ServerComponentModule };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`The server component "${name}" could not be loaded: ${reason}`);
    }
    const component = loaded.default;
    if (!component || typeof component !== 'object' || typeof component.name !== 'string') {
      throw new Error(`The server component "${name}" must default-export { name, createTables?, seed?, services?, router? }.`);
    }
    modules.push(component);
  }
  return modules;
}

/** BR2.1 (C14): data steps run component by component in this order, then the rest by name. */
export const STEP_COMPONENT_ORDER = ['tables', 'menu', 'specials', 'ordering'] as const;

function stepNumber(component: ServerComponentModule, step: DataStep): number {
  const match = /^([a-z0-9-]+):(\d+)$/.exec(step.id);
  if (!match || match[1] !== component.name) {
    throw new Error(`The data step "${step.id}" of "${component.name}" must be named "${component.name}:<n>".`);
  }
  return Number(match[2]);
}

/** The components in step order: tables, menu, specials, ordering, then every other one by name. */
export function stepOrder(components: ServerComponentModule[]): ServerComponentModule[] {
  const rank = (name: string) => {
    const index = (STEP_COMPONENT_ORDER as readonly string[]).indexOf(name);
    return index < 0 ? STEP_COMPONENT_ORDER.length : index;
  };
  return [...components].sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name));
}

/**
 * BR2.1, BR2.2: each step not yet in AppMeta runs in its own write transaction, with step:<id> recorded in the
 * same transaction. A failing step is rolled back and stops start-up naming it; the steps before it stay done.
 * Answers the ids that ran.
 */
export function runDataSteps(db: Database, components: ServerComponentModule[]): string[] {
  const ran: string[] = [];
  for (const component of stepOrder(components)) {
    const steps = (component.dataSteps ?? [])
      .map((step) => ({ step, n: stepNumber(component, step) }))
      .sort((a, b) => a.n - b.n);
    for (const { step } of steps) {
      const key = `step:${step.id}`;
      if (db.getMeta(key)) continue;
      try {
        db.withWriteTransaction((tx) => {
          step.run(tx);
          db.setMeta(tx, key, new Date().toISOString());
        });
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`The data step "${step.id}" failed and was rolled back: ${reason}`);
      }
      ran.push(step.id);
    }
  }
  return ran;
}

/** BR4.5: one random stream id per database, created with it. */
export function ensureStreamId(db: Database): string {
  const existing = db.getMeta('streamId');
  if (existing) return existing;
  const streamId = randomUUID();
  db.withWriteTransaction((tx) => db.setMeta(tx, 'streamId', streamId));
  return streamId;
}

/** BR5.7: create missing storage; seed each component once, recorded in AppMeta. */
function prepareStorage(db: Database, components: ServerComponentModule[]): void {
  for (const component of components) {
    try {
      component.createTables?.(db);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`The server component "${component.name}" could not create its storage: ${reason}`);
    }
  }
  if (!db.getMeta('schemaVersion')) db.withWriteTransaction((tx) => db.setMeta(tx, 'schemaVersion', SCHEMA_VERSION));
  for (const component of components) {
    if (!component.seed) continue;
    const key = `seeded${pascal(component.name)}`;
    if (db.getMeta(key)) continue;
    db.withWriteTransaction((tx) => {
      component.seed!(tx);
      db.setMeta(tx, key, new Date().toISOString());
    });
  }
  ensureStreamId(db);
  // v2 (W1 step 4): after v1's storage and seed, the one-time data steps (BR2.1, BR2.5).
  runDataSteps(db, components);
}

// v2 (C15): the staff tabs found in client/src/screens/staff/tabs/ live under /staff/<screen>[/<detail>], so
// a later Unit adds a tab without touching the server.
const SCREEN_ROUTES = [
  '/table/:tableId',
  '/table/:tableId/cart',
  '/table/:tableId/orders',
  '/staff',
  '/staff/tables/:tableId',
  '/staff/:screen',
  '/staff/:screen/:detail',
];

export async function createApp(givenConfig: AppConfig, options: { componentsDir?: string } = {}): Promise<CreatedApp> {
  // W1 step 2 (BR1.1): the staff PIN is resolved before anything touches the database. main.ts resolves it
  // first, so this only prints when createApp is called on its own without a PIN.
  const config: AppConfig = { ...givenConfig, staffPin: resolveStaffPin(givenConfig.staffPin).pin };
  const components = await loadComponents(options.componentsDir);
  const db = new Database(config.dbFile);
  const closers: Array<() => void> = [];

  try {
    prepareStorage(db, components);
  } catch (error) {
    db.close();
    throw error;
  }

  const ctx: ServerContext = {
    db,
    config,
    withWriteTransaction: (fn) => db.withWriteTransaction(fn),
    withReadTransaction: (fn) => db.withReadTransaction(fn),
    services: {} as Services,
    onClose: (callback) => {
      closers.push(callback);
    },
  };

  // Pass 1: every component's services, so routers can call any of them.
  for (const component of components) {
    if (component.services) ctx.services[camel(component.name)] = component.services(ctx);
  }

  const app = express();
  app.disable('x-powered-by');
  app.set('etag', false);

  const api = Router();
  api.use(express.json({ limit: '100kb' }));
  // Pass 2: routers, mounted under /api.
  for (const component of components) {
    if (component.router) api.use(component.router(ctx));
  }
  // C14: every staffRouter behind the staff check (BR1.4).
  const staffRouters = components.filter((component) => component.staffRouter).map((component) => component.staffRouter!(ctx));
  mountStaffRouters(api, ctx, staffRouters, () => Router());
  if (config.enableTestHooks) api.use('/test', createTestHooksRouter(ctx));
  api.use((_req, _res, next) => next(new AppError('NOT_FOUND', 'There is no such API route.', 404)));
  app.use('/api', api);

  // BR5.3: every screen route serves the page with the build folder as root, never by absolute path,
  // so the app works from any folder, dot-folders included.
  app.get('/', (_req, res) => res.redirect(302, '/staff'));
  app.get(SCREEN_ROUTES, (_req, res, next) => {
    res.sendFile('index.html', { root: config.distDir }, (error) => {
      if (error) next(error);
    });
  });
  app.use(express.static(config.distDir, { index: false }));

  const onError: ErrorRequestHandler = (error, req, res, _next) => {
    if (res.headersSent) {
      console.error('An error after the answer started:', error);
      res.end();
      return;
    }
    let appError: AppError;
    if (error instanceof AppError) {
      appError = error;
    } else if (error && typeof error === 'object' && 'type' in error && typeof error.status === 'number' && error.status < 500) {
      // body-parser: malformed JSON, too large, wrong charset.
      appError = new AppError('VALIDATION_FAILED', 'The request body is not valid JSON.', 400);
    } else if (!req.path.startsWith('/api') && error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      console.error(`The screens are not built in ${config.distDir}. Run npm run build.`);
      res.status(503).type('text/plain').send('The screens are not built yet. Run npm run build, then reload.');
      return;
    } else {
      console.error(`${req.method} ${req.originalUrl} failed:`, error);
      appError = new AppError('INTERNAL_ERROR', 'Something went wrong. Please try again.', 500);
    }
    res.status(appError.httpStatus).json(appError.toBody());
  };
  app.use(onError);

  let closed = false;
  return {
    app,
    ctx,
    close: () => {
      if (closed) return;
      closed = true;
      for (const closer of closers.reverse()) {
        try {
          closer();
        } catch (error) {
          console.error('A shutdown step failed:', error);
        }
      }
      db.close();
    },
  };
}
