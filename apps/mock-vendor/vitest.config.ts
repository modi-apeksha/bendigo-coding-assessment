import { defineConfig } from 'vitest/config';

/**
 * `vitest run --mode report` (npm run test:unit:report) also writes an HTML test report and an HTML
 * coverage report to reports/unit/mock-vendor/ at the repo root. Normal runs are unchanged.
 */
const REPORT_DIR = '../../reports/unit/mock-vendor';

export default defineConfig(({ mode }) => {
  const report = mode === 'report';
  return {
    test: {
      reporters: report
        ? ['default', ['html', { outputDir: REPORT_DIR, singleFile: true }]]
        : ['default'],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.ts'],
        exclude: ['src/server.ts', 'src/**/*.test.ts'],
        thresholds: { lines: 85, branches: 85, functions: 85, statements: 85 },
        ...(report && {
          reporter: ['text-summary', 'html'],
          reportsDirectory: `${REPORT_DIR}/coverage`,
        }),
      },
    },
  };
});
