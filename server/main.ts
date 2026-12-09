// The app's entry point: read the settings, start on PORT, stop cleanly (W1).
// v2 start-up order (U5, W1): settings, then the staff PIN (BR1.1) before the database opens, then storage,
// v1's seed, the data steps, the timers, and finally listening.
import { loadConfig } from './config.ts';
import { startServer } from './server.ts';
import { resolveStaffPin } from './components/staff-access/pin.ts';

try {
  const config = loadConfig();
  const staffPin = resolveStaffPin(config.staffPin).pin;
  const running = await startServer({ ...config, staffPin });
  console.log(`Table Order is running at ${running.url} (database: ${running.created.ctx.config.dbFile})`);
  const stop = (signal: string) => {
    console.log(`${signal} received: closing the live streams and the database.`);
    void running.stop().then(() => process.exit(0));
  };
  process.once('SIGINT', () => stop('SIGINT'));
  process.once('SIGTERM', () => stop('SIGTERM'));
} catch (error) {
  console.error(`Table Order could not start: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
