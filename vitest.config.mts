import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    // Most tests are pure logic or server tests; React tests opt into jsdom with a file comment
    environment: 'node',
    // Server logs every connect/disconnect; keep test output readable
    silent: 'passed-only',
  },
});
