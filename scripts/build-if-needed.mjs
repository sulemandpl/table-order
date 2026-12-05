// Builds the screens (client/ -> dist/) when the build is missing or older than the source (BR5.2).
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

function newestMtime(path) {
  if (!existsSync(path)) return 0;
  const stat = statSync(path);
  if (!stat.isDirectory()) return stat.mtimeMs;
  let newest = stat.mtimeMs;
  for (const name of readdirSync(path)) {
    newest = Math.max(newest, newestMtime(join(path, name)));
  }
  return newest;
}

export function buildIsStale(root = projectRoot) {
  const builtPage = join(root, 'dist', 'index.html');
  if (!existsSync(builtPage)) return true;
  const builtAt = statSync(builtPage).mtimeMs;
  const sourceAt = Math.max(newestMtime(join(root, 'client')), newestMtime(join(root, 'vite.config.ts')));
  return sourceAt > builtAt;
}

export function buildIfNeeded(root = projectRoot) {
  if (!buildIsStale(root)) return;
  console.log('Building the screens (client/ -> dist/)...');
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const result = spawnSync(npx, ['vite', 'build', '--logLevel', 'warn'], {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.status !== 0) {
    throw new Error(`The screen build failed (exit code ${result.status ?? 'unknown'}).`);
  }
}
