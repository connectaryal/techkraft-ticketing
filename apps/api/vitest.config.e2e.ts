import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// E2E tests boot the full AppModule, which requires DATABASE_URL.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
  },
});
