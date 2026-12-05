// Starts the HTTP server for a config; used by main.ts and by the test helper.
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp, type CreatedApp } from './app.ts';
import type { AppConfig } from './config.ts';

export interface RunningServer {
  server: Server;
  created: CreatedApp;
  url: string;
  stop(): Promise<void>;
}

// With test hooks on, the server listens on loopback only, so the hooks are never reachable from the network.
export async function startServer(
  config: AppConfig,
  host = config.enableTestHooks ? '127.0.0.1' : '0.0.0.0',
): Promise<RunningServer> {
  const created = await createApp(config);
  const server = await new Promise<Server>((resolve, reject) => {
    const listening = created.app.listen(config.port, host);
    listening.once('listening', () => resolve(listening));
    listening.once('error', (error) => {
      created.close();
      reject(new Error(`Could not listen on port ${config.port}: ${error.message}`));
    });
  });
  const { port } = server.address() as AddressInfo;
  let stopped: Promise<void> | null = null;
  return {
    server,
    created,
    url: `http://localhost:${port}`,
    stop: () => {
      stopped ??= new Promise<void>((resolve) => {
        created.close(); // ends the open streams first, so close() does not wait for them
        server.close(() => resolve());
        server.closeAllConnections();
      });
      return stopped;
    },
  };
}
