// `npm start`: builds the screens when needed, then starts the server on PORT (BR5.2, FR11.1).
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { buildIfNeeded, projectRoot } from './build-if-needed.mjs';

try {
  buildIfNeeded(projectRoot);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const tsxCli = join(projectRoot, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const child = spawn(
  process.execPath,
  ['--disable-warning=ExperimentalWarning', tsxCli, join(projectRoot, 'server', 'main.ts')],
  { cwd: projectRoot, stdio: 'inherit', env: process.env },
);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
child.on('exit', (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0));
});
