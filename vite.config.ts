import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./client', import.meta.url));
const outDir = fileURLToPath(new URL('./dist', import.meta.url));

// The screens are built from client/ into dist/, which the server serves (BR5.3).
export default defineConfig({
  root,
  plugins: [react()],
  build: {
    outDir,
    emptyOutDir: true,
  },
  server: {
    // `npx vite` for screen work only: the API runs on PORT (default 3000).
    proxy: { '/api': `http://localhost:${process.env.PORT ?? '3000'}` },
  },
});
