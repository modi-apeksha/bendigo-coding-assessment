import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const BFF_URL = process.env.BFF_URL ?? 'http://localhost:4000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // GitHub Codespaces serves the forwarded port from *.app.github.dev.
    allowedHosts: ['.app.github.dev'],
    // Same-origin in development: the browser calls /api and Vite forwards it to the BFF.
    proxy: { '/api': { target: BFF_URL, changeOrigin: true } },
  },
  preview: {
    port: 4173,
    proxy: { '/api': { target: BFF_URL, changeOrigin: true } },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx', 'src/test/**', 'src/**/*.test.{ts,tsx}', 'src/vite-env.d.ts'],
      thresholds: { lines: 85, branches: 80, functions: 85, statements: 85 },
    },
  },
});
