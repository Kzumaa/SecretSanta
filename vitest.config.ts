import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  test: {
    environment: 'node',
    globals: true,
    env: {
      PGLITE_MEMORY: '1',
      EMAIL_PROVIDER: 'console',
      APP_URL: 'http://localhost:3000',
    },
  },
});
