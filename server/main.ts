// The app's entry point: read the settings, start on PORT, stop cleanly (W1).
import { loadConfig } from './config.ts';
import { startServer } from './server.ts';

try {
  const running = await startServer(loadConfig());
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
